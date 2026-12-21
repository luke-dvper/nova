import { useEffect, useState } from 'react'
import type { PointerEvent } from 'react'
import type { StageProps } from '../App.tsx'
import { Cosmo } from '../Cosmo.tsx'
import { pickRounds, questionKey } from '../rounds.ts'
import { shuffle, shuffleChoice, STAR_THRESHOLD } from '../scoring.ts'
import { afterGame } from '../review.ts'
import { play } from '../sound.ts'
import { award, dayKey } from '../stats.ts'
import type { Choice, Fill, Lesson, Order, Pair, TrueFalse } from '../types.ts'
import { Burst, Star, Top } from '../ui.tsx'

type Round =
  | { kind: 'quiz'; data: Choice }
  | { kind: 'tf'; data: TrueFalse }
  | { kind: 'pairs'; data: Pair[] }
  | { kind: 'order'; data: Order }
  | { kind: 'fill'; data: Fill }

type Answer = (right: boolean, why: string) => void

const textOf = (round: Round) =>
  round.kind === 'quiz' ? round.data.q
  : round.kind === 'tf' ? round.data.s
  : round.kind === 'fill' ? round.data.sentence
  : round.kind === 'order' ? round.data.prompt
  : `abbina ${round.data.map((p) => p.a).join(' ')}`

function buildRounds(lesson: Lesson, seen: Record<string, number>, size: number): Round[] {
  const pool: Round[] = [
    ...lesson.quiz.map((q): Round => ({ kind: 'quiz', data: shuffleChoice(q) })),
    ...lesson.truefalse.map((data): Round => ({ kind: 'tf', data })),
    ...lesson.order.map((data): Round => ({ kind: 'order', data })),
    ...lesson.fill.map((data): Round => ({ kind: 'fill', data })),
    ...(lesson.pairs.length >= 3 ? [{ kind: 'pairs', data: shuffle(lesson.pairs).slice(0, 5) } as Round] : []),
  ]
  return pickRounds(pool, textOf, seen, size)
}

export function Games({ course, lesson, index, update }: StageProps) {
  const size = course.depth === 'approfondito' ? 12 : 7
  const [rounds, setRounds] = useState(() => buildRounds(lesson, course.stages[index].seen ?? {}, size))
  const [at, setAt] = useState(0)
  const [right, setRight] = useState(0)
  const [feedback, setFeedback] = useState<{ right: boolean; why: string }>()
  const back = `#/c/${course.id}/${index}`

  // da computer: 1-4 per le opzioni, V e F per vero o falso
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const buttons = [...document.querySelectorAll<HTMLButtonElement>('.game .options button, .game .keys button')]
      const n = Number(e.key)
      const target = n
        ? buttons[n - 1]
        : buttons.find((b) => b.dataset.key === e.key.toLowerCase())
      target?.click()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const answer: Answer = (ok, why) => {
    if (feedback) return
    setFeedback({ right: ok, why })
    if (ok) setRight((n) => n + 1)
    play(ok ? 'right' : 'wrong')
    // si ricorda che è uscita, così la prossima partita ne propone altre
    const round = rounds[at]
    const key = questionKey(textOf(round))
    if (ok) award(10)
    // quiz e vero/falso sbagliati entrano nel ripasso di oggi
    const today = dayKey()
    update(course.id, (c0) => {
      const c = round.kind === 'quiz' || round.kind === 'tf' ? afterGame(c0, index, textOf(round), ok, today) : c0
      return {
      ...c,
      stages: c.stages.map((s, i) => (i === index ? { ...s, seen: { ...s.seen, [key]: (s.seen?.[key] ?? 0) + 1 } } : s)),
    }})
  }

  function next() {
    setFeedback(undefined)
    setAt(at + 1)
    if (at + 1 === rounds.length) {
      const score = right / rounds.length
      if (score >= STAR_THRESHOLD) {
        play('win')
        // i punti della stella si prendono una volta sola
        if ((course.stages[index].best ?? 0) < STAR_THRESHOLD) award(40)
      }
      update(course.id, (c) => ({
        ...c,
        stages: c.stages.map((s, i) => (i === index ? { ...s, best: Math.max(score, s.best ?? 0) } : s)),
      }))
    }
  }

  function restart() {
    setRounds(buildRounds(lesson, course.stages[index].seen ?? {}, size))
    setAt(0)
    setRight(0)
  }

  if (at >= rounds.length) {
    const won = right / rounds.length >= STAR_THRESHOLD
    return (
      <div className="page result">
        <Top back={back} title="Risultato" />
        <div className="trophy">
          <Star lit={won} className={won ? 'huge ignite' : 'huge'} />
          {won && <Burst />}
          <Cosmo mood={won ? 'happy' : 'sad'} size={140} />
        </div>
        <h2>{won ? 'Stella accesa' : 'Ci sei quasi'}</h2>
        <p className="lead">
          {right} risposte giuste su {rounds.length}.
        </p>
        <a className="primary" href={`#/c/${course.id}`}>
          Torna alla costellazione
        </a>
        <button className="secondary" onClick={restart}>
          Gioca di nuovo
        </button>
      </div>
    )
  }

  const round = rounds[at]
  return (
    <div className="page game" data-quiet>
      <Top back={back} title={`Gioco ${at + 1} di ${rounds.length}`} />
      <div className="progress" aria-hidden="true">
        {rounds.map((_, i) => (
          <i key={i} className={i <= at ? 'on' : ''} />
        ))}
      </div>
      <div key={at}>
        {round.kind === 'quiz' && <Quiz data={round.data} done={!!feedback} answer={answer} />}
        {round.kind === 'tf' && <Swipe data={round.data} answer={answer} />}
        {round.kind === 'pairs' && <Pairs data={round.data} answer={answer} />}
        {round.kind === 'order' && <Sort data={round.data} done={!!feedback} answer={answer} />}
        {round.kind === 'fill' && <Blank data={round.data} done={!!feedback} answer={answer} />}
      </div>
      {feedback && (
        <div className={`feedback ${feedback.right ? 'good' : 'bad'}`} role="status">
          <div className="verdict">
            <Cosmo mood={feedback.right ? 'happy' : 'sad'} size={64} />
            {feedback.right && <Burst />}
            <strong>{feedback.right ? 'Giusto' : 'Non proprio'}</strong>
          </div>
          <p>{feedback.why}</p>
          <button className="primary" onClick={next} autoFocus>
            Avanti
          </button>
        </div>
      )}
    </div>
  )
}

