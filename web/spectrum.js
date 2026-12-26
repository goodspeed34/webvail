// Display-only short-time FFT. Keep the decoder's own front end untouched.
function spectrum() {
  const size = 8192
  const length = 1280
  const samples = new Float32Array(length)
  const re = new Float32Array(size)
  const im = new Float32Array(size)
  const cos = new Float32Array(size / 2)
  const sin = new Float32Array(size / 2)
  const reversed = new Uint16Array(length)
  const window = new Float32Array(length)
  for (let i = 0; i < cos.length; i++) {
    cos[i] = Math.cos((-2 * Math.PI * i) / size)
    sin[i] = Math.sin((-2 * Math.PI * i) / size)
  }
  for (let i = 0; i < length; i++) {
    // Periodic Hann window, normalized for unit peak amplitude on a sine.
    window[i] = (2 - 2 * Math.cos((2 * Math.PI * i) / length)) / (length * 32768)
    reversed[i] = (reversed[i >> 1] >> 1) | ((i & 1) * (size / 2))
  }

  return function analyze(pcm, visible = true) {
    samples.copyWithin(0, pcm.length)
    samples.set(pcm, length - pcm.length)
    if (!visible) return null
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < length; i++) re[reversed[i]] = samples[i] * window[i]
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half)
      for (let base = 0; base < size; base += 2 * half) {
        for (let a = base, k = 0; a < base + half; a++, k += step) {
          const b = a + half
          const r = re[b] * cos[k] - im[b] * sin[k]
          const j = im[b] * cos[k] + re[b] * sin[k]
          re[b] = re[a] - r
          im[b] = im[a] - j
          re[a] += r
          im[a] += j
        }
      }
    }
    // 200 Hz is bin 204.8. Interpolate power at the exact display positions.
    const line = new Float32Array(1025)
    let previous = re[204] ** 2 + im[204] ** 2
    for (let i = 0; i < line.length; i++) {
      const bin = 205 + i
      const power = re[bin] ** 2 + im[bin] ** 2
      line[i] = 10 * Math.log10(0.2 * previous + 0.8 * power + 1e-12)
      previous = power
    }
    return line
  }
}
