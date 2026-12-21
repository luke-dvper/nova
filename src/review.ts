// Ripasso a intervalli (come SM-2, semplificato): ciò che sbagli torna presto, ciò che sai torna sempre più tardi.
import { questionKey } from './rounds.ts'
import { shuffleChoice } from './scoring.ts'
import { addDays } from './stats.ts'
import type { Choice, Course } from './types.ts'

export interface Memory { due: string; iv: number; ease: number; reps: number }

export const memoryKey = (stage: number, text: string) => `${stage}|${questionKey(text)}`

/** Dopo una risposta: sbagliata torna domani, giusta va sempre più avanti (1, 3, poi x facilità giorni). */
export function grade(m: Memory | undefined, good: boolean, today: string): Memory {
  const ease = m?.ease ?? 2.5
  if (!good) return { due: addDays(today, 1), iv: 1, ease: Math.max(1.3, ease - 0.2), reps: 0 }
  const reps = (m?.reps ?? 0) + 1
  const iv = reps === 1 ? 1 : reps === 2 ? 3 : Math.round((m?.iv ?? 1) * ease)
  return { due: addDays(today, iv), iv, ease, reps }
}

/** Sbagliata in un gioco: da ripassare già oggi. */
export const miss = (m: Memory | undefined, today: string): Memory => ({
  due: today,
  iv: 0,
  ease: Math.max(1.3, (m?.ease ?? 2.5) - 0.2),
  reps: 0,
})

export type Item = { course: string; skill: string; stage: number; key: string; due: string } & (
  | { kind: 'card'; front: string; back: string }
  | { kind: 'choice'; choice: Choice }
)

/** Cosa c'è da ripassare: carte e domande già incontrate con scadenza arrivata. */
export const REVIEW_SIZE = 12

export function dueItems(courses: Course[], today: string, limit = REVIEW_SIZE): Item[] {
  const items: Item[] = []
  for (const c of courses) {
    const taken = new Set<string>() // una carta e una domanda sullo stesso punto contano una volta
    c.stages.forEach((s, stage) => {
      const l = s.lesson
      if (!l || !c.memory) return
      const base = (text: string) => {
        const key = memoryKey(stage, text)
        const m = c.memory![key]
        if (!m || m.due > today || taken.has(key)) return undefined
        taken.add(key)
        return { course: c.id, skill: c.skill, stage, key, due: m.due }
      }
      for (const f of l.flashcards) {
        const b = base(f.front)
        if (b) items.push({ ...b, kind: 'card', front: f.front, back: f.back })
      }
      for (const q of l.quiz) {
        const b = base(q.q)
        if (b) items.push({ ...b, kind: 'choice', choice: shuffleChoice(q) })
      }
      for (const t of l.truefalse) {
        const b = base(t.s)
        if (b) items.push({ ...b, kind: 'choice', choice: { q: t.s, options: ['Vero', 'Falso'], answer: t.answer ? 0 : 1, why: t.why } })
      }
    })
  }
  // prima le più in ritardo
  return items.sort((a, b) => a.due.localeCompare(b.due)).slice(0, limit)
}

export const dueCount = (courses: Course[], today: string) => dueItems(courses, today, Infinity).length

const save = (c: Course, key: string, m: Memory): Course => ({ ...c, memory: { ...c.memory, [key]: m } })

/** Esito in un gioco: sbagliata entra nel ripasso di oggi; giusta fa avanzare solo ciò che già c'è. */
export function afterGame(c: Course, stage: number, text: string, right: boolean, today: string): Course {
  const key = memoryKey(stage, text)
  const old = c.memory?.[key]
  if (!right) return save(c, key, miss(old, today))
  // avanza solo ciò che era in scadenza: ripetere lo stesso giorno non deve far saltare mesi
  return old && old.due <= today ? save(c, key, grade(old, true, today)) : c
}

/** Esito di una carta o domanda del ripasso (e delle flashcard): entra o avanza. */
export const afterReview = (c: Course, stage: number, text: string, good: boolean, today: string): Course => {
  const key = memoryKey(stage, text)
  const old = c.memory?.[key]
  if (good && old && old.due > today) return c // non ancora in scadenza
  return save(c, key, grade(old, good, today))
}
