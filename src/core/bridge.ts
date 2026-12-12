import type { Locale, Settings, Engine } from './settings.ts'
import type { Excerpt, Draft } from './text.ts'
import type { RateTable } from '../convert/types.ts'
import type { DictionaryEntry } from '../language/dictionary.ts'
import type { Preview, Provider } from '../search/providers.ts'

export interface QueryDraft {
  query: string
  engine: Engine
  site: string
  scoped: boolean
}
interface Messages {
  approved: [null, boolean]
  edit: [Omit<QueryDraft, 'site'>, null]
  settings: [null, Settings | null]
  setEngine: [Engine, null]
  pauseSite: [null, null]
  save: [Excerpt, { id: string; existed: boolean }]
  forget: [string, null]
  panel: [null, null]
  options: [null, null]
  share: [Draft, null]
  rates: ['read' | 'refresh', RateTable | null]
  dictionary: [string, DictionaryEntry | null]
  preview: [{ query: string; provider: Provider; locale: Locale }, Preview[]]
}
export type Kind = keyof Messages
export type Payload<K extends Kind> = Messages[K][0]
export type Result<K extends Kind> = Messages[K][1]
export type Message = { [K in Kind]: { kind: K; payload: Payload<K> } }[Kind]
export class CueError extends Error {}
export async function request<K extends Kind>(kind: K, payload: Payload<K>): Promise<Result<K>> {
  const response = await chrome.runtime.sendMessage({ kind, payload })
  if (!response?.ok) throw new CueError(response?.reason || 'failed')
  return response.value
}
