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
waterfall.width = 2305
waterfall.height = 400
const water = waterfall.getContext('2d')
const trace = new Float32Array(waterfall.width)
const historyLines = []
for (let i = 0; i <= 9; i++) {
  const tick = document.createElement('span')
  tick.style.left = (i * 100) / 9 + '%'
  tick.textContent = minHz + i * 250
  $('scale').append(tick)
}
function paintLines(lines) {
  const { width, height } = waterfall
  const n = lines.length
  if (!n) return
  const strip = water.createImageData(width, n)
  const floor = -70 - Number($('gain').value)
  for (let y = 0; y < n; y++) {
    const line = lines[y]
    let offset = (n - 1 - y) * width * 4
    for (let i = 0; i < width; i++) {
      const v = Math.max(0, Math.min(1, (line[i] - floor) / 61))
      trace[i] = Math.max(v, trace[i] * 0.98)
      const color = colors[Math.round(v * 255)]
      strip.data[offset++] = color[0]
      strip.data[offset++] = color[1]
      strip.data[offset++] = color[2]
      strip.data[offset++] = 255
    }
  }
  if (n < height) water.drawImage(waterfall, 0, n)
  water.putImageData(strip, 0, 0)
}

// Pace the worker's 12-line batches at the 85-sample hop rate. On preload or
// returning from a background tab, catch up directly to the visible window.
const pending = []
const hopMs = (85 * 1000) / 8000
let redraw, nextLine
function appendSpectrum(lines) {
  pending.push(...lines)
  if (pending.length > waterfall.height) pending.splice(0, pending.length - waterfall.height)
  if (!redraw && pending.length) {
    nextLine = performance.now()
    redraw = requestAnimationFrame(scrollSpectrum)
  }
}
function scrollSpectrum(now) {
  const count =
    pending.length > 24 ? pending.length : Math.max(1, Math.floor((now - nextLine) / hopMs) + 1)
  const lines = pending.splice(0, count)
  nextLine = Math.min(now + hopMs, nextLine + lines.length * hopMs)
  historyLines.push(...lines)
  if (historyLines.length > waterfall.height)
    historyLines.splice(0, historyLines.length - waterfall.height)
  paintLines(lines)
  draw()
  redraw = pending.length ? requestAnimationFrame(scrollSpectrum) : 0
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
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(waterfall, 0, split, w, h - split)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#91b6e51f'
  ctx.beginPath()
  for (let i = 1; i < 18; i++) {
    const x = (w * i) / 18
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
  trace.forEach((v, i) => ctx.lineTo((i * w) / (trace.length - 1), split - v * (split - 32)))
  ctx.lineTo(w, split)
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#51e6db'
  ctx.stroke()
  setMarker(markerHz)
}
let markerHz = 0,
  markerWidth = 0
function setMarker(pitch) {
  if (markerHz === pitch && markerWidth === scope.clientWidth) return
  markerHz = pitch
  markerWidth = scope.clientWidth
  const w = scope.clientWidth
  const pct = (100 * (pitch - minHz)) / (maxHz - minHz)
  $('cursor').hidden = !pitch
  $('cursor').style.left = pct + '%'
  const badge = $('cursor').firstElementChild
  badge.textContent = pitch + ' Hz'
  const x = Math.max(36, Math.min(w - 36, (w * pct) / 100))
  badge.style.left = x - (w * pct) / 100 + 'px'
  Array.from($('scale').children).forEach((tick, i) => {
    const center = i === 0 ? 17 : i === 9 ? w - 18 : (w * i) / 9
    const crowded = w < 540 && ((i > 0 && i % 2 === 0) || (i === 1 && w < 360))
    tick.style.visibility = crowded || (pitch && Math.abs(center - x) < 47) ? 'hidden' : ''
  })
}
function resetScope() {
  cancelAnimationFrame(redraw)
  redraw = 0
  pending.length = 0
  water.clearRect(0, 0, waterfall.width, waterfall.height)
  trace.fill(0)
  historyLines.length = 0
  draw()
}
$('gain').oninput = () => {
  trace.fill(0)
  paintLines(historyLines)
  draw()
}
new ResizeObserver(draw).observe(scope)
