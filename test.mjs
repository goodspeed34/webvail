import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
for (const file of ['demo', 'spectrum', 'decoder', 'tuning'])
  vm.runInThisContext(fs.readFileSync('web/' + file + '.js', 'utf8'))
const wasm = new WebAssembly.Module(fs.readFileSync('build/vail.wasm'))
const samples = demo().slice(0, 8000 * 14)
const tuning = new Tuning()
let last
const engine = decoder(wasm, (msg) => {
  last = msg
  tuning.update(msg.rows)
})
for (let i = 0; i < samples.length; i += 1024) engine.write(samples.subarray(i, i + 1024))
engine.finish()
assert(last.end)
assert.equal(tuning.rows(false).length, 3)
const [initial] = tuning.rows(true)
assert(initial.text.includes('BI1XJT'))
assert.equal(
  initial.text
    .split('')
    .filter((_, i) => initial.calls[i])
    .join('')
    .includes('BI1XJT'),
  true,
)
assert.equal(initial.calls[0], 0)
tuning.tap(450)
assert(tuning.rows(true)[0].text.includes('JA1ABC'))
tuning.tap(950)
assert(tuning.rows(true)[0].text.includes('K6XYZ'))
tuning.clear()
assert.equal(tuning.rows(true).length, 0)
tuning.tap(700)
assert.equal(tuning.rows(true)[0].text, initial.text)
tuning.tap(965)
assert.equal(tuning.rows(true).length, 0)

// Match Android's strongest-first acquisition, nearest/lower tie-break,
// ID continuity during drift, and waiting at an unused frequency.
const selection = new Tuning()
const channel = (id, hz, snr, text = 'CQ') => ({ id, hz, snr, text, decoding: true })
selection.update([channel(2, 800, 10), channel(1, 700, 10), channel(3, 1200, 20, '')])
assert.equal(selection.selected.id, 1)
selection.tap(750)
assert.equal(selection.selected.id, 1)
selection.update([channel(1, 770, 9), channel(2, 700, 15)])
assert.equal(selection.frequency, 770)
selection.update([channel(2, 700, 15)])
assert.equal(selection.selected.id, 2)
selection.tap(1500)
assert.equal(selection.selected, null)
selection.update([channel(4, 1551, 12)])
assert.equal(selection.selected, null)
selection.update([channel(4, 1550, 12, '')])
assert.equal(selection.selected.id, 4)

// Android's four-station regression, including band edges and slice seams.
// Start with no input at the selected frequency. Vail creates channels on arrival.
const target = new Tuning()
const wide = decoder(wasm, ({ rows }) => target.update(rows))
wide.write(new Float32Array(8000))
target.tap(1750)
assert.equal(target.selected, null)
const tones = [250, 1015, 1750, 2500]
const pattern = '1110101110100011101110101110000000'
const dot = 480
const widePcm = Float32Array.from({ length: dot * pattern.length * 4 }, (_, i) => {
  let sample = 0
  for (const [j, hz] of tones.entries()) {
    const t = i - j * dot
    if (t >= 0 && pattern[Math.floor(t / dot) % pattern.length] === '1')
      sample += 0.12 * Math.sin((2 * Math.PI * hz * t) / 8000)
  }
  return sample
})
wide.write(widePcm)
assert(target.rows(true)[0]?.text.includes('CQ'))
wide.finish()
for (const hz of tones) {
  const matching = target
    .rows(false)
    .filter((r) => Math.abs(r.hz - hz) < 10 && r.text.includes('CQ'))
  assert.equal(matching.length, 1, 'Expected one station at ' + hz + ' Hz')
}
console.log('Continuous wideband decoding, tuning, callsigns and clear passed.')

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
assert.equal(line.length, 2305)
for (const hz of [690, 710]) {
  const start = Math.round((hz - 255) * 1.024)
  const peak = Math.max(...line.slice(start, start + 11))
  assert(Math.abs(250 + line.indexOf(peak) / 1.024 - hz) < 1)
  assert(peak - line[Math.round((700 - 250) * 1.024)] > 5)
}
console.log('Display spectrum separates 690 and 710 Hz.')

const localeData = Object.fromEntries(
  ['en', 'zh-Hans', 'ja'].map((lang) => [
    lang,
    JSON.parse(fs.readFileSync('web/locales/' + lang + '.json', 'utf8')),
  ]),
)
const i18n = vm.createContext({ LOCALE_DATA: localeData })
vm.runInContext(fs.readFileSync('web/i18n.js', 'utf8'), i18n)
for (const [languages, expected] of [
  [['en-GB', 'ja'], 'en'],
  [['zh-CN'], 'zh-Hans'],
  [['zh-Hans-SG'], 'zh-Hans'],
  [['fr-FR', 'ja-JP', 'en'], 'ja'],
  [['JA'], 'ja'],
  [['fr', 'de'], 'en'],
  [[], 'en'],
])
  assert.equal(i18n.browserLocale(languages), expected)
for (const [, key] of html.matchAll(/data-(?:t|label|title|placeholder)="([^"]+)"/g)) {
  assert(localeData.en[key], key)
}
for (const lang of Object.keys(localeData)) {
  vm.runInContext('locale = ' + JSON.stringify(lang), i18n)
  assert.equal(i18n.t('waiting', 703), localeData[lang].waiting.replace('{n}', '703'))
}
console.log('Locale preferences, fallback, interface keys and frequency messages passed.')
