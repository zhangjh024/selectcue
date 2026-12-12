import { compact, decimal, numericText } from './numbers.ts'
import type { Conversion, ConversionOptions, RateTable } from './types.ts'

// EUR plus the ECB's published euro reference currencies. Do not silently
// substitute prices from a second provider when a quote is absent.
export const currencyCodes: readonly string[] = Object.freeze(
  'AUD BRL CAD CHF CNY CZK DKK EUR GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR'.split(
    ' ',
  ),
)

function buildAliases() {
  const aliases = new Map<string, string>()
  for (const [code, words] of Object.entries({
    USD: '$ US$ USD$ 美元 美金 dollar dollars',
    CNY: '￥ RMB CN¥ 人民币 元 人民币元 元人民币 yuan',
    EUR: '€ 欧元 euro euros',
    JPY: '¥ JP¥ 円 日元 日圆 yen',
    GBP: '£ 英镑',
    HKD: 'HK$ 港元 港币',
    AUD: 'A$ AU$ 澳元 澳币',
    CAD: 'C$ CA$ 加元 加币',
    NZD: 'NZ$ 新西兰元 纽元',
    SGD: 'S$ SG$ 新加坡元 新币',
    CHF: '瑞士法郎 瑞郎',
    INR: '₹ 卢比 印度卢比',
    KRW: '₩ 韩元',
    THB: '฿ 泰铢',
    BRL: 'R$ 雷亚尔',
    TRY: '₺ 里拉',
    PHP: '₱ 菲律宾比索',
    MYR: '马来西亚林吉特 林吉特 马币',
    IDR: '印尼盾',
    MXN: 'MX$ 墨西哥比索',
    ILS: '₪ 谢克尔',
    PLN: '兹罗提',
    NOK: '挪威克朗',
    DKK: '丹麦克朗',
    SEK: '瑞典克朗',
    CZK: '捷克克朗',
    ISK: '冰岛克朗',
    HUF: '福林',
    RON: '列伊',
    ZAR: '兰特',
  })) {
    for (const word of words.split(' ')) aliases.set(word.toUpperCase(), code)
  }

  return aliases
}
let aliases: Map<string, string> | undefined

function codeOf(word: string): string | undefined {
  if (!word) return
  const name = word.toUpperCase()
  return currencyCodes.includes(name) ? name : (aliases ??= buildAliases()).get(name)
}

interface CurrencyInput {
  kind: 'currency'
  amount: number
  from: string
  to?: string
}

export function parseCurrency(text: string): CurrencyInput | null {
  if (!/[a-z$€£¥₹₩฿₱₺₪￥\u3400-\u9fff]/i.test(text)) return null
  const parts = text.split(/ (?:to|in) | ?(?:兑换|兑|换成|→|->) ?/i)
  if (parts.length > 2) return null
  const to = codeOf(parts[1] ?? '')
  if (parts.length === 2 && !to) return null
  const match = /^([+-]?)([^\d ,.+-]*) ?([+-]?[\d.,]+) ?([^\d ,.+-]*)$/.exec(parts[0])
  if (!match) return null
  const [, sign, left, raw, right] = match
  if (sign && /^[+-]/.test(raw)) return null
  const amount = decimal(sign + raw)
  // Bare ¥ is used for both yen and yuan. Honor an explicit suffix and show
  // the inferred ISO code in the panel for every ambiguous symbol.
  const from = codeOf(right || left)
  if (!from || amount === null || from === to) return null
  if (from === 'TRY' && !to && (right || left) !== 'TRY') return null
  if (left && right && codeOf(left) !== from) {
    const yuan = left === '¥' && from === 'CNY'
    const dollar = left === '$' && ['CAD', 'AUD', 'NZD', 'HKD', 'SGD', 'MXN'].includes(from)
    if (!yuan && !dollar) return null
  }
  return to ? { kind: 'currency', amount, from, to } : { kind: 'currency', amount, from }
}

function pair({ from, to }: CurrencyInput, target?: string) {
  const preferred = to ?? codeOf(target ?? '')
  return { from, to: preferred && preferred !== from ? preferred : from === 'USD' ? 'EUR' : 'USD' }
}

export function getCurrencyPair(
  text: string,
  targetCurrency?: string,
): { from: string; to: string } | null {
  if (text.length > 192 || /[\n\r]/.test(text.trim())) return null
  const input = parseCurrency(numericText(text.trim()))
  return input ? pair(input, targetCurrency) : null
}

function quote(table: RateTable, code: string): number {
  if (table.base === code) return 1
  const rate = table.rates?.[code]
  return Number.isFinite(rate) && rate > 0 ? rate : NaN
}

export function currencyResult(
  input: CurrencyInput,
  { rates, locale, targetCurrency, now = Date.now() }: ConversionOptions,
): Conversion {
  const zh = locale === 'zh-CN'
  const { from, to } = pair(input, targetCurrency)
  const result: Conversion = {
    kind: 'currency',
    title: input.amount + ' ' + from + ' → ' + to,
    rows: [],
  }
  const then = rates && /^\d{4}-\d{2}-\d{2}$/.test(rates.date) ? Date.parse(rates.date) : NaN
  const rate = rates ? quote(rates, to) / quote(rates, from) : NaN
  const value = input.amount * rate
  if (
    !rates ||
    !currencyCodes.includes(rates.base) ||
    !Number.isFinite(then) ||
    new Date(then).toISOString().slice(0, 10) !== rates.date ||
    then > now ||
    !Number.isFinite(value) ||
    rate <= 0
  ) {
    result.note = zh
      ? '请先更新欧洲央行参考汇率。'
      : 'Refresh ECB reference rates to convert this amount.'
    return result
  }
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: to,
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
    maximumFractionDigits: Math.abs(value) < 1 ? 6 : 2,
    useGrouping: true,
  })
    .format(value)
    .replace(/\s/g, ' ')
  result.rows = [
    {
      label: zh ? '约合' : 'Estimated',
      value: value !== 0 && Math.abs(value) < 1e-6 ? to + ' ' + compact(value, 5) : formatted,
    },
    { label: '1 ' + from, value: compact(rate, 8) + ' ' + to },
  ]
  const old = now - then > 7 * 86_400_000
  result.note =
    (zh ? '按欧洲央行参考汇率换算 · ' : 'Calculated from ECB rates · ') +
    rates.date +
    (old ? (zh ? ' · 数据超过 7 天' : ' · Over 7 days old') : '') +
    (zh ? ' · 仅供参考' : ' · For reference only')
  return result
}
