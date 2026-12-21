import type { Memory } from './review.ts'
import type { ThemeId } from './theme.ts'

export type Level ='principiante' | 'intermedio' | 'avanzato'
export type Depth = 'veloce' | 'approfondito'
export type Tone = 'informale' | 'professionale'
export type CardKind = 'idea' | 'esempio' | 'trucco' | 'errore'

export interface FeedCard { kind: CardKind; title: string; body: string; code?: string }
export interface Example { title: string; steps: string[]; code?: string }
export interface Choice { q: string; options: string[]; answer: number; why: string }
export interface TrueFalse { s: string; answer: boolean; why: string }
export interface Pair { a: string; b: string }
export interface Order { prompt: string; items: string[] } // items nell'ordine corretto
export interface Fill { sentence: string; answer: string; options: string[] }
export interface Flashcard { front: string; back: string }
export interface Challenge { task: string; criteria: string[] }
export interface Section { heading: string; text: string }
export interface Note { heading: string; text: string; points: string[]; code?: string }
export interface Slide { title: string; bullets: string[]; code?: string; speaker?: string }

export interface Lesson {
  feed: FeedCard[]
  examples: Example[]
  quiz: Choice[]
  truefalse: TrueFalse[]
  pairs: Pair[]
  order: Order[]
  fill: Fill[]
  flashcards: Flashcard[]
  challenge: Challenge
  summary: Section[]
}

export interface Stage {
  title: string
  goal: string
  lesson?: Lesson
  notes?: Note[] // appunti chiari, rifatti con Cosmo
  slides?: Slide[] // slide rifatte con Cosmo; senza, si ricavano dagli appunti
  best?: number
  seen?: Record<string, number> // quante volte è uscita ogni domanda
}

export type TestQuestion =
  | ({ type: 'choice'; stage: number } & Choice)
  | { type: 'open'; stage: number; q: string; rubric: string }

export interface TestResult { date: string; vote: number; weak: number[] }

export interface Course {
  id: string
  skill: string
  level: Level
  depth?: Depth
  tone?: Tone
  asked?: string[] // domande già fatte nei test, da non ripetere
  source?: string // appunti dell'utente da usare come fonte
  memory?: Record<string, Memory> // pianificazione del ripasso, per domanda
  stages: Stage[]
  tests: TestResult[]
  demoTest?: TestQuestion[]
}

export type ProviderId = 'gemini' | 'groq' | 'openrouter'

export interface Settings {
  theme: ThemeId
  sound: boolean
  voice: 'ai' | 'sistema' // voce di Cosmo: AI di Gemini oppure quella del telefono
  keys: Partial<Record<ProviderId, string>>
  models: Partial<Record<ProviderId, string>> // vuoto = scelta automatica
  preferred: ProviderId
}
