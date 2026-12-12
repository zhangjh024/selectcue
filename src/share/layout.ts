export type Size = 'wide' | 'square' | 'portrait'
export const dimensions = {
  wide: [1440, 960],
  square: [1200, 1200],
  portrait: [1200, 1500],
} as const
export const templates = ['grove', 'paper', 'blue', 'type'] as const
export type Template = (typeof templates)[number]
export type Measure = (s: string, font: number, secondary: boolean) => number
interface Block {
  body: string[]
  secondary: string[]
}
export interface Layout {
  pages: Block[]
  font: number
  subFont: number
  line: number
  subLine: number
  left: number
  top: number
  bottom: number
  width: number
  height: number
}
const closer = /^[,.!?;:、。？！：；，）】”’〉》…]/u
const opener = /[（【“‘〈《]$/u
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** Keep words together when possible and split oversized tokens by grapheme. */
export function lines(text: string, width: number, measure: (s: string) => number) {
  const out: string[] = []
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (!paragraph.trim()) {
      out.push('')
      continue
    }
    let line = ''
    const tokens =
      paragraph
        .trim()
        .match(
          /[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}]+|[ \t]+|./gu,
        ) ?? []
    const push = (token: string) => {
      if (!line && !token.trim()) return
      const next = line + token
      if (!line || measure(next) <= width) {
        line = next
        return
      }
      let carry = ''
      // Break one character earlier to avoid starting a line with a closing mark.
      if ((closer.test(token) || opener.test(line)) && line.length > 1) {
        const chars = Array.from(graphemes.segment(line), (x) => x.segment)
        if (chars.length > 1) {
          carry = chars.pop()!
          line = chars.join('')
        }
      }
      if (line.trim()) out.push(line.trimEnd())
      line = carry + token.trimStart()
    }
    for (const token of tokens) {
      if (measure(token) > width) for (const part of graphemes.segment(token)) push(part.segment)
      else push(token)
    }
    if (line.trim()) out.push(line.trimEnd())
  }
  return out
}
export function layout(text: string, translation: string, size: Size, measure: Measure): Layout {
  const [width, height] = dimensions[size]
  const top = 175,
    bottom = height - 188,
    left = 100
  const space = bottom - top
  const dual = !!translation.trim()
  const initial = text.length <= 25 && !dual ? 98 : dual ? 58 : 74
  const bound = width - 2 * left
  let font = initial,
    subFont = 0,
    line = 0,
    subLine = 0,
    body: string[] = [],
    secondary: string[] = []
  // Avoid measuring the entire document repeatedly for long selections.
  const length = Array.from(text + translation).length
  if (length > 1100) font = 36
  else if (length > 360) font = 46
  do {
    subFont = Math.round(font * 0.8)
    line = Math.round(font * 1.48)
    subLine = Math.round(subFont * 1.48)
    body = lines(text, bound, (s) => measure(s, font, false))
    secondary = dual ? lines(translation, bound, (s) => measure(s, subFont, true)) : []
    if (font <= 36 || body.length * line + secondary.length * subLine + (dual ? 40 : 0) <= space)
      break
    font = Math.max(36, font - 4)
  } while (true)
  const pages: Block[] = []
  let a = 0,
    b = 0
  while (a < body.length || b < secondary.length) {
    const both = a < body.length && b < secondary.length
    const allot = space - (both ? 40 : 0)
    const total = (body.length - a) * line + (secondary.length - b) * subLine
    const ratio = both ? Math.min(0.8, Math.max(0.2, ((body.length - a) * line) / total)) : 1
    const n = Math.min(body.length - a, Math.floor((allot * ratio) / line))
    const m = Math.min(secondary.length - b, Math.floor((allot - n * line) / subLine))
    if (!n && !m) throw Error('Unable to fit text')
    pages.push({ body: body.slice(a, a + n), secondary: secondary.slice(b, b + m) })
    a += n
    b += m
  }
  return { pages, font, subFont, line, subLine, left, top, bottom, width, height }
}
