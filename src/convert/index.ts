import { colorResult, parseColor } from './colors.ts'
import { currencyResult, parseCurrency } from './currency.ts'
import { encodingResult, parseEncoding } from './encoding.ts'
import { mathResult, parseMath } from './math.ts'
import { amountText, numericText, valueText } from './numbers.ts'
import { parseTime, timeResult } from './time.ts'
import { parseUnit, unitResult } from './units.ts'
import type { Conversion, ConversionKind, ConversionOptions } from './types.ts'

export type { Conversion, ConversionKind, ConversionOptions, RateTable } from './types.ts'
export { currencyCodes, currencySourceOptions, getCurrencyPair } from './currency.ts'

function parse(text: string) {
  // Bound work before normalization, decoding or parsing. Preserve encoded
  // payloads exactly, including their Unicode, spaces and letter case.
  if (!text || text.length > 2048) return null
  const raw = text.trim()
  if (!raw) return null
  if (text.length <= 192 && !/[\r\n]/.test(raw)) {
    const t = numericText(raw)
    if (/^(?:#|rgb|hsl)/i.test(t)) return parseColor(t)
    if (/\d|[零一二两三四五六七八九十][点时]/.test(t)) {
      const value = valueText(t)
      const amount = amountText(raw, value)
      const result = parseTime(value) ?? parseCurrency(amount) ?? parseUnit(amount) ?? parseMath(t)
      if (result) return result
    }
  }
  return parseEncoding(raw)
}

export function classifyConversion(text: string): ConversionKind | null {
  return parse(text)?.kind ?? null
}

export function convert(text: string, options: ConversionOptions): Conversion | null {
  const input = parse(text)
  if (!input) return null
  // Ignore corrupt test clocks and stale configuration outside the supported
  // calendar range. Date-free conversions should remain available.
  if (
    options.now !== undefined &&
    (!Number.isSafeInteger(options.now) ||
      options.now < Date.UTC(1900, 0, 1) ||
      options.now >= Date.UTC(9999, 0, 1))
  ) {
    options = { ...options, now: Date.now() }
  }
  switch (input.kind) {
    case 'color':
      return colorResult(input, options)
    case 'unit':
      return unitResult(input, options)
    case 'currency':
      return currencyResult(input, options)
    case 'timestamp':
    case 'timezone':
      return timeResult(input, options)
    case 'math':
      return mathResult(input.value, options)
    case 'encoding':
      return encodingResult(input, options)
  }
}
