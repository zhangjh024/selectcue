import { type Engine, type Locale, normalizeHost } from '../core/settings.ts'
import { MAX_QUERY, webURL } from '../core/text.ts'
import { numericText } from '../convert/numbers.ts'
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
const languageTag = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/
function translationCode(language: string) {
  return language === 'zh' ? 'zh-CN' : language === 'zh-Hant' ? 'zh-TW' : language
}
export function translateURL(text: string, target: string, source = 'auto') {
  if (!text.trim() || text.length > MAX_QUERY || !languageTag.test(target)) return null
  const u = new URL('https://translate.google.com/')
  u.searchParams.set(
    'sl',
    source !== 'und' && languageTag.test(source) ? translationCode(source) : 'auto',
  )
  u.searchParams.set('tl', translationCode(target))
  u.searchParams.set('text', text)
  u.searchParams.set('op', 'translate')
  return u.href
}
function unwrap(raw: string) {
  const trimmed = raw.trim()
  // Walk back once, even on selections with long runs of punctuation.
  let end = trimmed.length
  while (end && /[。！？、，；]/u.test(trimmed[end - 1])) end--
  const text = trimmed.slice(0, end)
  // Sentence punctuation after a complete wrapper is outside the URL.
  // Preserve the same character when it belongs to an unwrapped URL.
  const wrapped = text.replace(/[.,;:!?]$/, '')
  for (const [open, close] of ['()', '（）', '[]', '【】', '<>', '《》', '“”', '‘’', '""']) {
    if (wrapped.startsWith(open) && wrapped.endsWith(close)) return wrapped.slice(1, -1).trim()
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
  if (doi) {
    let id = doi[1]
    // In prose a selection can include a closing parenthesis but omit the
    // opening one. Keep balanced DOI suffixes and literal URLs untouched.
    if (/^(?:doi|10\.)/i.test(raw) && id.endsWith(')')) {
      const excess = id.split(')').length - id.split('(').length
      let end = id.length
      while (id[end - 1] === ')' && id.length - end < excess) end--
      id = id.slice(0, end)
    }
    return id.indexOf('/') < id.length - 1 ? 'https://doi.org/' + id : null
  }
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
  // Fold typography only for fixed labels and decimal identifiers.
  const identifier = numericText(v)
  const rfc = /^RFC(?:: ?|[ ‐‑–-])?([1-9]\d{0,4})$/i.exec(identifier)
  if (rfc) return 'https://www.rfc-editor.org/rfc/rfc' + rfc[1] + '.html'
  const pmid = /^PMID(?:: ?| )([1-9]\d{0,9})$/i.exec(identifier)
  if (pmid) return 'https://pubmed.ncbi.nlm.nih.gov/' + pmid[1] + '/'
  return null
}
export function selectedLink(text: string) {
  if (text.length > 4100) return null
  text = unwrap(text)
  const raw = /^www\.\S+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(text) ? 'https://' + text : text
  return webURL(raw)?.href ?? null
}
