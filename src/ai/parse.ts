// Tutto quello che arriva dall'AI (o da un file di backup) passa da qui prima di essere mostrato.
import { unique as distinct } from '../rounds.ts'
import type { CardKind, Choice, Depth, Lesson, Note, Slide, Stage, TestQuestion } from '../types.ts'

type Obj = Record<string, unknown>

const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const strs = (v: unknown): string[] => list(v).map(str).filter(Boolean)
const unique = (items: string[]): string[] => [...new Set(items.filter(Boolean))]

/** Estrae l'oggetto JSON anche se il modello lo racchiude in testo o in ``` . */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('La risposta non contiene dati leggibili')
  // se dopo il JSON c'è altro testo con graffe, si prova con la graffa chiusa precedente
  for (let e = end; e > start; e = text.lastIndexOf('}', e - 1)) {
    try {
      return JSON.parse(text.slice(start, e + 1))
    } catch {
      // prossimo tentativo
    }
  }
  throw new Error('La risposta non contiene dati leggibili')
}

const PLAN_SIZE: Record<Depth, [number, number]> = { veloce: [3, 4], approfondito: [7, 16] }

export function parsePlan(data: unknown, depth: Depth = 'veloce'): Stage[] {
  const stages = list(obj(data).stages)
    .map((s) => ({ title: str(obj(s).title), goal: str(obj(s).goal) }))
    .filter((s) => s.title)
  const [min, max] = PLAN_SIZE[depth]
  if (stages.length < min) throw new Error('Percorso incompleto')
  return stages.slice(0, max)
}

function choice(v: unknown): Choice | null {
  const o = obj(v)
  // l'indice vale sulla lista originale: va letto prima di togliere vuoti e doppioni
  const raw = list(o.options).map(str)
  const right = raw[Number(o.answer)]
  const options = unique(raw)
  const answer = right ? options.indexOf(right) : -1
  if (!str(o.q) || options.length < 2 || answer < 0) return null
  return { q: str(o.q), options, answer, why: str(o.why) }
}

const KINDS: CardKind[] = ['idea', 'esempio', 'trucco', 'errore']
const present = <T>(v: T | null): v is T => v !== null

export function parseLesson(data: unknown): Lesson {
  const d = obj(data)
  const each = <T>(v: unknown, make: (o: Obj) => T | null): T[] => list(v).map((x) => make(obj(x))).filter(present)

  const lesson: Lesson = {
    feed: each(d.feed, (o) =>
      str(o.title) && str(o.body)
        ? {
            kind: KINDS.includes(o.kind as CardKind) ? (o.kind as CardKind) : 'idea',
            title: str(o.title),
            body: str(o.body),
            code: str(o.code) || undefined,
          }
        : null,
    ),
    examples: each(d.examples, (o) =>
      str(o.title) && strs(o.steps).length
        ? { title: str(o.title), steps: strs(o.steps), code: str(o.code) || undefined }
        : null,
    ),
    quiz: list(d.quiz).map(choice).filter(present),
    truefalse: each(d.truefalse, (o) =>
      str(o.s) && typeof o.answer === 'boolean' ? { s: str(o.s), answer: o.answer, why: str(o.why) } : null,
    ),
    pairs: each(d.pairs, (o) => (str(o.a) && str(o.b) ? { a: str(o.a), b: str(o.b) } : null)),
    order: each(d.order, (o) =>
      str(o.prompt) && strs(o.items).length >= 3 ? { prompt: str(o.prompt), items: strs(o.items) } : null,
    ),
    fill: each(d.fill, (o) => {
      const sentence = str(o.sentence)
      const answer = str(o.answer)
      if (!sentence.includes('___') || !answer) return null
      const options = unique([...strs(o.options), answer])
      return options.length < 2 ? null : { sentence, answer, options }
    }),
    flashcards: each(d.flashcards, (o) =>
      str(o.front) && str(o.back) ? { front: str(o.front), back: str(o.back) } : null,
    ),
    challenge: { task: str(obj(d.challenge).task), criteria: strs(obj(d.challenge).criteria) },
    summary: each(d.summary, (o) =>
      str(o.heading) && str(o.text) ? { heading: str(o.heading), text: str(o.text) } : null,
    ),
  }
  // due coppie con lo stesso lato renderebbero l'abbinamento ambiguo
  lesson.pairs = lesson.pairs.filter(
    (p, i) => !lesson.pairs.slice(0, i).some((q) => q.a === p.a || q.b === p.b),
  )
  if (lesson.feed.length < 3 || lesson.quiz.length < 2) throw new Error('Tappa incompleta')
  return lesson
}

export function parseTest(data: unknown, stageCount: number): TestQuestion[] {
  const questions = list(obj(data).questions)
    .map((v): TestQuestion | null => {
      const o = obj(v)
      const n = Number(o.stage)
      const stage = Number.isInteger(n) && n >= 0 && n < stageCount ? n : 0
      if (o.type === 'open') {
        return str(o.q) ? { type: 'open', stage, q: str(o.q), rubric: str(o.rubric) } : null
      }
      const c = choice(o)
      return c ? { type: 'choice', stage, ...c } : null
    })
    .filter(present)
  const different = distinct(questions, (q) => q.q)
  if (different.length < 5) throw new Error('Test incompleto')
  return different
}

export interface Grade { score: number; feedback: string; ideal: string } // ideal: come andava risposto

export function parseGrades(data: unknown, count: number): Grade[] {
  const grades = list(obj(data).grades).map((g) => {
    let score = Math.max(0, Number(obj(g).score) || 0)
    // alcuni modelli rispondono in decimi o in percentuale nonostante la richiesta
    if (score > 1) score /= score > 10 ? 100 : 10
    return { score: Math.min(1, score), feedback: str(obj(g).feedback), ideal: str(obj(g).ideal) }
  })
  if (grades.length !== count) throw new Error('Correzione incompleta')
  return grades
}

/** Appunti: accetta l'elenco o l'oggetto {notes:[...]} dell'AI. */
export function parseNotes(data: unknown): Note[] {
  const items = Array.isArray(data) ? data : list(obj(data).notes)
  return items
    .map((x) => ({ heading: str(obj(x).heading), text: str(obj(x).text), points: strs(obj(x).points).slice(0, 8), code: str(obj(x).code) || undefined }))
    .filter((n) => n.heading && (n.text || n.points.length))
    .slice(0, 30)
}

export function parseSlides(data: unknown): Slide[] {
  const items = Array.isArray(data) ? data : list(obj(data).slides)
  return items
    .map((x) => ({ title: str(obj(x).title), bullets: strs(obj(x).bullets).slice(0, 6), code: str(obj(x).code) || undefined, speaker: str(obj(x).speaker) || undefined }))
    .filter((s) => s.title)
    .slice(0, 40)
}
