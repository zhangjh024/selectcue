// Normalize only the characters with numeric meaning. NFKC would silently flatten
// superscripts ("2²" → "22") and turn compatibility fractions into new syntax.
function normalizeWidth(text: string): string {
  return text
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replaceAll('−', '-')
}

export function numericText(text: string): string {
  return normalizeWidth(text).replace(/\s+/g, ' ')
}

// Users often include the final mark when selecting a price, measurement or
// time. Keep formula syntax, encoded payloads and inner separators untouched.
export function valueText(normalized: string): string {
  return normalized.replace(/[.,;!?。、]$/u, '').trimEnd()
}

// Only measured or priced amounts use typographic thousands separators.
// Keep spaces in dates, plain numbers and expressions semantically distinct.
export function amountText(raw: string, value = valueText(numericText(raw))): string {
  if (!/[\u00a0\u2009\u202f]/u.test(raw)) return value
  const grouped = normalizeWidth(raw).replace(
    /(?<![\d.,])\d{1,3}(?:[\u00a0\u2009\u202f]\d{3})+(?!\d)/gu,
    (number) => number.replace(/[\u00a0\u2009\u202f]/gu, ''),
  )
  return valueText(grouped.replace(/\s+/g, ' '))
}

/** Validate grouping before removing separators. en and zh-CN interpret 1,234 as 1234. */
export function decimal(value: string): number | null {
  // Also accept unambiguous decimal-comma amounts shown on European sites.
  if (/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(value)) {
    value = value.replaceAll('.', '').replace(',', '.')
  }
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(value)) return null
  const digits = value.replaceAll(',', '')
  const amount = Number(digits)
  if (
    Math.abs(amount) > Number.MAX_SAFE_INTEGER ||
    digits.replace(/\D/g, '').replace(/^0+/, '').length > 15
  )
    return null
  return amount
}

export function compact(n: number, significant = 10): string {
  return Number(n.toPrecision(significant)).toString()
}
