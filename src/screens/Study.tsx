import { useState } from 'react'
import type { FormEvent } from 'react'
import type { StageProps } from '../App.tsx'
import { askTutor, gradeAnswers } from '../ai/content.ts'
import type { Message } from '../ai/content.ts'
import type { Grade } from '../ai/parse.ts'
import { Cosmo } from '../Cosmo.tsx'
import { VoiceField } from '../Dictate.tsx'
import { afterReview } from '../review.ts'
import { play } from '../sound.ts'
import { award, dayKey } from '../stats.ts'
import { hasKey, Ideal, NeedKey, Status, Top, useTask } from '../ui.tsx'

const backTo = ({ course, index }: StageProps) => `#/c/${course.id}/${index}`

export function Examples(props: StageProps) {
  return (
    <div className="page">
      <Top back={backTo(props)} title="Esempi" />
      {props.lesson.examples.map((example, i) => (
        <article className="block" key={i}>
          <h2>{example.title}</h2>
          <ol className="steps">
            {example.steps.map((step, j) => (
              <li key={j}>{step}</li>
            ))}
          </ol>
          {example.code && <pre>{example.code}</pre>}
        </article>
      ))}
    </div>
  )
}

export function Flashcards(props: StageProps) {
  const [queue, setQueue] = useState(props.lesson.flashcards)
  const [open, setOpen] = useState(false)
  const card = queue[0]

  function next(known: boolean) {
    props.update(props.course.id, (c) => afterReview(c, props.index, card.front, known, dayKey()))
    if (known) award(3)
    setOpen(false)
    setQueue(known ? queue.slice(1) : [...queue.slice(1), card])
  }

  return (
    <div className="page">
      <Top back={backTo(props)} title="Flashcard" />
      {card ? (
        <>
          <p className="hint">Ne restano {queue.length}</p>
          <button className={`flashcard ${open ? 'open' : ''}`} data-quiet onClick={() => {
            play('flip')
            setOpen(!open)
          }}>
            <strong>{open ? card.back : card.front}</strong>
            <small>{open ? 'Risposta' : 'Tocca per girare'}</small>
          </button>
          {open && (
            <div className="pair-buttons">
              <button onClick={() => next(false)}>Da rivedere</button>
              <button onClick={() => next(true)}>La so</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="lead">Hai finito tutte le carte.</p>
          <button className="primary" onClick={() => setQueue(props.lesson.flashcards)}>
            Ricomincia
          </button>
        </>
      )}
    </div>
  )
}

export function Challenge(props: StageProps) {
  const { course, lesson, settings } = props
  const [text, setText] = useState('')
  const [grade, setGrade] = useState<Grade>()
  const task = useTask()
  const { challenge } = lesson

  const check = () =>
    task.run('Cosmo sta correggendo…', async () => {
      const [result] = await gradeAnswers(settings, course.skill, [
        { q: challenge.task, rubric: challenge.criteria.join('; '), answer: text },
      ])
      setGrade(result)
    })

  return (
    <div className="page">
      <Top back={backTo(props)} title="Sfida pratica" />
      <p className="lead">{challenge.task || 'Spiega con parole tue, con un esempio, cosa hai imparato in questa tappa.'}</p>
      <ul className="criteria">
        {challenge.criteria.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>
      <VoiceField value={text} onText={setText} max={6000}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder="Scrivi, incolla o detta qui il tuo lavoro" maxLength={6000} aria-label="Il tuo lavoro" />
      </VoiceField>
      {!hasKey(settings) && <NeedKey />}
      <button className="primary" onClick={check} disabled={!text.trim() || !!task.busy || !hasKey(settings)}>
        Correggi
      </button>
      <Status task={task} />
      {grade && (
        <div className="block">
          <h2>{Math.round(grade.score * 10)} su 10</h2>
          <p>{grade.feedback}</p>
          {grade.ideal && <Ideal text={grade.ideal} />}
        </div>
      )}
    </div>
  )
}

export function Tutor(props: StageProps) {
  const { course, stage, settings } = props
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const task = useTask()

  function send(event: FormEvent) {
    event.preventDefault()
    const question = text.trim()
    if (!question || task.busy) return
    const history: Message[] = [...messages, { role: 'user', text: question }]
    setMessages(history)
    setText('')
    task.run('Cosmo sta pensando…', async () => {
      try {
        const reply = await askTutor(settings, course, stage, history.slice(-9) /* dispari: inizia sempre da una domanda */)
        setMessages([...history, { role: 'assistant', text: reply }])
      } catch (error) {
        // la domanda torna nel campo, così si può riprovare
        setMessages(messages)
        setText(question)
        throw error
      }
    })
  }

  return (
    <div className="page chat">
      <Top back={backTo(props)} title="Chiedi a Cosmo" />
      {messages.length === 0 && (
        <div className="empty">
          <Cosmo mood="wave" size={170} />
          <p className="hint">Chiedimi un chiarimento, un altro esempio o di interrogarti.</p>
        </div>
      )}
      {messages.map((m, i) => (
        <p key={i} className={`bubble ${m.role}`}>
          {m.text}
        </p>
      ))}
      <Status task={task} />
      {!hasKey(settings) && <NeedKey />}
      <form onSubmit={send} className="composer">
        <VoiceField line value={text} onText={setText}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="La tua domanda" aria-label="La tua domanda" />
        </VoiceField>
        <button className="primary" disabled={!text.trim() || !!task.busy || !hasKey(settings)}>
          Invia
        </button>
      </form>
    </div>
  )
}

export function Summary(props: StageProps) {
  const { course, stage, lesson } = props
  return (
    <div className="page">
      <Top back={backTo(props)} title={course.depth === 'approfondito' ? 'Spiegazione' : 'Riepilogo'} />
      <button className="primary" onClick={() => window.print()}>
        Salva in PDF
      </button>
      <article className="paper">
        <h1>
          {course.skill}: {stage.title}
        </h1>
        <p>{stage.goal}</p>
        {lesson.summary.map((s, i) => (
          <section key={i}>
            <h2>{s.heading}</h2>
            {s.text.split(/\n+/).map((paragraph, j) => (
              <p key={j}>{paragraph}</p>
            ))}
          </section>
        ))}
        {lesson.examples.map((e, i) => (
          <section key={i}>
            <h2>Esempio: {e.title}</h2>
            <ol>
              {e.steps.map((step, j) => (
                <li key={j}>{step}</li>
              ))}
            </ol>
            {e.code && <pre>{e.code}</pre>}
          </section>
        ))}
        <h2>Domande di ripasso</h2>
        <ul>
          {lesson.flashcards.map((f, i) => (
            <li key={i}>
              <b>{f.front}</b> {f.back}
            </li>
          ))}
        </ul>
      </article>
    </div>
  )
}
