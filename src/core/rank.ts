import { classifyConversion, type ConversionKind } from '../convert/index.ts'
import { glossaryEntry } from '../language/glossary.ts'
import { dictionaryUrl } from '../language/dictionary.ts'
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
  if (/^(?:\d[ -]?){13,19}$/.test(value))
    return !(/^\d{13}$/.test(value) && classifyConversion(value) === 'timestamp')
  return /(?:^|\s)(?:bearer\s+|(?:password|passwd|access[_ -]?token|api[_ -]?key|密码)\s*[:=：]|(?:ghp_|gho_|github_pat_|sk-(?:proj-)?|AKIA)[A-Za-z0-9_-]{12}|-----BEGIN [A-Z ]{0,36}PRIVATE KEY-----|eyJ[\w-]+\.[\w-]+\.)/i.test(
    value,
  )
}
function looksLikeCode(text: string) {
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
  if (
    text.length > 220 ||
    (/[\u3400-\u9fff]/u.test(text) && text.length > 80) ||
    text.includes('\n\n') ||
    /[.?!。！？]\s*\S[^]{28,}[.?!。！？]/u.test(text)
  )
    return 'passage'
  if (
    /^[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)?$/u.test(text) &&
    text.length <= 40 &&
    (!/\p{Script=Han}/u.test(text) || text.length <= 4)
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
  const dirty = cleanText(text) !== text
  // Keep conversion accessible for ambiguous readings without making a
  // compact date, issue number or “3D” look like an unambiguous calculation.
  const ambiguous =
    !inCode && /^(?:[23]D|#\d{3,4}|(?:[01]?\d|2[0-9]|3[01])\/(?:[01]?\d|2[0-9]|3[01]))$/.test(text)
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
  if (dirty && (kind === 'passage' || kind === 'phrase')) order.splice(2, 0, 'clean')
  const available = (a: Action) => {
    if (a === 'open') return !!(ref || url)
    if (a === 'convert') return !!conversion
    if (a === 'define') return !!term || (kind === 'word' && lang === 'en' && !!dictionaryUrl(text))
    if (a === 'summarize') return text.length >= 60 && ['passage', 'phrase'].includes(kind)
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
