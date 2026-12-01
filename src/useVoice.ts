import { useEffect, useReducer, useRef, useState } from 'react'
import { transition } from './machine'
import { api, type Entry, type Language, type Intent } from './core'
import {
  audioCapture,
  browserCapture,
  initial,
  type Capture,
  type Callbacks,
} from './capture'
import { bestVoice, playback } from './playback'
export function useVoice(language: Language, groq:boolean, cloudPlayback:boolean, onSaved: () => void) {
  const [state, setState] = useReducer(transition, 'IDLE'),
    [draft, renderDraft] = useState<Entry | null>(null)
  const currentDraft = useRef<Entry | null>(null)
  function setDraft(next: Entry | null) {
    currentDraft.current = next
    renderDraft(next)
  }
  const [message, setMessage] = useState(''),
    [transcript, setTranscript] = useState(''),
    [audioNote, setAudioNote] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const mic = useRef<Capture | null>(null),
    busy = useRef(false),
    audio = useRef(false)
  const supported = Boolean(
    window.SpeechRecognition || window.webkitSpeechRecognition
  )
  const [diagnostics, update] = useState(() => initial(language))
  const [choice, setSource] = useState<'browser' | 'groq' | null>(null)
  const source = choice ?? (groq && window.MediaRecorder && typeof navigator.mediaDevices?.getUserMedia==='function' ? 'groq':'browser')
  const [lastCapture,setLastCapture]=useState('No attempt')
  const [lastPlayback,setLastPlayback]=useState('No attempt')
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [extraction, setExtraction] = useState('—')
  const stopAudio = useRef<(() => void) | null>(null)
  const ta = language === 'ta-IN'
  useEffect(() => {
    const synth = window.speechSynthesis
    function refresh() {
      setVoices(synth?.getVoices() ?? [])
    }
    refresh()
    synth?.addEventListener('voiceschanged', refresh)
    return () => {
      synth?.removeEventListener('voiceschanged', refresh)
      mic.current?.cancel()
      mic.current = null
      stopAudio.current?.()
    }
  }, [])
  function say(text: string) {
    setMessage(text)
    setAudioNote('')
    if(ta&&cloudPlayback){
      setLastPlayback("Sarvam requested")
      const controller=new AbortController(), player=new Audio()
      let closed=false,url=''
      audio.current=true;setSpeaking(true)
      const finish=(fallback=false)=>{
        if(closed)return
        closed=true;clearTimeout(timer);controller.abort();player.onended=player.onerror=null;player.pause()
        if(url)URL.revokeObjectURL(url)
        audio.current=false;setSpeaking(false)
        if(fallback)sayLocal(text,"Sarvam request or playback failed. ")
      }
      const timer=setTimeout(()=>finish(true),45000)
      stopAudio.current=()=>finish()
      player.onended=()=>finish();player.onerror=()=>finish(true)
      void fetch('/api/tamil-speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:controller.signal}).then(async res=>{
        if(!res.ok)throw Error()
        const blob=await res.blob()
        if(closed)return
        url=URL.createObjectURL(blob);player.src=url;await player.play();if(!closed)setLastPlayback("Sarvam audio")
      }).catch(()=>finish(true))
      return
    }
    sayLocal(text)
  }
  function sayLocal(text:string, reason=""){
    setLastPlayback(reason+"Browser synthesis")
    const synth = window.speechSynthesis
    const voice = synth && bestVoice(synth.getVoices(), language)
    if (!voice) {
      setLastPlayback(reason+"Text only: no matching browser voice")
      setAudioNote(
        'No ' +
          language +
          ' playback voice available. Read the response and reply.'
      )
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language
    utterance.voice = voice
    audio.current = true
    setSpeaking(true)
    stopAudio.current = playback(synth, utterance, (note) => {
      audio.current = false
      setSpeaking(false)
      setAudioNote(note)
    })
  }
  async function processText(text: string) {
    if (busy.current || mic.current || audio.current) return
    if (!text.trim()) {
      setState('ERROR')
      setMessage('No words received. Try again.')
      return
    }
    const draft = currentDraft.current
    busy.current = true
    setTranscript(text)
    setState('PROCESSING')
    try {
      const r = await api<Intent>('intent', {
        text,
        language,
        draftId: draft?.id,
      })
      setExtraction(
        (r.engine ?? 'deterministic') +
          ' · ' +
          r.kind +
          (r.confidence !== undefined
            ? ' · ' + Math.round(100 * r.confidence) + '% confidence'
            : '') + (r.fallbackReason?' · '+r.fallbackReason:'')+(r.semanticReason?' · '+r.semanticReason:'')
      )
      if (r.kind === 'clarify') {
        setState('CLARIFICATION')
        say(r.message!)
        return
      }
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
        onSaved()
        say(ta ? 'பதிவு செய்யப்பட்டது.' : 'Transaction recorded successfully.')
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
  function interrupt() {
    const session = mic.current
    mic.current = null
    session?.cancel()
    stopAudio.current?.()
    if (session) {
      setState(
        !draft
          ? 'IDLE'
          : draft.amountPaise && draft.description
          ? 'AWAITING_CONFIRMATION'
          : 'CLARIFICATION'
      )
      setTranscript('')
      setMessage(
        draft
          ? 'Preview retained. Tap to speak your reply.'
          : 'Tap to start a new recording.'
      )
    }
  }
  function listen() {
    if (mic.current) {
      mic.current.stop()
      return
    }
    if (busy.current || audio.current) return
    if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
    const Constructor =
      window.SpeechRecognition || window.webkitSpeechRecognition
    if (source === 'browser' && !Constructor) {
      setState('ERROR')
      setMessage(
        'Browser recognition unavailable. Select Groq audio if configured or use text input.'
      )
      return
    }
    let session: Capture
    const cb: Callbacks = {
      update(d) {
        if (mic.current === session) {
          update(d)
          setTranscript([d.final, d.interim].filter(Boolean).join(' '))
        }
      },
      complete(text) {
        if (mic.current !== session) return
        mic.current = null
        void processText(text)
      },
      fail(code) {
        if (mic.current !== session) return
        mic.current = null

        setState('ERROR')
        const reasons: Record<string, string> = {
          'not-allowed': 'Allow the microphone in site settings.',
          NotAllowedError: 'Allow the microphone in site settings.',
          'service-not-allowed':
            'This browser blocked its recognition service.',
          'language-not-supported':
            'The browser provider rejected ' +
            language +
            '. Try another supporting browser or select Groq audio if configured.',
          'audio-capture': 'Check the microphone input device.',
          network:
            'Check the recognition service connection or select Groq audio if configured.',
          'no-speech': 'No speech detected. Tap and try again.',
          'no-match':
            'The provider could not match the speech. Try a shorter sentence.',
          'incomplete-transcript':
            'The provider ended with unfinished words. Repeat the whole entry.',
          'no-final-transcript':
            'The provider returned no final transcript. Try again or use another input.',
          'start-timeout':
            'The microphone did not start. Check permission and retry.',
        }
        setMessage(
          'Microphone · ' +
            code +
            '. ' +
            (reasons[code] ?? 'Retry or use text input.')+(source==='groq'&&supported?' Retry Groq or select browser recognition in diagnostics.':'')
        )
      },
    }
    try {
      setLastCapture(source==="groq"?"Groq recorder":"Browser recognition")
      session =
        source === 'groq'
          ? audioCapture(language, cb)
          : browserCapture(new Constructor!(), language, cb)
      mic.current = session
      setState('LISTENING')
      setTranscript('')
      setMessage(
        source === 'groq'
          ? 'Record your entry. Tap again to transcribe.'
          : ta
          ? 'பேசுங்கள்…'
          : 'Speak when the microphone starts.'
      )
      session.start()
    } catch (e) {
      mic.current = null
      setState('ERROR')
      setMessage(
        'Microphone initialization failed: ' +
          (e instanceof Error ? e.name : 'unknown')
      )
    }
  }
  function stopPlayback() {
    stopAudio.current?.()
  }
  return {
    state,
    draft,
    message,
    transcript,
    audioNote,
    speaking,
    supported,
    interrupt,
    diagnostics,
    source,
    setSource,choice,lastCapture,lastPlayback,
    voices,
    extraction,
    listen,
    processText,
    stopPlayback,
    locked: speaking || ['LISTENING', 'SAVING', 'PROCESSING'].includes(state),
  }
}
