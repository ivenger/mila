const $ = (id) => document.getElementById(id)
const model = $('model')
const language = $('language')
const mic = $('mic'),
  load = $('load'),
  status = $('status')
const transcript = document.querySelector('textarea')
const audio = document.querySelector('audio')
let lastAudio, pendingFile
let promptInstall,
  worker,
  recorder,
  timer,
  ready = false

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    $('help').hidden = false
    $('help').textContent = 'Offline setup failed. Reload online to retry.'
  })
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptInstall = event
})
$('install').hidden =
  matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone === true
$('install').onclick = async () => {
  if (!promptInstall) return ($('help').hidden = !$('help').hidden)
  await promptInstall.prompt()
  promptInstall = null
}

function busy(value) {
  $('retry').hidden = !lastAudio || !ready || !!pendingFile
  $('retry').disabled = value
  mic.disabled = value || !ready || !!pendingFile
  $('importAudio').disabled = $('discard').disabled = value
  $('transcribe').hidden = !pendingFile || !ready
  $('transcribe').disabled = value
  model.disabled =
    $('language').disabled =
    load.disabled =
    $('clear').disabled =
      value
}
function fail(message) {
  status.textContent = message
  busy(false)
}
function saveText() {
  try {
    localStorage.setItem('mila.latest', transcript.value)
  } catch {
    status.textContent = 'Storage unavailable. Copy your text before closing.'
  }
}
try {
  transcript.value = localStorage.getItem('mila.latest') || ''
  $('note').hidden = !transcript.value
} catch {}
transcript.oninput = saveText
function clearNote() {
  lastAudio = null
  $('retry').hidden = true
  if (audio.src) URL.revokeObjectURL(audio.src)
  audio.removeAttribute('src')
  audio.hidden = $('save').hidden = $('note').hidden = true
  transcript.value = ''
  saveText()
}
audio.hidden = $('save').hidden = true
$('clear').onclick = clearNote
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(transcript.value)
    status.textContent = 'Copied.'
  } catch {
    transcript.select()
  }
}

function resetModel(message = '') {
  worker?.terminate()
  worker = null
  ready = false
  $('storageWarning').hidden = true
  load.hidden = false
  load.textContent =
    model.value === 'ivrit' ? 'Download ivrit.ai (~760 MB)' : 'Download model'
  $('cancel').hidden = true
  fail(message)
}

function start(automatic = false) {
  load.hidden = true
  $('cancel').textContent = 'Cancel loading'
  $('cancel').hidden = false
  busy(true)
  status.textContent = 'Preparing Whisper…'
  worker?.terminate()
  worker = new Worker('./worker.js', { type: 'module' })
  worker.onerror = () => {
    resetModel('Could not start Whisper. Try a smaller model or reload online.')
  }
  worker.onmessage = ({ data }) => {
    if (data.progress) return (status.textContent = data.progress)
    $('cancel').hidden = true
    if (data.missing)
      return resetModel(
        'Model files are no longer on this device. Download again on Wi-Fi.',
      )
    if (data.error && !ready)
      return resetModel(
        'Model load failed. Try a smaller model or reconnect. ' + data.error,
      )
    if (data.error) return fail('Processing failed. ' + data.error)
    if (data.ready) {
      ready = true
      load.hidden = true
      status.textContent = pendingFile
        ? 'Ready to transcribe'
        : 'Ready to record'
      $('storageWarning').hidden = data.cached
      try {
        if (data.cached) localStorage.setItem('mila.' + model.value, 'loaded')
        else localStorage.removeItem('mila.' + model.value)
        localStorage.setItem('mila.model.' + language.value, model.value)
      } catch {}
    } else {
      transcript.value = data.text
      status.textContent = data.text ? 'Transcript ready' : 'No speech detected'
      saveText()
    }
    busy(false)
  }
  worker.postMessage({ model: model.value, automatic })
}
load.onclick = () => start()
$('cancel').onclick = () =>
  resetModel('Cancelled. Select a model or reload it to continue.')
function selectModel() {
  resetModel()
  try {
    if (localStorage.getItem('mila.' + model.value)) start(true)
  } catch {}
}
model.onchange = selectModel
function configureLanguage() {
  const hebrew = language.value === 'hebrew'
  const ivrit = model.querySelector('[value="ivrit"]')
  ivrit.hidden = ivrit.disabled = $('hebrewTip').hidden = !hebrew
  let preferred = hebrew ? 'ivrit' : 'tiny'
  try {
    localStorage.setItem('mila.language', language.value)
    const previous = localStorage.getItem('mila.model.' + language.value)
    const legacy = localStorage.getItem('mila.model')
    const saved = previous || (hebrew ? null : legacy)
    if (
      [...model.options].some(
        (option) => !option.disabled && option.value === saved,
      )
    ) {
      preferred = saved
    } else if (hebrew && !navigator.onLine) {
      // Keep downloaded models usable without connectivity.
      preferred =
        ['ivrit', 'base', 'small', 'tiny'].find((id) =>
          localStorage.getItem('mila.' + id),
        ) || preferred
    }
  } catch {}
  const sameModel = ready && preferred === model.value
  model.value = preferred
  if (!sameModel) selectModel()
}
language.onchange = configureLanguage
try {
  if (localStorage.getItem('mila.language') === 'hebrew')
    language.value = 'hebrew'
} catch {}

