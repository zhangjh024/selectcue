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
function unwrap(raw: string) {
  const text = raw.trim().replace(/[。！？、，；]+$/u, '')
  for (const [open, close] of ['()', '（）', '[]', '【】', '<>', '《》', '“”', '‘’', '""']) {
    if (text.startsWith(open) && text.endsWith(close)) return text.slice(1, -1).trim()
  }
  return text
}
/** Only high-confidence identifiers qualify for a direct source. */
export function primary(text: string): string | null {
  if (text.length > 512) return null
  // A drag in running prose often catches a sentence delimiter. Remove
  // just one outside the citation. Keep explicit URL and quoted DOI endings.
  const raw = text.trim()
  const v = unwrap(/^https?:\/\//i.test(raw) ? raw : raw.replace(/[.,;:!?]$/, ''))
  const doi =
    /^(?:doi(?:[:：]\s*|\s+)|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[-._;()/:a-z0-9]+)$/i.exec(
      v,
    )
  if (doi) return 'https://doi.org/' + doi[1]
  const arxiv =
    /^(?:arxiv(?:[:：]\s*|\s+)|https?:\/\/arxiv\.org\/(?:abs|pdf)\/)((\d{2}(?:0[1-9]|1[0-2]))\.(\d{4,5})(?:v[1-9]\d*)?)(?:\.pdf)?(?:\s+\[[\w.-]{1,24}\])?$/i.exec(
      v,
    )
  if (arxiv) {
    // https://info.arxiv.org/help/arxiv_identifier.html
    const [, identifier, month, serial] = arxiv
    if (month >= '0704' && serial.length === (month < '1501' ? 4 : 5) && Number(serial))
      return 'https://arxiv.org/abs/' + identifier
  }
  const rfc = /^RFC[\s-]?([1-9]\d{0,4})$/i.exec(v)
  if (rfc) return 'https://www.rfc-editor.org/rfc/rfc' + rfc[1] + '.html'
  const pmid = /^PMID(?:[:：]\s*|\s+)([1-9]\d{0,9})$/i.exec(v)
  if (pmid) return 'https://pubmed.ncbi.nlm.nih.gov/' + pmid[1] + '/'
  return null
}
export function selectedLink(text: string) {
  if (text.length > 4100) return null
  text = unwrap(text)
  const raw = /^www\.\S+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(text) ? 'https://' + text : text
  return webURL(raw)?.href ?? null
}
