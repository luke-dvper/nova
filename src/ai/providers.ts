// Chiamate dirette dal telefono ai provider gratuiti, con la chiave dell'utente. Nessun server.
import type { ProviderId, Settings } from '../types.ts'

export const PROVIDERS: Record<ProviderId, { name: string; base: string; keyUrl: string }> = {
  gemini: {
    name: 'Google Gemini',
    base: 'https://generativelanguage.googleapis.com/v1beta',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys' },
  openrouter: {
    name: 'OpenRouter',
    base: 'https://openrouter.ai/api/v1',
    keyUrl: 'https://openrouter.ai/settings/keys',
  },
}
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[]

export interface Message { role: 'user' | 'assistant'; text: string }

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const version = (id: string) => Number(/\d+(\.\d+)?/.exec(id)?.[0] ?? 0)

const PREFERENCE: Record<'groq' | 'openrouter', RegExp[]> = {
  groq: [/gpt-oss-120b/, /llama-3\.3-70b/, /kimi/, /qwen/, /gpt-oss/, /llama/],
  openrouter: [/^openrouter\/free$/, /gpt-oss-120b/, /llama/, /qwen/, /deepseek/, /gemma/],
}

/** Per correzioni e chat: prima i modelli più veloci (Gemini "lite", Llama su Groq). */
export function fastOrder(provider: ProviderId, ids: string[]): string[] {
  if (provider === 'gemini') return [...ids.filter((id) => id.includes('lite')), ...ids.filter((id) => !id.includes('lite'))]
  if (provider !== 'groq') return ids
  const speed = (id: string) => {
    const i = [/llama-3\.3-70b/, /llama/, /qwen/].findIndex((re) => re.test(id))
    return i < 0 ? 9 : i
  }
  return [...ids].sort((a, b) => speed(a) - speed(b))
}

/** Ordina i modelli disponibili dal più adatto al meno adatto. */
export function rankModels(provider: ProviderId, ids: string[]): string[] {
  if (provider === 'gemini') {
    const usable = ids
      .filter((id) => /^gemini-.*flash/.test(id))
      .filter((id) => !/image|tts|live|audio|embed|preview|exp|thinking/.test(id))
      .sort((a, b) => version(b) - version(a) || a.length - b.length)
    const full = usable.filter((id) => !id.includes('lite'))
    const lite = usable.filter((id) => id.includes('lite'))
    // prima il migliore, poi subito il "lite": ha limiti gratuiti molto più alti
    return [...full.slice(0, 1), ...lite.slice(0, 1), ...full.slice(1), ...lite.slice(1)]
  }
  const usable = ids.filter((id) => !/whisper|tts|guard|orpheus|playai|compound|embed|vision/.test(id))
  const free =
    provider === 'openrouter' ? usable.filter((id) => id.endsWith(':free') || id === 'openrouter/free') : usable
  const rank = (id: string) => {
    const i = PREFERENCE[provider].findIndex((re) => re.test(id))
    return i < 0 ? PREFERENCE[provider].length : i
  }
  return [...free].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}

async function request(url: string, provider: ProviderId, key: string, body?: unknown, signal?: AbortSignal): Promise<any> {
  const headers: Record<string, string> =
    provider === 'gemini' ? { 'x-goog-api-key': key } : { Authorization: `Bearer ${key}` }
  if (body) headers['Content-Type'] = 'application/json'
  // ogni richiesta ha la sua scadenza, oltre a quella generale di ask (niente AbortSignal.any: serve iOS 17.4)
  const own = new AbortController()
  const timer = setTimeout(() => own.abort(new DOMException('', 'TimeoutError')), 90_000)
  const stop = () => own.abort(signal?.reason)
  signal?.addEventListener('abort', stop)
  try {
    const res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: own.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new HttpError(res.status, data?.error?.message ?? res.statusText)
    return data
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

/** Verifica la chiave e restituisce i modelli utilizzabili. */
export async function listModels(provider: ProviderId, key: string, signal?: AbortSignal): Promise<string[]> {
  const { base } = PROVIDERS[provider]
  // l'elenco di OpenRouter è pubblico: la chiave va controllata a parte
  if (provider === 'openrouter') await request(`${base}/key`, provider, key, undefined, signal)
  const data = await request(provider === 'gemini' ? `${base}/models?pageSize=200` : `${base}/models`, provider, key, undefined, signal)
  const ids: string[] =
    provider === 'gemini'
      ? (data.models ?? [])
          .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: any) => String(m.name).replace('models/', ''))
      : (data.data ?? []).map((m: any) => String(m.id))
  return rankModels(provider, ids)
}

async function complete(
  provider: ProviderId,
  key: string,
  model: string,
  system: string,
  messages: Message[],
  json: boolean,
  signal?: AbortSignal,
  fast = false,
): Promise<string> {
  const { base } = PROVIDERS[provider]
  if (provider === 'gemini') {
    const data = await request(`${base}/models/${model}:generateContent`, provider, key, {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
      generationConfig: {
        responseMimeType: json ? 'application/json' : undefined,
        // Gemini 2.5 "pensa" prima di rispondere: per correggere basta e avanza senza
        thinkingConfig: fast && /^gemini-2\.5-flash/.test(model) ? { thinkingBudget: 0 } : undefined,
      },
    }, signal)
    const parts: any[] = data.candidates?.[0]?.content?.parts ?? []
    return parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('')
  }
  const data = await request(`${base}/chat/completions`, provider, key, {
    model,
    messages: [{ role: 'system', content: system }, ...messages.map((m) => ({ role: m.role, content: m.text }))],
    // non tutti i modelli gratuiti di OpenRouter accettano la modalità JSON
    response_format: json && provider === 'groq' ? { type: 'json_object' } : undefined,
  }, signal)
  return data.choices?.[0]?.message?.content ?? ''
}

const modelCache = new Map<string, string[]>() // dura finché l'app è aperta

/**
 * Chiede una risposta: prova il provider preferito e, se ha finito la quota o sbaglia,
 * passa al modello successivo e poi agli altri provider di cui c'è la chiave.
 */
export async function ask<T>(
  settings: Settings,
  system: string,
  messages: Message[],
  parse: (text: string) => T,
  json = true,
  fast = false,
): Promise<T> {
  const order = [settings.preferred, ...PROVIDER_IDS.filter((p) => p !== settings.preferred)]
  const available = order.filter((p) => settings.keys[p])
  if (!available.length) throw new Error('Aggiungi una chiave nelle Impostazioni per continuare.')

  const problems: string[] = []
  // una scadenza sola per tutto: con la rete appesa non si resta in attesa per minuti e minuti
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(new DOMException('', 'TimeoutError')), 180_000)
  try {
  for (const provider of available) {
    if (stop.signal.aborted) break
    const key = settings.keys[provider]!
    try {
      const chosen = settings.models[provider]
      const cacheKey = `${provider} ${key}`
      let ranked = modelCache.get(cacheKey)
      if (!ranked) {
        try {
          ranked = await listModels(provider, key, stop.signal)
          modelCache.set(cacheKey, ranked)
        } catch (error) {
          if (!chosen) throw error
          ranked = [] // l'elenco non risponde, ma il modello scelto può funzionare
        }
      }
      const candidates = [...new Set([...(chosen ? [chosen] : []), ...(fast ? fastOrder(provider, ranked) : ranked)])].slice(0, 3)
      if (!candidates.length) problems.push(`${PROVIDERS[provider].name}: nessun modello gratuito disponibile`)
      for (const model of candidates) {
        try {
          return parse(await complete(provider, key, model, system, messages, json, stop.signal, fast))
        } catch (error) {
          problems.push(`${PROVIDERS[provider].name} (${model}): ${explain(error)}`)
          if (stop.signal.aborted || (error instanceof HttpError && (error.status === 401 || error.status === 403))) break
        }
      }
    } catch (error) {
      problems.push(`${PROVIDERS[provider].name}: ${explain(error)}`)
    }
  }
  if (!navigator.onLine) throw new Error('Sei offline. Riprova quando torna la connessione.')
  if (stop.signal.aborted) throw new Error('La connessione è troppo lenta. Riprova tra poco.')
  throw new Error(`Nessun modello ha risposto. ${problems.at(-1) ?? ''}`)
  } finally {
    clearTimeout(timer)
  }
}

