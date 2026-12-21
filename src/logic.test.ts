import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractJson, parseGrades, parseLesson, parsePlan, parseTest } from './ai/parse.ts'
import { fastOrder, rankModels } from './ai/providers.ts'
import { deriveNotes, deriveSlides } from './notes.ts'
import { parseNotes, parseSlides } from './ai/parse.ts'
import { demoCourse } from './demo.ts'
import { afterGame, afterReview, dueCount, grade, miss } from './review.ts'
import { pickRounds, questionKey, sameQuestion, unique } from './rounds.ts'
import { gradeTest, shuffle, shuffleChoice } from './scoring.ts'
import { addDays, addXp, parseStats, rank, streak, todayXp } from './stats.ts'
import type { Stats } from './stats.ts'
import { readBackup } from './store.ts'

test('voto in decimi, domande aperte doppie, tappe deboli', () => {
  const result = gradeTest([
    { stage: 0, type: 'choice', score: 1 },
    { stage: 0, type: 'choice', score: 1 },
    { stage: 1, type: 'choice', score: 0 },
    { stage: 1, type: 'open', score: 0.5 },
  ])
  assert.deepEqual(result, { vote: 6, weak: [1] })
  assert.equal(gradeTest([]).vote, 0)
  assert.equal(gradeTest([{ stage: 0, type: 'open', score: 7 }]).vote, 10)
})

test('shuffle non perde elementi e la risposta giusta resta giusta', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4])
  for (let i = 0; i < 20; i++) {
    const c = shuffleChoice({ options: ['a', 'b', 'c'], answer: 2 })
    assert.equal(c.options[c.answer], 'c')
  }
})

test('JSON estratto anche dentro testo, risposte incomplete rifiutate', () => {
  assert.deepEqual(extractJson('ecco:\n```json\n{"a":1}\n```'), { a: 1 })
  assert.throws(() => extractJson('niente'))
  assert.deepEqual(extractJson('```json\n{"a":1}\n```\nUsa la sintassi {x}'), { a: 1 })
  assert.throws(() => parsePlan({ stages: [{ title: 'una sola' }] }))
  const many = { stages: Array.from({ length: 20 }, (_, i) => ({ title: 't' + i })) }
  assert.equal(parsePlan(many, 'veloce').length, 4)
  assert.equal(parsePlan(many, 'approfondito').length, 16)
  assert.throws(() => parsePlan({ stages: many.stages.slice(0, 4) }, 'approfondito'))
  assert.throws(() => parseLesson({ feed: [] }))
  assert.throws(() => parseTest({ questions: [] }, 3))
  assert.throws(() => parseGrades({ grades: [] }, 1))
})

test('quiz con indice sbagliato scartato', () => {
  const card = { title: 't', body: 'b' }
  const q = { q: 'q', options: ['a', 'b'], answer: 1 }
  const lesson = parseLesson({ feed: [card, card, card], quiz: [q, q, { ...q, answer: 9 }] })
  assert.equal(lesson.quiz.length, 2)
  assert.equal(lesson.feed[0].kind, 'idea')
})

test('dati sporchi dall’AI: indice allineato, doppioni via, voti riportati a 0-1', () => {
  const card = { title: 't', body: 'b' }
  const q = { q: 'q', options: ['', 'A', 'B', 'B'], answer: 1 }
  const lesson = parseLesson({
    feed: [card, card, card],
    quiz: [q, q],
    pairs: [{ a: '1', b: 'Y' }, { a: '2', b: 'Y' }, { a: '1', b: 'Z' }],
    fill: [{ sentence: 'x ___', answer: 'di', options: ['di', 'di'] }],
  })
  assert.deepEqual(lesson.quiz[0].options, ['A', 'B'])
  assert.equal(lesson.quiz[0].answer, 0)
  assert.equal(lesson.pairs.length, 1)
  assert.equal(lesson.fill.length, 0)
  const scores = parseGrades({ grades: [{ score: 0.5 }, { score: 3 }, { score: 80 }] }, 3).map((g) => g.score)
  assert.deepEqual(scores, [0.5, 0.3, 0.8])
})

