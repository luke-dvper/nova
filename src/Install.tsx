import { useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import './install.css'

const KEY = 'nova.install'

function needsIosHint() {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const safari = !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches
  let seen = false
  try { seen = localStorage.getItem(KEY) === '1' } catch {}
  return ios && safari && !standalone && !seen
}

function Share() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H6.5A1.5 1.5 0 0 0 5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7a1.5 1.5 0 0 0-1.5-1.5H17" />
    </svg>
  )
}

export function Install() {
  const [hint, setHint] = useState(needsIosHint)
  const [fresh, setFresh] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [home, setHome] = useState(() => /^#?\/?$/.test(location.hash))
  const update = useRef<(reload?: boolean) => Promise<void>>(undefined)

  useEffect(() => {
    let reg: ServiceWorkerRegistration | undefined
    update.current = registerSW({
      onNeedRefresh: () => setFresh(true),
      onRegisteredSW: (_, r) => { reg = r },
    })
    const recheck = () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}) }
    const route = () => setHome(/^#?\/?$/.test(location.hash))
    addEventListener('hashchange', route)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    document.addEventListener('visibilitychange', recheck)
    addEventListener('online', on)
    addEventListener('offline', off)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      removeEventListener('hashchange', route)
      removeEventListener('online', on)
      removeEventListener('offline', off)
    }
  }, [])

  const closeHint = () => {
    try { localStorage.setItem(KEY, '1') } catch {}
    setHint(false)
  }

  return (
    <div className="install">
      {fresh && home && (
        <section className="install-card" role="status" aria-label="Aggiornamento">
          <div className="install-body">
            <strong>Nuova versione pronta</strong>
            <span>Aggiorna quando hai finito quello che stai facendo.</span>
          </div>
          <div className="install-actions">
            <button type="button" className="secondary" onClick={() => setFresh(false)}>Dopo</button>
            <button type="button" className="primary" onClick={() => update.current?.(true)}>Aggiorna</button>
          </div>
        </section>
      )}
      {hint && home && (
        <section className="install-card" aria-label="Installa NOVA">
          <div className="install-body">
            <strong>Tieni NOVA sulla Home</strong>
            <span>
              Tocca <span className="install-share"><Share /> Condividi</span> in Safari, poi <em>Aggiungi alla schermata Home</em>. Si apre a schermo intero e funziona anche offline.
            </span>
          </div>
          <button type="button" className="icon-button" aria-label="Chiudi" onClick={closeHint}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </section>
      )}
      {!online && <p className="install-offline" role="status"><i aria-hidden="true" />Offline</p>}
    </div>
  )
}
