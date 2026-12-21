// Dettatura vocale (riconoscimento del parlato del browser) per i campi in cui si scrive.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
}

const recognizer = (): (new () => Recognition) | undefined =>
  (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition

const FALLBACK = 'Se non parte, usa il microfono della tastiera.'

/** Avvolge un campo di testo e vi aggiunge il pulsante microfono: quello che dici si scrive nel campo. */
export function VoiceField({
  value,
  onText,
  max,
  line = false,
  children,
}: {
  value: string
  onText: (text: string) => void
  max?: number
  line?: boolean // campo a una riga: il microfono sta al centro, non in basso
  children: ReactNode
}) {
  const [on, setOn] = useState(false)
  const [note, setNote] = useState('')
  const rec = useRef<Recognition>(undefined)

  // uscendo dalla schermata il microfono si spegne
  useEffect(() => () => rec.current?.abort(), [])

  function toggle() {
    if (on) {
      rec.current?.stop()
      return
    }
    const Speech = recognizer()
    if (!Speech) {
      setNote(`Qui la dettatura non è disponibile. ${FALLBACK}`)
      return
    }
    const base = value.trim()
    const r = new Speech()
    r.lang = 'it-IT'
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let spoken = ''
      for (let i = 0; i < e.results.length; i++) spoken += e.results[i][0].transcript
      const text = [base, spoken.trim()].filter(Boolean).join(' ')
      onText(max ? text.slice(0, max) : text)
    }
    r.onerror = (e) =>
      setNote(
        e.error === 'no-speech' || e.error === 'aborted'
          ? ''
          : e.error === 'not-allowed' || e.error === 'service-not-allowed'
            ? `Microfono non consentito. ${FALLBACK}`
            : `Non riesco ad ascoltare. ${FALLBACK}`,
      )
    r.onend = () => setOn(false)
    rec.current = r
    setNote('')
    try {
      r.start()
      setOn(true)
    } catch {
      setNote(`Non riesco ad ascoltare. ${FALLBACK}`)
    }
  }

  return (
    <div className={`voice-field ${line ? 'line' : ''}`}>
      {children}
      <button
        type="button"
        className={`icon-button mic ${on ? 'listening' : ''}`}
        aria-pressed={on}
        aria-label={on ? 'Smetti di dettare' : 'Detta con la voce'}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21" />
        </svg>
      </button>
      {on && <small className="voice-note">Ti ascolto…</small>}
      {note && (
        <small className="voice-note" role="status">
          {note}
        </small>
      )}
    </div>
  )
}
