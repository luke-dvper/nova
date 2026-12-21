import { useMemo, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, Dispatch, FormEvent, SetStateAction } from 'react'
import { makePlan } from '../ai/content.ts'
import { Cosmo } from '../Cosmo.tsx'
import { VoiceField } from '../Dictate.tsx'
import type { Mood } from '../Cosmo.tsx'
import { dueCount, REVIEW_SIZE } from '../review.ts'
import { dayKey, GOAL, rank, streak, todayXp, useStats } from '../stats.ts'
import { SOURCE_MAX } from '../store.ts'
import type { Course, Depth, Level, Settings, Tone } from '../types.ts'
import { hasKey, isLit, MiniSky, NeedKey, SoundButton, Star, Status, ThemePicker, useTask } from '../ui.tsx'

// la creazione di un percorso sopravvive al cambio di schermata: niente seconda richiesta per sbaglio
let creating = ''
const watchers = new Set<() => void>()
const setCreating = (label: string) => {
  creating = label
  watchers.forEach((w) => w())
}
const useCreating = () => useSyncExternalStore((l) => (watchers.add(l), () => void watchers.delete(l)), () => creating)

const LEVELS: Level[] = ['principiante', 'intermedio', 'avanzato']
const TONES: Tone[] = ['informale', 'professionale']

// punti della piccola costellazione che mostra quante stelle avrà il percorso
const DEPTHS: { id: Depth; name: string; note: string; dots: string }[] = [
  { id: 'veloce', name: 'Veloce', note: '3 o 4 stelle, l’essenziale', dots: '8,26 34,10 60,22 88,8' },
  {
    id: 'approfondito',
    name: 'Approfondito',
    note: 'Fino a 14 stelle, spiegato a fondo',
    dots: '4,24 11,12 18,28 26,16 33,6 40,22 48,30 55,14 63,8 70,24 78,30 85,16 92,6 97,20',
  },
]

const TIPS = [
  'Un po’ ogni giorno batte una maratona ogni tanto.',
  'Se sai spiegarlo a me, l’hai capito davvero.',
  'Sbagliare nei giochi è gratis: serve a ricordare.',
  'Prima il feed, poi i giochi, poi la sfida.',
  'Nello spazio nessuno ti sente ripassare. Quindi ripassa ad alta voce.',
]

interface Props {
  courses: Course[]
  settings: Settings
  onChange: Dispatch<SetStateAction<Course[]>>
  onPrefs: (patch: Partial<Settings>) => void
}

