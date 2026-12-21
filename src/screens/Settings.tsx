import { useRef, useState } from 'react'
import type { ChangeEvent, Dispatch, SetStateAction } from 'react'
import { listModels, PROVIDER_IDS, PROVIDERS } from '../ai/providers.ts'
import { getStats, mergeStats } from '../stats.ts'
import { readBackup, saveCourses } from '../store.ts'
import type { Course, ProviderId, Settings as Data } from '../types.ts'
import { Status, ThemePicker, Top, useTask } from '../ui.tsx'

type Change = Dispatch<SetStateAction<Data>>

interface Props {
  settings: Data
  onChange: Change
  courses: Course[]
  onImport: (c: Course[]) => void
}

export function Settings({ settings, onChange, courses, onImport }: Props) {
  const [message, setMessage] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  async function exportBackup() {
    const file = new File([JSON.stringify({ courses, stats: getStats() })], 'nova-backup.json', { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
      return
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 8_000_000) throw new Error('File troppo grande per essere un backup di NOVA')
      const text = await file.text()
      const found = readBackup(text)
      if (!found.length) throw new Error('Nel file non ci sono percorsi leggibili')
      const ids = new Set(found.map((c) => c.id))
      const replaced = courses.filter((c) => ids.has(c.id)).length
      if (replaced && !confirm(`${replaced} percorsi esistono già: verranno sostituiti con quelli del backup, progressi compresi. Continuare?`)) {
        setMessage('')
        return
      }
      const merged = [...found, ...courses.filter((c) => !ids.has(c.id))]
      saveCourses(merged) // se non entra nella memoria, lo si scopre qui e non dopo
      onImport(merged)
      try {
        mergeStats(JSON.parse(text).stats)
      } catch {
        // backup senza punti: nulla da unire
      }
      setMessage(`Percorsi importati: ${found.length}.`)
    } catch (error) {
      setMessage(
        error instanceof DOMException && error.name === 'QuotaExceededError'
          ? 'Memoria piena: elimina qualche percorso e riprova.'
          : error instanceof SyntaxError || error instanceof DOMException
            ? 'Il file non è leggibile: non sembra un backup di NOVA.'
            : error instanceof Error
              ? error.message
              : 'File non leggibile',
      )
    }
  }

  return (
    <div className="page">
      <Top back="#/" title="Impostazioni" />
      <h2>Tema</h2>
      <ThemePicker value={settings.theme} onPick={(theme) => onChange((s) => ({ ...s, theme }))} />
      <label className="row">
        <input type="checkbox" checked={settings.sound} onChange={(e) => onChange((s) => ({ ...s, sound: e.target.checked }))} />
        Suoni dell’app
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={settings.voice === 'ai'}
          onChange={(e) => onChange((s) => ({ ...s, voice: e.target.checked ? 'ai' : 'sistema' }))}
        />
        Voce AI di Cosmo (Gemini, serve la chiave Gemini; se non risponde si usa la voce del telefono)
      </label>
      <h2>Intelligenza artificiale</h2>
      <p className="lead">
        Basta una chiave; con più di una, NOVA passa alla successiva quando finisce il limite gratuito.
      </p>
      <p className="hint">
        Le chiavi restano solo su questo dispositivo. Su iPhone inseriscile dopo aver aggiunto NOVA alla schermata Home.
      </p>
      {PROVIDER_IDS.map((id) => (
        <Provider key={id} id={id} settings={settings} onChange={onChange} />
      ))}

      <h2>Backup</h2>
      <p className="hint">Il file contiene percorsi e voti, non le chiavi.</p>
      <button className="secondary" onClick={exportBackup}>
        Esporta backup
      </button>
      <button className="secondary" onClick={() => picker.current?.click()}>
        Importa backup
      </button>
      <input ref={picker} type="file" accept="application/json,.json" onChange={importBackup} hidden />
      {message && <p className="notice" role="status">{message}</p>}
    </div>
  )
}

function Provider({ id, settings, onChange }: { id: ProviderId; settings: Data; onChange: Change }) {
  const provider = PROVIDERS[id]
  const saved = settings.keys[id]
  const [key, setKey] = useState('')
  const [models, setModels] = useState<string[]>([])
  const task = useTask()

  const verify = (value: string) =>
    task.run('Verifico la chiave…', async () => {
      const found = await listModels(id, value)
      setModels(found)
      // forma funzionale: un'altra chiave può essere stata salvata nel frattempo
      onChange((s) => ({
        ...s,
        keys: { ...s.keys, [id]: value },
        preferred: Object.values(s.keys).some(Boolean) ? s.preferred : id,
      }))
      setKey('')
    })

  function remove() {
    onChange((s) => ({
      ...s,
      keys: { ...s.keys, [id]: undefined },
      models: { ...s.models, [id]: undefined },
    }))
    setModels([])
  }

  return (
    <section className="block provider">
      <h2>{provider.name}</h2>
      {saved ? (
        <>
          <p className="ok">Chiave salvata (termina con {saved.slice(-4)})</p>
          <label className="row">
            <input type="radio" name="preferred" checked={settings.preferred === id} onChange={() => onChange({ ...settings, preferred: id })} />
            Usa per primo
          </label>
          <label className="field">
            Modello
            <select
              value={settings.models[id] ?? ''}
              onFocus={() => !models.length && verify(saved)}
              onChange={(e) => onChange({ ...settings, models: { ...settings.models, [id]: e.target.value || undefined } })}
            >
              <option value="">Scelta automatica</option>
              {[...new Set([...(settings.models[id] ? [settings.models[id]!] : []), ...models])].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <button className="secondary" onClick={remove}>
            Rimuovi chiave
          </button>
        </>
      ) : (
        <>
          <p>
            <a href={provider.keyUrl} target="_blank" rel="noreferrer">
              Crea la chiave gratuita
            </a>
          </p>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Incolla la chiave"
            aria-label={`Chiave ${provider.name}`}
            autoComplete="off"
          />
          <button className="primary" disabled={!key.trim() || !!task.busy} onClick={() => verify(key.trim())}>
            Verifica e salva
          </button>
        </>
      )}
      <Status task={task} />
    </section>
  )
}
