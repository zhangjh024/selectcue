import { enoughVisible } from './tools.ts'
export type Locale = 'en' | 'zh-CN'
export type SiteMode = 'exclude' | 'include'
export type Theme = 'auto' | 'light' | 'dark'
export const engines = [
  'Google',
  'Bing',
  'DuckDuckGo',
  'Baidu',
  'GitHub',
  'YouTube',
  'Wikipedia',
  'Scholar',
] as const
export type Engine = (typeof engines)[number]
export const actions = [
  'translate',
  'define',
  'speak',
  'explain',
  'summarize',
  'search',
  'sources',
  'copy',
  'clean',
  'save',
  'share',
  'convert',
  'open',
] as const
export type Action = (typeof actions)[number]
export const targets = [
  'auto',
  'en',
  'zh',
  'zh-Hant',
  'es',
  'ja',
  'fr',
  'de',
  'ko',
  'pt',
  'it',
  'ru',
  'ar',
  'hi',
  'tr',
  'nl',
  'pl',
  'vi',
  'th',
  'uk',
  'id',
  'fa',
  'ur',
  'he',
  'el',
  'bn',
  'ta',
  'te',
  'kn',
] as const
export type Target = (typeof targets)[number]
export interface Settings {
  enabled: boolean
  trigger: 'auto' | 'modifier' | 'keyboard'
  locale: Locale | 'auto'
  theme: Theme
  engine: Engine
  target: Target
  currency: string
  timeZone: string
  actionCount: 3 | 4 | 5
  pinned: Action[]
  hidden: Action[]
  exclude: string[]
  include: string[]
  siteMode: SiteMode
}
export const defaultSettings: Settings = {
  enabled: true,
  trigger: 'auto',
  locale: 'auto',
  theme: 'auto',
  engine: 'Google',
  target: 'auto',
  currency: '',
  timeZone: '',
  actionCount: 5,
  pinned: [],
  hidden: [],
  exclude: [],
  include: [],
  siteMode: 'exclude',
}
export function language(s: Settings, system = chrome.i18n.getUILanguage()): Locale {
  return s.locale === 'auto' ? (/^zh\b/i.test(system) ? 'zh-CN' : 'en') : s.locale
}
export function normalizeHost(raw: string): string | null {
  const val = raw.trim().replace(/^\*\./, '').replace(/\.$/, '')
  if (
    !val ||
    (/^\w[\w+.-]*:\/\//i.test(val) && !/^https?:\/\//i.test(val)) ||
    val.length > 2048 ||
    /[\s\\@]/.test(val)
  )
    return null
  try {
    const u = new URL(/^https?:\/\//i.test(val) ? val : 'https://' + val)
    const name = u.hostname.replace(/\.$/, '')
    if (!name || name.length > 253 || !/^(\[[\da-f:]+\]|[a-z\d_-]+(?:\.[a-z\d_-]+)*)$/.test(name))
      return null
    return name
  } catch {
    return null
  }
}
export function matchesSite(host: string, list: string[]) {
  const name = host.toLowerCase().replace(/\.$/, '')
  return list.some((rule) => name === rule || name.endsWith('.' + rule))
}
export function isEnabled(s: Settings, host: string) {
  return (
    s.enabled &&
    !matchesSite(host, s.exclude) &&
    (s.siteMode === 'exclude' || matchesSite(host, s.include))
  )
}
function valid<T>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback
}
function unique<T>(items: unknown, transform: (v: string) => T | null): T[] {
  if (!Array.isArray(items)) return []
  const result = new Set<T>()
  for (const v of items.slice(0, 500)) {
    const key = typeof v === 'string' ? transform(v) : null
    if (key !== null) result.add(key)
  }
  return [...result]
}
export function validZone(zone: string) {
  if (!zone) return true
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}
export function parseSettings(raw: unknown): Settings {
  const s = raw && typeof raw === 'object' ? (raw as Partial<Settings>) : {}
  const pins = unique<Action>(s.pinned, (v) => valid<Action | null>(v, actions, null))
    .filter((a) => !['convert', 'open'].includes(a))
    .slice(0, 2)
  const hidden = unique<Action>(s.hidden, (v) => valid<Action | null>(v, actions, null)).filter(
    (a) => !pins.includes(a),
  )
  return {
    enabled: s.enabled !== false,
    trigger: valid(s.trigger, ['auto', 'keyboard', 'modifier'] as const, 'auto'),
    locale: valid(s.locale, ['auto', 'en', 'zh-CN'] as const, 'auto'),
    theme: valid(s.theme, ['auto', 'light', 'dark'] as const, 'auto'),
    engine: valid(s.engine, engines, 'Google'),
    target: valid(s.target, targets, 'auto'),
    currency: typeof s.currency === 'string' && /^[A-Z]{3}$/.test(s.currency) ? s.currency : '',
    timeZone: typeof s.timeZone === 'string' && validZone(s.timeZone) ? s.timeZone : '',
    actionCount: valid(s.actionCount, [3, 4, 5] as const, 5),
    pinned: pins,
    hidden: enoughVisible(hidden) ? hidden : [],
    siteMode: valid(s.siteMode, ['include', 'exclude'] as const, 'exclude'),
    exclude: unique(s.exclude, normalizeHost),
    include: unique(s.include, normalizeHost),
  }
}
export function currencyFor(s: Settings, locale: Locale) {
  return s.currency || (locale === 'zh-CN' ? 'CNY' : 'USD')
}
