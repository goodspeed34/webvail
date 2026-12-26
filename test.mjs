import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
for (const file of ['demo', 'spectrum', 'decoder'])
  vm.runInThisContext(fs.readFileSync('web/' + file + '.js', 'utf8'))
const wasm = new WebAssembly.Module(fs.readFileSync('build/vail.wasm'))
const samples = demo().slice(0, 8000 * 14)
for (const pitch of [0, 700]) {
  let last
  const engine = decoder(wasm, pitch, (msg) => {
    last = msg
  })
  for (let i = 0; i < samples.length; i += 1024) engine.write(samples.subarray(i, i + 1024))
  engine.finish()
  assert(last.end)
  if (!pitch)
    assert(
      last.rows.some((r) => r.text.includes('JA1ABC')) &&
        last.rows.some((r) => r.text.includes('K6XYZ')),
    )
  assert(last.rows.some((r) => r.text.includes('BI1XJT')))
  assert.equal(last.rows.length, pitch ? 1 : 3)
}

// AudioWorklet block boundaries rarely coincide with 8 kHz frames.
let capture
vm.runInNewContext(fs.readFileSync('web/capture.js', 'utf8'), {
  sampleRate: 44100,
  AudioWorkletProcessor: class {},
  registerProcessor: (_, C) => (capture = new C()),
})
const chunks = []
capture.port = { postMessage: (block) => chunks.push(block.slice()) }
for (let i = 0; i < 44100; i += 128)
  capture.process([[new Float32Array(Math.min(128, 44100 - i)).fill(0.5)]])
assert.equal(chunks.length * 512 + capture.index, 8000)
assert(chunks.every((chunk) => chunk.every((sample) => sample === 0.5)))
const html = fs.readFileSync('dist/index.html', 'utf8')
new vm.Script(html.split('<script>')[1].split('</script>')[0])
console.log('Skimming, carrier, capture rate and packaged script checks passed.')

// Two close carriers should have separate peaks with a visible valley between them.
const analyze = spectrum()
let line
for (let j = 0; j < 16; j++) {
  line = analyze(
    Int16Array.from({ length: 85 }, (_, i) => {
      const phase = (2 * Math.PI * (j * 85 + i)) / 8000
      return 12000 * (Math.sin(690 * phase) + Math.sin(710 * phase))
    }),
  )
}
assert.equal(line.length, 1025)
for (const hz of [690, 710]) {
  const start = Math.round((hz - 205) * 1.024)
  const peak = Math.max(...line.slice(start, start + 11))
  assert(Math.abs(200 + line.indexOf(peak) / 1.024 - hz) < 1)
  assert(peak - line[512] > 5)
}
console.log('Display spectrum separates 690 and 710 Hz.')
