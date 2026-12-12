export type ConversionKind =
  'unit' | 'currency' | 'timezone' | 'timestamp' | 'color' | 'encoding' | 'math'

export interface Conversion {
  kind: ConversionKind
  title: string
  rows: { label: string; value: string; swatch?: string }[]
  note?: string
}

/** Units of each quoted currency per one unit of base on the same ECB publication date. */
export interface RateTable {
  base: string
  date: string
  rates: Record<string, number>
}

export interface ConversionOptions {
  locale: 'en' | 'zh-CN'
  targetCurrency?: string
  /** Optional ISO code for an unqualified dollar or yen/yuan symbol. */
  sourceCurrency?: string
  /** Destination IANA zone, defaults to the device zone. */
  timeZone?: string
  /** Epoch milliseconds for selections omitting a calendar date. */
  now?: number
  rates?: RateTable
}
