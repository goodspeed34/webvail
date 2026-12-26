// Match MorseSkimmer4Android Tuning.java. Selection never owns the decoder.
const minHz = 250,
  maxHz = 2500
class Tuning {
  manual = false
  target = null
  constructor() {
    this.reset()
  }
  reset() {
    if (!this.manual) this.target = null
    this.live = []
    this.selected = null
    this.last = null
    this.log = new Map()
    this.cleared = new Map()
  }
  get frequency() {
    return this.selected?.hz ?? this.target
  }
  get candidates() {
    return this.live.filter((c) => c.decoding || c.text.length)
  }
  tap(hz) {
    this.manual = hz != null
    this.target = this.manual ? Math.min(maxHz, Math.max(minHz, hz)) : null
    this.selected = this.last = null
    this.follow()
    if (this.selected) this.target = this.selected.hz
  }
  update(channels) {
    this.live = channels.filter((c) => c.hz >= minHz && c.hz <= maxHz).sort((a, b) => a.hz - b.hz)
    for (const c of this.live) {
      if (c.text || this.log.has(c.id)) this.log.set(c.id, c)
    }
    while (this.log.size > 100) {
      const id = this.log.keys().next().value
      this.log.delete(id)
      this.cleared.delete(id)
    }
    this.follow()
  }
  follow() {
    // Retain the ID during fades and drift. When lost, wait near the target.
    let best = this.live.find((c) => c.id === this.selected?.id)
    if (!best) {
      for (const c of this.candidates) {
        if (this.target === null) {
          if (c.text && (!best || c.snr > best.snr)) best = c
        } else {
          const distance = Math.abs(c.hz - this.target)
          if (distance <= 50 && (!best || distance < Math.abs(best.hz - this.target))) best = c
        }
      }
    }
    this.selected = best ?? null
    if (best) {
      this.target ??= best.hz
      this.last = best
    }
  }
  clear() {
    const c = this.last
    if (c?.frames.length)
      this.cleared.set(c.id, Math.max(this.cleared.get(c.id) ?? -1, c.frames.at(-1)))
  }
  visible(c) {
    const cutoff = this.cleared.get(c.id) ?? -Infinity
    let start = 0
    while (start < c.text.length && (c.frames[start] <= cutoff || c.text[start] === ' ')) start++
    return {
      ...c,
      hz: Math.round(c.hz),
      text: c.text.slice(start).trimEnd(),
      calls: c.calls.subarray(start),
    }
  }
  rows(carrier) {
    const channels = carrier
      ? this.last
        ? [this.last]
        : []
      : [...this.log.values()].sort((a, b) => a.hz - b.hz)
    return channels.map((c) => this.visible(c)).filter((c) => c.text)
  }
}
