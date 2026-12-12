import { compact } from './numbers.ts'
import type { Conversion, ConversionOptions } from './types.ts'

type RGB = [number, number, number]
interface ColorInput {
  kind: 'color'
  source: 'hex' | 'rgb' | 'hsl'
  rgb: RGB
  alpha: number
}

function component(token: string, limit: number, percentOnly = false): number | null {
  if (!/^[+]?(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(token)) return null
  const percent = token.endsWith('%')
  if (percentOnly && !percent) return null
  const n = Number.parseFloat(token) / (percent ? 100 : limit)
  return n <= 1 ? n : null
}

function hue(token: string): number | null {
  const m = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(deg|turn|grad|rad)?$/.exec(token)
  if (!m) return null
  const degrees =
    Number(m[1]) *
    (m[2] === 'turn' ? 360 : m[2] === 'rad' ? 180 / Math.PI : m[2] === 'grad' ? 0.9 : 1)
  return Math.abs(degrees) < 1e9 ? ((degrees % 360) + 360) % 360 : null
}

function fromHsl(h: number, s: number, l: number): RGB {
  const chroma = 2 * Math.min(l, 1 - l) * s
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - chroma / 2
  const [r, g, b] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ][Math.floor(h / 60)]
  return [r + m, g + m, b + m]
}

function rgbString(rgb: RGB, alpha: number): string {
  const components = rgb.map((ch) => compact(ch * 255, 7))
  if (alpha === 1) return 'rgb(' + components.join(', ') + ')'
  return 'rgba(' + components.join(', ') + ', ' + compact(alpha, 6) + ')'
}

function hslString([r, g, b]: RGB, alpha: number): string {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    chroma = max - min
  const light = (max + min) / 2
  const saturation = chroma === 0 ? 0 : chroma / (light <= 0.5 ? max + min : 1 - max + (1 - min))
  const angle =
    max === r ? (g - b) / chroma : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4
  const h = chroma === 0 ? 0 : (angle * 60 + 360) % 360
  const components = [
    compact(h, 7),
    compact(saturation * 100, 7) + '%',
    compact(light * 100, 7) + '%',
  ]
  if (alpha === 1) return 'hsl(' + components.join(', ') + ')'
  return 'hsla(' + components.join(', ') + ', ' + compact(alpha, 6) + ')'
}

export function parseColor(text: string): ColorInput | null {
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text)) {
    const hex = text.length <= 5 ? text.slice(1).replace(/./g, '$&$&') : text.slice(1)
    const [r, g, b, a = 1] = hex.match(/../g)!.map((pair) => Number.parseInt(pair, 16) / 255)
    return { kind: 'color', source: 'hex', rgb: [r, g, b], alpha: a }
  }

  const match = /^(rgb|hsl)a?\(([^()]+)\)$/.exec(text.toLowerCase())
  if (!match) return null
  const body = match[2].trim()
  const legacy = body.includes(',')
  let parts: string[]
  if (legacy) {
    parts = body.split(',').map((t) => t.trim())
    if (parts.length < 3 || parts.length > 4) return null
  } else {
    const segments = body.split('/')
    if (segments.length > 2) return null
    parts = segments[0].trim().split(' ')
    if (parts.length !== 3) return null
    if (segments.length === 2) parts.push(segments[1].trim())
  }
  const alpha = component(parts[3] ?? '1', 1)
  if (alpha === null) return null
  if (match[1] === 'rgb') {
    if (legacy && parts.slice(0, 3).some((p) => p.endsWith('%') !== parts[0].endsWith('%')))
      return null
    const r = component(parts[0], 255),
      g = component(parts[1], 255),
      b = component(parts[2], 255)
    if (r === null || g === null || b === null) return null
    return { kind: 'color', source: 'rgb', rgb: [r, g, b], alpha }
  }
  const h = hue(parts[0]),
    s = component(parts[1], 1, true),
    l = component(parts[2], 1, true)
  if (h === null || s === null || l === null) return null
  return { kind: 'color', source: 'hsl', rgb: fromHsl(h, s, l), alpha }
}

export function colorResult(
  { rgb, alpha, source }: ColorInput,
  { locale }: ConversionOptions,
): Conversion {
  const hex =
    '#' +
    [...rgb, ...(alpha < 1 ? [alpha] : [])]
      .map((n) =>
        Math.round(n * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  const hexRow = { label: 'HEX', value: hex, swatch: hex }
  const rgbRow = { label: alpha === 1 ? 'RGB' : 'RGBA', value: rgbString(rgb, alpha) }
  const hslRow = { label: alpha === 1 ? 'HSL' : 'HSLA', value: hslString(rgb, alpha) }
  const rows =
    source === 'hex'
      ? [{ ...rgbRow, swatch: hex }, hslRow, { label: 'HEX', value: hex }]
      : source === 'rgb'
        ? [hexRow, hslRow, rgbRow]
        : [hexRow, rgbRow, hslRow]
  return { kind: 'color', title: locale === 'zh-CN' ? '颜色格式' : 'Color formats', rows }
}
