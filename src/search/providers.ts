import type { Locale } from '../core/settings.ts'
import type { RateTable } from '../convert/types.ts'
import { compact } from '../core/text.ts'

export type Provider = 'papers' | 'wiki'
export interface Preview {
  title: string
  annotation: string
  url: string
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function text(s: unknown, max = 190) {
  if (typeof s !== 'string') return ''
  return compact(
    s
      .replace(/<[^<>]{0,160}>/gu, '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/gu, ' '),
    max,
  )
}
export const ratesUrl = 'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR'
export function readRates(data: unknown, now = Date.now()): RateTable | null {
  if (!Array.isArray(data) || data.length < 5 || data.length > 200) return null
  let date = ''
  // Some Frankfurter routes include EUR/EUR = 1. Validate that identity
  // before filling it in for endpoints that omit it.
  const rates: Record<string, number> = {}
  for (const row of data) {
    if (
      !record(row) ||
      row.base !== 'EUR' ||
      typeof row.quote !== 'string' ||
      !/^[A-Z]{3}$/.test(row.quote) ||
      typeof row.date !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(row.date) ||
      typeof row.rate !== 'number' ||
      !Number.isFinite(row.rate) ||
      row.rate <= 0 ||
      row.rate > 1e8 ||
      (row.quote === 'EUR' && row.rate !== 1) ||
      Object.hasOwn(rates, row.quote)
    )
      return null
    if (date && date !== row.date) return null
    date = row.date
    rates[row.quote] = row.rate
  }
  const time = Date.parse(date)
  if (
    !Number.isFinite(time) ||
    time > now ||
    new Date(time).toISOString().slice(0, 10) !== date ||
    Object.keys(rates).filter((code) => code !== 'EUR').length < 5 ||
    !rates.USD
  )
    return null
  rates.EUR = 1
  return { date, base: 'EUR', rates }
}
export function previewUrl(provider: Provider, q: string, locale: Locale) {
  const query = q.trim()
  if (!query || query.length > 300) return null
  if (provider === 'wiki') {
    const url = new URL(
      'https://' + (locale === 'zh-CN' ? 'zh' : 'en') + '.wikipedia.org/w/api.php',
    )
    url.search = new URLSearchParams({
      origin: '*',
      action: 'query',
      format: 'json',
      list: 'search',
      srsearch: query,
      srlimit: '4',
      srprop: 'snippet',
    }).toString()
    return url.href
  }
  if (provider === 'papers') {
    const u = new URL('https://api.crossref.org/works')
    u.search = new URLSearchParams({
      'query.bibliographic': query,
      rows: '4',
      select: 'title,DOI,container-title,published',
    }).toString()
    return u.href
  }
  return null
}
export function readPreview(data: unknown, provider: Provider, locale: Locale): Preview[] {
  if (!record(data)) return []
  const output: Preview[] = []
  if (provider === 'papers' && record(data.message) && Array.isArray(data.message.items)) {
    for (const item of data.message.items.slice(0, 4)) {
      if (
        !record(item) ||
        !Array.isArray(item.title) ||
        typeof item.DOI !== 'string' ||
        item.DOI.length > 256 ||
        !/^10\.\d{4,9}\/[^\s<>]+$/i.test(item.DOI)
      )
        continue
      const title = text(item.title[0])
      const journal = Array.isArray(item['container-title'])
        ? text(item['container-title'][0], 100)
        : ''
      const dates = record(item.published) ? item.published['date-parts'] : null
      const year =
        Array.isArray(dates) && Array.isArray(dates[0]) && Number.isInteger(dates[0][0])
          ? dates[0][0]
          : ''
      if (title)
        output.push({
          title,
          annotation: [journal, year].filter(Boolean).join(' · ') || item.DOI,
          url: 'https://doi.org/' + item.DOI.split('/').map(encodeURIComponent).join('/'),
        })
    }
  } else if (provider === 'wiki' && record(data.query) && Array.isArray(data.query.search)) {
    for (const item of data.query.search.slice(0, 4)) {
      if (!record(item) || !Number.isSafeInteger(item.pageid) || Number(item.pageid) <= 0) continue
      const title = text(item.title)
      if (title)
        output.push({
          title,
          annotation: text(item.snippet, 145),
          url:
            'https://' +
            (locale === 'zh-CN' ? 'zh' : 'en') +
            '.wikipedia.org/?curid=' +
            item.pageid,
        })
    }
  }
  return output
}
