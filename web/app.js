let loading = false
const tuning = new Tuning()
let carrierMode = true,
  source = 'demo',
  running = false,
  ended = false,
  muted = true
let moduleWasm,
  receiver,
  rows = [],
  position = 0,
  samples,
  session = 0
let context, stream, player, started, buffer, capture
const blobURL = (code) => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
const workerURL = blobURL(WORKER_CODE)
const captureURL = blobURL(CAPTURE_CODE)
const dialog = document.querySelector('dialog')
$('help').onclick = () => dialog.showModal()
$('close').onclick = () => dialog.close()

function notice(message = '') {
  $('notice').textContent = message
  $('notice').hidden = !message
}
function isLive() {
  return source === 'mic' || source === 'desktop'
}
function controls() {
  for (const name of ['demo', 'mic', 'desktop', 'file'])
    $(name).setAttribute('aria-pressed', source === name)
  const live = isLive()
  $('sound').hidden = live
  $('sound').innerHTML = icon(muted ? 'mute' : 'listen')
  $('sound').title = muted ? 'Unmute audio' : 'Mute audio'
  $('sound').setAttribute('aria-label', $('sound').title)
  $('toggle').innerHTML = running
    ? live
      ? icon('stop') + 'Stop'
      : icon('pause') + 'Pause'
    : icon('play') + (live ? 'Start' : ended ? 'Replay' : 'Resume')
  $('status').textContent = loading
    ? 'Loading'
    : running
      ? live
        ? 'Listening'
        : 'Decoding'
      : ended
        ? live
          ? 'Stopped'
          : 'Finished'
        : 'Paused'
  $('toggle').disabled = loading
  $('skim').setAttribute('aria-pressed', !carrierMode)
  $('carrier').setAttribute('aria-pressed', carrierMode)
  $('carrierTitle').hidden = !carrierMode
  $('skimTitle').hidden = carrierMode
  document.querySelector('.headings').hidden = carrierMode
  const copyLabel = carrierMode ? 'Copy' : 'Copy all'
  $('copy').querySelector('span').textContent = copyLabel
  $('copy').title = copyLabel + ' decoded text'
  $('copy').setAttribute('aria-label', $('copy').title)
  $('hint').hidden = carrierMode
  $('tune').hidden = !carrierMode
  $('clear').hidden = !carrierMode
  clock()
}
function formatTime(samples) {
  const seconds = Math.floor(samples / 8000)
  return [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
}
function clock() {
  $('clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'
  $('elapsed').textContent = formatTime(position)
}
function updateMessage(message, row) {
  const { text, calls, id } = row
  const changed = message.dataset.channel !== String(id)
  const types = calls.subarray(0, text.length).join('')
  if (!changed && message.textContent === text && message.dataset.types === types) return
  const selection = window.getSelection()
  if (!changed && !selection.isCollapsed && selection.containsNode(message, true)) return
  const follow = changed || message.scrollTop + message.clientHeight >= message.scrollHeight - 5
  const content = document.createDocumentFragment()
  for (let start = 0; start < text.length;) {
    let end = start + 1
    while (end < text.length && calls[end] === calls[start]) end++
    const part = text.slice(start, end)
    if (calls[start]) {
      const span = document.createElement('span')
      span.className = 'callsign'
      span.textContent = part
      content.append(span)
    } else content.append(part)
    start = end
  }
  message.dataset.types = types
  message.dataset.channel = id
  message.replaceChildren(content)
  if (follow) message.scrollTop = message.scrollHeight
}

document.addEventListener('selectionchange', () => {
  if (window.getSelection().isCollapsed && rows.length) display()
})

function decodedText() {
  return rows.map((row) => row.text.trim()).join('\n')
}

function display() {
  rows = tuning.rows(carrierMode)
  const pitch = carrierMode ? Math.round(tuning.frequency) : 0
  setMarker(pitch)
  if (document.activeElement !== $('pitch')) $('pitch').value = pitch || ''
  $('clear').disabled = !rows.length
  $('minus').disabled = $('plus').disabled = !tuning.candidates.length
  $('count').textContent = rows.length
  $('copy').disabled = $('save').disabled = !rows.length
  const list = $('rows')
  if (carrierMode) {
    const current = tuning.selected
    $('frequency').textContent = pitch ? pitch + ' Hz' : 'Auto'
    $('rate').textContent = (current?.speed > 0 ? current.speed : '–') + ' WPM'
    $('snr').textContent = 'SNR ' + (current?.snr ?? '–') + ' dB'
    if (rows.length) {
      let message = $('carrierText')
      if (!message) {
        message = document.createElement('div')
        message.id = 'carrierText'
        list.replaceChildren(message)
      }
      updateMessage(message, rows[0])
      return
    }
  }
  if (!rows.length) {
    const hint = pitch ? 'Waiting for CW at ' + pitch + ' Hz…' : 'Scanning for CW signals…'
    list.innerHTML = '<div class="empty">' + (ended ? 'No CW text detected' : hint) + '</div>'
    return
  }
  const old = new Map([...list.children].map((el) => [el.dataset.id, el]))
  const nodes = rows.map((row) => {
    let el = old.get(String(row.id))
    if (!el) {
      el = document.createElement('div')
      el.className = 'row'
      el.dataset.id = row.id
      el.innerHTML =
        '<button></button><span></span><span></span><strong></strong><button class="copyRow">' +
        icon('copy') +
        '</button>'
    }
    const [freq, speed, snr, message] = el.children
    freq.innerHTML = row.hz + ' <em>Hz</em>'
    freq.title = 'Lock this carrier'
    freq.onclick = () => tune(row.hz)
    speed.innerHTML = (row.speed > 0 ? row.speed : '?') + ' <em>WPM</em>'
    snr.innerHTML =
      '<span class="meter">' +
      Array.from(
        { length: 5 },
        (_, i) =>
          '<i class="' +
          (row.snr >= i * 4 - 2 ? 'lit' : '') +
          '" style="height:' +
          (4 + i * 3) +
          'px"></i>',
      ).join('') +
      '</span>' +
      row.snr +
      ' <em>dB</em>'
    const copy = el.lastElementChild
    copy.title = 'Copy text at ' + row.hz + ' Hz'
    copy.setAttribute('aria-label', copy.title)
    copy.onclick = () => copyText(copy, row.text.trim())
    updateMessage(message, row)
    return el
  })
  if (nodes.length !== list.children.length || nodes.some((el, i) => list.children[i] !== el))
    list.replaceChildren(...nodes)
}
function reset() {
  receiver?.terminate()
  tuning.reset()
  resetScope()
  display()
  const worker = (receiver = new Worker(workerURL))
  worker.onerror = () => {
    if (worker === receiver) fail('Decoder failed. Reload the page to try again.')
  }
  worker.onmessage = ({ data }) => {
    if (worker !== receiver) return
    appendSpectrum(data.lines)
    tuning.update(data.rows)
    display()
  }
  worker.postMessage({ module: moduleWasm })
}
function showMode(carrier) {
  carrierMode = carrier
  controls()
  display()
}
function tune(value) {
  tuning.tap(value)
  showMode(true)
}
function step(direction) {
  const choices = tuning.candidates
  if (!choices.length) return
  if (direction < 0) choices.reverse()
  const next = choices.find((c) => direction * (c.hz - tuning.frequency) > 0) ?? choices[0]
  tune(next.hz)
}
$('skim').onclick = () => showMode(false)
$('carrier').onclick = () => showMode(true)
$('auto').onclick = () => tune(null)
$('clear').onclick = () => {
  tuning.clear()
  display()
}
$('pitch').onchange = () => {
  const hz = $('pitch').valueAsNumber
  $('pitch').blur()
  tune(Number.isFinite(hz) ? hz : null)
}
$('minus').onclick = () => step(-1)
$('plus').onclick = () => step(1)
scope.onclick = (e) =>
  tune(
    minHz +
      ((maxHz - minHz) * (e.clientX - scope.getBoundingClientRect().left)) / scope.clientWidth,
  )

function silence() {
  player?.stop()
  player = null
}
function release() {
  running = false
  silence()
  stream?.getTracks().forEach((track) => track.stop())
  capture?.disconnect()
  context?.close().catch(() => {})
  context = stream = capture = buffer = null
}
function fail(message) {
  session++
  loading = false
  release()
  ended = true
  controls()
  notice(message)
}
function play() {
  silence()
  if (muted || !running || !samples || !context) return
  if (!buffer) {
    buffer = context.createBuffer(1, samples.length, 8000)
    buffer.copyToChannel(samples, 0)
  }
  player = context.createBufferSource()
  player.buffer = buffer
  player.connect(context.destination)
  player.start(0, position / 8000)
}
$('sound').onclick = () => {
  muted = !muted
  if (!muted) {
    context ??= new AudioContext()
    context.resume().catch(() => notice('Audio playback unavailable'))
  }
  play()
  controls()
}
function resume() {
  loading = false
  running = true
  started = performance.now() - position / 8
  play()
  controls()
}
function advance() {
  if (!running || isLive()) return
  const next = Math.min(
    samples.length,
    Math.floor((performance.now() - started) * 8),
    position + 8000,
  )
  if (next > position) receiver.postMessage({ audio: samples.slice(position, next) })
  position = next
  if (position === samples.length) stop()
}
function stop() {
  loading = false
  running = false
  silence()
  if (isLive() || position === samples?.length) {
    ended = true
    receiver.postMessage({ finish: true })
    if (isLive()) {
      session++
      release()
    }
  }
  controls()
}
$('toggle').onclick = () => {
  if (running) return stop()
  if (source === 'desktop') return desktopAudio()
  if (source === 'mic') return microphone($('devices').hidden ? '' : $('device').value)
  if (source === 'demo' && !samples) return startDemo()
  if (ended) {
    if (!samples) return $('upload').click()
    position = 0
    ended = false
    reset()
  }
  resume()
}
function select(name) {
  session++
  release()
  notice()
  $('devices').hidden = true
  $('recording').hidden = true
  source = name
  samples = null
  position = 0
  ended = false
  muted = true
  controls()
  reset()
  loading = true
  $('toggle').disabled = true
  $('status').textContent = 'Loading'
  return session
}
function startDemo() {
  select('demo')
  samples = demo()
  position = 12 * 8000
  receiver.postMessage({ audio: samples.slice(0, position) })
  resume()
}
$('demo').onclick = startDemo
$('file').onclick = () => $('upload').click()
$('upload').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  const token = select('file')
  $('sound').hidden = true
  try {
    const offline = new OfflineAudioContext(1, 1, 8000)
    const decoded = await offline.decodeAudioData(await file.arrayBuffer())
    if (token !== session) return
    samples = new Float32Array(decoded.length)
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const channel = decoded.getChannelData(c)
      for (let i = 0; i < samples.length; i++) samples[i] += channel[i] / decoded.numberOfChannels
    }
    $('recording').hidden = false
    $('recording').firstElementChild.textContent = file.name
    $('recording').lastElementChild.textContent = formatTime(samples.length)
    resume()
  } catch {
    if (token === session) fail('Could not open the recording. Try a shorter WAV or MP3 file.')
  }
}
$('device').onchange = () => microphone($('device').value)
async function listInputs(token, track) {
  if (!navigator.mediaDevices.enumerateDevices) return
  try {
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === 'audioinput',
    )
    if (token !== session || !inputs.length) return
    $('device').replaceChildren(
      ...inputs.map((d, i) => new Option(d.label || 'Input ' + (i + 1), d.deviceId)),
    )
    const current = track.getSettings().deviceId
    if (inputs.some((d) => d.deviceId === current)) $('device').value = current
    $('devices').hidden = false
  } catch {
    /* Device enumeration may be unavailable despite capture permission. */
  }
}
async function microphone(deviceId = '') {
  const token = select('mic')
  if (!navigator.mediaDevices?.getUserMedia)
    return fail('Microphone requires HTTPS or localhost and a supported browser.')
  try {
    const ctx = (context = new AudioContext())
    await ctx.resume()
    if (token !== session) return
    const input = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        channelCount: 1,
      },
    })
    if (token !== session) {
      input.getTracks().forEach((t) => t.stop())
      return
    }
    await connectAudio(input, ctx, token)
  } catch (error) {
    if (token === session)
      fail('Microphone unavailable. Check browser permissions and audio input. ' + error.name)
  }
}
async function connectAudio(input, ctx, token) {
  stream = input
  const audio = input.getAudioTracks()[0]
  if (source === 'mic') listInputs(token, audio)
  for (const track of input.getTracks()) {
    track.onended = () => {
      if (token === session) stop()
    }
  }
  if (input.getTracks().some((track) => track.readyState === 'ended')) return stop()
  await ctx.resume()
  if (token !== session) return
  await ctx.audioWorklet.addModule(captureURL)
  if (token !== session) return
  let node = ctx.createMediaStreamSource(new MediaStream([audio]))
  for (const q of [0.5412, 1.3066]) {
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 2850
    filter.Q.value = 20 * Math.log10(q)
    node = node.connect(filter)
  }
  capture = new AudioWorkletNode(ctx, 'capture', {
    channelCount: 1,
    channelCountMode: 'explicit',
  })
  capture.port.onmessage = ({ data: audio }) => {
    if (token !== session) return
    receiver.postMessage({ audio })
    position += audio.length
  }
  node.connect(capture).connect(ctx.destination)
  loading = false
  running = true
  controls()
}

