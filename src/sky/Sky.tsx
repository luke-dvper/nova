// Il cielo dietro l'app: stelle su tre profondità, costellazioni che si disegnano, stelle cadenti.
import { useEffect, useRef } from 'react'
import type { ThemeId } from '../theme.ts'
import { CONSTELLATIONS } from './constellations.ts'

const DRAW = 520 // ms per ogni linea
const HOLD = 6000
const FADE = 1600
const PAUSE = 900

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (v: number) => 1 - (1 - v) ** 4
const between = (a: number, b: number) => a + Math.random() * (b - a)

interface Actor { which: number; born: number; x: number; y: number; size: number; side: number }

// full: tutto; stars: niente costellazioni (la mappa è già una); calm: cielo smorzato per studiare
export type SkyMode = 'full' | 'stars' | 'calm'

export function Sky({ theme, mode }: { theme: ThemeId; mode: SkyMode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const modeRef = useRef(mode)
  const redraw = useRef<() => void>(undefined)

  useEffect(() => {
    modeRef.current = mode
    redraw.current?.()
  }, [mode])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const css = getComputedStyle(document.documentElement)
    const color = (name: string) => css.getPropertyValue(name).trim()
    const tints = [color('--star'), color('--star'), color('--star'), color('--star-warm'), color('--star-cool')]
    const line = color('--line')
    const ink = color('--dim')
    const density = Number(color('--star-density')) || 1
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = 0
    let height = 0
    let stars: { x: number; y: number; r: number; z: number; phase: number; speed: number; tint: string }[] = []
    let actors: Actor[] = []
    let nebula: HTMLCanvasElement | undefined
    let meteor: { x: number; y: number; born: number } | undefined
    let nextMeteor = performance.now() + between(2500, 6000)
    let next = Math.floor(Math.random() * CONSTELLATIONS.length)
    let frame = 0
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

    // spazio libero ai lati del contenuto: lì le costellazioni non passano sotto il testo
    const margin = () => (width - (document.querySelector('main')?.offsetWidth ?? width)) / 2

    function place(side: number, born: number): Actor {
      const which = next++ % CONSTELLATIONS.length
      const free = margin()
      if (free > 170) {
        const size = Math.min(250, free - 40)
        const x = between(20, free - size - 20) + (side === 0 ? 0 : width - free)
        return { which, born, x, y: between(70, height - size - 90), size, side }
      }
      if (width > 900) {
        // home su schermo largo: la zona vuota è sotto l'elenco dei percorsi
        const size = Math.min(230, width * 0.18)
        return { which, born, x: between(width * 0.56, width * 0.82 - size), y: between(height * 0.36, height * 0.58), size, side }
      }
      const size = Math.min(150, width * 0.36)
      return { which, born, x: between(12, width - size - 12), y: between(20, height * 0.2), size, side }
    }

    // nube di gas: tante macchie tenui lungo pochi filamenti, disegnate una volta sola
    function paintNebula() {
      const off = document.createElement('canvas')
      off.width = Math.ceil(width / 2)
      off.height = Math.ceil(height / 2)
      const n = off.getContext('2d')!
      n.globalCompositeOperation = 'lighter'
      const scale = Math.min(1, Math.max(0.5, width / 1100))
      for (const tone of ['--cloud-1', '--cloud-2', '--cloud-3'].map(color)) {
        let x = between(0, off.width)
        let y = between(0, off.height)
        let angle = between(0, Math.PI * 2)
        for (let i = 0; i < 70; i++) {
          angle += between(-0.6, 0.6)
          x = (x + Math.cos(angle) * 18 + off.width) % off.width
          y = (y + Math.sin(angle) * 14 + off.height) % off.height
          const r = between(24, 110) * scale
          const glow = n.createRadialGradient(x, y, 0, x, y, r)
          glow.addColorStop(0, tone)
          glow.addColorStop(1, 'transparent')
          n.globalAlpha = between(0.03, 0.1) * scale
          n.fillStyle = glow
          n.fillRect(x - r, y - r, r * 2, r * 2)
        }
      }
      return off
    }

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(520, Math.round((width * height) / 3800) * density)
      stars = Array.from({ length: count }, () => {
        const z = Math.random() ** 2
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.35 + z * 1.35,
          z: 0.15 + z,
          phase: Math.random() * Math.PI * 2,
          speed: between(0.0006, 0.0026),
          tint: tints[Math.floor(Math.random() * tints.length)],
        }
      })
      nebula = color('--cloud-1') ? paintNebula() : undefined
      const now = performance.now()
      actors = [place(0, now), place(1, now + (CONSTELLATIONS[0].lines.length * DRAW + HOLD) / 2)]
    }

    function dot(x: number, y: number, r: number, fill: string, alpha: number) {
      ctx.globalAlpha = alpha
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    function constellation(actor: Actor, now: number) {
      const shape = CONSTELLATIONS[actor.which]
      const age = still ? DRAW * shape.lines.length : now - actor.born
      if (age < 0) return
      const drawn = shape.lines.length * DRAW
      // su schermo stretto passano dietro al testo: più tenui
      const fade = clamp(1 - (age - drawn - HOLD) / FADE) * (width < 700 ? 0.55 : 1)
      const appear = easeOut(clamp(age / 700))
      const point = (i: number): [number, number] => [
        actor.x + shape.stars[i][0] * actor.size + pointer.x * 14,
        actor.y + shape.stars[i][1] * actor.size + pointer.y * 14,
      ]
      const reached = new Set([shape.lines[0][0]])

      ctx.strokeStyle = line
      ctx.lineWidth = 1
      shape.lines.forEach(([a, b], i) => {
        const p = easeOut(clamp((age - i * DRAW) / DRAW))
        if (p <= 0) return
        const [ax, ay] = point(a)
        const [bx, by] = point(b)
        ctx.globalAlpha = 0.55 * fade
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(ax + (bx - ax) * p, ay + (by - ay) * p)
        ctx.stroke()
        reached.add(a)
        if (p < 1) dot(ax + (bx - ax) * p, ay + (by - ay) * p, 1.8, tints[0], fade) // la punta che disegna
        else reached.add(b)
      })

      shape.stars.forEach((_, i) => {
        const [x, y] = point(i)
        const on = reached.has(i)
        if (on) dot(x, y, 7, line, 0.14 * fade * appear)
        dot(x, y, on ? 2.3 : 1.4, tints[0], (on ? 1 : 0.6) * fade * appear)
      })

      ctx.globalAlpha = 0.75 * fade * easeOut(clamp((age - drawn) / 900))
      ctx.fillStyle = ink
      ctx.font = '13px "Atkinson Hyperlegible", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(shape.name, actor.x + actor.size / 2 + pointer.x * 14, actor.y + actor.size + 20 + pointer.y * 14)

      if (age > drawn + HOLD + FADE + PAUSE) Object.assign(actor, place(actor.side, now))
    }

    function shooting(now: number) {
      if (!meteor && now > nextMeteor) meteor = { x: between(width * 0.25, width), y: between(0, height * 0.35), born: now }
      if (!meteor) return
      const t = (now - meteor.born) / 900
      if (t >= 1) {
        meteor = undefined
        nextMeteor = now + between(5000, 12000)
        return
      }
      const x = meteor.x - t * 340
      const y = meteor.y + t * 170
      const trail = ctx.createLinearGradient(x, y, x + 90, y - 45)
      trail.addColorStop(0, tints[0])
      trail.addColorStop(1, 'transparent')
      ctx.globalAlpha = Math.sin(Math.PI * t) * 0.9
      ctx.strokeStyle = trail
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 90, y - 45)
      ctx.stroke()
    }

    function draw(now: number) {
      ctx.clearRect(0, 0, width, height)
      pointer.x += (pointer.tx - pointer.x) * 0.05
      pointer.y += (pointer.ty - pointer.y) * 0.05
      const quiet = modeRef.current === 'calm'

      if (nebula) {
        ctx.globalAlpha = quiet ? 0.45 : 1
        const sway = still ? 0 : now / 9000
        ctx.drawImage(nebula, -20 + Math.sin(sway) * 16 + pointer.x * 8, -20 + Math.cos(sway) * 12 + pointer.y * 8, width + 40, height + 40)
      }
      for (const s of stars) {
        const twinkle = still ? 0.8 : 0.62 + 0.38 * Math.sin(now * s.speed + s.phase)
        // le stelle vicine scorrono più in fretta di quelle lontane
        const x = (s.x + (still ? 0 : now * 0.0018 * s.z) + pointer.x * 22 * s.z + width) % width
        dot(x, s.y + pointer.y * 16 * s.z, s.r, s.tint, twinkle * (quiet ? 0.35 : 0.9))
      }
      // due insieme solo se ci sono due margini liberi
      if (modeRef.current === 'full') actors.slice(0, margin() > 170 ? 2 : 1).forEach((a) => constellation(a, now))
      if (!quiet && !still) shooting(now)
      ctx.globalAlpha = 1
    }

    function loop(now: number) {
      draw(now)
      frame = requestAnimationFrame(loop)
    }

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.tx = e.clientX / width - 0.5
      pointer.ty = e.clientY / height - 0.5
    }
    const onResize = () => {
      // su iPhone la barra del browser cambia l'altezza mentre si scorre: non ridisegnare il cielo per questo
      if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 120) return
      resize()
      if (still) draw(performance.now())
    }

    resize()
    if (still) {
      redraw.current = () => draw(performance.now())
      draw(performance.now())
    } else {
      frame = requestAnimationFrame(loop)
      window.addEventListener('pointermove', onPointer)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      redraw.current = undefined
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', onResize)
    }
  }, [theme])

  return (
    <div className="backdrop" aria-hidden="true">
      <canvas ref={ref} />
      <div className="horizon" />
    </div>
  )
}