let ttsModel: string | undefined

/** Legge un testo con le voci AI di Gemini (gratis entro i limiti). Restituisce l'audio PCM in base64. */
export async function speechFrom(key: string, text: string, signal?: AbortSignal): Promise<{ data: string; mime: string }> {
  const { base } = PROVIDERS.gemini
  // i nomi dei modelli vocali cambiano spesso: si cerca quello disponibile con la chiave dell'utente
  let models = ttsModel ? [ttsModel] : []
  if (!models.length) {
    const list = await request(`${base}/models?pageSize=200`, 'gemini', key, undefined, signal)
    models = (list.models ?? [])
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent') && /tts/.test(m.name))
      .map((m: any) => String(m.name).replace('models/', ''))
      .sort((a: string, b: string) => Number(a.includes('pro')) - Number(b.includes('pro')) || version(b) - version(a))
      .slice(0, 3)
  }
  if (!models.length) throw new Error('nessun modello vocale disponibile con questa chiave')
  let failure: unknown
  for (const model of models) {
    try {
      const data = await request(`${base}/models/${model}:generateContent`, 'gemini', key, {
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      }, signal)
      const audio = (data.candidates?.[0]?.content?.parts ?? []).find((p: any) => p.inlineData)?.inlineData
      if (!audio?.data) throw new Error('il modello non ha mandato audio')
      ttsModel = model
      return { data: audio.data, mime: String(audio.mimeType ?? '') }
    } catch (e) {
      failure = e // si prova il modello successivo: ognuno ha il suo limite gratuito
      if (e instanceof HttpError && (e.status === 401 || e.status === 403)) break
    }
  }
  throw failure
}

export function explain(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.status === 429) return 'limite gratuito raggiunto, riprova più tardi'
    if (error.status === 401 || error.status === 403) return 'chiave non valida o senza permessi'
    return `errore ${error.status}: ${error.message.slice(0, 160)}`
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'ha impiegato troppo tempo'
  return error instanceof Error ? error.message : String(error)
}
