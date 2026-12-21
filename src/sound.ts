// Suoni brevi generati dal telefono stesso: nessun file audio da scaricare.
export type Sound = 'tap' | 'right' | 'wrong' | 'win' | 'flip' | 'slide'

// [frequenza, ritardo, durata, volume, frequenza finale]
type Note = [number, number, number, number, number?]

const NOTES: Record<Sound, Note[]> = {
  tap: [[520, 0, 0.07, 0.05, 780]],
  right: [[659, 0, 0.14, 0.09], [988, 0.09, 0.22, 0.09]],
  wrong: [[220, 0, 0.18, 0.1, 160], [165, 0.11, 0.22, 0.08]],
  win: [[523, 0, 0.18, 0.08], [659, 0.1, 0.18, 0.08], [784, 0.2, 0.18, 0.08], [1047, 0.3, 0.45, 0.09], [1568, 0.42, 0.5, 0.035]],
  flip: [[330, 0, 0.12, 0.05, 660]],
  slide: [[880, 0, 0.09, 0.025, 440]],
}

const LOUDNESS = 3.2 // le note erano troppo piano per uscire dall'altoparlante del telefono

let enabled = true
let context: AudioContext | undefined
let out: AudioNode | undefined
let keepAlive: HTMLAudioElement | undefined

/** Mezzo secondo di silenzio in formato WAV, per i vecchi iPhone senza audioSession. */
function silence(): string {
  const bytes = new Uint8Array(44 + 8000)
  const v = new DataView(bytes.buffer)
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF'); v.setUint32(4, 36 + 8000, true); text(8, 'WAVE'); text(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  text(36, 'data'); v.setUint32(40, 8000, true)
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
}

/** Su iPhone i suoni del sito tacciono con l'interruttore silenzioso: si chiede la categoria "riproduzione". */
export function unlockAudio() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session) {
    session.type = 'playback'
    return
  }
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) || keepAlive) return
  keepAlive = new Audio(silence())
  keepAlive.loop = true
  keepAlive.play().catch(() => {})
}

export const setSound = (on: boolean) => {
  enabled = on
  if (!on) keepAlive?.pause()
  else if (keepAlive?.paused) keepAlive.play().catch(() => {})
}

/** Il contesto audio dell'app (creato al primo uso, da chiamare dentro un tocco). */
export function getAudio(): AudioContext | undefined {
  if (typeof AudioContext === 'undefined') return undefined
  if (!context) {
    context = new AudioContext()
    // un compressore evita che le note più forti distorcano
    const limiter = context.createDynamicsCompressor()
    limiter.connect(context.destination)
    out = limiter
    unlockAudio()
  }
  // Safari sospende l'audio finché non c'è un tocco
  if (context.state !== 'running') context.resume().catch(() => {})
  return context
}

export function play(name: Sound) {
  if (!enabled) return
  const context = getAudio()
  if (!context) return
  const now = context.currentTime
  for (const [freq, delay, length, volume, end] of NOTES[name]) {
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = name === 'wrong' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(freq, now + delay)
    if (end) osc.frequency.exponentialRampToValueAtTime(end, now + delay + length)
    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.exponentialRampToValueAtTime(Math.min(volume * LOUDNESS, 0.5), now + delay + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + length)
    osc.connect(gain).connect(out!)
    osc.start(now + delay)
    osc.stop(now + delay + length + 0.02)
  }
}

/** Un clic leggero su ogni pulsante e link; le zone con data-quiet hanno già i loro suoni. */
export function listenForTaps() {
  const onClick = (event: MouseEvent) => {
    const target = (event.target as Element).closest?.('button, a[href], label.secondary, input[type="radio"]')
    if (!target || target.closest('[data-quiet]') || (target as HTMLButtonElement).disabled) return
    play('tap')
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
