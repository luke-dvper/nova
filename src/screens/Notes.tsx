import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { StageProps } from '../App.tsx'
import { gradeAnswers, makeNotes, makeSlides, reviseNotes } from '../ai/content.ts'
import type { Grade } from '../ai/parse.ts'
import { VoiceField } from '../Dictate.tsx'
import { deriveNotes, deriveSlides } from '../notes.ts'
import { award } from '../stats.ts'
import type { Note, Slide } from '../types.ts'
import { hasKey, Ideal, NeedKey, Status, Top, useTask } from '../ui.tsx'

const backTo = ({ course, index }: StageProps) => `#/c/${course.id}/${index}`

// scorciatoie: [etichetta, richiesta completa per Cosmo]
const REWRITE = [
  ['Più semplice', 'Spiegalo in modo più semplice, come a chi parte da zero.'],
  ['Con un esempio', 'Aggiungi un esempio concreto e svolto passo per passo.'],
  ["Con un'analogia", "Spiegalo con un'analogia della vita di tutti i giorni."],
  ['Più a fondo', 'Approfondisci: spiega meglio il perché e i dettagli importanti.'],
  ['Più breve', 'Rendilo più breve ed essenziale, tenendo solo quello che serve.'],
]
const ADD = [
  ['Errori comuni', 'Gli errori più comuni e come evitarli.'],
  ['Un esempio svolto', 'Un esempio completo svolto passo per passo.'],
  ['Da sapere a memoria', 'Le definizioni, le regole e le formule da sapere a memoria.'],
  ['Domande da esame', 'Le domande più probabili in una verifica, con la risposta.'],
]

function Presets(props: { items: string[][]; onPick: (request: string) => void; disabled: boolean }) {
  return (
    <div className="chips">
      {props.items.map(([label, request]) => (
        <button type="button" className="chip" key={label} disabled={props.disabled} onClick={() => props.onPick(request)}>
          {label}
        </button>
      ))}
    </div>
  )
}

function Lines({ text }: { text: string }) {
  return text.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)
}

export function Notes(props: StageProps) {
  const { course, stage, index, settings, update } = props
  const notes = stage.notes ?? deriveNotes(stage)
  const [open, setOpen] = useState<number | 'fine' | null>(null)
  const [request, setRequest] = useState('')
  const [undo, setUndo] = useState<Note[]>()
  const task = useTask()
  const ready = hasKey(settings)

  const save = (next: Note[], keepUndo = true) => {
    if (keepUndo) setUndo(notes)
    update(course.id, (c) => ({ ...c, stages: c.stages.map((s, i) => (i === index ? { ...s, notes: next, slides: undefined } : s)) }))
  }

  const ask = (at: number | 'fine', what: string) =>
    task.run('Cosmo sta scrivendo…', async () => {
      const part = await reviseNotes(settings, course, stage, notes, at, what)
      save(at === 'fine' ? [...notes, ...part] : [...notes.slice(0, at), ...part, ...notes.slice(at + 1)])
      setOpen(null)
      setRequest('')
    })

  const rebuild = () =>
    task.run('Cosmo sta riscrivendo gli appunti…', async () => {
      save(await makeNotes(settings, course, stage))
    })

  const composer = (at: number | 'fine', presets: string[][], label: string, button: string) => (
    <div className="ask no-print">
      <Presets items={presets} disabled={!!task.busy || !ready} onPick={(r) => ask(at, r)} />
      <VoiceField line value={request} onText={setRequest} max={300}>
        <input value={request} onChange={(e) => setRequest(e.target.value)} placeholder={label} aria-label={label} maxLength={300} />
      </VoiceField>
      <button className="primary" disabled={!request.trim() || !!task.busy || !ready} onClick={() => ask(at, request.trim())}>
        {button}
      </button>
    </div>
  )

  return (
    <div className="page notes">
      <Top back={backTo(props)} title="Appunti" />
      <div className="pair-buttons">
        <button onClick={() => window.print()}>Salva in PDF</button>
        <a className="secondary" href={`#/c/${course.id}/${index}/slide`}>
          Fanne delle slide
        </a>
      </div>
      {!stage.notes && <p className="notice">Questi sono appunti base, ricavati dalla spiegazione. Cosmo può rifarli più chiari.</p>}
      {!ready && <NeedKey />}
      <button className="secondary" onClick={rebuild} disabled={!!task.busy || !ready}>
        {stage.notes ? 'Rifai tutti gli appunti' : 'Fai scrivere gli appunti a Cosmo'}
      </button>
      {undo && (
        <button
          className="chip"
          disabled={!!task.busy}
          onClick={() => {
            save(undo, false)
            setUndo(undefined)
          }}
        >
          Annulla l'ultima modifica
        </button>
      )}
      <Status task={task} />
      <article className="paper">
        <h1>
          {course.skill}: {stage.title}
        </h1>
        {notes.map((n, i) => (
          <section key={i} className="note">
            <h2>{n.heading}</h2>
            <Lines text={n.text} />
            {n.points.length > 0 && (
              <ul className="points">
                {n.points.map((p, j) => (
                  <li key={j}>{p}</li>
                ))}
              </ul>
            )}
            {n.code && <pre>{n.code}</pre>}
            <div className="note-tools no-print">
              <button className="chip" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                Chiedi a Cosmo
              </button>
              <button className="chip" disabled={!!task.busy || notes.length < 2} onClick={() => save(notes.filter((_, j) => j !== i))}>
                Togli
              </button>
            </div>
            {open === i && composer(i, REWRITE, 'O scrivi cosa cambiare', 'Modifica')}
          </section>
        ))}
      </article>
      <section className="add-notes">
        <h2>Aggiungi qualcosa</h2>
        {composer('fine', ADD, 'Di cosa vuoi altri appunti?', 'Aggiungi')}
      </section>
    </div>
  )
}

