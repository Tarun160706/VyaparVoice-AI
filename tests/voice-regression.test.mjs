import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { browserCapture, audioCapture } from '../src/capture.ts'
import { bestVoice, playback } from '../src/playback.ts'
const callbacks = () => ({ update: vi.fn(), complete: vi.fn(), fail: vi.fn() })
const engine = () => ({ start: vi.fn(), stop: vi.fn(), abort: vi.fn() })
const result = (text, isFinal) => ({
  results: [{ isFinal, 0: { transcript: text } }],
})
describe('mock browser recognition lifecycle', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  it('delivers one cumulative final, even with duplicate/stale events and a missing end', () => {
    const r = engine(),
      cb = callbacks(),
      session = browserCapture(r, 'ta-IN', cb)
    session.start()
    expect(r.lang).toBe('ta-IN')
    expect(r.continuous).toBe(false)
    expect(r.interimResults).toBe(true)
    r.onstart()
    r.onspeechstart()
    r.onresult(result('அரிசி', false))
    expect(cb.update.mock.lastCall[0].interim).toBe('அரிசி')
    expect(cb.complete).not.toHaveBeenCalled()
    const final = {
      results: [
        { isFinal: true, 0: { transcript: 'அரிசி' } },
        { isFinal: true, 0: { transcript: '500 ரூபாய்' } },
      ],
    }
    r.onresult(final)
    r.onresult(final)
    const late = r.onend
    r.onspeechend()
    vi.advanceTimersByTime(1600)
    late()
    expect(r.abort).toHaveBeenCalled()
    expect(cb.complete.mock.calls).toEqual([['அரிசி 500 ரூபாய்']])
  })
  it.each([
    'network',
    'language-not-supported',
    'not-allowed',
    'audio-capture',
    'service-not-allowed',
  ])('releases on %s without waiting for end', (code) => {
    const r = engine(),
      cb = callbacks()
    browserCapture(r, 'ta-IN', cb).start()
    r.onerror({ error: code })
    expect(cb.fail).toHaveBeenCalledWith(code)
    expect(r.onend).toBeNull()
    expect(cb.complete).not.toHaveBeenCalled()
  })
  it.each(['start', 'silence', 'nomatch', 'interim only', 'manual stop'])(
    'recovers from %s and never submits blank or interim speech',
    (event) => {
      const r = engine(),
        cb = callbacks(),
        s = browserCapture(r, 'en-IN', cb)
      s.start()
      if (event === 'silence') r.onstart()
      if (event === 'nomatch') r.onnomatch()
      if (event === 'interim only') {
        r.onresult(result('rice', false))
        r.onend()
      }
      if (event === 'manual stop') s.stop()
      vi.runAllTimers()
      expect(cb.fail).toHaveBeenCalledTimes(1)
      expect(cb.complete).not.toHaveBeenCalled()
    }
  )
  it('aborts previous locale and ignores late final callback before a fresh Tamil session', () => {
    const cb = callbacks(),
      r = engine(),
      first = browserCapture(r, 'en-IN', cb)
    first.start()
    const late = r.onresult
    first.cancel()
    const next = engine(),
      second = browserCapture(next, 'ta-IN', cb)
    second.start()
    late(result('wrong session', true))
    next.onresult(result('சரி', true))
    next.onend()
    expect(next.lang).toBe('ta-IN')
    expect(cb.complete.mock.calls).toEqual([['சரி']])
  })
  it('requires the trailing product segment to finalize', () => {
    const r = engine(),
      cb = callbacks()
    browserCapture(r, 'en-IN', cb).start()
    r.onresult({
      results: [
        { isFinal: true, 0: { transcript: 'record a sale of 500 rupees' } },
        { isFinal: false, 0: { transcript: 'for rice' } },
      ],
    })
    r.onend()
    expect(cb.complete).not.toHaveBeenCalled()
    expect(cb.fail).toHaveBeenCalledWith('incomplete-transcript')
  })
  it('releases capture when start throws', () => {
    const r = engine(),
      cb = callbacks()
    r.start = () => {
      throw new Error('busy')
    }
    browserCapture(r, 'en-IN', cb).start()
    expect(cb.fail).toHaveBeenCalledOnce()
  })
  it('cancels a pending audio permission request and releases tracks granted later', async () => {
    let grant
    const stop = vi.fn()
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () => new Promise((resolve) => (grant = resolve)),
      },
    })
    const cb = callbacks(),
      s = audioCapture('ta-IN', cb)
    const started = s.start()
    s.cancel()
    grant({ getTracks: () => [{ stop }] })
    await started
    expect(stop).toHaveBeenCalledOnce()
    expect(cb.complete).not.toHaveBeenCalled()
  })
  it('records and uploads the chosen locale; rendered text comes from transcription', async () => {
    let recorder
    class Recorder {
      static isTypeSupported(t) {
        return t === 'audio/webm'
      }
      constructor() {
        recorder = this
      }
      start() {
        this.state = 'recording'
      }
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['fixture bytes']) })
        void this.onstop?.()
      }
    }
    const stop = vi.fn()
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: async () => ({ getTracks: () => [{ stop }] }),
      },
    })
    vi.stubGlobal('MediaRecorder', Recorder)
    const request = vi.fn(async () => ({
      ok: true,
      json: async () => ({ text: 'mocked transcription' }),
    }))
    vi.stubGlobal('fetch', request)
    const cb = callbacks(),
      session = audioCapture('ta-IN', cb)
    await session.start()
    expect(recorder.state).toBe('recording')
    session.stop()
    await vi.advanceTimersByTimeAsync(1)
    expect(request.mock.calls[0][0]).toContain('language=ta-IN')
    expect(request.mock.calls[0][1].body.size).toBeGreaterThan(0)
    expect(cb.complete).toHaveBeenCalledWith('mocked transcription')
    expect(stop).toHaveBeenCalled()
  })
  it('selects matching locale and releases playback when the OS omits end', () => {
    expect(bestVoice([{ lang: 'en-US' }], 'ta-IN')).toBeUndefined()
    expect(
      bestVoice([{ lang: 'en-US' }, { lang: 'en_IN' }], 'en-IN').lang
    ).toBe('en_IN')
    const synth = { speak: vi.fn(), cancel: vi.fn() },
      cb = vi.fn(),
      u = { text: 'confirm?' }
    playback(synth, u, cb)
    const late = u.onend
    vi.runAllTimers()
    late()
    expect(synth.cancel).toHaveBeenCalledOnce()
    expect(cb).toHaveBeenCalledOnce()
  })
})