// Keep the current session intact unless the picker returns usable audio.
async function desktopAudio() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    notice(
      'Desktop Audio requires HTTPS or localhost and a browser with screen sharing. Try a supported desktop browser.',
    )
    return
  }
  const before = session
  let token, input
  $('desktop').disabled = true
  notice('Choose a tab or screen and enable audio sharing in the picker.')
  try {
    input = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 1 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: 'include',
      selfBrowserSurface: 'exclude',
    })
    if (before !== session) return
    if (!input.getAudioTracks().some((track) => track.readyState === 'live')) {
      notice(
        'No audio was shared. Try Desktop Audio again and enable “Share tab audio” or “Share system audio”. If unavailable, choose a browser tab that plays the signal.',
      )
      return
    }
    // Keep the video track for the browser's Stop sharing event only.
    for (const track of input.getVideoTracks()) track.enabled = false
    token = select('desktop')
    context = new AudioContext()
    await connectAudio(input, context, token)
  } catch (error) {
    if (token !== undefined) {
      if (token === session) fail('Desktop Audio could not start. ' + error.name)
    } else if (before === session) {
      notice(
        ['NotAllowedError', 'AbortError'].includes(error.name)
          ? 'Screen sharing canceled or denied. Your input is unchanged.'
          : 'Screen sharing unavailable. Check browser and system permissions. ' + error.name,
      )
    }
  } finally {
    if (input && input !== stream) input.getTracks().forEach((track) => track.stop())
    $('desktop').disabled = false
  }
}
$('desktop').onclick = desktopAudio
window.addEventListener('pagehide', () => {
  if (source === 'desktop' && stream) stop()
})
$('mic').onclick = () => microphone()
const transcript = () =>
  rows.map((r) => r.hz + ' Hz   ' + r.speed + ' WPM   ' + r.snr + ' dB   ' + r.text).join('\n')
async function copyText(button, text) {
  try {
    await navigator.clipboard.writeText(text)
    button.classList.add('copied')
    clearTimeout(button.feedback)
    button.feedback = setTimeout(() => button.classList.remove('copied'), 1400)
  } catch {
    notice('Clipboard unavailable. Select the decoded text to copy it manually.')
  }
}
$('copy').onclick = () => copyText($('copy'), decodedText())
$('save').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([transcript()], { type: 'text/plain' }))
  link.download = 'webvail-' + Date.now() + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
setInterval(advance, 60)
setInterval(clock, 500)
try {
  moduleWasm = new WebAssembly.Module(Uint8Array.from(atob(WASM_DATA), (c) => c.charCodeAt(0)))
  startDemo()
} catch (error) {
  notice('Unable to start the decoder. ' + error.message)
}
