import { compact, decimal, numericText, valueText } from './numbers.ts'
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
    CNY: '￥ RMB CN¥ CN￥ 人民币 人民幣 元 人民币元 元人民币 yuan',
    EUR: '€ 欧元 歐元 euro euros',
    JPY: '¥ JP¥ 円 日元 日圆 日圓 yen',
    GBP: '£ 英镑',
    HKD: 'HK$ 港元 港币 港幣',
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

// The first entry is the default. A choice applies only to an unqualified
// symbol. A label like "CAD $10" or "$10 CAD" always fixes the source.
const dollars = Object.freeze(['USD', 'CAD', 'AUD', 'NZD', 'HKD', 'SGD', 'MXN'])
const yenFirst = Object.freeze(['JPY', 'CNY'])
const yuanFirst = Object.freeze(['CNY', 'JPY'])
const none: readonly string[] = Object.freeze([])
function symbolChoices(label: string): readonly string[] {
  if (label === '$') return dollars
  if (label === '¥') return yenFirst
  if (label === '￥') return yuanFirst
  return none
}

interface CurrencyInput {
  kind: 'currency'
  amount: number
  from: string
  to?: string
  sources: readonly string[]
}

export function parseCurrency(text: string): CurrencyInput | null {
  if (!/[a-z$€£¥₹₩฿₱₺₪￥\u3400-\u9fff]/i.test(text)) return null
  const parts = text.split(/ (?:to|in) | ?(?:兑换|兑|换成|→|->) ?/i)
  if (parts.length > 2) return null
  const to = codeOf(parts[1] ?? '')
  if (parts.length === 2 && !to) return null

  // Split the optional code preceding a symbol separately so that conflicting
  // labels fail as a whole. A scale on its own never identifies a currency.
  const match =
    /^([+-]?)(?:([a-z]{2,3}) ?(?=[$€£¥₹₩฿₱₺₪￥]))?([^\d ,.+-]*) ?([+-]?[\d.,]+) ?([万萬亿億])? ?([^\d ,.+-]*)$/i.exec(
      parts[0],
    )
  if (!match) return null
  const [, sign, prefix, left, raw, scale, right] = match
  if (sign && /^[+-]/.test(raw)) return null
  const n = decimal(sign + raw)
  if (n === null) return null
  // decimal() limits input to 15 digits. Remove only multiplication noise.
  const amount = scale ? Number((n * (/[万萬]/.test(scale) ? 1e4 : 1e8)).toPrecision(15)) : n
  if (Math.abs(amount) > Number.MAX_SAFE_INTEGER) return null

  const code = prefix ? (codeOf(prefix + left) ?? codeOf(prefix)) : codeOf(right || left)
  if (!code || (code === 'TRY' && !to && /[a-z]/.test(right || left))) return null
  if (right && codeOf(right) !== code) return null
  if (left && codeOf(left) !== code && !symbolChoices(left).includes(code)) return null
  const choices = prefix || (left && right) ? none : symbolChoices(left || right)
  const sources = to && choices.length ? choices.filter((c) => c !== to) : choices
  // An explicit destination may resolve ¥ to its only other interpretation.
  // Avoid guessing among several possible dollars when USD is the destination.
  if (code === to && sources.length !== 1) return null
  const from = code === to ? sources[0] : code
  return { kind: 'currency', amount, from, to, sources: sources.length > 1 ? sources : none }
}

function pair(input: CurrencyInput, target?: string, source?: string) {
  const override = source?.toUpperCase()
  const from = override && input.sources.includes(override) ? override : input.from
  const preferred = input.to ?? codeOf(target ?? '')
  return { from, to: preferred && preferred !== from ? preferred : from === 'USD' ? 'EUR' : 'USD' }
}

function selection(text: string) {
  if (text.length > 192 || /[\n\r]/.test(text.trim())) return null
  return parseCurrency(valueText(numericText(text.trim())))
}

/** Empty for explicit, invalid or unambiguous inputs. */
export function currencySourceOptions(text: string): readonly string[] {
  return selection(text)?.sources ?? none
}

export function getCurrencyPair(
  text: string,
  targetCurrency?: string,
  sourceCurrency?: string,
): { from: string; to: string } | null {
  const input = selection(text)
  return input ? pair(input, targetCurrency, sourceCurrency) : null
}

function quote(table: RateTable, code: string): number {
  if (table.base === code) return 1
  const rate = table.rates?.[code]
  return Number.isFinite(rate) && rate > 0 ? rate : NaN
}

export function currencyResult(
  input: CurrencyInput,
  { rates, locale, targetCurrency, sourceCurrency, now = Date.now() }: ConversionOptions,
): Conversion {
  const zh = locale === 'zh-CN'
  const { from, to } = pair(input, targetCurrency, sourceCurrency)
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
