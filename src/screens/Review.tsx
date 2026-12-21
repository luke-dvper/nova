import { useState } from 'react'
import type { UpdateCourse } from '../App.tsx'
import { Cosmo } from '../Cosmo.tsx'
import { afterReview, dueItems } from '../review.ts'
import { play } from '../sound.ts'
import { award, dayKey, streak, useStats } from '../stats.ts'
import type { Course } from '../types.ts'
import { Top } from '../ui.tsx'

/** Ripasso del giorno: carte e domande di tutti i percorsi che è ora di rivedere. */
export function Review({ courses, update }: { courses: Course[]; update: UpdateCourse }) {
  const [today] = useState(() => dayKey())
  // la lista si calcola una volta: rispondere non deve far sparire le carte sotto i piedi
  const [deck] = useState(() => dueItems(courses, today))
  const [at, setAt] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [picked, setPicked] = useState<number>()
  const [good, setGood] = useState(0)
  const stats = useStats()
  const item = deck[at]

  function done(ok: boolean) {
    const text = item.kind === 'card' ? item.front : item.choice.q
    update(item.course, (c) => afterReview(c, item.stage, text, ok, today))
    if (ok) setGood((n) => n + 1)
    award(5)
    setFlipped(false)
    setPicked(undefined)
    setAt(at + 1)
  }

  if (!item) {
    return (
      <div className="page result">
        <Top back="#/" title="Ripasso" />
        <div className="trophy">
          <Cosmo mood="happy" size={140} />
        </div>
        <h2>{deck.length ? 'Ripasso finito' : 'Niente da ripassare'}</h2>
        <p className="lead">
          {deck.length
            ? `${good} giuste su ${deck.length}. Serie: ${streak(stats)} ${streak(stats) === 1 ? 'giorno' : 'giorni'} di fila.`
            : 'Le flashcard che studi e le domande che sbagli nei giochi tornano qui al momento giusto.'}
        </p>
        <a className="primary" href="#/">
          Torna alla base
        </a>
      </div>
    )
  }

  return (
    <div className="page game" data-quiet>
      <Top back="#/" title={`Ripasso ${at + 1} di ${deck.length}`} />
      <div className="progress" aria-hidden="true">
        {deck.map((_, i) => (
          <i key={i} className={i <= at ? 'on' : ''} />
        ))}
      </div>
      <p className="hint">{item.skill}</p>
      {item.kind === 'card' ? (
        <>
          <button
            className={`flashcard ${flipped ? 'open' : ''}`}
            onClick={() => {
              play('flip')
              setFlipped(!flipped)
            }}
          >
            <strong>{flipped ? item.back : item.front}</strong>
            <small>{flipped ? 'Risposta' : 'Tocca per girare'}</small>
          </button>
          {flipped && (
            <div className="pair-buttons">
              <button onClick={() => (play('tap'), done(false))}>Da rivedere</button>
              <button onClick={() => (play('right'), done(true))}>La so</button>
            </div>
          )}
        </>
      ) : (
        <>
          <h2 className="question">{item.choice.q}</h2>
          <div className="options">
            {item.choice.options.map((option, i) => (
              <button
                key={option}
                disabled={picked !== undefined}
                className={picked === undefined ? '' : i === item.choice.answer ? 'good' : i === picked ? 'bad' : ''}
                onClick={() => {
                  setPicked(i)
                  play(i === item.choice.answer ? 'right' : 'wrong')
                }}
              >
                {option}
              </button>
            ))}
          </div>
          {picked !== undefined && (
            <>
              <p className="hint">{item.choice.why}</p>
              <button className="primary" onClick={() => done(picked === item.choice.answer)}>
                Avanti
              </button>
            </>
          )}
        </>
      )}
    </div>
  )
}
