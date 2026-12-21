import type { Depth, Level } from './types.ts'

export interface DiplomaOptions {
  skill: string
  vote: number
  stages: number
  date: Date
  level: Level
  depth?: Depth
}

const W = 1080
const H = 1350
const STAR = 'M0-11 2.4-2.4 11 0 2.4 2.4 0 11-2.4 2.4-11 0-2.4-2.4Z'

/** Generatore deterministico: stesso testo, stessa sequenza. */
export function seeded(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    return ((h >>> 0) % 1000) / 1000
  }
}

/** Punti della costellazione in 0..1, a zigzag come nel cielo dell'app. */
export function constellation(seed: string, count: number) {
  const random = seeded(seed)
  return Array.from({ length: count }, (_, i) => ({
    x: count === 1 ? 0.5 : ((i % 2 ? 62 : 22) + random() * 16) / 100,
    y: count > 1 ? i / (count - 1) : 0.5,
  }))
}

/** A capo per parole; una parola più larga della riga viene spezzata per lettere. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let rest = word
    while (measure(rest) > maxWidth && rest.length > 1) {
      if (line) lines.push(line)
      let cut = rest.length - 1
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--
      lines.push(rest.slice(0, cut))
      rest = rest.slice(cut)
      line = ''
    }
    const next = line ? `${line} ${rest}` : rest
    if (line && measure(next) > maxWidth) {
      lines.push(line)
      line = rest
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

type Ctx = CanvasRenderingContext2D

function readTheme() {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    bg: v('--bg', '#0b1020'),
    text: v('--text', '#f3f6fb'),
    accent: v('--accent', '#f2b45a'),
    lit: v('--lit', '#f7d774'),
    edge: v('--edge', '#3d4f7a'),
    display: v('--display', 'system-ui, sans-serif'),
    body: v('--body', 'system-ui, sans-serif'),
  }
}

/** Risolve qualsiasi colore CSS (anche oklch) in [r,g,b] passando da un pixel. */
function toRgb(color: string): [number, number, number] {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.fillStyle = color
  x.fillRect(0, 0, 1, 1)
  const d = x.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

const rgba = ([r, g, b]: number[], a: number) => `rgba(${r},${g},${b},${a})`

function star(ctx: Ctx, x: number, y: number, r: number, fill: string, alpha = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / 11, r / 11)
  ctx.globalAlpha = alpha
  ctx.fillStyle = fill
  ctx.fill(new Path2D(STAR))
  ctx.restore()
}

