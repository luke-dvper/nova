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

let enabled = true
let context: AudioContext | undefined

export const setSound = (on: boolean) => {
  enabled = on
}

export function play(name: Sound) {
  if (!enabled || typeof AudioContext === 'undefined') return
  context ??= new AudioContext()
  // Safari sospende l'audio finché non c'è un tocco
  if (context.state !== 'running') context.resume().catch(() => {})
  const now = context.currentTime
  for (const [freq, delay, length, volume, end] of NOTES[name]) {
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = name === 'wrong' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(freq, now + delay)
    if (end) osc.frequency.exponentialRampToValueAtTime(end, now + delay + length)
    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.exponentialRampToValueAtTime(volume, now + delay + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + length)
    osc.connect(gain).connect(context.destination)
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
