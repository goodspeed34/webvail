function decoder(module, pitch, publish) {
  const v = new WebAssembly.Instance(module).exports
  v._initialize()
  const input = v.begin(pitch)
  if (!input) throw Error('Decoder allocation failed')
  const analyze = spectrum()
  const utf8 = new TextDecoder()
  const history = new Map()
  let offset = 0,
    frame = 0,
    lines = []
  function report(end) {
    for (let i = 0; i < v.count(); i++) {
      const ptr = v.read_channel(i)
      if (pitch && !v.locked()) continue
      const bytes = new Uint8Array(v.memory.buffer, ptr, 16384)
      const text = utf8.decode(bytes.subarray(0, bytes.indexOf(0)))
      const id = v.channel_id()
      const old = history.get(id)
      const dropped = v.dropped(i)
      const prefix = old ? old.text.slice(0, dropped) : ''
      if (!text.trim() && !old) continue
      history.set(id, { id, text: prefix + text, hz: v.hz(), speed: v.wpm(), snr: v.db() })
    }
    while (history.size > 100) history.delete(history.keys().next().value)
    publish({ lines, rows: [...history.values()].sort((a, b) => a.hz - b.hz), end })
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