function setFile(file) {
  pendingFile = file
  $('pending').hidden = !file
  $('filename').textContent = file
    ? file.name + ' · ' + (file.size / 1e6).toFixed(2) + ' MB'
    : ''
}

function stageFile(file) {
  if (
    !file.size ||
    !(
      file.type.startsWith('audio/') ||
      /\.(m4a|mp3|wav|ogg|opus|aac|flac|webm)$/i.test(file.name)
    )
  ) {
    return fail('Choose a nonempty audio file.')
  }
  setFile(file)
  busy(false)
  status.textContent = ready
    ? 'Ready to transcribe'
    : 'Download a model to transcribe this file.'
}
$('discard').onclick = () => {
  setFile(null)
  fail('')
}
$('transcribe').onclick = () => processAudio(pendingFile)

async function receiveShare(id) {
  const root = new URL('./', location.href)
  history.replaceState(null, '', root)
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid share')
  const inbox = await caches.open('mila-inbox-' + root.href)
  const key = new URL('incoming/' + id, root)
  const response = await inbox.match(key, { ignoreSearch: true })
  if (!response) throw new Error('Missing share')
  try {
    const blob = await response.blob()
    const name = decodeURIComponent(response.headers.get('X-Filename'))
    stageFile(new File([blob], name, { type: blob.type }))
  } finally {
    await inbox.delete(key, { ignoreSearch: true })
  }
}

const share = new URL(location.href).searchParams.get('share')
if (share) {
  busy(true)
  try {
    await receiveShare(share)
  } catch {
    $('help').hidden = false
    $('help').textContent =
      'Could not open the share. Save one recording to Files and tap Import audio.'
  }
}
configureLanguage()

async function processAudio(blob) {
  busy(true)
  status.textContent = 'Decoding audio…'
  try {
    const context = new OfflineAudioContext(1, 1, 16000)
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    const samples = new Float32Array(buffer.length)
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const input = buffer.getChannelData(channel)
      for (let i = 0; i < input.length; i++)
        samples[i] += input[i] / buffer.numberOfChannels
    }
    setFile(null)
    if (lastAudio !== blob) {
      clearNote()
      lastAudio = blob
      audio.src = $('save').href = URL.createObjectURL(blob)
      $('save').download =
        blob.name ||
        'Mila-' + Date.now() + (blob.type.includes('mp4') ? '.m4a' : '.webm')
      audio.hidden = $('save').hidden = $('note').hidden = false
    }
    $('cancel').textContent = 'Cancel transcription'
    $('cancel').hidden = false
    status.textContent =
      model.value === 'ivrit'
        ? 'Transcribing Hebrew locally. This can take several minutes. Keep Mila open.'
        : 'Transcribing on this device…'
    worker.postMessage({ samples, language: $('language').value }, [
      samples.buffer,
    ])
  } catch {
    fail('Cannot decode this recording. Try a shorter WAV or MP3 file.')
  }
}
$('retry').onclick = () => processAudio(lastAudio)
$('importAudio').onclick = () => $('file').click()
$('file').onchange = (event) => {
  const file = event.target.files[0]
  event.target.value = ''
  if (file) stageFile(file)
}

mic.onclick = async () => {
  if (recorder) {
    mic.disabled = true
    return recorder.stop()
  }
  busy(true)
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    recorder.onstop = () => {
      clearInterval(timer)
      stream.getTracks().forEach((track) => track.stop())
      const blob = new Blob(chunks, {
        type: recorder.mimeType || chunks[0]?.type,
      })
      recorder = null
      mic.classList.remove('active')
      mic.querySelector('b').textContent = 'Record'
      processAudio(blob)
    }
    recorder.start()
    mic.disabled = false
    mic.classList.add('active')
    mic.querySelector('b').textContent = 'Stop'
    status.textContent = 'Recording…'
    const started = Date.now()
    $('timer').textContent = '00:00'
    timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - started) / 1000)
      $('timer').textContent = [Math.floor(seconds / 60), seconds % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')
    }, 500)
  } catch {
    stream?.getTracks().forEach((track) => track.stop())
    recorder = null
    fail('Microphone unavailable. Check permissions or import audio.')
  }
}