export function Home({ courses, settings, onChange, onPrefs }: Props) {
  const [skill, setSkill] = useState('')
  const [level, setLevel] = useState<Level>('principiante')
  const [depth, setDepth] = useState<Depth>('veloce')
  const [tone, setTone] = useState<Tone>('informale')
  const [source, setSource] = useState('')
  const [tip, setTip] = useState(-1)
  const task = useTask()
  const stats = useStats()
  const due = useMemo(() => dueCount(courses, dayKey()), [courses])
  const working = useCreating() || task.busy
  const grade = rank(stats.xp)
  const days = streak(stats)
  const today = todayXp(stats)

  const mood: Mood = working ? 'think' : task.error ? 'sad' : tip >= 0 ? 'happy' : 'wave'
  const greeting = working
    ? 'Sto collegando le stelle…'
    : tip >= 0
      ? TIPS[tip % TIPS.length]
      : courses.length
        ? `Ciao, sono Cosmo. Riprendiamo da “${courses[0].skill}”?`
        : 'Ciao, sono Cosmo. Da dove partiamo?'

  function create(event: FormEvent) {
    event.preventDefault()
    const name = skill.trim()
    if (!name || working) return
    setCreating('Sto disegnando il tuo percorso…')
    task.run('Sto disegnando il tuo percorso…', async () => {
      const notes = source.trim().slice(0, SOURCE_MAX)
      const stages = await makePlan(settings, name, level, depth, tone, notes || undefined)
      const course: Course = { id: Date.now().toString(36), skill: name, level, depth, tone, source: notes || undefined, stages, tests: [] }
      // forma funzionale: mentre aspettavamo, i percorsi possono essere cambiati
      onChange((all) => [course, ...all])
      // non strappare l'utente da un'altra schermata, né mentre scrive altro
      const typed = document.querySelector<HTMLInputElement>('#skill')?.value.trim()
      if (/^#?\/?$/.test(location.hash) && (!typed || typed === name)) location.hash = `#/c/${course.id}`
    }).finally(() => setCreating(''))
  }

  function remove(course: Course) {
    if (confirm(`Eliminare "${course.skill}" e i suoi progressi?`)) onChange((all) => all.filter((c) => c.id !== course.id))
  }

  return (
    <div className="page home">
      <header className="brand">
        <span>NOVA</span>
        <SoundButton on={settings.sound} onToggle={() => onPrefs({ sound: !settings.sound })} />
        <button className="icon-button" popoverTarget="themes" aria-label="Cambia tema">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
          </svg>
        </button>
        <a className="icon-button" href="#/impostazioni" aria-label="Impostazioni">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2" />
            <circle cx="9" cy="17" r="2" />
          </svg>
        </a>
        <div id="themes" popover="auto">
          <ThemePicker value={settings.theme} onPick={(theme) => onPrefs({ theme })} />
        </div>
      </header>

      <div className="hero">
        <div className="greeting">
          <button type="button" className="cosmo-button" onClick={() => setTip((t) => t + 1)} aria-label="Chiedi un consiglio a Cosmo">
            <Cosmo mood={mood} />
          </button>
          <p className="speech" key={greeting}>
            {greeting}
          </p>
        </div>

        {courses.length > 0 && (
          <div className="mission">
            <span className="pips" role="img" aria-label={`Obiettivo di oggi: ${Math.min(today, GOAL)} punti su ${GOAL}`}>
              {[1, 2, 3, 4].map((n) => (
                <Star key={n} lit={today >= (n * GOAL) / 4} />
              ))}
            </span>
            <span>
              <b>{days}</b> {days === 1 ? 'giorno' : 'giorni'} di fila
            </span>
            <span className="rank" title={grade.next ? `Mancano ${grade.left} punti a ${grade.next}` : 'Grado massimo'}>
              <b>{grade.name}</b>
              <i style={{ '--p': `${Math.round(grade.progress * 100)}%` } as CSSProperties} />
            </span>
          </div>
        )}
        {due > 0 && (
          <a className="secondary" href="#/ripasso">
            Ripasso di oggi: {Math.min(due, REVIEW_SIZE)} {Math.min(due, REVIEW_SIZE) === 1 ? 'domanda' : 'domande'}
          </a>
        )}

        <form onSubmit={create} className="search">
          <label htmlFor="skill">Cosa vuoi saper fare?</label>
          <VoiceField line value={skill} onText={setSkill} max={120}>
            <input
              id="skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="Basi di Java, fare il pane…"
              enterKeyHint="go"
              maxLength={120}
            />
          </VoiceField>
          <details className="source">
            <summary>{source.trim() ? 'Appunti aggiunti' : 'Hai degli appunti? Usali come fonte'}</summary>
            <VoiceField value={source} onText={setSource} max={SOURCE_MAX}>
              <textarea
                value={source}
                onChange={(e) => setSource(e.target.value)}
                rows={6}
                maxLength={SOURCE_MAX}
                placeholder="Incolla o detta un testo, gli appunti di una lezione o una scheda: il percorso partirà da lì."
                aria-label="Appunti"
              />
            </VoiceField>
            <small>{source.length} di {SOURCE_MAX} caratteri</small>
          </details>
          <fieldset>
            <legend>Quanto vuoi andare a fondo?</legend>
            <div className="depths" role="radiogroup" aria-label="Profondità">
              {DEPTHS.map((d) => (
                <button type="button" role="radio" aria-checked={d.id === depth} key={d.id} onClick={() => setDepth(d.id)}>
                  <svg viewBox="0 0 101 36" aria-hidden="true">
                    <polyline points={d.dots} />
                    {d.dots.split(' ').map((p) => (
                      <circle key={p} cx={p.split(',')[0]} cy={p.split(',')[1]} r="2.6" />
                    ))}
                  </svg>
                  <strong>{d.name}</strong>
                  <small>{d.note}</small>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Il tuo livello</legend>
            <div className="segmented" role="radiogroup" aria-label="Livello">
              {LEVELS.map((l) => (
                <button type="button" role="radio" aria-checked={l === level} key={l} onClick={() => setLevel(l)}>
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Come te lo spiego?</legend>
            <div className="segmented" role="radiogroup" aria-label="Tono">
              {TONES.map((t) => (
                <button type="button" role="radio" aria-checked={t === tone} key={t} onClick={() => setTone(t)}>
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          <button className="primary" disabled={!skill.trim() || !!working}>
            Crea percorso
          </button>
        </form>
        {task.error && <Status task={task} />}
        {!hasKey(settings) && <NeedKey />}
      </div>

      {courses.length > 0 && (
        <section className="library">
          <h2>Le tue costellazioni</h2>
          <ul className="courses">
            {courses.map((course) => (
              <li key={course.id}>
                <a href={`#/c/${course.id}`}>
                  <MiniSky course={course} />
                  <span>
                    <strong>{course.skill}</strong>
                    <small>
                      {course.stages.filter(isLit).length} di {course.stages.length} stelle accese
                      {course.depth === 'approfondito' ? ', approfondito' : ''}
                    </small>
                  </span>
                </a>
                <button className="icon-button" onClick={() => remove(course)} aria-label={`Elimina ${course.skill}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m7 7 10 10M17 7 7 17" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
