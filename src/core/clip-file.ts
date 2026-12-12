import { MAX_CLIPS, MAX_URL, sourceTitle, sourceURL, validExcerpt, type Clip } from './text.ts'

// A full 9 MiB base64 storage envelope represents under 7 MiB of JSON.
// Leave room for the indentation in a local export without reading arbitrary files.
export const MAX_CLIP_FILE = 8 * 1024 * 1024
export type IncomingClip = Omit<Clip, 'id'>
export class InvalidClipFile extends Error {}

function parseRow(row: unknown): IncomingClip {
  if (typeof row !== 'object' || row === null) throw new InvalidClipFile()
  const record = row as Partial<Clip>
  const { created, id } = record
  if (
    !validExcerpt(record) ||
    typeof id !== 'string' ||
    !id ||
    id.length > 128 ||
    typeof created !== 'number' ||
    !Number.isSafeInteger(created) ||
    created < 0 ||
    !Number.isFinite(new Date(created).getTime())
  )
    throw new InvalidClipFile()
  const url = sourceURL(record.url)
  if (!url || url.length > MAX_URL) throw new InvalidClipFile()
  // No file-provided IDs, unknown fields or settings cross this boundary.
  return { text: record.text, title: sourceTitle(record.title), url, created }
}

export async function readClipFile(file: Blob): Promise<IncomingClip[]> {
  if (file.size > MAX_CLIP_FILE) throw new InvalidClipFile('size')
  const data = await file.arrayBuffer()
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
  } catch {
    throw new InvalidClipFile()
  }
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > MAX_CLIPS)
    throw new InvalidClipFile()
  return parsed.map(parseRow)
}

export function previewClips(existing: readonly Clip[], incoming: readonly IncomingClip[]) {
  const seen = new Map<string, Set<string>>()
  function unique({ text, url }: IncomingClip) {
    let known = seen.get(url)
    if (!known) {
      known = new Set()
      seen.set(url, known)
    }
    if (known.has(text)) return false
    known.add(text)
    return true
  }
  for (const clip of existing) unique(clip)
  const additions = incoming.filter(unique)
  return {
    additions,
    duplicates: incoming.length - additions.length,
    available: Math.max(0, MAX_CLIPS - existing.length),
  }
}
