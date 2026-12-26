function decoder(module, publish) {
  const v = new WebAssembly.Instance(module).exports
  v._initialize()
  const input = v.begin()
  if (!input) throw Error('Decoder allocation failed')
  const analyze = spectrum()
  let offset = 0,
    frame = 0,
    lines = []
  function report(end) {
    const rows = []
    const count = v.count()
    for (let i = 0; i < count; i++) {
      const length = v.read_channel(i)
      if (length < 0) continue
      const memory = v.memory.buffer
      const text = String.fromCharCode(...new Uint8Array(memory, v.text_bytes(), length))
      rows.push({
        id: v.channel_id(),
        hz: v.hz(),
        snr: v.db(),
        speed: v.wpm(),
        decoding: !!v.decoding(),
        text,
        calls: new Uint8Array(memory, v.callsigns(), length).slice(),
        frames: new Int32Array(memory, v.positions(), length).slice(),
      })
    }
    publish({ lines, rows, end })
    lines = []
  }
  function write(samples) {
    let pos = 0
    while (pos < samples.length) {
      const pcm = new Int16Array(v.memory.buffer, input, 85)
      while (offset < 85 && pos < samples.length)
        pcm[offset++] = Math.max(-32768, Math.min(32767, samples[pos++] * 32768))
      if (offset === 85) {
        offset = 0
        // Demo preload and retunes can include more audio than the visible history.
        const line = analyze(pcm, samples.length - pos < 400 * 85)
        if (line) lines.push(line)
        v.feed()
        if (++frame % 12 === 0) report(false)
      }
    }
  }
  function finish() {
    write(new Float32Array(510 + ((85 - offset) % 85)))
    v.finish()
    report(true)
  }
  return { write, finish }
}
