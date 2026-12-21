// Appunti e slide ricavati dalla spiegazione, senza chiamare l'AI: così ci sono sempre.
import type { Note, Slide, Stage } from './types.ts'

/** Divide un testo in frasi, per farne punti elenco. */
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)

export function deriveNotes(stage: Stage): Note[] {
  return (stage.lesson?.summary ?? []).map((s) => {
    const all = sentences(s.text)
    return { heading: s.heading, text: all.slice(0, 2).join(' '), points: all.slice(2, 5) }
  })
}

export function deriveSlides(title: string, stage: Stage, notes: Note[]): Slide[] {
  const body = notes.map((n) => ({
    title: n.heading,
    bullets: (n.points.length ? n.points : sentences(n.text)).slice(0, 5),
    code: n.code,
    speaker: n.text || undefined,
  }))
  const recall = notes.flatMap((n) => n.points.slice(0, 1)).slice(0, 5)
  return [
    { title, bullets: [stage.title, stage.goal].filter(Boolean) },
    ...body,
    ...(recall.length ? [{ title: 'Da ricordare', bullets: recall }] : []),
  ]
}
