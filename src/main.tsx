import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { Component, StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './styles.css'

// se una schermata si rompe, niente pagina bianca: un messaggio e un pulsante per ripartire
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main>
        <div className="page">
          <h1>Qualcosa si è inceppato</h1>
          <p className="lead">I tuoi percorsi non sono stati toccati. Riavvia NOVA e riprova.</p>
          <button className="primary" onClick={() => (location.hash = '#/', location.reload())}>
            Riavvia
          </button>
        </div>
      </main>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
)
