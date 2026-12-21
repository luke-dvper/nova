// La voce di Cosmo: voce AI di Gemini (gratis) oppure la voce del telefono.
import { explain, speechFrom } from './ai/providers.ts'
import { getAudio, unlockAudio } from './sound.ts'

export interface Spoken {
  used: 'ai' | 'sistema'
  note?: string // perché si è usata la voce del telefono
}

let turn = 0 // ogni nuova lettura annulla la precedente
let playing: AudioBufferSourceNode | undefined
let held: SpeechSynthesisUtterance[] = [] // Safari butta via le frasi non referenziate: si tengono qui
const cache = new Map<string, AudioBuffer>()

export function stopVoice() {
  turn++
  try {
    playing?.stop()
  } catch {
    // già finita
  }
  playing = undefined
  held = []
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}

/** PCM a 16 bit mono (come lo manda Gemini) in un buffer riproducibile. */
function decode(ctx: AudioContext, base64: string, mime: string): AudioBuffer {
  const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000)
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const samples = new DataView(bytes.buffer)
  const buffer = ctx.createBuffer(1, Math.floor(bytes.length / 2), rate)
  const channel = buffer.getChannelData(0)
  for (let i = 0; i < channel.length; i++) channel[i] = samples.getInt16(i * 2, true) / 32768
  return buffer
}

async function aiBuffer(ctx: AudioContext, key: string, text: string): Promise<AudioBuffer> {
  const hit = cache.get(text)
  if (hit) return hit
  const { data, mime } = await speechFrom(key, `Leggi in italiano, con voce calda e chiara: ${text}`)
  const buffer = decode(ctx, data, mime)
  cache.set(text, buffer)
  if (cache.size > 24) cache.delete(cache.keys().next().value!)
  return buffer
}

/** Scarica in anticipo la lettura successiva, così al cambio scheda la voce parte subito. */
export function warm(key: string | undefined, text: string | undefined) {
  const ctx = getAudio()
  if (key && text && ctx && !cache.has(text)) aiBuffer(ctx, key, text).catch(() => {})
}

function bestVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('it'))
  const score = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|siri|neural|natural/i.test(v.name) ? 3 : 0) + (v.lang.replace('_', '-') === 'it-IT' ? 1 : 0) - (/compact/i.test(v.name) ? 1 : 0)
  return voices.sort((a, b) => score(b) - score(a))[0]
}

/** Frasi di al massimo ~200 caratteri: i testi lunghi si bloccano a metà su alcuni telefoni. */
function sentences(text: string): string[] {
  const out: string[] = []
  for (const s of text.split(/(?<=[.!?;:])\s+/)) {
    if (out.length && out.at(-1)!.length + s.length < 200) out[out.length - 1] += ` ${s}`
    else out.push(s)
  }
  return out
}

function speakSystem(text: string) {
  if (!('speechSynthesis' in window)) return
  const voice = bestVoice()
  const say = () => {
    held = sentences(text).map((s) => {
      const u = new SpeechSynthesisUtterance(s)
      u.lang = 'it-IT'
      u.rate = 0.98
      if (voice) u.voice = voice
      return u
    })
    held.forEach((u) => speechSynthesis.speak(u))
  }
  // Safari non parla se si chiama speak() subito dopo cancel()
  if (speechSynthesis.speaking || speechSynthesis.pending) {
    speechSynthesis.cancel()
    setTimeout(say, 80)
  } else say()
}

/** Da chiamare dentro un tocco: sblocca l'audio e sceglie la voce. Mai lancia errori. */
export async function speak(text: string, key?: string): Promise<Spoken> {
  stopVoice()
  const mine = turn
  const ctx = getAudio()
  unlockAudio()
  let note: string | undefined
  if (key && ctx) {
    // la voce di sistema va "preparata" dentro il tocco, per poterla usare se l'AI non risponde
    if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(''))
    try {
      const buffer = await aiBuffer(ctx, key, text)
      if (mine !== turn) return { used: 'ai' } // nel frattempo l'utente ha cambiato idea
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      source.start()
      playing = source
      return { used: 'ai' }
    } catch (error) {
      if (mine !== turn) return { used: 'ai' }
      note = `Voce AI non disponibile (${explain(error)}). Uso la voce del telefono.`
    }
  }
  speakSystem(text)
  return { used: 'sistema', note }
}
