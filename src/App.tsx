import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { demoCourse } from './demo.ts'
import { Install } from './Install.tsx'
import { Sky } from './sky/Sky.tsx'
import { listenForTaps, setSound } from './sound.ts'
import { applyTheme } from './theme.ts'
import { CoursePath, StageHub } from './screens/Course.tsx'
import { Feed } from './screens/Feed.tsx'
import { Games } from './screens/Games.tsx'
import { Home } from './screens/Home.tsx'
import { Review } from './screens/Review.tsx'
import { Settings } from './screens/Settings.tsx'
import { Notes, Slides, Teach } from './screens/Notes.tsx'
import { Challenge, Examples, Flashcards, Summary, Tutor } from './screens/Study.tsx'
import { FinalTest } from './screens/Test.tsx'
import { loadCourses, loadSettings, saveCourses, saveSettings } from './store.ts'
import type { Course, Lesson, Settings as SettingsData, Stage } from './types.ts'

export type UpdateCourse = (id: string, change: (course: Course) => Course) => void
export interface StageProps {
  course: Course
  stage: Stage
  lesson: Lesson
  index: number
  settings: SettingsData
  update: UpdateCourse
}

const VIEWS = {
  feed: Feed,
  giochi: Games,
  esempi: Examples,
  carte: Flashcards,
  sfida: Challenge,
  tutor: Tutor,
  appunti: Notes,
  slide: Slides,
  spiega: Teach,
  riepilogo: Summary,
}

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => {
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash.replace(/^#\/?/, '')
}

// il percorso dimostrativo salvato riceve le novità senza perdere i progressi
function refreshDemo(course: Course): Course {
  if (course.id !== demoCourse.id) return course
  const stages = demoCourse.stages.map((stage, i) => ({
    ...stage,
    lesson: stage.lesson ?? course.stages[i]?.lesson,
    best: course.stages[i]?.best,
    seen: course.stages[i]?.seen,
    notes: course.stages[i]?.notes,
    slides: course.stages[i]?.slides,
  }))
  return { ...demoCourse, stages, tests: course.tests, asked: course.asked, memory: course.memory }
}

export function App() {
  const path = useHash()
  const [courses, setCourses] = useState<Course[]>(() => loadCourses()?.map(refreshDemo) ?? [demoCourse])
  const [settings, setSettings] = useState(loadSettings)
  const [full, setFull] = useState(false)

  useEffect(() => {
    try {
      saveCourses(courses)
      setFull(false)
    } catch {
      setFull(true)
    }
  }, [courses])
  useEffect(listenForTaps, [])
  // in render e non in un effetto: anche gli effetti figli trovano il valore giusto
  setSound(settings.sound)
  // prima degli effetti figli: il cielo legge i colori del tema appena applicato
  useLayoutEffect(() => applyTheme(settings.theme), [settings.theme])
  useEffect(() => {
    try {
      saveSettings(settings)
    } catch {
      setFull(true)
    }
  }, [settings])

  const update = useCallback<UpdateCourse>(
    (id, change) => setCourses((all) => all.map((c) => (c.id === id ? change(c) : c))),
    [],
  )

  const [root, id, part, view] = path.split('/')
  const course = root === 'c' ? courses.find((c) => c.id === id) : undefined
  const index = Number(part)
  const stage = course && part !== undefined ? course.stages[index] : undefined

  let screen
  if (root === 'ripasso') {
    screen = <Review courses={courses} update={update} />
  } else if (root === 'impostazioni') {
    screen = <Settings settings={settings} onChange={setSettings} courses={courses} onImport={setCourses} />
  } else if (course && part === 'test') {
    screen = <FinalTest key={path} course={course} settings={settings} update={update} />
  } else if (course && stage) {
    const View = view ? VIEWS[view as keyof typeof VIEWS] : undefined
    screen =
      View && stage.lesson ? (
        <View key={path} course={course} stage={stage} lesson={stage.lesson} index={index} settings={settings} update={update} />
      ) : (
        <StageHub key={path} course={course} index={index} settings={settings} update={update} />
      )
  } else if (course) {
    screen = <CoursePath course={course} />
  } else {
    screen = (
      <Home
        courses={courses}
        settings={settings}
        onChange={setCourses}
        onPrefs={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      />
    )
  }

  // nelle schermate di studio il cielo si calma per non distrarre
  const sky = view || part === 'test' || root === 'impostazioni' || root === 'ripasso' ? 'calm' : root === 'c' ? 'stars' : 'full'

  return (
    <>
      <Sky theme={settings.theme} mode={sky} />
      <Install />
      <main className={!root ? 'wide' : ''}>
        {full && <p className="notice bad">Memoria piena: elimina un percorso, altrimenti i nuovi progressi non vengono salvati.</p>}
        <div className="route" key={path}>
          {screen}
        </div>
      </main>
    </>
  )
}
