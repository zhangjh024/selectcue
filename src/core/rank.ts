import { classifyConversion, type ConversionKind } from '../convert/index.ts'
import { numericText, valueText } from '../convert/numbers.ts'
import { glossaryEntry } from '../language/glossary.ts'
import { dictionaryUrl, lookupText } from '../language/dictionary.ts'
import { detectLanguage } from '../language/detect.ts'
import { primary, selectedLink } from '../search/urls.ts'
import { actions, type Action, type Locale, type Settings } from './settings.ts'
import { MAX_QUERY, cleanText } from './text.ts'

export type Kind =
  'word' | 'phrase' | 'passage' | 'code' | 'reference' | 'url' | 'value' | 'address' | 'plain'
export interface Cues {
  kind: Kind
  sourceLanguage: string
  conversion: ConversionKind | null
  href: string | null
  first: Action[]
  extra: Action[]
}

export function looksPrivate(value: string): boolean {
  // A standalone run with at most one typographic separator after each digit.
  if (/^(?:\p{Nd}[\p{Zs}‐‑－-]?){13,19}$/u.test(value))
    return !(/^\p{Nd}{13}$/u.test(value) && classifyConversion(value) === 'timestamp')
  return /(?:^|\s)(?:bearer\s+|(?:password|passwd|access[_ -]?token|api[_ -]?key|密码)\s*[:=：]|(?:ghp_|gho_|github_pat_|sk-(?:proj-)?|AKIA)[A-Za-z0-9_-]{12}|-----BEGIN [A-Z ]{0,36}PRIVATE KEY-----|eyJ[\w-]+\.[\w-]+\.)/i.test(
    value,
  )
}

const summaryMinimum = 60
let sentences: Intl.Segmenter | undefined
function passage(text: string) {
  if (text.length < summaryMinimum) return false
  if (
    text.length > 220 ||
    (text.length > 80 && /\p{Script=Han}/u.test(text)) ||
    /\n\s*\n/.test(text)
  )
    return true
  // Only segment short candidates. Periods inside prices, domains and
  // abbreviations should not displace Search with a one-sentence summary.
  if (!/\p{Sentence_Terminal}/u.test(text)) return false
  sentences ??= new Intl.Segmenter('und', { granularity: 'sentence' })
  let count = 0
  // PDF line wraps alone are not sentence breaks.
  for (const { segment } of sentences.segment(text.replace(/\s+/gu, ' '))) {
    if (/\p{L}/u.test(segment) && ++count === 2) return true
  }
  return false
}

