export const THEMES = [
  { id: 'orbita', name: 'Orbita', note: 'Alba vista dallo spazio' },
  { id: 'nebulosa', name: 'Nebulosa', note: 'Nubi di gas colorate' },
  { id: 'vuoto', name: 'Vuoto', note: 'Nero, essenziale' },
  { id: 'giorno', name: 'Giorno', note: 'Chiaro, cielo del mattino' },
  { id: 'carta', name: 'Carta', note: 'Bianco, essenziale' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export function applyTheme(theme: ThemeId) {
  const root = document.documentElement
  root.dataset.theme = theme
  const color = getComputedStyle(root).getPropertyValue('--bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}
