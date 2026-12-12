// Trusted extension contexts only. Locks serialize read-modify-write across
// worker restarts, popup and side panel, with no in-memory source of truth.
import { parseSettings, type Settings } from './settings.ts'
import {
  MAX_CLIPS,
  MAX_TEXT,
  sourceTitle,
  sourceURL,
  validExcerpt,
  type Excerpt,
  type Clip,
  type Draft,
} from './text.ts'
import { CueError } from './bridge.ts'
import { previewClips, type IncomingClip } from './clip-file.ts'
import { seal, unseal, LockedRecord } from './vault.ts'

export async function decodeSettings(value: unknown): Promise<Settings> {
  return parseSettings(await unseal('settings', value))
}

export async function loadSettings(): Promise<Settings> {
  const data = await chrome.storage.local.get('settings')
  return decodeSettings(data.settings)
}
export function updateSettings(
  patch: Partial<Settings> | ((prev: Settings) => Partial<Settings>),
): Promise<Settings> {
  return navigator.locks.request('selectcue-settings', async () => {
    const prev = await loadSettings()
    const next = parseSettings({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) })
    await chrome.storage.local.set({ settings: await seal('settings', next) })
    return next
  })
}
export async function loadClips(): Promise<Clip[]> {
  const raw = (await chrome.storage.local.get('clips')).clips
  if (raw === undefined) return []
  const clips = await unseal('clips', raw)
  if (!Array.isArray(clips)) throw new LockedRecord()
  return clips.filter(
    (c): c is Clip =>
      typeof c?.id === 'string' &&
      Number.isFinite(c.created) &&
      Number.isFinite(new Date(c.created).getTime()) &&
      validExcerpt(c),
  )
}
async function storeClips(clips: Clip[], removing = false) {
  const value = await seal('clips', clips)
  // Leave headroom for two full domain lists, preferences and the ECB cache.
  // Deletes must remain possible even if a newer version lowers this limit.
  if (!removing && value.body.length > 9 * 1024 * 1024) throw new CueError('full')
  await chrome.storage.local.set({ clips: value })
}
function checked(c: Excerpt) {
  if (!validExcerpt(c)) throw new CueError('invalid')
  const url = sourceURL(c.url)
  if (!url) throw new CueError('invalid')
  return { text: c.text, title: sourceTitle(c.title), url }
}
export function addClip(draft: Excerpt) {
  return navigator.locks.request('selectcue-clips', async () => {
    const data = checked(draft)
    const list = await loadClips()
    const match = list.find((c) => c.text === data.text && c.url === data.url)
    if (match) return { id: match.id, existed: true }
    if (list.length >= MAX_CLIPS) throw new CueError('full')
    const clip: Clip = { ...data, id: crypto.randomUUID(), created: Date.now() }
    await storeClips([clip, ...list])
    return { id: clip.id, existed: false }
  })
}
// The file preview has already discarded duplicates. Check again under
// the write lock in case a new clip arrived while the reader was deciding.
export function importClips(reviewed: readonly IncomingClip[]) {
  return navigator.locks.request('selectcue-clips', async () => {
    const list = await loadClips()
    const { additions, available } = previewClips(list, reviewed)
    if (additions.length > available) throw new CueError('full')
    const added = additions.map((clip) => ({ ...clip, id: crypto.randomUUID() }))
    if (added.length) await storeClips([...list, ...added].sort((a, b) => b.created - a.created))
    return added.map(({ id }) => id)
  })
}
export function deleteClips(ids: string[]) {
  return navigator.locks.request('selectcue-clips', async () => {
    const wanted = new Set(ids),
      list = await loadClips()
    await storeClips(
      list.filter((c) => !wanted.has(c.id)),
      true,
    )
    return list.filter((c) => wanted.has(c.id))
  })
}
export function restoreClips(removed: Clip[]) {
  return navigator.locks.request('selectcue-clips', async () => {
    const list = await loadClips()
    const additions = removed.filter(
      (old) => !list.some((c) => c.id === old.id || (c.text === old.text && c.url === old.url)),
    )
    if (list.length + additions.length > MAX_CLIPS) throw new CueError('full')
    await storeClips([...list, ...additions].sort((a, b) => b.created - a.created))
  })
}
const DRAFT_TTL = 5 * 60 * 1000
export async function openCard(input: Draft) {
  const data: Draft = checked(input)
  if (typeof input.translation === 'string' && input.translation.length <= MAX_TEXT)
    data.translation = input.translation
  const key = 'draft-' + crypto.randomUUID()
  await navigator.locks.request('selectcue-drafts', async () => {
    const entries = Object.entries(await chrome.storage.session.get(null))
      .filter(([k]) => k.startsWith('draft-'))
      .sort(
        (a, b) =>
          Number((b[1] as { created: number }).created) -
          Number((a[1] as { created: number }).created),
      )
    const expired = entries.filter(
      ([, v], i) => i >= 7 || Date.now() - (v as { created: number }).created > DRAFT_TTL,
    )
    if (expired.length) await chrome.storage.session.remove(expired.map(([k]) => k))
    await chrome.storage.session.set({ [key]: { created: Date.now(), data } })
  })
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('share.html') + '#' + key })
  } catch (e) {
    await chrome.storage.session.remove(key)
    throw e
  }
}
export async function takeCard(key: string): Promise<Draft | null> {
  if (!/^draft-[a-f0-9-]{36}$/.test(key)) return null
  return navigator.locks.request('selectcue-drafts', async () => {
    const record = (await chrome.storage.session.get(key))[key] as
      { created: number; data: Draft } | undefined
    await chrome.storage.session.remove(key)
    return record && Date.now() - record.created < DRAFT_TTL && validExcerpt(record.data)
      ? record.data
      : null
  })
}
