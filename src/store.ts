// ponytail: tutto in localStorage (circa 5 MB, decine di percorsi); passare a IndexedDB se si riempie.
import { parseLesson, parseNotes, parseSlides, parseTest } from './ai/parse.ts'
import { PROVIDER_IDS } from './ai/providers.ts'
import { THEMES } from './theme.ts'
import type { Course, Settings } from './types.ts'

const COURSES = 'nova.courses'
const SETTINGS = 'nova.settings'
export const SOURCE_MAX = 6000

function readMemory(data: any): Course['memory'] {
  const memory: NonNullable<Course['memory']> = {}
  if (data && typeof data === 'object')
    for (const [key, m] of Object.entries<any>(data))
      if (key !== '__proto__' && /^\d{4}-\d\d-\d\d$/.test(m?.due) && Number.isFinite(m.iv) && Number.isFinite(m.ease) && Number.isFinite(m.reps))
        memory[key] = { due: m.due, iv: m.iv, ease: m.ease, reps: m.reps }
  return memory
}

const DEFAULTS: Settings = { theme: 'orbita', sound: true, voice: 'ai', keys: {}, models: {}, preferred: 'gemini' }

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Impostazioni lette con cautela: un valore salvato da una versione vecchia non deve rompere l'avvio. */
export function loadSettings(): Settings {
  const s = (read(SETTINGS) ?? {}) as any
  const texts = (o: any) =>
    Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => PROVIDER_IDS.includes(k as never) && typeof v === 'string'))
  return {
    theme: THEMES.some((t) => t.id === s.theme) ? s.theme : DEFAULTS.theme,
    sound: s.sound !== false,
    voice: s.voice === 'sistema' ? 'sistema' : 'ai',
    keys: texts(s.keys),
    models: texts(s.models),
    preferred: PROVIDER_IDS.includes(s.preferred) ? s.preferred : DEFAULTS.preferred,
  }
}
export const saveSettings = (s: Settings) => localStorage.setItem(SETTINGS, JSON.stringify(s))

export function loadCourses(): Course[] | null {
  const raw = read(COURSES)
  try {
    if (!Array.isArray(raw)) throw new Error('forma sbagliata')
    const valid = readBackup(JSON.stringify({ courses: raw }))
    if (raw.length && !valid.length) throw new Error('nessun percorso leggibile')
    return valid
  } catch {
    // illeggibile: se c'era qualcosa se ne tiene una copia prima che venga sovrascritto
    try {
      const old = localStorage.getItem(COURSES)
      if (old) localStorage.setItem(`${COURSES}.illeggibile`, old)
    } catch {
      // memoria piena
    }
    return null
  }
}
export const saveCourses = (c: Course[]) => localStorage.setItem(COURSES, JSON.stringify(c))

/** Legge un backup scartando ciò che non è valido. Le chiavi non fanno mai parte del backup. */
export function readBackup(text: string): Course[] {
  const data = JSON.parse(text)
  if (!Array.isArray(data?.courses)) throw new Error('Questo file non è un backup di NOVA')
  const valid: Course[] = []
  for (const c of data.courses) {
    if (typeof c?.id !== 'string' || typeof c.skill !== 'string' || !Array.isArray(c.stages)) continue
    if (valid.some((v) => v.id === c.id)) continue // id doppio nello stesso file: vale il primo
    const stages = c.stages
      .filter((s: any) => typeof s?.title === 'string')
      .map((s: any) => {
        let lesson
        try {
          lesson = s.lesson ? parseLesson(s.lesson) : undefined
        } catch {
          lesson = undefined
        }
        const seen = s.seen && typeof s.seen === 'object' ? s.seen : undefined
        const notes = parseNotes(s.notes)
        const slides = parseSlides(s.slides)
        return { title: s.title, goal: String(s.goal ?? ''), best: Number(s.best) || undefined, lesson, seen, notes: notes.length ? notes : undefined, slides: slides.length ? slides : undefined }
      })
    if (!stages.length) continue
    let demoTest
    try {
      demoTest = c.demoTest ? parseTest({ questions: c.demoTest }, stages.length) : undefined
    } catch {
      demoTest = undefined
    }
    valid.push({
      id: c.id,
      skill: c.skill,
      level: ['principiante', 'intermedio', 'avanzato'].includes(c.level) ? c.level : 'principiante',
      depth: c.depth === 'approfondito' ? 'approfondito' : 'veloce',
      tone: c.tone === 'professionale' ? 'professionale' : 'informale',
      source: typeof c.source === 'string' && c.source.trim() ? c.source.slice(0, SOURCE_MAX) : undefined,
      memory: readMemory(c.memory),
      asked: Array.isArray(c.asked) ? c.asked.filter((q: unknown) => typeof q === 'string') : [],
      stages,
      tests: Array.isArray(c.tests)
        ? c.tests
            .filter((t: any) => typeof t?.vote === 'number')
            .map((t: any) => ({ date: String(t.date ?? ''), vote: t.vote, weak: Array.isArray(t.weak) ? t.weak : [] }))
        : [],
      demoTest,
    })
  }
  return valid
}
