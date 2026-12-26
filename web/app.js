let loading = false
let pitch = Number($('pitch').value),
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
const recent = []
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
function controls() {
  for (const name of ['demo', 'mic', 'file']) $(name).setAttribute('aria-pressed', source === name)
  const live = source === 'mic'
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
  $('skim').setAttribute('aria-pressed', !pitch)
  $('carrier').setAttribute('aria-pressed', !!pitch)
  $('carrierTitle').hidden = !pitch
  $('skimTitle').hidden = !!pitch
  document.querySelector('.headings').hidden = !!pitch
  const copyLabel = pitch ? 'Copy' : 'Copy all'
  $('copy').querySelector('span').textContent = copyLabel
  $('copy').title = copyLabel + ' decoded text'
  $('copy').setAttribute('aria-label', $('copy').title)
  $('hint').hidden = !!pitch
  $('tune').hidden = !pitch
  if (pitch) $('pitch').value = pitch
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
function updateMessage(message, text) {
  if (message.textContent === text) return
  const selection = window.getSelection()
  if (!selection.isCollapsed && selection.containsNode(message, true)) return
  const follow = message.scrollTop + message.clientHeight >= message.scrollHeight - 5
  message.textContent = text
  if (follow) message.scrollTop = message.scrollHeight
}

document.addEventListener('selectionchange', () => {
  if (window.getSelection().isCollapsed && rows.length) display(rows)
})

function decodedText() {
  return rows.map((row) => row.text.trim()).join('\n')
}

function display(next) {
  rows = next
  $('count').textContent = rows.length
  $('copy').disabled = $('save').disabled = !rows.length
  const list = $('rows')
  if (pitch) {
    const current = rows.at(-1)
    $('frequency').textContent = (current?.hz || pitch) + ' Hz'
    $('rate').textContent = (current?.speed > 0 ? current.speed : '–') + ' WPM'
    $('snr').textContent = 'SNR ' + (current?.snr ?? '–') + ' dB'
    if (rows.length) {
      let message = $('carrierText')
      if (!message) {
        message = document.createElement('div')
        message.id = 'carrierText'
        list.replaceChildren(message)
      }
      updateMessage(message, decodedText())
      return
    }
  }
  if (!rows.length) {
    list.innerHTML =
      '<div class="empty">' + (ended ? 'No CW text detected' : 'Waiting for CW signals…') + '</div>'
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
    updateMessage(message, row.text.trim())
    return el
  })
  if (nodes.length !== list.children.length || nodes.some((el, i) => list.children[i] !== el))
    list.replaceChildren(...nodes)
}
function reset() {
  receiver?.terminate()
  resetScope()
  display([])
  const worker = (receiver = new Worker(workerURL))
  worker.onerror = () => {
    if (worker === receiver) fail('Decoder failed. Reload the page to try again.')
  }
  worker.onmessage = ({ data }) => {
    if (worker !== receiver) return
    for (const line of data.lines) {
      historyLines.push(line)
      if (historyLines.length > 200) historyLines.shift()
      addLine(line)
    }
    draw()
    display(data.rows)
  }
  worker.postMessage({ module: moduleWasm, pitch })
}
function tune(value) {
  if (!moduleWasm || loading) return
  pitch = value === 0 ? 0 : Math.max(200, Math.min(1200, Math.round(value)))
  controls()
  reset()
  if (source === 'mic') recent.forEach((audio) => receiver.postMessage({ audio }))
  else if (samples)
    receiver.postMessage({ audio: samples.slice(Math.max(0, position - 120000), position) })
  if (ended) receiver.postMessage({ finish: true })
}
$('skim').onclick = () => {
  if (pitch) tune(0)
}
$('carrier').onclick = () => {
  if (!pitch) tune(+$('pitch').value || 700)
}
$('pitch').onchange = () => tune(+$('pitch').value || pitch)
$('minus').onclick = () => tune(pitch - 5)
$('plus').onclick = () => tune(pitch + 5)
scope.onclick = (e) =>
  tune(200 + (1000 * (e.clientX - scope.getBoundingClientRect().left)) / scope.clientWidth)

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
  if (!running || source === 'mic') return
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
  if (source === 'mic' || position === samples?.length) {
    ended = true
    receiver.postMessage({ finish: true })
    if (source === 'mic') {
      session++
      release()
    }
  }
  controls()
}
$('toggle').onclick = () => {
  if (running) return stop()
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
  recent.length = 0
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
    stream = input
    listInputs(token, input.getAudioTracks()[0])
    input.getAudioTracks()[0].onended = () => {
      if (token === session) stop()
    }
    await ctx.audioWorklet.addModule(captureURL)
    if (token !== session) return
    let node = ctx.createMediaStreamSource(input)
    for (const q of [0.5412, 1.3066]) {
      const filter = ctx.createBiquadFilter()
      filter.frequency.value = 1800
      filter.Q.value = 20 * Math.log10(q)
      node = node.connect(filter)
    }
    capture = new AudioWorkletNode(ctx, 'capture', {
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    capture.port.onmessage = ({ data: audio }) => {
      if (token !== session) return
      recent.push(audio)
      if (recent.length > 235) recent.shift()
      receiver.postMessage({ audio })
      position += audio.length
    }
    node.connect(capture).connect(ctx.destination)
    loading = false
    running = true
    controls()
  } catch (error) {
    if (token === session)
      fail('Microphone unavailable. Check browser permissions and audio input. ' + error.name)
  }
}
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
