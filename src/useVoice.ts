import { useEffect, useReducer, useRef, useState } from 'react'
import { transition } from './machine'
import {
  api,
  type Entry,
  type Language,
  type Intent,
  type Recognition,
} from './core'
export function useVoice(language: Language, onSaved: () => void) {
  const [state, setState] = useReducer(transition, 'IDLE'),
    [draft, setDraft] = useState<Entry | null>(null)
  const [message, setMessage] = useState(''),
    [transcript, setTranscript] = useState(''),
    [audioNote, setAudioNote] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const mic = useRef<Recognition | null>(null),
    busy = useRef(false),
    audio = useRef(false)
  const supported = Boolean(
    window.SpeechRecognition || window.webkitSpeechRecognition
  )
  const ta = language === 'ta-IN'
  useEffect(
    () => () => {
      mic.current?.abort()
      window.speechSynthesis?.cancel()
    },
    []
  )
  function say(text: string) {
    setMessage(text)
    setAudioNote('')
    const synth = window.speechSynthesis
    if (!synth) {
      setAudioNote('Speech playback unavailable. Read the response below.')
      return
    }
    const voices = synth.getVoices(),
      voice =
        voices.find((v) => v.lang.toLowerCase() === language.toLowerCase()) ??
        voices.find((v) => v.lang.startsWith(language.slice(0, 2)))
    if (voices.length && !voice) {
      setAudioNote(
        'No matching speech voice installed. Read the response below.'
      )
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language
    if (voice) utterance.voice = voice
    audio.current = true
    setSpeaking(true)
    const finish = () => {
      audio.current = false
      setSpeaking(false)
    }
    utterance.onend = finish
    utterance.onerror = () => {
      finish()
      setAudioNote('Voice playback interrupted. Read the response below.')
    }
    synth.speak(utterance)
  }
  async function processText(text: string) {
    if (busy.current || mic.current || audio.current) return
    if (!text.trim()) {
      setState('ERROR')
      setMessage('No words received. Try again.')
      return
    }
    busy.current = true
    setTranscript(text)
    setState('PROCESSING')
    try {
      const r = await api<Intent>('intent', {
        text,
        language,
        draftId: draft?.id,
      })
      if (r.kind === 'draft' && r.draft) {
        setDraft(r.draft)
        setState(r.complete ? 'AWAITING_CONFIRMATION' : 'CLARIFICATION')
        say(r.message!)
      } else if (r.kind === 'confirm' && draft) {
        if (!draft.amountPaise || !draft.description || draft.quantity === 0) {
          setState('CLARIFICATION')
          say(
            ta
              ? 'விவரங்களை நிரப்பவும்.'
              : 'Please complete the missing details first.'
          )
          return
        }
        setState('SAVING')
        await api('transactions', { draftId: draft.id, confirmed: true })
        setDraft(null)
        setState('SUCCESS')
        say(ta ? 'பதிவு செய்யப்பட்டது.' : 'Transaction recorded successfully.')
        onSaved()
      } else if (r.kind === 'cancel') {
        setDraft(null)
        setState('IDLE')
        say(ta ? 'ரத்து செய்யப்பட்டது.' : 'Cancelled. No entry saved.')
      } else if (r.kind === 'query') {
        setState(
          draft
            ? draft.amountPaise && draft.description
              ? 'AWAITING_CONFIRMATION'
              : 'CLARIFICATION'
            : 'SUCCESS'
        )
        say(r.message!)
      } else {
        setState(draft ? 'CLARIFICATION' : 'ERROR')
        say(
          ta
            ? 'மீண்டும் சொல்லுங்கள்.'
            : 'Please repeat the entry, including the item and total amount.'
        )
      }
    } catch (e) {
      if ((e as { status?: number }).status === 410) setDraft(null)
      setState('ERROR')
      setMessage(
        e instanceof Error
          ? e.message
          : 'Could not reach the ledger. Try again.'
      )
    } finally {
      busy.current = false
    }
  }
  function listen() {
    if (mic.current) {
      mic.current.abort()
      return
    }
    if (busy.current || audio.current || window.speechSynthesis?.speaking)
      return
    const Constructor =
      window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Constructor) {
      setState('ERROR')
      setMessage(
        'Speech recognition is unavailable here. Try Chrome or use text input below.'
      )
      return
    }
    const r = new Constructor()
    mic.current = r
    r.lang = language
    r.continuous = false
    r.interimResults = true
    let final = '',
      failed = false
    setState('LISTENING')
    setTranscript('')
    setMessage(ta ? 'பேசுங்கள்…' : 'Listening… speak now.')
    r.onresult = (e) => {
      const parts = Array.from(e.results)
      setTranscript(parts.map((p) => p[0].transcript).join(' '))
      final = parts
        .filter((p) => p.isFinal)
        .map((p) => p[0].transcript)
        .join(' ')
    }
    r.onerror = (e) => {
      failed = true
      const errors: Record<string, string> = {
        'not-allowed':
          'Microphone permission denied. Allow microphone access in site settings.',
        'service-not-allowed':
          'Speech recognition service blocked by this browser.',
        network:
          'Speech service could not connect. Check internet access and try again.',
        'audio-capture': 'No microphone available. Check your input device.',
        'no-speech': 'No speech detected. Tap and try again.',
        aborted: 'Listening stopped. No entry saved.',
      }
      setState(e.error === 'aborted' ? 'IDLE' : 'ERROR')
      setMessage(
        errors[e.error] ||
          'Speech recognition failed. Try again or use text input.'
      )
    }
    r.onend = () => {
      mic.current = null
      if (!failed) void processText(final)
    }
    try {
      r.start()
    } catch {
      mic.current = null
      setState('ERROR')
      setMessage(
        'Could not start the microphone. Check permissions and try again.'
      )
    }
  }
  function stopPlayback() {
    window.speechSynthesis?.cancel()
    audio.current = false
    setSpeaking(false)
  }
  return {
    state,
    draft,
    message,
    transcript,
    audioNote,
    speaking,
    supported,
    listen,
    processText,
    stopPlayback,
    locked: speaking || ['LISTENING', 'SAVING', 'PROCESSING'].includes(state),
  }
}