function looksLikeCode(text: string) {
  // A few common plural markers in forms resemble function calls. Explicit
  // code elements still take precedence over this prose heuristic.
  if (/^(?:account|file|item|question|user)\(s\)$/i.test(text)) return false
  // Avoid interpreting phrases like “let me know” and “import taxes” as code.
  const statement =
    /^(?:(?:export\s+)?(?:const|let|var)\s+(?:[\w$]+|{[^}]*}|\[[^\]]*])\s*[:=]|(?:async\s+)?(?:function|def)\s+[\w$]+\s*\(|class\s+\w+\s*(?:extends\s+|[{(:])|(?:import|export)\s+(?:[{'"]|[\w*]+(?:\s+as\s+\w+)?\s+from\s+)|export\s+default\s+)/
  const command =
    /^(?:\$\s+)?(?:git (?:add|checkout|clone|commit|diff|fetch|log|pull|push|rebase|status|switch)|(?:npm|pnpm|yarn) (?:add|i|install|run|start|test|build|ci)|pip3? (?:install|list|uninstall)|docker (?:compose|run|build|pull|ps)|npx [\w@/-]+)(?:\s|$)/
  return (
    statement.test(text) ||
    command.test(text) ||
    /=>|^\w+\.\w+\(|^[$a-zA-Z_][\w$]*\([^]*\)$/.test(text)
  )
}
function kindOf(
  text: string,
  ref: string | null,
  url: string | null,
  conversion: ConversionKind | null,
  inCode: boolean,
): Kind {
  if (ref) return 'reference'
  if (url) return 'url'
  if (conversion) return 'value'
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/iu.test(text)) return 'address'
  if (inCode || looksLikeCode(text)) return 'code'
  if (!/\p{L}/u.test(text)) return 'plain'
  if (passage(text)) return 'passage'
  const word = text.length <= 80 ? lookupText(text) : ''
  if (
    word.length <= 40 &&
    /^[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*$/u.test(word) &&
    (!/\p{Script=Han}/u.test(word) || word.length <= 4)
  )
    return 'word'
  return 'phrase'
}

/** A deterministic order per task. No browsing history or per-user implicit training. */
export function rank(text: string, settings: Settings, locale: Locale, inCode = false): Cues {
  const ref = primary(text),
    url = selectedLink(text)
  const conversion = text.length <= 1024 ? classifyConversion(text) : null
  const term = glossaryEntry(text)
  const lang = term?.language ?? detectLanguage(text)
  const kind = kindOf(text, ref, url, conversion, inCode)
  const preferred =
    settings.target === 'auto' ? locale.split('-')[0] : settings.target.split('-')[0]
  const foreign = lang !== 'und' && lang.split('-')[0] !== preferred
  // Keep conversion accessible for ambiguous readings without making a
  // compact date, issue number or “3D” look like an unambiguous calculation.
  const ambiguous =
    !inCode &&
    conversion &&
    text.length <= 192 &&
    /^(?:[23]D|#\d{3,4}|(?:[01]?\d|2[0-9]|3[01])\/(?:[01]?\d|2[0-9]|3[01]))$/.test(
      valueText(numericText(text.trim())),
    )
  const priority: Record<Kind, Action[]> = {
    value: ambiguous
      ? ['copy', 'search', 'convert', 'save']
      : ['convert', 'copy', 'search', 'save'],
    reference: ['open', 'sources', 'copy', 'save'],
    url: ['open', 'copy', 'save', 'search'],
    address: ['copy', 'save', 'share', 'search'],
    word: foreign
      ? ['translate', 'define', 'search', 'copy']
      : ['define', 'search', 'copy', 'translate'],
    phrase: foreign
      ? ['translate', 'search', 'copy', 'save']
      : ['search', 'copy', 'save', 'translate'],
    passage: foreign
      ? ['translate', 'summarize', 'copy', 'save']
      : ['summarize', 'copy', 'save', 'share'],
    code: ['copy', 'search', 'explain', 'save'],
    plain: ['copy', 'search', 'save', 'share'],
  }
  const order = kind === 'phrase' && term ? priority.word : priority[kind]
  if ((kind === 'passage' || kind === 'phrase') && cleanText(text) !== text)
    order.splice(2, 0, 'clean')
  const available = (a: Action) => {
    if (a === 'open') return !!(ref || url)
    if (a === 'convert') return !!conversion
    if (a === 'define') return !!term || (kind === 'word' && lang === 'en' && !!dictionaryUrl(text))
    if (a === 'summarize')
      return text.length >= summaryMinimum && ['passage', 'phrase'].includes(kind)
    if (a === 'sources' || a === 'search') return text.length <= MAX_QUERY
    if (a === 'speak') return text.length <= 1000 && !['value', 'url', 'address'].includes(kind)
    if (a === 'translate' || a === 'explain') return !['url', 'address'].includes(kind)
    return true
  }
  const all = [...new Set([...settings.pinned, ...order, ...actions])].filter(available)
  const eligible = all.filter((a) => !settings.hidden.includes(a))
  // Settings always leave at least two applicable commands. Reserve one slot for More.
  const first = eligible.slice(0, settings.actionCount - 1)
  const extra = all.filter((a) => !first.includes(a))
  return { kind, conversion, sourceLanguage: lang, href: ref ?? url, first, extra }
}