function Quiz({ data, done, answer }: { data: Choice; done: boolean; answer: Answer }) {
  const [picked, setPicked] = useState<number>()
  return (
    <>
      <h2>{data.q}</h2>
      <div className="options">
        {data.options.map((option, i) => (
          <button
            key={i}
            disabled={done}
            className={done && i === data.answer ? 'good' : done && i === picked ? 'bad' : ''}
            onClick={() => {
              setPicked(i)
              answer(i === data.answer, data.why)
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  )
}

function Swipe({ data, answer }: { data: TrueFalse; answer: Answer }) {
  const [start, setStart] = useState<number>()
  const [dx, setDx] = useState(0)
  const say = (value: boolean) => answer(value === data.answer, data.why)

  function release() {
    if (Math.abs(dx) > 80) say(dx > 0)
    setStart(undefined)
    setDx(0)
  }

  return (
    <>
      <p className="hint">Trascina a destra se è vero, a sinistra se è falso</p>
      <div
        className="swipe"
        style={{ transform: `translateX(${dx}px) rotate(${dx / 24}deg)` }}
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setStart(e.clientX)
        }}
        onPointerMove={(e) => start !== undefined && setDx(e.clientX - start)}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <h2>{data.s}</h2>
        <span aria-hidden="true">{dx > 40 ? 'Vero' : dx < -40 ? 'Falso' : ''}</span>
      </div>
      <div className="pair-buttons keys">
        <button data-key="f" onClick={() => say(false)}>Falso</button>
        <button data-key="v" onClick={() => say(true)}>Vero</button>
      </div>
    </>
  )
}

function Pairs({ data, answer }: { data: Pair[]; answer: Answer }) {
  const [right] = useState(() => shuffle(data.map((_, i) => i)))
  const [picked, setPicked] = useState<number>()
  const [solved, setSolved] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [wrong, setWrong] = useState<number>()

  function match(i: number) {
    if (picked === undefined) return
    if (i !== picked) {
      setMistakes(mistakes + 1)
      setWrong(i)
      return
    }
    const next = [...solved, picked]
    setSolved(next)
    setPicked(undefined)
    setWrong(undefined)
    if (next.length === data.length) {
      answer(mistakes <= 1, mistakes ? `Errori: ${mistakes}.` : 'Tutte al primo colpo.')
    }
  }
  // parseLesson toglie i doppioni, quindi l'indice identifica la coppia da entrambi i lati
  const used = (i: number) => solved.includes(i)

  return (
    <>
      <h2>Abbina le coppie</h2>
      <div className="columns">
        <div className="options">
          {data.map((pair, i) => (
            <button
              key={i}
              disabled={solved.includes(i)}
              aria-pressed={picked === i}
              className={solved.includes(i) ? 'good' : ''}
              onClick={() => setPicked(i)}
            >
              {pair.a}
            </button>
          ))}
        </div>
        <div className="options">
          {right.map((i) => (
            <button key={i} disabled={used(i)} className={used(i) ? 'good' : wrong === i ? 'bad' : ''} onClick={() => match(i)}>
              {data[i].b}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

function Sort({ data, done, answer }: { data: Order; done: boolean; answer: Answer }) {
  const [pool] = useState(() => shuffle(data.items.map((_, i) => i)))
  const [chosen, setChosen] = useState<number[]>([])
  const check = () =>
    answer(
      chosen.map((i) => data.items[i]).join('\n') === data.items.join('\n'),
      `Ordine corretto: ${data.items.join(' → ')}`,
    )

  return (
    <>
      <h2>{data.prompt}</h2>
      <p className="hint">Tocca nell'ordine giusto. Tocca di nuovo per togliere.</p>
      <ol className="chosen">
        {chosen.map((i) => (
          <li key={i}>
            <button disabled={done} onClick={() => setChosen(chosen.filter((c) => c !== i))}>
              {data.items[i]}
            </button>
          </li>
        ))}
      </ol>
      <div className="options">
        {pool
          .filter((i) => !chosen.includes(i))
          .map((i) => (
            <button key={i} onClick={() => setChosen([...chosen, i])}>
              {data.items[i]}
            </button>
          ))}
      </div>
      {chosen.length === data.items.length && !done && (
        <button className="primary" onClick={check}>
          Controlla
        </button>
      )}
    </>
  )
}

function Blank({ data, done, answer }: { data: Fill; done: boolean; answer: Answer }) {
  const [options] = useState(() => shuffle(data.options))
  const [picked, setPicked] = useState<string>()
  return (
    <>
      <p className="hint">Completa la frase</p>
      <h2 className="sentence">{data.sentence.replace('___', picked ?? '_____')}</h2>
      <div className="options">
        {options.map((option) => (
          <button
            key={option}
            disabled={done}
            className={done && option === data.answer ? 'good' : done && option === picked ? 'bad' : ''}
            onClick={() => {
              setPicked(option)
              answer(option === data.answer, `La parola giusta è “${data.answer}”.`)
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  )
}