test('domande doppie scartate, quelle già viste passano in fondo', () => {
  assert.equal(sameQuestion('Da dove parte l’esecuzione?', 'Da dove parte l\'esecuzione ?'), true)
  assert.equal(sameQuestion('Quanto vale 7 / 2 tra int?', 'Quanto vale 9 / 4 tra int?'), false)
  assert.equal(sameQuestion('Quanto vale 7 / 2 ?', 'Quanto vale 7 * 2 ?'), false)
  assert.equal(sameQuestion('Cosa significa «дом»?', 'Cosa significa «кот»?'), false)
  assert.equal(sameQuestion('Cosa fa il comando ls?', 'Cosa fa il comando cd?'), false)
  assert.equal(unique(['Cosa produce javac?', 'cosa PRODUCE javac', 'Cosa fa final?'], (q) => q).length, 2)
  const pool = ['alfa uno', 'beta due', 'gamma tre', 'delta quattro']
  const seen = { [questionKey('alfa uno')]: 1, [questionKey('beta due')]: 1 }
  assert.deepEqual(pickRounds(pool, (q) => q, seen, 2).sort(), ['delta quattro', 'gamma tre'])
  for (const stage of demoCourse.stages) {
    if (!stage.lesson) continue
    const all = [...stage.lesson.quiz.map((q) => q.q), ...stage.lesson.truefalse.map((q) => q.s)]
    assert.equal(unique(all, (q) => q).length, all.length)
  }
})

test('il corso dimostrativo è valido e sopravvive al backup', () => {
  for (const stage of demoCourse.stages) if (stage.lesson) parseLesson(stage.lesson)
  const [restored] = readBackup(JSON.stringify({ courses: [demoCourse] }))
  assert.equal(restored.stages.length, demoCourse.stages.length)
  assert.equal(restored.demoTest?.length, demoCourse.demoTest?.length)
  assert.throws(() => readBackup('{}'))
})

test('scelta dei modelli: solo gratuiti e adatti, lite come riserva', () => {
  const gemini = rankModels('gemini', [
    'gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash-image', 'gemini-4-pro',
  ])
  assert.deepEqual(gemini.slice(0, 2), ['gemini-3.8-flash', 'gemini-3.5-flash-lite'])
  assert.equal(gemini.includes('gemini-4-pro'), false)
  assert.deepEqual(rankModels('openrouter', ['x/paid', 'meta/llama:free']), ['meta/llama:free'])
  assert.equal(rankModels('groq', ['whisper-large', 'llama-3.3-70b-versatile'])[0], 'llama-3.3-70b-versatile')
})

