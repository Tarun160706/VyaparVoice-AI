import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  api,
  cash,
  today,
  type Entry,
  type Summary,
  type Language,
} from './core'
import { useVoice } from './useVoice'
import { Icon, Shop } from './Art'
import './style.css'

function App() {
  const [language, lang] = useState<Language>('en-IN'),
    [text, setText] = useState(''),
    [date, setDate] = useState(today),
    [revision, refresh] = useState(0)
  const [data, setData] = useState<{ summary: Summary; rows: Entry[] } | null>(
      null
    ),
    [error, setError] = useState(''),
    [provider, setProvider] = useState('Connecting')
  const [cloudPlayback,setCloudPlayback]=useState(false)
  const [attempts,setAttempts]=useState<Record<string,{status:number|null,outcome:string,at:string}>>({})
  const [panel,setPanel]=useState(false)
  useEffect(()=>{
    let active=true
    async function load(){
      try{
        const p=await api<{groq:string,tamilPlayback:boolean,attempts:typeof attempts}>('providers')
        if(active){setAttempts(p.attempts??{});setCloudPlayback(p.tamilPlayback);setProvider(p.groq==='configured'?'Groq configured':'Key-free mode')}
      }catch{if(active)setProvider('API unavailable')}
    }
    void load()
    const timer=panel?setInterval(load,2500):undefined
    return ()=>{active=false;clearInterval(timer)}
  },[panel])
  const voice = useVoice(language, provider==='Groq configured', cloudPlayback, () => {
    setDate(today())
    refresh((n) => n + 1)
  })
  useEffect(() => {
    let active = true
    setError('')
    setData(null)
    Promise.all([
      api<Summary>('summary?date=' + date),
      api<Entry[]>('transactions?date=' + date),

    ])
      .then(([summary, rows]) => {
        if (active) {
          setData({ summary, rows })

        }
      })
      .catch(() => {
        if (active) {
          setError('Ledger unavailable.')

        }
      })
    return () => {
      active = false
    }
  }, [date, revision])
  const ta = language === 'ta-IN',
    pending = voice.draft,
    day = date === today() ? 'Today' : 'Selected day'
  const dateLabel = new Date(date + 'T12:00:00+05:30').toLocaleDateString(
    'en-IN',
    { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }
  )
  const stateLabel: Record<typeof voice.state, string> = {
    IDLE: 'Ready to listen',
    LISTENING: 'Listening',
    PROCESSING: 'Reading entry',
    CLARIFICATION: 'Details needed',
    AWAITING_CONFIRMATION: 'Awaiting confirmation',
    SAVING: 'Saving entry',
    SUCCESS: 'Complete',
    ERROR: 'Needs attention',
  }
  const summary = data?.summary
  return (
    <>
      <header>
        <div className="top wrap">
          <a className="brand" href="#overview">
            <span className="mark">
              <Icon name="wave" size={25} />
            </span>
            VyaparVoice <small>AI</small>
          </a>
          <nav aria-label="Workspace">
            <a href="#overview">
              <Icon name="grid" size={16} />
              Overview
            </a>
            <a href="#ledger">
              <Icon name="book" size={16} />
              Ledger
            </a>
          </nav>
          <label className="language">
            <Icon name="globe" size={17} />
            <select
              aria-label="Speech language"
              disabled={['PROCESSING', 'SAVING'].includes(voice.state)}
              value={language}
              onChange={(e) => {
                voice.interrupt()
                lang(e.target.value as Language)
              }}
            >
              <option value="en-IN">English (India)</option>
              <option value="ta-IN">தமிழ் · Tamil</option>
            </select>
          </label>
        </div>
      </header>
      <main id="overview" className="wrap">
        <div className="mast">
          <div>
            <p className="eyebrow">
              <span className="dash" /> MERCHANT WORKSPACE
            </p>
            <h1>
              Business overview<span>.</span>
            </h1>
            <p className="subtitle">
              Your voice. Your business. Your language.
            </p>
          </div>
          <div className="day">
            <strong>{dateLabel}</strong>
            <span>India Standard Time</span>
          </div>
        </div>
        <section lang={ta?'ta':'en'} className="hero" aria-label="Voice bookkeeper">
          <div className="hero-label">
            <Icon name="wave" size={17} /> VOICE BOOKKEEPER
          </div>
          <h2>
            {ta ? 'உங்கள் பதிவைச் சொல்லுங்கள்' : 'Speak your next entry.'}
          </h2>
          <p>
            {ta
              ? 'விற்பனை, செலவு அல்லது இன்றைய கணக்கை கேளுங்கள்.'
              : 'Record a sale, log an expense or ask about your day.'}
          </p>
          <div className="hero-actions">
            <button
              className={'mic ' + (voice.state === 'LISTENING' ? 'pulse' : '')}
              onClick={voice.listen}
              disabled={
                provider==='Connecting' || voice.speaking || ['PROCESSING', 'SAVING'].includes(voice.state)
              }
            >
              <Icon name="mic" />
              {voice.state === 'LISTENING'
                ? 'Stop listening'
                : pending
                ? 'Speak your reply'
                : ta
                ? 'பேசத் தொடங்கு'
                : 'Tap to speak'}
            </button>
            <span className="voice-status" role="status">
              <i />
              {voice.speaking
                ? 'Speaking'
                : voice.state === 'LISTENING'
                ? voice.diagnostics.phase
                : stateLabel[voice.state]}
            </span>
          </div>
          <Shop />
        </section>
        <section className="interaction" aria-label="Conversation">
          <p className="hint">
            {voice.source==='groq'&&<span>Groq microphone audio · </span>}<b>Try saying</b> “
            {ta
              ? 'இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.'
              : 'I sold 5 kilograms of rice for 500 rupees.'}
            ”
          </p>
          {!voice.supported && voice.source === 'browser' && (
            <p className="notice">
              This browser does not offer speech recognition. Open in Chrome or
              use text input.
            </p>
          )}
          {voice.transcript && (
            <p>
              <b>Transcript</b> · {voice.transcript}
            </p>
          )}
          {pending && (
            <div className="preview">
              <b>Transaction preview · {pending.type}</b>
              <span>
                {[
                  pending.quantity,
                  pending.unit,
                  pending.description || 'Item needed',
                ]
                  .filter((x) => x != null)
                  .join(' ')}{' '}
                ·{' '}
                {pending.amountPaise
                  ? cash(pending.amountPaise)
                  : 'Amount needed'}
              </span>
              <small>
                {new Date(pending.createdAt).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                })}{' '}
                IST · {pending.language}
              </small>
            </div>
          )}
          <div aria-live="polite">
            {voice.message && <p className="response">{voice.message}</p>}
            {voice.audioNote && <p>{voice.audioNote}</p>}
          </div>
          {voice.speaking && (
            <button className="smallbtn" onClick={voice.stopPlayback}>
              Stop playback
            </button>
          )}
          {pending && (
            <div className="confirm">
              <span>Speak a correction, confirm or cancel.</span>
              <button
                className="smallbtn"
                disabled={
                  voice.locked || !pending.amountPaise || !pending.description
                }
                onClick={() => void voice.processText(ta ? 'சரி' : 'confirm')}
              >
                Confirm
              </button>
              <button
                className="smallbtn"
                disabled={voice.locked}
                onClick={() => void voice.processText('cancel')}
              >
                Cancel
              </button>
            </div>
          )}
          <details onToggle={e=>setPanel(e.currentTarget.open)}>
            <summary>
              <Icon name="mic" size={16} />
              Microphone diagnostics
            </summary>
            <label>
              Recognition provider{' '}
              <select
                aria-label="Recognition provider"
                value={voice.source}
                disabled={['PROCESSING', 'SAVING'].includes(voice.state)}
                onChange={(e) => {
                  voice.interrupt()
                  voice.setSource(e.target.value as 'browser' | 'groq')
                }}
              >
                <option value="browser">Browser speech recognition</option>
                <option
                  value="groq"
                  disabled={
                    provider !== 'Groq configured' ||
                    !window.MediaRecorder ||
                    !navigator.mediaDevices?.getUserMedia
                  }
                >
                  Groq audio · sends microphone clip
                </option>
              </select>
            </label>
            <dl className="diagnostics">
              {Object.entries({
                'Browser recognition': voice.supported
                  ? 'API present; language support depends on provider'
                  : 'Unavailable',
                'Selected language': language,
                'Last session language':
                  voice.diagnostics.event === '—'
                    ? '—'
                    : voice.diagnostics.locale,
                'Recognition state': voice.diagnostics.phase,
                'Last event': voice.diagnostics.event,
                'Interim transcript': voice.diagnostics.interim,
                'Final transcript': voice.diagnostics.final,
                'Recognition error': voice.diagnostics.error,
                'Backend provider': provider,
                'Selection':voice.choice?'Manual':provider==='Groq configured'&&voice.source==='browser'?'Automatic · microphone recording API unavailable':'Automatic',
                'Last capture attempt':voice.lastCapture,
                'Last playback':voice.lastPlayback,
                ...Object.fromEntries(['Groq transcription','Groq LLM','Sarvam TTS'].map(name=>{
                  const a=attempts[name]
                  return [name,a?(a.status===null?'No HTTP response':'HTTP '+a.status)+' · '+a.outcome+' · '+new Date(a.at).toLocaleTimeString():'No upstream attempt since restart']
                })),
                'Last intent': voice.extraction,
                'Playback voices':
                  voice.voices
                    .map((v) => v.name + ' (' + v.lang + ')')
                    .join(', ') || 'None reported',
              }).map(([label, value]) => (
                <React.Fragment key={label}>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </React.Fragment>
              ))}
            </dl>
          </details>
          <details>
            <summary>
              <Icon name="keyboard" size={16} />
              Text input <small>· testing & accessibility</small>
            </summary>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (text.trim()) {
                  void voice.processText(text)
                  setText('')
                }
              }}
            >
              <input
                aria-label="Type an entry or reply"
                placeholder="Type an entry or reply"
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button
                className="smallbtn"
                disabled={voice.locked || !text.trim()}
              >
                Submit text
              </button>
            </form>
          </details>
        </section>
        <div className="section-title">
          <h2>Daily snapshot</h2>
          <input
            aria-label="Filter business date"
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value)
            }}
          />
        </div>
        {error && (
          <p role="alert">
            {error} <button onClick={() => refresh((n) => n + 1)}>Retry</button>
          </p>
        )}
        <div className="metrics">
          {(
            [
              ['sales', 'Total sales', 'sale'],
              ['expenses', 'Total expenses', 'expense'],
              ['net', 'Net cash flow', 'net'],
              ['count', 'Transactions', 'book'],
            ] as const
          ).map(([k, label, icon]) => (
            <article className={'metric ' + k} key={k}>
              <div>
                <span className="tile-icon">
                  <Icon name={icon} />
                </span>
                <span>{label}</span>
              </div>
              <strong>
                {summary
                  ? k === 'count'
                    ? summary.count
                    : cash(summary[k])
                  : '—'}
              </strong>
            </article>
          ))}
        </div>
        <div className="lower">
          <section className="panel" id="ledger">
            <div className="panel-head">
              <h2>Recent transactions</h2>
              <span>{day}</span>
            </div>
            {data?.rows.length ? (
              <ul>
                {data.rows.map((row) => (
                  <li key={row.id}>
                    <span className={'tile-icon ' + row.type}>
                      <Icon name={row.type === 'SALE' ? 'sale' : 'expense'} />
                    </span>
                    <div>
                      <b>{row.description}</b>
                      <small>
                        {row.type === 'SALE' ? 'Sale' : 'Expense'} ·{' '}
                        {new Date(row.createdAt).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </small>
                    </div>
                    <strong>
                      {row.type === 'SALE' ? '+' : '−'}
                      {cash(row.amountPaise!)}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">
                <Icon name="book" size={30} />
                <b>
                  {data ? 'No entries for this day' : 'Awaiting ledger data'}
                </b>
                {data && <span>Confirmed transactions appear here.</span>}
              </div>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Cash flow</h2>
              <span>INR</span>
            </div>
            <div className="bars">
              {(['sales', 'expenses'] as const).map((k) => (
                <div key={k}>
                  <label>
                    {k === 'sales' ? 'Sales' : 'Expenses'}
                    <b>{summary ? cash(summary[k]) : '—'}</b>
                  </label>
                  <div className="track">
                    <i
                      className={k}
                      style={{
                        width: summary
                          ? (100 * summary[k]) /
                              Math.max(1, summary.sales, summary.expenses) +
                            '%'
                          : '0%',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="caption">Net cash flow = sales − recorded expenses</p>
          </section>
        </div>
        <footer>
          <span>
            <Icon name="store" size={15} /> VyaparVoice AI
          </span>
          <span>API · {provider}</span>
        </footer>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
