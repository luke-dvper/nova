import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { UpdateCourse } from '../App.tsx'
import { makeLesson } from '../ai/content.ts'
import { Cosmo } from '../Cosmo.tsx'
import type { Course, Settings } from '../types.ts'
import { hasKey, isLit, NeedKey, passed, Star, starPositions, Status, Top, useTask } from '../ui.tsx'

const ROW = 116

export function CoursePath({ course }: { course: Course }) {
  const box = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const count = course.stages.length + 1 // l'ultima è il test
  const points = starPositions(course.id + course.skill, count)
  points[count - 1].x = 50
  const height = count * ROW
  const best = Math.max(0, ...course.tests.map((t) => t.vote))
  const next = course.stages.findIndex((s) => !isLit(s)) // dove si trova Cosmo
  const at = (i: number) => [(points[i].x / 100) * width, i * ROW + ROW / 2]

  return (
    <div className="page">
      <Top back="#/" title={course.skill} />
      <nav ref={box} className="sky-map" style={{ height }} aria-label="Tappe del percorso">
        {width > 0 && (
          <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {points.slice(1).map((_, i) => {
              const [x1, y1] = at(i)
              const [x2, y2] = at(i + 1)
              const lit = i < course.stages.length && isLit(course.stages[i])
              return (
                <g key={i} style={{ '--i': i } as CSSProperties}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} pathLength={1} className={lit ? 'lit' : ''} />
                  {lit && (
                    <circle className="comet" r="3.5">
                      <animateMotion dur="2.8s" repeatCount="indefinite" path={`M${x1} ${y1}L${x2} ${y2}`} />
                    </circle>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {course.stages.map((stage, i) => (
          <a
            key={i}
            href={`#/c/${course.id}/${i}`}
            className={`node ${points[i].x < 50 ? '' : 'flip'} ${i === next ? 'here' : ''}`}
            style={{ top: i * ROW + ROW / 2, '--x': `${points[i].x}%`, '--i': i } as CSSProperties}
          >
            <Star lit={isLit(stage)} />
            <span>
              <strong>{stage.title}</strong>
              <small>{isLit(stage) ? 'Accesa' : i === next ? 'Sei qui' : stage.lesson ? 'Pronta' : 'Da preparare'}</small>
            </span>
          </a>
        ))}
        {next >= 0 && (
          <span className={`marker ${points[next].x < 50 ? '' : 'flip'}`} style={{ top: next * ROW + ROW / 2, '--x': `${points[next].x}%` } as CSSProperties}>
            <Cosmo mood="wave" size={66} />
          </span>
        )}
        <a href={`#/c/${course.id}/test`} className="node nova" style={{ top: (count - 1) * ROW + ROW / 2, '--i': count - 1 } as CSSProperties}>
          <Star lit={passed(course)} />
          <span>
            <strong>Test finale</strong>
            <small>{course.tests.length ? `Voto migliore ${best.toLocaleString('it-IT')}` : 'Quando ti senti pronto'}</small>
          </span>
        </a>
      </nav>
    </div>
  )
}

const ACTIVITIES = [
  ['feed', 'Scorri il feed', 'Schede brevi, anche lette ad alta voce', 'M7 4h10v16H7zM4 7v10M20 7v10'],
  ['esempi', 'Guarda gli esempi', 'Passo dopo passo', 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5'],
  ['appunti', 'Appunti chiari', 'Cosmo li modifica o li spiega in altro modo', 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3'],
  ['slide', 'Slide', 'Da scorrere o da presentare', 'M3 5h18v11H3zM8 21h8M12 16v5'],
  ['giochi', 'Gioca', 'Accende la stella con almeno il 60%', 'M12 3l2.6 5.6 6 .7-4.4 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.4 9.3l6-.7z'],
  ['carte', 'Ripassa con le flashcard', 'Gira la carta e valutati', 'M8 8h12v12H8zM16 8V4H4v12h4'],
  ['spiega', 'Spiega a Cosmo', 'Il metodo per capire davvero', 'M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11zM10 21h4'],
  ['sfida', 'Accetta la sfida', 'Una prova pratica corretta da Cosmo', 'M5 21V4M5 4h13l-3 4 3 4H5'],
  ['tutor', 'Chiedi a Cosmo', 'Fai domande su questa tappa', 'M4 5h16v11H10l-5 4v-4H4z'],
  ['riepilogo', 'Riepilogo in PDF', 'Da salvare sul telefono', 'M6 3h9l4 4v14H6zM15 3v4h4M12 11v6M9 14l3 3 3-3'],
]

const preparing = new Set<string>()

export function StageHub(props: { course: Course; index: number; settings: Settings; update: UpdateCourse }) {
  const { course, index, settings, update } = props
  const stage = course.stages[index]
  const task = useTask()
  const id = `${course.id}/${index}`
  // nel percorso approfondito il testo completo è la prima cosa da leggere
  const activities =
    course.depth === 'approfondito'
      ? [
          ['riepilogo', 'Leggi la spiegazione', 'Tutto spiegato bene, anche in PDF', ACTIVITIES.at(-1)![3]],
          ...ACTIVITIES.slice(0, -1),
        ]
      : ACTIVITIES
  // uscendo e rientrando non si deve poter spendere la quota due volte
  const waiting = preparing.has(id)

  const prepare = () =>
    task.run('Sto preparando feed, giochi ed esempi. Può volerci un minuto…', async () => {
      preparing.add(id)
      try {
        const lesson = await makeLesson(settings, course, stage)
        update(course.id, (c) => ({ ...c, stages: c.stages.map((s, i) => (i === index ? { ...s, lesson } : s)) }))
      } finally {
        preparing.delete(id)
      }
    })

  return (
    <div className="page">
      <Top back={`#/c/${course.id}`} title={stage.title} right={<Star lit={isLit(stage)} />} />
      <p className="lead">{stage.goal}</p>
      {stage.lesson ? (
        <ul className="activities">
          {activities.filter(
            // se l'AI non ha mandato una sezione, non mostriamo una pagina vuota
            ([view]) =>
              (view !== 'esempi' || stage.lesson!.examples.length) && (view !== 'carte' || stage.lesson!.flashcards.length),
          ).map(([view, title, detail, icon], i) => (
            <li key={view} style={{ '--i': i } as CSSProperties}>
              <a href={`#/c/${course.id}/${index}/${view}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={icon} />
                </svg>
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {!hasKey(settings) && <NeedKey />}
          {!task.busy && (
            <div className="empty">
              <Cosmo size={170} />
              <p className="hint">Questa stella è ancora spenta. Preparo io il materiale.</p>
            </div>
          )}
          <button className="primary" onClick={prepare} disabled={waiting || !hasKey(settings)}>
            {waiting && !task.busy ? 'La sto già preparando…' : 'Prepara questa tappa'}
          </button>
          <Status task={task} />
        </>
      )}
    </div>
  )
}
