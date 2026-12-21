// Niente domande doppie: si scartano le ripetizioni (anche riformulate) e si fanno ruotare quelle già viste.
import { shuffle } from './scoring.ts'

const FILLER = new Set('il lo la le gli un una uno di da in con su per tra fra e è che si del della dei delle al alla nel nella come cosa quale quali'.split(' '))

/** Parole che contano di una domanda, senza accenti e punteggiatura. Numeri e operatori restano. */
function words(text: string): Set<string> {
  const plain = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const tokens = plain.match(/[\p{L}\p{N}]+|[+*/%=<>&|^]+/gu) ?? []
  return new Set(tokens.filter((w) => !FILLER.has(w)))
}

export const questionKey = (text: string) => [...words(text)].sort().join(' ') || text.trim()

export function sameQuestion(a: string, b: string): boolean {
  const x = words(a)
  const y = words(b)
  if (!x.size || !y.size) return a.trim() === b.trim()
  const shared = [...x].filter((w) => y.has(w)).length
  return shared / (x.size + y.size - shared) >= 0.7
}

export function unique<T>(items: T[], text: (item: T) => string): T[] {
  return items.filter((item, i) => !items.slice(0, i).some((other) => sameQuestion(text(item), text(other))))
}

/** Sceglie le domande di una partita: prima quelle viste meno volte, in ordine casuale. */
export function pickRounds<T>(
  pool: T[],
  text: (item: T) => string,
  seen: Record<string, number>,
  size: number,
  random = Math.random,
): T[] {
  const times = (item: T) => seen[questionKey(text(item))] ?? 0
  const fresh = shuffle(unique(pool, text), random).sort((a, b) => times(a) - times(b))
  return shuffle(fresh.slice(0, size), random)
}
