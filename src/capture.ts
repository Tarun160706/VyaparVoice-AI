import type { Language, Recognition } from './core'
export interface Diagnostics {
  phase: string
  event: string
  interim: string
  final: string
  error: string
  locale: Language
}
export type Capture = { start(): void; stop(): void; cancel(): void }
export const initial = (locale: Language): Diagnostics => ({
  locale,
  phase: 'Idle',
  event: '—',
  interim: '',
  final: '',
  error: '',
})
export interface Callbacks {
  update: (d: Diagnostics) => void
  complete: (text: string) => void
  fail: (code: string) => void
}
export function browserCapture(
  r: Recognition,
  locale: Language,
  cb: Callbacks
): Capture {
  const d = initial(locale)
  let done = false,
    finishing = false
  let quiet: ReturnType<typeof setTimeout>, limit: ReturnType<typeof setTimeout>
  function event(name: string, phase: string) {
    if (done) return
    Object.assign(d, { event: name, phase })
    cb.update({ ...d })
  }
  function close() {
    done = true
    clearTimeout(quiet)
    clearTimeout(limit)
    r.onstart =
      r.onspeechstart =
      r.onspeechend =
      r.onend =
      r.onerror =
      r.onresult =
      r.onnomatch =
        null
    try {
      r.abort()
    } catch {
      /* Instance already ended. */
    }
  }
  function finish(code = '', name = 'end') {
    if (done) return
    d.error =
      code ||
      (!d.final
        ? 'no-final-transcript'
        : d.interim
        ? 'incomplete-transcript'
        : '')
    event(name, d.error ? 'Stopped' : 'Completed')
    close()
    if (d.error) cb.fail(d.error)
    else cb.complete(d.final)
  }
  function wait(ms: number, callback: () => void) {
    clearTimeout(quiet)
    quiet = setTimeout(callback, ms)
  }
  function stop() {
    if (done || finishing) return
    finishing = true
    event('stop requested', 'Finalizing')
    wait(d.final ? 1000 : 5000, () => finish('', 'finalization timeout'))
    try {
      r.stop()
    } catch {
      finish('', 'stop')
    }
  }
  r.lang = locale
  r.continuous = false
  r.interimResults = true
  r.onstart = () => {
    if (!finishing) {
      event('start', 'Listening')
      wait(10000, () => finish('no-speech', 'silence timeout'))
    }
  }
  r.onspeechstart = () => {
    if (!finishing) {
      event('speechstart', 'Hearing speech')
      wait(14000, stop)
    }
  }
  r.onspeechend = () => {
    event('speechend', 'Finalizing')
    stop()
  }
  r.onresult = (e) => {
    if (done) return
    const results = Array.from(e.results)
    d.interim = results
      .filter((x) => !x.isFinal)
      .map((x) => x[0].transcript)
      .join(' ')
      .trim()
    d.final = results
      .filter((x) => x.isFinal)
      .map((x) => x[0].transcript)
      .join(' ')
      .trim()
    event('result', d.interim ? 'Hearing speech' : 'Finalizing')
    if (finishing && d.final && !d.interim)
      wait(1000, () => finish('', 'finalization timeout'))
    if (!finishing) {
      if (d.final && !d.interim) stop()
      else wait(6000, stop)
    }
  }
  r.onerror = (e) =>
    finish(
      d.final && finishing && e.error === 'aborted' ? '' : e.error,
      'error'
    )
  r.onnomatch = () => finish('no-match', 'nomatch')
  r.onend = () => finish()
  return {
    start() {
      event('start requested', 'Starting')
      wait(12000, () => finish('start-timeout', 'start timeout'))
      limit = setTimeout(stop, 30000)
      try {
        r.start()
      } catch (e) {
        finish(e instanceof Error ? e.name : 'start-failed', 'start failed')
      }
    },
    stop,
    cancel() {
      if (!done) {
        event('cancelled', 'Idle')
        close()
      }
    },
  }
}
export function audioCapture(locale: Language, cb: Callbacks): Capture {
  const d = initial(locale),
    abort = new AbortController()
  let active = true,
    stream: MediaStream | undefined,
    rec: MediaRecorder | undefined
  let timer: ReturnType<typeof setTimeout>
  function event(name: string, phase: string) {
    Object.assign(d, { event: name, phase })
    cb.update({ ...d })
  }
  function close() {
    active = false
    clearTimeout(timer)
    abort.abort()
    if (rec) {
      rec.ondataavailable = rec.onstop = rec.onerror = null
      if (rec.state !== 'inactive') rec.stop()
    }
    stream?.getTracks().forEach((t) => t.stop())
  }
  function fail(code: string) {
    if (active) {
      d.error = code
      event('audio error', 'Stopped')
      close()
      cb.fail(code)
    }
  }
  function stop() {
    if (!active) return
    if (rec?.state === 'recording') {
      rec.stop()
      clearTimeout(timer)
      timer = setTimeout(() => fail('recorder-stop-timeout'), 2500)
    } else fail('aborted')
  }
  async function start() {
    try {
      event('permission requested', 'Starting')
      timer = setTimeout(() => fail('start-timeout'), 12000)
      const source = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!active) {
        source.getTracks().forEach((t) => t.stop())
        return
      }
      stream = source
      const mime = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) =>
        MediaRecorder.isTypeSupported(t)
      )
      if (!mime) return fail('unsupported-recording-format')
      rec = new MediaRecorder(source, { mimeType: mime })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      rec.onerror = () => fail('recorder-error')
      rec.onstop = async () => {
        if (!active) return
        clearTimeout(timer)
        source.getTracks().forEach((t) => t.stop())
        const blob = new Blob(parts, { type: mime })
        if (!blob.size) return fail('empty-recording')
        event('uploading clip', 'Transcribing')
        timer = setTimeout(() => fail('transcription-timeout'), 16000)
        try {
          const res = await fetch('/api/transcribe?language=' + locale, {
            method: 'POST',
            body: blob,
            signal: abort.signal,
          })
          const data = await res.json()
          if (!active) return
          if (!res.ok) return fail(data.error || 'transcription-error')
          if (typeof data.text !== 'string' || !data.text.trim())
            return fail('no-final-transcript')
          d.final = data.text.trim()
          event('transcription received', 'Completed')
          close()
          cb.complete(d.final)
        } catch (e) {
          fail(e instanceof Error ? e.name : 'upload-error')
        }
      }
      rec.start()
      event('recording', 'Recording')
      clearTimeout(timer)
      timer = setTimeout(stop, 25000)
    } catch (e) {
      fail(e instanceof Error ? e.name : 'audio-capture')
    }
  }
  return {
    start,
    stop,
    cancel() {
      if (active) {
        event('cancelled', 'Idle')
        close()
      }
    },
  }
}
