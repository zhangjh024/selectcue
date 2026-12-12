import type { Conversion, ConversionOptions } from './types.ts'

type EncodedInput = { kind: 'encoding'; integer: bigint; source: 'x' | 'b' | 'o' }
const entities = new Map<string, string>([
  ['lt', '<'],
  ['gt', '>'],
  ['amp', '&'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', '\u00a0'],
])

interface EncodingInput {
  kind: 'encoding'
  format: string
  output: string
  encode?: boolean
}

function decodeBase64(value: string): string | null {
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(value) || value.length % 4 === 1) return null
  if (value.includes('=') && value.length % 4 !== 0) return null
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  const raw = atob(normalized)
  // Forgiving browser decoders accept malformed trailing bits and padding.
  if (btoa(raw).replace(/=+$/, '') !== normalized.replace(/=+$/, '')) return null
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

function inspect(format: string, output: string | null): EncodingInput | null {
  // Never expose decoded binary or hidden text-direction controls as copyable text.
  if (
    !output?.trim() ||
    /[\p{Bidi_Control}\p{Cs}]/u.test(output) ||
    /\p{Cc}/u.test(output.replace(/[\n\r\t]/g, ''))
  )
    return null
  return { kind: 'encoding', format, output }
}

export function parseEncoding(text: string): EncodingInput | EncodedInput | null {
  try {
    // BigInt keeps all bits of a 64-bit literal without rounding.
    if (/^0(?:x[\da-f]{1,16}|b[01]{1,64}|o[0-7]{1,22})$/i.test(text)) {
      const integer = BigInt(text)
      if (integer > 0xffff_ffff_ffff_ffffn) return null
      return { kind: 'encoding', integer, source: text[1].toLowerCase() as EncodedInput['source'] }
    }
    const encode = /^(?:encode |to )(base64|url): ?(.+)$/is.exec(text)
    if (encode) {
      const url = encode[1].toLowerCase() === 'url'
      const payload = encode[2]
      const output = url
        ? encodeURIComponent(payload)
        : btoa(String.fromCharCode(...new TextEncoder().encode(payload)))
      return { kind: 'encoding', format: url ? 'URL' : 'Base64', output, encode: true }
    }
    const explicit = /^(?:decode )?base64(?:url)?: ?(.+)$/i.exec(text)
    if (explicit) return inspect('Base64', decodeBase64(explicit[1]))
    if (/^\\u/i.test(text) && /^(?:\\u[\da-f]{4})+$/i.test(text)) {
      return inspect(
        'Unicode',
        text.replace(/\\u([\da-f]{4})/gi, (_, hex: string) =>
          String.fromCharCode(Number.parseInt(hex, 16)),
        ),
      )
    }
    if (text.includes('&') && !text.includes('://')) {
      const decoded = text.replace(
        /&(lt|gt|amp|quot|apos|nbsp|#(?:[xX][\da-fA-F]{1,6}|\d{1,7}));/g,
        (_, code: string) => {
          if (code[0] !== '#') return entities.get(code)!
          const hex = code[1].toLowerCase() === 'x'
          return String.fromCodePoint(Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10))
        },
      )
      if (decoded !== text) return inspect('HTML', decoded)
    }
    // A URI component is data. Do not decode entire URLs or treat '+' as a space.
    if (/%[\da-f]{2}/i.test(text) && !/\s|:\/\//.test(text) && !/^\d+%\d+$/.test(text)) {
      return inspect('URL', decodeURIComponent(text))
    }
    if (text.length < 4 || !/[A-Z]/.test(text) || (!/[a-z]/.test(text) && !text.endsWith('=')))
      return null
    // Capitalized dictionary words can coincidentally decode to valid UTF-8.
    if (/^[A-Z][a-z]+$/.test(text)) return null
    if (!/[0-9+/_=-]/.test(text) && text.length < 12) return null
    return inspect('Base64', decodeBase64(text))
  } catch {
    // Malformed percent escapes, invalid code points and non-UTF-8 data are common selections.
    return null
  }
}

export function encodingResult(
  input: EncodingInput | EncodedInput,
  { locale }: ConversionOptions,
): Conversion {
  const zh = locale === 'zh-CN'
  if ('integer' in input) {
    const rows = [{ label: zh ? '十进制' : 'Decimal', value: String(input.integer) }]
    if (input.source !== 'x')
      rows.push({ label: 'HEX', value: '0x' + input.integer.toString(16).toUpperCase() })
    if (input.source !== 'b')
      rows.push({ label: zh ? '二进制' : 'Binary', value: '0b' + input.integer.toString(2) })
    return { kind: 'encoding', title: zh ? '进制转换' : 'Number bases', rows }
  }
  const { output, format, encode } = input
  return {
    kind: 'encoding',
    title: format,
    rows: [{ label: encode ? (zh ? '编码' : 'Encoded') : zh ? '解码' : 'Decoded', value: output }],
  }
}