test('serie di giorni, grado e obiettivo', () => {
  const at = (d: string) => new Date(`${d}T12:00:00`)
  let s: Stats = { xp: 0, days: {} }
  for (const d of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31', '2026-04-01']) s = addXp(s, 10, at(d))
  assert.equal(streak(s, at('2026-04-01')), 5) // a cavallo del mese
  assert.equal(streak(s, at('2026-04-02')), 5) // ieri vale ancora: oggi non hai ancora studiato
  assert.equal(streak(s, at('2026-04-03')), 0)
  assert.equal(todayXp(s, at('2026-04-01')), 10)
  assert.equal(addDays('2026-03-28', 7), '2026-04-04')
  assert.equal(rank(0).name, 'Cadetto')
  assert.equal(rank(350).name, 'Navigatore')
  assert.equal(rank(99999).progress, 1)
})

test('ripasso: sbagliata torna presto, giusta va sempre più avanti', () => {
  const today = '2026-05-10'
  const wrong = miss(undefined, today)
  assert.equal(wrong.due, today)
  const a = grade(wrong, true, today)
  const b = grade(a, true, a.due)
  const c = grade(b, true, b.due)
  assert.deepEqual([a.iv, b.iv, c.iv > b.iv], [1, 3, true])
  assert.equal(grade(c, false, today).due, '2026-05-11')
  assert.ok(grade(c, false, today).ease >= 1.3)
  // nel gioco una risposta giusta non crea memoria dal nulla
  const course = { ...demoCourse, memory: undefined }
  assert.equal(afterGame(course, 0, 'Quanto fa?', true, today), course)
  const marked = afterGame(course, 0, 'Quanto fa?', false, today)
  assert.equal(Object.values(marked.memory!)[0].due, today)
  assert.equal(dueCount([marked], today), 0) // la domanda non esiste nel corso: niente carta fantasma
  const q = demoCourse.stages[0].lesson!.quiz[0]
  const real = afterGame(course, 0, q.q, false, today)
  assert.equal(dueCount([real], today), 1)
  assert.equal(dueCount([real], '2026-05-09'), 0)
})

test('ripasso: ripetere nello stesso giorno non fa saltare le scadenze, una domanda vale una volta', () => {
  const today = '2026-05-10'
  const q = demoCourse.stages[0].lesson!.quiz[0]
  const base = { ...demoCourse, memory: undefined }
  let c = afterGame(base, 0, q.q, false, today)
  for (let i = 0; i < 5; i++) c = afterReview(c, 0, q.q, true, today)
  const key = Object.keys(c.memory!)[0]
  assert.equal(c.memory![key].due, '2026-05-11') // un solo passo avanti
  assert.equal(afterReview(c, 0, q.q, true, '2026-05-10'), c)
  const again = afterReview(afterGame(base, 0, q.q, false, today), 0, q.q, false, today)
  assert.equal(again.memory![key].due, '2026-05-11')
})

test('backup: id doppi nello stesso file, punti da dati sporchi', () => {
  const [one] = [demoCourse]
  assert.equal(readBackup(JSON.stringify({ courses: [one, { ...one, skill: 'Altro' }] })).length, 1)
  assert.deepEqual(parseStats({ xp: 'x', days: { '2026-01-01': 5, cattivo: 3, '2026-01-02': -1 } }), { xp: 0, days: { '2026-01-01': 5 } })
})

test('correzione: modelli veloci per primi, risposta giusta letta dal JSON', () => {
  assert.deepEqual(fastOrder('gemini', ['gemini-2.5-flash', 'gemini-2.5-flash-lite']), ['gemini-2.5-flash-lite', 'gemini-2.5-flash'])
  assert.equal(fastOrder('groq', ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile'])[0], 'llama-3.3-70b-versatile')
  const [g] = parseGrades({ grades: [{ score: 0.4, feedback: 'quasi', ideal: 'System.out.println("Ciao");' }] }, 1)
  assert.equal(g.ideal, 'System.out.println("Ciao");')
  assert.equal(parseGrades({ grades: [{ score: 1 }] }, 1)[0].ideal, '')
})

test('appunti e slide: lettura dall AI e ricavo dalla spiegazione', () => {
  assert.equal(parseNotes({ notes: [{ heading: 'A', text: 'x' }, { heading: '', text: 'y' }, { heading: 'B', points: ['p'] }] }).length, 2)
  assert.equal(parseNotes('rotto').length, 0)
  assert.equal(parseSlides([{ title: 'T', bullets: ['a', '', 'b'] }])[0].bullets.length, 2)
  const stage = { title: 'S', goal: 'G', lesson: { summary: [{ heading: 'H', text: 'Uno. Due! Tre? Quattro. Cinque.' }] } } as never
  const notes = deriveNotes(stage)
  assert.deepEqual(notes[0].points, ['Tre?', 'Quattro.', 'Cinque.'])
  const slides = deriveSlides('Skill', stage, notes)
  assert.deepEqual(slides.map((s) => s.title), ['Skill', 'H', 'Da ricordare'])
})
