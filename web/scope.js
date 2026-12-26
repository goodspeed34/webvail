const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const scope = $('scope')
const palette = [
  [3, 11, 28],
  [7, 26, 59],
  [14, 56, 113],
  [16, 103, 174],
  [24, 177, 217],
  [78, 246, 212],
  [255, 221, 107],
  [255, 248, 191],
]
const colors = Array.from({ length: 256 }, (_, i) => {
  const t = (i * 6.999) / 255,
    k = Math.floor(t)
  return palette[k].map((c, j) => Math.round(c + (palette[k + 1][j] - c) * (t - k)))
})
const waterfall = document.createElement('canvas')
waterfall.width = 512
waterfall.height = 200
const water = waterfall.getContext('2d')
const trace = new Float32Array(128)
const historyLines = []
for (let i = 0; i <= 10; i++) {
  const tick = document.createElement('span')
  tick.style.left = i * 10 + '%'
  tick.textContent = 200 + i * 100 + (i === 10 ? ' Hz' : '')
  $('scale').append(tick)
}
function mapPower(value) {
  return Math.min(
    1,
    Math.max(0, (10 * Math.log10(value + 1e-12) + 56 + Number($('gain').value)) / 59),
  )
}
function addLine(line) {
  const strip = water.createImageData(512, 1)
  for (let i = 0; i < 128; i++) trace[i] = Math.max(mapPower(line[i]), trace[i] * 0.945)
  for (let x = 0; x < 512; x++) {
    const p = Math.max(0, (x - 1.6) / 4),
      i = Math.floor(p),
      f = p - i
    const value = (1 - f) * mapPower(line[i]) + f * mapPower(line[Math.min(127, i + 1)])
    strip.data.set(colors[Math.round(value * 255)], x * 4)
    strip.data[x * 4 + 3] = 255
  }
  water.drawImage(waterfall, 0, 1)
  water.putImageData(strip, 0, 0)
}
function draw() {
  const w = scope.clientWidth,
    h = scope.clientHeight,
    d = window.devicePixelRatio || 1
  const split = Math.round(h * 0.39)
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
  }
  ctx.setTransform(d, 0, 0, d, 0, 0)
  ctx.fillStyle = '#071323'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(waterfall, 0, split, w, h - split)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#91b6e51f'
  ctx.beginPath()
  for (let i = 1; i < 20; i++) {
    const x = (w * i) / 20
    ctx.moveTo(x, 28)
    ctx.lineTo(x, h)
  }
  for (let y = split; y > 28; y -= 22) {
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
  }
  ctx.stroke()
  const gradient = ctx.createLinearGradient(0, 28, 0, split)
  gradient.addColorStop(0, '#50edd7a0')
  gradient.addColorStop(1, '#1eaafd10')
  ctx.beginPath()
  ctx.moveTo(0, split)
  trace.forEach((v, i) => ctx.lineTo(((i + 0.4) * w) / 128, split - v * (split - 32)))
  ctx.lineTo(w, split)
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#51e6db'
  ctx.stroke()
  const pct = (pitch - 200) / 10
  $('cursor').hidden = !pitch
  $('cursor').style.left = pct + '%'
  const badge = $('cursor').firstElementChild
  badge.textContent = pitch + ' Hz'
  const x = Math.max(36, Math.min(w - 36, (w * pct) / 100))
  badge.style.left = x - (w * pct) / 100 + 'px'
  Array.from($('scale').children).forEach((tick, i) => {
    const center = i === 0 ? 17 : i === 10 ? w - 28 : (w * i) / 10
    tick.style.visibility = pitch && Math.abs(center - x) < (i === 10 ? 56 : 45) ? 'hidden' : ''
  })
}
function resetScope() {
  water.clearRect(0, 0, 512, 200)
  trace.fill(0)
  historyLines.length = 0
  draw()
}
$('gain').oninput = () => {
  trace.fill(0)
  historyLines.forEach(addLine)
  draw()
}
new ResizeObserver(draw).observe(scope)
