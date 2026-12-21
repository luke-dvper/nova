import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { explain } from './ai/providers.ts'
import { Cosmo } from './Cosmo.tsx'
import { PASS_VOTE, STAR_THRESHOLD } from './scoring.ts'
import { THEMES } from './theme.ts'
import type { ThemeId } from './theme.ts'
import type { Course, Settings, Stage } from './types.ts'

export const isLit = (stage: Stage) => (stage.best ?? 0) >= STAR_THRESHOLD
export const passed = (course: Course) => course.tests.some((t) => t.vote >= PASS_VOTE)
export const hasKey = (settings: Settings) => Object.values(settings.keys).some(Boolean)

export function Star({ lit, className = '' }: { lit?: boolean; className?: string }) {
  return (
    <svg className={`star ${lit ? 'lit' : ''} ${className}`} viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M0-11 2.4-2.4 11 0 2.4 2.4 0 11-2.4 2.4-11 0-2.4-2.4Z" />
    </svg>
  )
}

export function Top({ back, title, right }: { back: string; title: string; right?: ReactNode }) {
  return (
    <header className="top">
      <a className="icon-button" href={back} aria-label="Indietro">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5 8 12l7 7" />
        </svg>
      </a>
      <h1>{title}</h1>
      {right}
    </header>
  )
}

/** Stato di un'operazione lenta (chiamata AI): messaggio di attesa o errore. */
export function useTask() {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  async function run(label: string, work: () => Promise<void>) {
    setBusy(label)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy('')
    }
  }
  return { busy, error, run }
}

export function Status({ task }: { task: { busy: string; error: string } }) {
  return (
    <div role="status">
      {task.busy && (
        <div className="busy">
          <Cosmo mood="think" size={120} />
          <p>{task.busy}</p>
        </div>
      )}
      {task.error && <p className="notice bad">{task.error}</p>}
    </div>
  )
}

export function NeedKey() {
  return (
    <p className="notice">
      Per creare contenuti serve una chiave gratuita. <a href="#/impostazioni">Aggiungila nelle Impostazioni</a>.
    </p>
  )
}

export function SoundButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="icon-button" aria-pressed={on} aria-label={on ? 'Disattiva i suoni' : 'Attiva i suoni'} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" />
        <path d={on ? 'M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11' : 'm17 9.500 5 5m0-5-5 5'} />
      </svg>
    </button>
  )
}

export function ThemePicker({ value, onPick }: { value: ThemeId; onPick: (theme: ThemeId) => void }) {
  return (
    <div className="themes" role="radiogroup" aria-label="Tema">
      {THEMES.map((theme) => (
        <button key={theme.id} type="button" role="radio" aria-checked={value === theme.id} onClick={() => onPick(theme.id)}>
          {/* data-theme: ogni campione si colora con le variabili del proprio tema */}
          <span className="swatch" data-theme={theme.id}>
            <Star lit />
          </span>
          <span>
            <strong>{theme.name}</strong>
            <small>{theme.note}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

/** Piccola esplosione di stelle: parte una volta quando compare. */
/** "Come andava fatto": testo con eventuale codice tra ``` mostrato a parte. */
export function Ideal({ text }: { text: string }) {
  return (
    <div className="ideal">
      <h3>Come andava fatto</h3>
      {text.split('```').map((part, i) =>
        i % 2 ? <pre key={i}>{part.replace(/^[\w+-]*\n/, '').trim()}</pre> : part.trim() && <p key={i}>{part.trim()}</p>,
      )}
    </div>
  )
}

export function Burst() {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i key={i} style={{ '--a': `${i * 22.5}deg`, '--d': `${i % 2 ? 62 : 104}px`, '--t': `${(i % 4) * 40}ms` } as CSSProperties} />
      ))}
    </span>
  )
}

export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1100)
      setShown(t < 1 ? Math.round(value * (1 - (1 - t) ** 4) * 2) / 2 : value)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown.toLocaleString('it-IT')}</>
}

// posizione pseudo-casuale ma stabile: ogni percorso ha la sua costellazione
function seeded(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    return ((h >>> 0) % 1000) / 1000
  }
}

export function starPositions(seed: string, count: number) {
  const random = seeded(seed)
  return Array.from({ length: count }, (_, i) => ({ x: (i % 2 ? 62 : 22) + random() * 16, y: i }))
}

export function MiniSky({ course }: { course: Course }) {
  const points = starPositions(course.id + course.skill, course.stages.length)
  const y = (p: { y: number }) => 8 + (p.y * 84) / Math.max(1, points.length - 1)
  return (
    <svg className="mini-sky" viewBox="0 0 100 100" aria-hidden="true">
      <polyline pathLength={1} points={points.map((p) => `${p.x},${y(p)}`).join(' ')} />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={y(p)} r={isLit(course.stages[i]) ? 6 : 3.5} className={isLit(course.stages[i]) ? 'lit' : ''} />
      ))}
    </svg>
  )
}
