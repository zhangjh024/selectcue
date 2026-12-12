import { compact } from './numbers.ts'
import type { Conversion, ConversionOptions } from './types.ts'

// Parse the entire expression. No identifier lookup, function calls, or
// implicit multiplication. The input length and recursion depth are bounded.
export function parseMath(text: string): { kind: 'math'; value: number } | null {
  if (text.length > 160 || !/[\d)]/.test(text)) return null
  text = text.replace(/ [xX] /g, ' * ')
  if (!/[+*/^%×÷-]/.test(text)) return null
  if (!/^[\dEe+*.,/^%×÷() =-]+$/.test(text)) return null
  // Suppress dates, phone numbers, version ranges and lists of identifiers.
  if (
    /^\+?\d[\d -]*-\d+[-/]\d+$/.test(text) ||
    /^\d+\/\d+\/\d+$/.test(text) ||
    /^\d{4}-\d{1,4}$/.test(text) ||
    /^(?:(?:19|20)\d{2}\/(?:0?[1-9]|1[0-2])|(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}|0\d[/-]\d\d)$/.test(
      text,
    ) ||
    /^\+?\d{3,}-\d{3,}$/.test(text)
  )
    return null
  const formula = text
    .replace(/[×]/g, '*')
    .replaceAll('÷', '/')
    .replaceAll('**', '^')
    .replace(/ *=$/, '')
  const number = /(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:[Ee][+-]?\d+)?/y
  let index = 0,
    ops = 0
  function take(token: string): boolean {
    while (formula[index] === ' ') index++
    if (formula[index] !== token) return false
    index++
    return true
  }
  function atom(depth: number): number {
    if (take('(')) {
      const result = expression(0, depth + 1)
      if (!take(')')) return NaN
      return result
    }
    number.lastIndex = index
    const match = number.exec(formula)
    if (!match) return NaN
    index = number.lastIndex
    const value = Number(match[0].replaceAll(',', ''))
    if (value === 0 && /[1-9]/.test(match[0].split(/[eE]/)[0])) return NaN
    return Math.abs(value) <= Number.MAX_SAFE_INTEGER ? value : NaN
  }

  // Binding powers enforce -2^2 = -(2^2) and 2^3^2 = 2^(3^2).
  function expression(min: number, depth: number): number {
    if (depth > 24) return NaN
    const sign = take('-') ? -1 : 1
    let value = atom(depth)
    if (!Number.isFinite(value)) return NaN
    if (take('%')) {
      value /= 100
      ops++
    }
    if (take('^')) {
      const power = expression(3, depth + 1)
      if (!Number.isFinite(power) || (value === 0 && power === 0)) return NaN
      value = value ** power
      ops++
    }
    value *= sign
    while (Number.isFinite(value)) {
      if (min <= 2 && take('*')) value *= expression(3, depth + 1)
      else if (min <= 2 && take('/')) value /= expression(3, depth + 1)
      else if (min <= 1 && take('+')) value += expression(2, depth + 1)
      else if (min <= 1 && take('-')) value -= expression(2, depth + 1)
      else break
      ops++
    }
    return value
  }

  const value = expression(0, 0)
  if (
    !ops ||
    index !== formula.length ||
    !Number.isFinite(value) ||
    Math.abs(value) > Number.MAX_SAFE_INTEGER
  )
    return null
  return { kind: 'math', value }
}

export function mathResult(value: number, { locale }: ConversionOptions): Conversion {
  const zh = locale === 'zh-CN'
  const answer = Number.isSafeInteger(value) ? String(value) : compact(value, 14)
  return {
    kind: 'math',
    title: zh ? '计算' : 'Calculation',
    rows: [{ label: zh ? '结果' : 'Result', value: answer }],
  }
}
