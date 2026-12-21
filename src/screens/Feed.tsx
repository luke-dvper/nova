import { useEffect, useRef, useState } from 'react'
import type { StageProps } from '../App.tsx'
import { Cosmo } from '../Cosmo.tsx'
import { play } from '../sound.ts'
import { Star, Top } from '../ui.tsx'
import { speak, stopVoice, warm } from '../voice.ts'

const LABELS = { idea: 'Idea', esempio: 'Esempio', trucco: 'Trucco', errore: 'Errore da evitare' }

const readable = (card?: { title: string; body: string }) => (card ? `${card.title}. ${card.body}` : undefined)

export function Feed({ course, lesson, index, settings }: StageProps) {
  const [current, setCurrent] = useState(0)
  const [voice, setVoice] = useState(false)
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState('')
  const key = settings.voice === 'ai' ? settings.keys.gemini : undefined

  async function read(at: number) {
    const text = readable(lesson.feed[at])
    if (!text) return stopVoice()
    setLoading(true)
    const spoken = await speak(text, key)
    setLoading(false)
    setNote(spoken.note ?? '')
    warm(spoken.used === 'ai' ? key : undefined, readable(lesson.feed[at + 1]))
  }
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.i))
      },
      { root: scroller.current, threshold: 0.6 },
    )
    scroller.current!.querySelectorAll('[data-i]').forEach((el) => observer.observe(el))
    // schermo bloccato o app in secondo piano: la voce si ferma e il pulsante lo dice
    const onHide = () => {
      if (!document.hidden) return
      stopVoice()
      setVoice(false)
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onHide)
      stopVoice()
    }
  }, [])

  useEffect(() => {
    if (voice) read(current)
  }, [current]) // eslint-disable-line react-hooks/exhaustive-deps

  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else play('slide')
  }, [current])

  // da computer si scorre anche con le frecce
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
      if (!step) return
      e.preventDefault()
      scroller.current!.querySelector(`[data-i="${current + step}"]`)?.scrollIntoView({ behavior: 'smooth' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current])

  function toggleVoice() {
    // su iPhone l'audio si sblocca solo dentro un tocco: si parte da qui
    if (voice) {
      stopVoice()
      setNote('')
    } else read(current)
    setVoice(!voice)
  }

  return (
    <div className="feed-screen">
      <Top
        back={`#/c/${course.id}/${index}`}
        title="Feed"
        right={
          <button className="chip" aria-pressed={voice} onClick={toggleVoice}>
            {loading ? 'Carico…' : voice ? 'Voce attiva' : 'Ascolta'}
          </button>
        }
      />
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
      <div className="progress" aria-hidden="true">
        {Array.from({ length: lesson.feed.length + 1 }, (_, i) => (
          <i key={i} className={i <= current ? 'on' : ''} />
        ))}
      </div>
      <div className="feed" ref={scroller}>
        {lesson.feed.map((card, i) => (
          <article key={i} data-i={i} className={`slide ${card.kind} ${i === current ? 'active' : ''}`}>
            <span className="kind">
              <Star lit /> {LABELS[card.kind]}
            </span>
            <h2>{card.title}</h2>
            <p>{card.body}</p>
            {card.code && <pre>{card.code}</pre>}
          </article>
        ))}
        <article data-i={lesson.feed.length} className="slide end">
          <Cosmo mood="happy" size={170} />
          <h2>Feed finito</h2>
          <p>Ora mettiti alla prova: è così che resta in testa.</p>
          <a className="primary" href={`#/c/${course.id}/${index}/giochi`}>
            Gioca
          </a>
        </article>
      </div>
    </div>
  )
}
