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
export function sourceURL(raw: string): string {
  const u = webURL(raw)
  if (!u) return ''
  const keep = new URLSearchParams()
  for (const [key, value] of u.searchParams) {
    if (locationKeys.has(key.toLowerCase()) && /^[\p{L}\p{N}_.:-]{1,100}$/u.test(value))
      keep.append(key, value)
  }
  u.search = keep.toString()
  if (!/^#[\p{Letter}\d_-]{1,100}$/u.test(u.hash)) u.hash = ''
  return u.href
}
export function sourceTitle(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 256)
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
  return text.length > max
    ? Array.from(text.slice(0, max))
        .join('')
        .replace(/[\ud800-\udbff]$/, '') + '…'
    : text
}