export function Slides(props: StageProps) {
  const { course, stage, index, settings, update } = props
  const notes = stage.notes ?? deriveNotes(stage)
  const slides: Slide[] = stage.slides ?? deriveSlides(course.skill, stage, notes)
  const [at, setAt] = useState(0)
  const [speaker, setSpeaker] = useState(false)
  const [request, setRequest] = useState('')
  const task = useTask()
  const swipe = useRef(0)
  const ready = hasKey(settings)
  const now = Math.min(at, slides.length - 1)
  const s = slides[now]
  const go = (d: number) => setAt(Math.min(slides.length - 1, Math.max(0, now + d)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (e.key === 'ArrowRight' || e.key === ' ') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const setSlides = (next: Slide[] | undefined) =>
    update(course.id, (c) => ({ ...c, stages: c.stages.map((st, i) => (i === index ? { ...st, slides: next } : st)) }))

  const remake = (what: string) =>
    task.run('Cosmo sta preparando le slide…', async () => {
      setSlides(await makeSlides(settings, course, stage, notes, what))
      setAt(0)
      setRequest('')
    })

  const onUp = (e: PointerEvent) => {
    const dx = e.clientX - swipe.current
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
  }

  const slide = (x: Slide) => (
    <>
      <h2>{x.title}</h2>
      {x.bullets.length > 0 && (
        <ul>
          {x.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
      {x.code && <pre>{x.code}</pre>}
    </>
  )

  return (
    <div className="page deck-view">
      <Top back={backTo(props)} title={`Slide ${now + 1} di ${slides.length}`} />
      <div className="bar" aria-hidden="true">
        <i style={{ width: `${((now + 1) / slides.length) * 100}%` }} />
      </div>
      <div
        className={`deck ${now === 0 ? 'cover' : ''}`}
        key={now}
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={onUp}
        aria-live="polite"
      >
        {slide(s)}
      </div>
      {speaker && <p className="speaker">{s.speaker || 'Per questa slide non ci sono note.'}</p>}
      <div className="pair-buttons">
        <button onClick={() => go(-1)} disabled={now === 0}>
          Indietro
        </button>
        <button className="primary" onClick={() => go(1)} disabled={now === slides.length - 1}>
          Avanti
        </button>
      </div>
      <div className="chips">
        <button className="chip" aria-pressed={speaker} onClick={() => setSpeaker(!speaker)}>
          Cosa dire
        </button>
        <button className="chip" onClick={() => window.print()}>
          Salva in PDF
        </button>
        {stage.slides && (
          <button className="chip" onClick={() => setSlides(undefined)}>
            Torna a quelle automatiche
          </button>
        )}
      </div>
      <section>
        <h2>Fai rifare le slide a Cosmo</h2>
        {!ready && <NeedKey />}
        <Presets
          items={[
            ['Più sintetiche', 'Falle più sintetiche: poche parole per slide.'],
            ['Più esempi', 'Aggiungi esempi concreti nelle slide.'],
            ['Per presentare', 'Falle adatte a presentarle a voce a una classe, con le note del relatore.'],
          ]}
          disabled={!!task.busy || !ready}
          onPick={remake}
        />
        <VoiceField line value={request} onText={setRequest} max={300}>
          <input value={request} onChange={(e) => setRequest(e.target.value)} placeholder="O scrivi come le vuoi" aria-label="Come vuoi le slide" maxLength={300} />
        </VoiceField>
        <button className="secondary" disabled={!request.trim() || !!task.busy || !ready} onClick={() => remake(request.trim())}>
          Rifai le slide
        </button>
        <Status task={task} />
      </section>
      <div className="paper print-only">
        <h1>
          {course.skill}: {stage.title}
        </h1>
        {slides.map((x, i) => (
          <section className="deck-page" key={i}>
            {slide(x)}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Metodo Feynman: spieghi tu, Cosmo trova cosa manca. */
export function Teach(props: StageProps) {
  const { course, stage, lesson, settings } = props
  const [text, setText] = useState('')
  const [grade, setGrade] = useState<Grade>()
  const task = useTask()
  const ready = hasKey(settings)
  const rubric = lesson.summary.map((x) => `${x.heading}: ${x.text}`).join(' ').slice(0, 1500) || stage.goal

  const check = () =>
    task.run('Cosmo sta ascoltando…', async () => {
      const [result] = await gradeAnswers(settings, course.skill, [
        { q: `Spiega con parole tue, a un amico che parte da zero: ${stage.goal}`, rubric, answer: text },
      ])
      setGrade(result)
      award(Math.round(result.score * 10))
    })

  return (
    <div className="page">
      <Top back={backTo(props)} title="Spiega a Cosmo" />
      <p className="lead">Spiega con parole tue, come a un amico che parte da zero: {stage.goal}</p>
      <p className="hint">Se riesci a spiegarlo semplice, l'hai capito davvero. Cosmo ti dice cosa manca.</p>
      <VoiceField value={text} onText={setText} max={6000}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder="Scrivi o detta la tua spiegazione" maxLength={6000} aria-label="La tua spiegazione" />
      </VoiceField>
      {!ready && <NeedKey />}
      <button className="primary" onClick={check} disabled={!text.trim() || !!task.busy || !ready}>
        Chiedi a Cosmo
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