function spaced(ctx: Ctx, px: number) {
  if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`
}

export async function makeDiploma(o: DiplomaOptions): Promise<Blob> {
  const t = readTheme()
  await document.fonts.ready
  await Promise.all([document.fonts.load(`800 100px ${t.display}`), document.fonts.load(`400 30px ${t.body}`)])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas non disponibile')

  const bg = toRgb(t.bg)
  const dark = bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 < 128
  const random = seeded(`diploma:${o.skill}`)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // sfondo a tinta piana e vignettatura sottile
  ctx.fillStyle = t.bg
  ctx.fillRect(0, 0, W, H)
  const vig = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.35, W / 2, H / 2, H * 0.85)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, dark ? 'rgba(0,0,0,0.38)' : rgba(toRgb(t.edge), 0.35))
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, W, H)

  const box = { x: 250, y: 215, w: 580, h: 390 }
  const pts = constellation(o.skill, Math.max(1, o.stages)).map((p) => ({
    x: box.x + ((p.x - 0.2) / 0.6) * box.w,
    y: box.y + p.y * box.h,
  }))

  // campo di stelle
  for (let i = 0; i < 280; i++) {
    const x = random() * W
    const y = random() * H
    const r = 0.6 + random() * 1.5
    ctx.globalAlpha = 0.12 + random() * 0.4
    ctx.fillStyle = t.text
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 14; i++) {
    const x = random() * W
    const y = random() * H
    const r = 5 + random() * 6
    const alpha = 0.35 + random() * 0.3
    // niente stelline decorative sopra la costellazione o sul testo
    const onText = (y > 90 && y < 170) || (y > 650 && y < 1240 && x > 100 && x < W - 100)
    if (onText || pts.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) continue
    star(ctx, x, y, r, t.lit, alpha)
  }
  ctx.globalAlpha = 1

  // cornice
  ctx.strokeStyle = t.edge
  ctx.lineWidth = 2
  ctx.strokeRect(48, 48, W - 96, H - 96)

  // intestazione
  ctx.fillStyle = t.accent
  ctx.font = `800 30px ${t.display}`
  spaced(ctx, 9)
  ctx.fillText('DIPLOMA STELLARE', W / 2, 150)
  spaced(ctx, 0)

  // costellazione del percorso
  const last = pts[pts.length - 1]
  const halo = ctx.createRadialGradient(last.x, last.y, 0, last.x, last.y, 190)
  halo.addColorStop(0, rgba(toRgb(t.lit), 0.38))
  halo.addColorStop(1, rgba(toRgb(t.lit), 0))
  ctx.fillStyle = halo
  ctx.fillRect(last.x - 190, last.y - 190, 380, 380)
  ctx.strokeStyle = t.accent
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()
  ctx.globalAlpha = 1
  pts.forEach((p, i) => star(ctx, p.x, p.y, i === pts.length - 1 ? 40 : 17, t.lit))

  // nome dell'abilità: font ridotto finché sta in 3 righe senza tagli
  ctx.fillStyle = t.text
  ctx.font = `700 26px ${t.body}`
  ctx.globalAlpha = 0.8
  ctx.fillText('ha completato il percorso', W / 2, 690)
  ctx.globalAlpha = 1
  const maxW = W - 220
  const area = { top: 715, height: 240 }
  const words = o.skill.split(/\s+/).filter(Boolean)
  let size = 124
  let lines: string[] = []
  for (; size >= 40; size -= 4) {
    ctx.font = `800 ${size}px ${t.display}`
    const measure = (s: string) => ctx.measureText(s).width
    lines = wrapText(o.skill, maxW, measure)
    // preferisce ridurre il font piuttosto che spezzare una parola
    const intact = words.every((w) => measure(w) <= maxW)
    if (intact && lines.length <= 3 && lines.length * size * 1.08 <= area.height) break
  }
  size = Math.max(size, 40) // il ciclo finisce a 36 se nemmeno 40 basta: righe e font devono restare coerenti
  ctx.font = `800 ${size}px ${t.display}`
  const lh = size * 1.08
  const top = area.top + (area.height - lines.length * lh) / 2
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + lh * i + size * 0.82))

  // voto
  const num = o.vote.toLocaleString('it-IT')
  ctx.font = `800 190px ${t.display}`
  const nw = ctx.measureText(num).width
  ctx.font = `800 70px ${t.display}`
  const sw = ctx.measureText('/10').width
  const x0 = (W - nw - sw - 14) / 2
  ctx.textAlign = 'left'
  ctx.fillStyle = t.lit
  ctx.font = `800 190px ${t.display}`
  ctx.fillText(num, x0, 1110)
  ctx.fillStyle = t.text
  ctx.globalAlpha = 0.75
  ctx.font = `800 70px ${t.display}`
  ctx.fillText('/10', x0 + nw + 14, 1110)
  ctx.globalAlpha = 1
  ctx.textAlign = 'center'

  // data, livello, firma
  ctx.fillStyle = t.text
  ctx.font = `700 34px ${t.body}`
  ctx.fillText(o.date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1172)
  ctx.globalAlpha = 0.75
  ctx.font = `400 28px ${t.body}`
  ctx.fillText(`Livello ${o.level}${o.depth ? ` · percorso ${o.depth}` : ''} · ${o.stages} ${o.stages === 1 ? 'tappa' : 'tappe'}`, W / 2, 1214)
  ctx.globalAlpha = 1
  ctx.fillStyle = t.accent
  ctx.font = `800 30px ${t.display}`
  spaced(ctx, 12)
  ctx.fillText('NOVA', W / 2, 1268)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png non generato'))), 'image/png'),
  )
}

/** Condivide il PNG (iPhone) o lo scarica. L'annullamento dell'utente non è un errore. */
export async function saveDiploma(o: DiplomaOptions) {
  const blob = await makeDiploma(o)
  const name = `diploma-nova-${o.skill.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'abilita'}.png`
  const file = new File([blob], name, { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Il mio diploma NOVA' })
      return
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return
    // la condivisione è fallita (es. gesto scaduto): ripiega sul download
  }
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
