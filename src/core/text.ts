export interface Excerpt {
  text: string
  title: string
  url: string
}
export interface Clip extends Excerpt {
  id: string
  created: number
}
export interface Draft extends Excerpt {
  translation?: string
}
export const MAX_TEXT = 20000
export const MAX_CLIPS = 1000
export const MAX_URL = 4096
export const MAX_QUERY = 1500

/** Keep sources useful without exporting analytics or credentials in query strings. */
const locationKeys = new Set([
  'v',
  'id',
  'p',
  'page',
  'article',
  'article_id',
  'item',
  'post',
  'story',
  'doc',
  'doi',
])
export function webURL(raw: string): URL | null {
  if (raw.length > MAX_URL || !/^https?:\/\//i.test(raw) || /[\u0000-\u0020\\]/u.test(raw))
    return null
  try {
    const url = new URL(raw)
    return url.hostname && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}
// Page addresses may carry huge analytics parameters or fragments. Keep
// the entire origin and path, plus only query fields with known boundaries.
// Explicit link actions and imported records still use the strict webURL.
export function pageURL(raw: string) {
  if (raw.length <= MAX_URL) return webURL(raw)
  const prefix = raw.slice(0, MAX_URL + 1)
  const fragment = prefix.indexOf('#')
  if (fragment !== -1) return webURL(prefix.slice(0, fragment))
  const query = prefix.indexOf('?')
  if (query === -1) return null
  return webURL(prefix.slice(0, Math.max(query, prefix.lastIndexOf('&'))))
}
export function sourceURL(raw: string): string {
  const u = pageURL(raw)
  if (!u) return ''
  const keep = new URLSearchParams()
  for (const [key, value] of u.searchParams) {
    if (locationKeys.has(key.toLowerCase()) && /^[\p{L}\p{N}_.:-]{1,100}$/u.test(value))
      keep.append(key, value)
  }
  u.search = keep.toString()
  if (u.hash) {
    try {
      if (!/^[\p{L}\p{M}\d_-]{1,100}$/u.test(decodeURIComponent(u.hash.slice(1)))) u.hash = ''
    } catch {
      u.hash = ''
    }
  }
  // Percent-encoding an international path or query can expand a raw URL.
  if (u.href.length > MAX_URL) u.hash = ''
  if (u.href.length > MAX_URL) u.search = ''
  return u.href.length <= MAX_URL ? u.href : ''
}
let graphemes: Intl.Segmenter | undefined
function graphemePrefix(text: string, max: number) {
  if (text.length <= max) return text
  graphemes ??= new Intl.Segmenter('und', { granularity: 'grapheme' })
  return text.slice(0, graphemes.segment(text).containing(max)?.index ?? max)
}
export function sourceTitle(raw: string): string {
  const title = raw
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return graphemePrefix(title, 256)
}
export function cleanText(s: string) {
  // Keep paragraph breaks, CJK punctuation and emoji joiners intact.
  return s
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200b\u00ad\ufeff]/g, '')
    .replace(/[ \t\u00a0\u2007\u202f]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()
    .replace(/(\p{Ll})-\n(?=\p{Ll})/gu, '$1')
    .replace(
      /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])\n(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,
      '$1',
    )
    .replace(/([^\n])\n(?!\n|[-*•] |\d+[.)] )/gu, '$1 ')
    .replace(/\n{3,}/g, '\n\n')
}
export const formats = ['plain', 'clean', 'source', 'markdown', 'link'] as const
export type Format = (typeof formats)[number]
function escapeMd(t: string) {
  return t
    .replace(/([\\[\]*_!<>|#])/g, '\\$1')
    .replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96))
}
export function formatClip(c: Excerpt, format: Format) {
  const link = sourceURL(c.url)
  const title = sourceTitle(c.title) || (link ? new URL(link).hostname : '')
  switch (format) {
    case 'plain':
      return c.text
    case 'clean':
      return cleanText(c.text)
    case 'source':
      return [c.text, [title, link].filter(Boolean).join(' · ')].filter(Boolean).join('\n\n')
    case 'markdown':
    case 'link': {
      const dest = link.replaceAll('(', '%28').replaceAll(')', '%29')
      if (format === 'link')
        return link
          ? '[' + escapeMd(c.text.replace(/\s+/g, ' ')) + '](' + dest + ')'
          : escapeMd(c.text)
      const block = escapeMd(c.text)
        .split(/\r?\n/)
        .map((line) => '> ' + line)
        .join('\n')
      return link ? block + '\n\n— [' + escapeMd(title) + '](' + dest + ')' : block
    }
  }
}
export function combine(items: Excerpt[], format: Format) {
  return items.map((c) => formatClip(c, format)).join('\n\n')
}
export function validExcerpt(raw: unknown): raw is Excerpt {
  if (!raw || typeof raw !== 'object') return false
  const c = raw as Partial<Excerpt>
  return (
    typeof c.text === 'string' &&
    !!c.text.trim() &&
    c.text.length <= MAX_TEXT &&
    typeof c.title === 'string' &&
    c.title.length <= 256 &&
    typeof c.url === 'string' &&
    webURL(c.url) !== null
  )
}
export function compact(t: string, max = 90) {
  const text = t.replace(/\s+/g, ' ').trim()
  return text.length > max ? graphemePrefix(text, max) + '…' : text
}
