// Punti, serie di giorni di fila e grado. Vive a parte dai percorsi: si guadagna da qualsiasi schermata.
import { useSyncExternalStore } from 'react'

export interface Stats { xp: number; days: Record<string, number> } // days: punti guadagnati per giorno

const KEY = 'nova.stats'
export const GOAL = 40 // punti al giorno per l'obiettivo

const RANKS: [number, string][] = [[0, 'Cadetto'], [120, 'Pilota'], [350, 'Navigatore'], [800, 'Comandante'], [1600, 'Astronomo']]

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Giorno di calendario locale più n giorni (setDate regge anche l'ora legale). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

export function addXp(stats: Stats, amount: number, now = new Date()): Stats {
  const today = dayKey(now)
  const days = { ...stats.days, [today]: (stats.days[today] ?? 0) + amount }
  // si tengono gli ultimi 1000 giorni con punti
  const keep = Object.keys(days).sort().slice(-1000)
  return { xp: stats.xp + amount, days: Object.fromEntries(keep.map((k) => [k, days[k]])) }
}

export const todayXp = (stats: Stats, now = new Date()) => stats.days[dayKey(now)] ?? 0

/** Giorni di fila con almeno un punto: oggi se hai già studiato, altrimenti da ieri. */
export function streak(stats: Stats, now = new Date()): number {
  let key = dayKey(now)
  if (!stats.days[key]) key = addDays(key, -1)
  let n = 0
  while (stats.days[key]) {
    n++
    key = addDays(key, -1)
  }
  return n
}

export function rank(xp: number) {
  const at = RANKS.filter(([from]) => xp >= from).length - 1
  const next = RANKS[at + 1]
  const from = RANKS[at][0]
  return { name: RANKS[at][1], next: next?.[1], left: next ? next[0] - xp : 0, progress: next ? (xp - from) / (next[0] - from) : 1 }
}

/** Punti da dati sconosciuti (salvataggio o backup): si tiene solo ciò che è valido. */
export function parseStats(data: any): Stats {
  const days: Record<string, number> = {}
  const entries = data?.days && typeof data.days === 'object' ? Object.entries(data.days) : []
  for (const [k, v] of entries) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number(v) > 0) days[k] = Number(v)
  return { xp: Math.max(0, Number(data?.xp) || 0), days }
}

function load(): Stats {
  try {
    return parseStats(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return { xp: 0, days: {} }
  }
}

// piccolo store esterno: nessun passaggio di props, tutte le schermate vedono lo stesso valore
let current = load()
const listeners = new Set<() => void>()

export function award(amount: number) {
  if (!(amount > 0)) return
  current = addXp(current, Math.round(amount))
  save()
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // memoria piena: i punti restano validi fino alla chiusura dell'app
  }
  listeners.forEach((l) => l())
}

/** Dal backup: per ogni giorno vale il valore più alto, così non si perde nulla. */
export function mergeStats(data: unknown) {
  const other = parseStats(data)
  const days = { ...current.days }
  for (const [k, v] of Object.entries(other.days)) days[k] = Math.max(days[k] ?? 0, v)
  current = { xp: Math.max(current.xp, other.xp), days }
  save()
}

export const getStats = () => current

export const useStats = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => current,
  )
