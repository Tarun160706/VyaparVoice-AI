import type { Language } from './core'
export function bestVoice(voices: SpeechSynthesisVoice[], lang: Language) {
  const tag = (v: SpeechSynthesisVoice) =>
    v.lang.replaceAll('_', '-').toLowerCase()
  return (
    voices.find((v) => tag(v) === lang.toLowerCase()) ??
    voices.find((v) => tag(v).split('-')[0] === lang.slice(0, 2))
  )
}
export function playback(
  synth: SpeechSynthesis,
  utterance: SpeechSynthesisUtterance,
  release: (note: string) => void
) {
  let done = false
  function finish(note = '', cancel = false) {
    if (done) return
    done = true
    clearTimeout(timer)
    utterance.onend = utterance.onerror = null
    try {
      if (cancel) synth.cancel()
    } finally {
      release(note)
    }
  }
  const timer = setTimeout(
    () => finish('Playback timed out. You can reply now.', true),
    Math.min(45000, Math.max(7000, utterance.text.length * 170))
  )
  utterance.onend = () => finish()
  utterance.onerror = () =>
    finish('Playback interrupted. You can read the response and reply.')
  try {
    synth.speak(utterance)
  } catch {
    finish('Speech playback unavailable. Read the response below.')
  }
  return () => finish('', true)
}
