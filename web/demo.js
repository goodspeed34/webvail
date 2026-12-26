// Synthetic, repeatable multi-station audio for the receiver and integration tests.
function demo() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const codes =
    '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(
      ' ',
    )
  let seed = 73
  const samples = Float32Array.from({ length: 8000 * 60 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed / 2147483648) * 0.035
  })
  function key(hz, speed, level, text) {
    const unit = Math.round(9600 / speed)
    let t = unit * 3
    while (t < samples.length) {
      for (const ch of text) {
        if (ch === ' ') {
          t += 4 * unit
          continue
        }
        for (const mark of codes[alphabet.indexOf(ch)]) {
          const n = unit * (mark === '.' ? 1 : 3)
          for (let i = 0; i < n && t < samples.length; i++, t++) {
            samples[t] +=
              level * Math.sin((t * Math.PI * hz) / 4000) * Math.min(1, i / 40, (n - i) / 40)
          }
          t += unit
        }
        t += 2 * unit
      }
    }
  }
  key(425, 18, 0.09, 'CQ CQ DE JA1ABC JA1ABC K ')
  key(700, 24, 0.24, 'CQ CQ CQ DE BI1XJT BI1XJT K ')
  key(965, 21, 0.15, 'W1AW DE K6XYZ UR RST 599 599 K ')
  return samples
}
