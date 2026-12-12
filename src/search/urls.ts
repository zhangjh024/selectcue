import { type Engine, type Locale, normalizeHost } from '../core/settings.ts'
import { MAX_QUERY, webURL } from '../core/text.ts'
const configs: Record<Engine, [string, string]> = {
  Google: ['https://www.google.com/search', 'q'],
  Bing: ['https://www.bing.com/search', 'q'],
  DuckDuckGo: ['https://duckduckgo.com/', 'q'],
  Baidu: ['https://www.baidu.com/s', 'wd'],
  GitHub: ['https://github.com/search', 'q'],
  YouTube: ['https://www.youtube.com/results', 'search_query'],
  Wikipedia: ['https://en.wikipedia.org/w/index.php', 'search'],
  Scholar: ['https://scholar.google.com/scholar', 'q'],
}
export const siteEngines: Engine[] = ['Google', 'Bing', 'DuckDuckGo', 'Baidu']
export function queryURL(engine: Engine, raw: string, locale: Locale, site?: string) {
  const text = raw.trim()
  if (!text || text.length > MAX_QUERY || !Object.hasOwn(configs, engine)) return null
  const [base, param] = configs[engine]
  const u = new URL(base)
  if (engine === 'Wikipedia' && locale === 'zh-CN') u.hostname = 'zh.wikipedia.org'
  if (site && (!siteEngines.includes(engine) || normalizeHost(site) !== site)) return null
  u.searchParams.set(param, (site ? 'site:' + site + ' ' : '') + text)
  return u.href
}
export function translateURL(text: string, target: string) {
  if (!text.trim() || text.length > MAX_QUERY || !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(target))
    return null
  const u = new URL('https://translate.google.com/')
  u.searchParams.set('sl', 'auto')
  u.searchParams.set('tl', target === 'zh' ? 'zh-CN' : target === 'zh-Hant' ? 'zh-TW' : target)
  u.searchParams.set('text', text)
  u.searchParams.set('op', 'translate')
  return u.href
}
/** Only high-confidence identifiers qualify for a direct source. */
export function primary(text: string): string | null {
  if (text.length > 512) return null
  const v = text.trim()
  const doi = /^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[-._;()/:a-z0-9]+)$/i.exec(
    v,
  )
  if (doi) return 'https://doi.org/' + doi[1]
  const arxiv =
    /^(?:arxiv:\s*|https?:\/\/arxiv\.org\/(?:abs|pdf)\/)(\d{4}\.\d{4,5}(?:v\d+)?)(?:\.pdf)?$/i.exec(
      v,
    )
  if (arxiv) return 'https://arxiv.org/abs/' + arxiv[1]
  const rfc = /^RFC[\s-]?([1-9]\d{0,4})$/i.exec(v)
  if (rfc) return 'https://www.rfc-editor.org/rfc/rfc' + rfc[1] + '.html'
  const pmid = /^PMID:\s*(\d{1,10})$/i.exec(v)
  if (pmid) return 'https://pubmed.ncbi.nlm.nih.gov/' + pmid[1] + '/'
  return null
}
export function selectedLink(text: string) {
  const raw = /^www\.\S+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(text) ? 'https://' + text : text
  return webURL(raw)?.href ?? null
}
