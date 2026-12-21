import { useState } from 'react'
import type { UpdateCourse } from '../App.tsx'
import { gradeAnswers, makeTest } from '../ai/content.ts'
import type { Grade } from '../ai/parse.ts'
import { Cosmo } from '../Cosmo.tsx'
import { VoiceField } from '../Dictate.tsx'
import { saveDiploma } from '../diploma.ts'
import '../diploma.css'
import { sameQuestion } from '../rounds.ts'
import { gradeTest, PASS_VOTE, shuffle, shuffleChoice } from '../scoring.ts'
import { play } from '../sound.ts'
import { award } from '../stats.ts'
import type { Course, Settings, TestQuestion } from '../types.ts'
import { Burst, CountUp, hasKey, Ideal, NeedKey, Star, Status, Top, useTask } from '../ui.tsx'

type Given = number | string
interface Report { vote: number; weak: number[]; grades: Grade[] }

export function FinalTest({ course, settings, update }: { course: Course; settings: Settings; update: UpdateCourse }) {
  const [questions, setQuestions] = useState<TestQuestion[]>([])
  const [given, setGiven] = useState<Given[]>([])
  const [at, setAt] = useState(0)
  const [report, setReport] = useState<Report>()
  const task = useTask()
  const [saving, setSaving] = useState(false)
  const [diplomaError, setDiplomaError] = useState('')
  const back = `#/c/${course.id}`
  const offlineDemo = !hasKey(settings) && course.demoTest

  function start() {
    task.run('Sto scrivendo un test nuovo per te…', async () => {
      const made = offlineDemo ? offlineDemo : await makeTest(settings, course)
      // se l'AI ha ripetuto domande già fatte, si tengono solo le nuove (purché bastino)
      const fresh = made.filter((q) => !(course.asked ?? []).some((a) => sameQuestion(a, q.q)))
      const list = fresh.length >= 5 ? fresh : made
      setQuestions(shuffle(list).map((q) => (q.type === 'choice' ? shuffleChoice(q) : q)))
      setGiven([])
      setAt(0)
      setReport(undefined)
    })
  }

  // se la correzione fallisce le risposte restano qui e si può riprovare
  function submit(answers: Given[]) {
    task.run('Sto correggendo il tuo test…', async () => {
      const open = questions.flatMap((q, i) =>
        q.type === 'open' ? [{ i, q: q.q, rubric: q.rubric, answer: String(answers[i] ?? '') }] : [],
      )
      // una risposta vuota vale 0 senza disturbare l'AI
      const toGrade = open.filter((o) => o.answer.trim())
      const openGrades = toGrade.length ? await gradeAnswers(settings, course.skill, toGrade.map(({ i, ...rest }) => rest)) : []
      const grades: Grade[] = questions.map((q, i) =>
        q.type === 'choice'
          ? { score: answers[i] === q.answer ? 1 : 0, feedback: q.why, ideal: '' }
          : answers[i] && String(answers[i]).trim()
            ? openGrades[toGrade.findIndex((o) => o.i === i)]
            : { score: 0, feedback: 'Nessuna risposta.', ideal: q.rubric },
      )
      const { vote, weak } = gradeTest(questions.map((q, i) => ({ stage: q.stage, type: q.type, score: grades[i].score })))
      setReport({ vote, weak, grades })
      play(vote >= PASS_VOTE ? 'win' : 'wrong')
      award(vote * 10)
      update(course.id, (c) => ({
        ...c,
        tests: [...c.tests, { date: new Date().toISOString(), vote, weak }],
        asked: [...(c.asked ?? []), ...questions.map((q) => q.q)].slice(-40),
      }))
    })
  }

  async function diploma(vote: number) {
    setSaving(true)
    setDiplomaError('')
    try {
      await saveDiploma({
        skill: course.skill,
        vote,
        stages: course.stages.length,
        date: new Date(),
        level: course.level,
        depth: course.depth,
      })
    } catch {
      setDiplomaError('Non sono riuscito a creare il diploma. Riprova.')
    } finally {
      setSaving(false)
    }
  }

  if (report) {
    const ok = report.vote >= PASS_VOTE
    return (
      <div className="page result">
        <Top back={back} title="Il tuo voto" />
        <div className="trophy">
          <Star lit={ok} className={ok ? 'huge ignite' : 'huge'} />
          {ok && <Burst />}
          <Cosmo mood={ok ? 'happy' : 'sad'} size={140} />
        </div>
        <p className="vote">
          <CountUp value={report.vote} />
        </p>
        <p className="lead">
          {ok ? 'Hai dimostrato di aver imparato.' : 'Non ancora: ripassa le tappe qui sotto e rifai il test.'}
        </p>
        {ok && (
          <>
            <button className="secondary diploma-save" onClick={() => diploma(report.vote)} disabled={saving}>
              {saving ? 'Preparo il diploma…' : 'Salva il diploma'}
            </button>
            {diplomaError && (
              <p className="diploma-note" role="alert">
                {diplomaError}
              </p>
            )}
          </>
        )}
        {report.weak.length > 0 && (
          <ul className="activities">
            {report.weak.map((i) => (
              <li key={i}>
                <a href={`${back}/${i}`}>
                  <span>
                    <strong>{course.stages[i]?.title}</strong>
                    <small>Da ripassare</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <h2>Le tue risposte</h2>
        {questions.map((q, i) => (
          <article className={`block ${report.grades[i].score >= 0.6 ? 'good' : 'bad'}`} key={i}>
            <h3>{q.q}</h3>
            <p>
              <b>Tu:</b> {q.type === 'choice' ? q.options[given[i] as number] : given[i] || 'nessuna risposta'}
            </p>
            {q.type === 'choice' && report.grades[i].score < 1 && (
              <p>
                <b>Giusta:</b> {q.options[q.answer]}
              </p>
            )}
            <p>{report.grades[i].feedback}</p>
            {q.type === 'open' && report.grades[i].ideal && <Ideal text={report.grades[i].ideal} />}
          </article>
        ))}
        <button className="primary" onClick={start} disabled={!!task.busy}>
          Rifai con domande nuove
        </button>
        <Status task={task} />
      </div>
    )
  }

  const q = questions[at]
  if (!q) {
    return (
      <div className="page">
        <Top back={back} title="Test finale" />
        <p className="lead">
          Domande a scelta multipla e domande aperte su tutto il percorso. Il voto è in decimi, si supera con {PASS_VOTE}.
        </p>
        {offlineDemo && <p className="notice">Senza chiave fai il test dimostrativo, solo a scelta multipla.</p>}
        {!hasKey(settings) && !course.demoTest && <NeedKey />}
        <button className="primary" onClick={start} disabled={!!task.busy || (!hasKey(settings) && !course.demoTest)}>
          Inizia il test
        </button>
        <Status task={task} />
        {course.tests.length > 0 && (
          <section>
            <h2>Voti precedenti</h2>
            <ul className="history">
              {[...course.tests].reverse().map((t) => (
                <li key={t.date}>
                  <span>{new Date(t.date).toLocaleDateString('it-IT')}</span>
                  <strong>{t.vote.toLocaleString('it-IT')}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    )
  }

  const value = given[at]
  const set = (v: Given) => setGiven(Object.assign([...given], { [at]: v }))
  const last = at === questions.length - 1

  return (
    <div className="page game">
      <Top back={back} title={`Domanda ${at + 1} di ${questions.length}`} />
      <h2>{q.q}</h2>
      {q.type === 'choice' ? (
        <div className="options">
          {q.options.map((option, i) => (
            <button key={i} aria-pressed={value === i} onClick={() => set(i)}>
              {option}
            </button>
          ))}
        </div>
      ) : (
        <VoiceField key={at} value={String(value ?? '')} onText={set} max={3000}>
          <textarea
            rows={8}
            value={String(value ?? '')}
            onChange={(e) => set(e.target.value)}
            placeholder="Rispondi con parole tue"
            aria-label="La tua risposta"
            maxLength={3000}
          />
        </VoiceField>
      )}
      <div className="pair-buttons">
        <button onClick={() => setAt(at - 1)} disabled={at === 0 || !!task.busy}>
          Indietro
        </button>
        <button
          className="primary"
          disabled={(q.type === 'choice' && value === undefined) || !!task.busy}
          onClick={() => (last ? submit(given) : setAt(at + 1))}
        >
          {last ? 'Consegna' : 'Avanti'}
        </button>
      </div>
      <Status task={task} />
    </div>
  )
}
