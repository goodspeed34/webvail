// The input has already passed through two low-pass biquads.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.phase = 0
    this.samples = new Float32Array(512)
    this.index = 0
  }
  process(inputs) {
    const mono = inputs[0][0]
    if (mono)
      for (const sample of mono) {
        this.phase += 8000
        if (this.phase >= sampleRate) {
          this.phase -= sampleRate
          this.samples[this.index++] = sample
          if (this.index === 512) {
            this.port.postMessage(this.samples)
            this.index = 0
          }
        }
      }
    return true
  }
}
registerProcessor('capture', Capture)
