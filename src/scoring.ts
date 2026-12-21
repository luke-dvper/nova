export const PASS_VOTE = 6
export const STAR_THRESHOLD = 0.6 // quota di risposte giuste che accende la stella

export interface Scored { stage: number; type: 'choice' | 'open'; score: number } // score 0..1

/** Voto in decimi (passo 0,5). Le domande aperte pesano il doppio. */
export function gradeTest(items: Scored[]) {
  let got = 0
  let total = 0
  const perStage = new Map<number, number[]>()
  for (const item of items) {
    const score = Math.min(1, Math.max(0, item.score || 0))
    const weight = item.type === 'open' ? 2 : 1
    got += score * weight
    total += weight
    perStage.set(item.stage, [...(perStage.get(item.stage) ?? []), score])
  }
  const vote = total ? Math.round((got / total) * 20) / 2 : 0
  const weak = [...perStage]
    .filter(([, scores]) => scores.reduce((a, b) => a + b, 0) / scores.length < STAR_THRESHOLD)
    .map(([stage]) => stage)
    .sort((a, b) => a - b)
  return { vote, weak }
}

/** Mescola le opzioni (i modelli tendono a mettere la risposta giusta sempre nello stesso posto). */
export function shuffleChoice<T extends { options: string[]; answer: number }>(choice: T, random = Math.random): T {
  const order = shuffle(choice.options.map((_, i) => i), random)
  return { ...choice, options: order.map((i) => choice.options[i]), answer: order.indexOf(choice.answer) }
}

export function shuffle<T>(list: readonly T[], random = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
