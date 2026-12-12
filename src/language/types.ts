export type LanguageAction = 'translate' | 'define' | 'speak' | 'explain' | 'summarize'

export interface LanguageOptions {
  locale: 'en' | 'zh-CN'
  /** BCP 47 tag. Omission and "auto" let SelectCue choose. */
  source?: string
  target?: string
  /** Optional pre-fetched list from chrome.i18n.getAcceptLanguages(). */
  preferredLanguages?: readonly string[]
  /** Set only on a user click after status "download" or an offered retry. */
  allowDownload?: boolean
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
}

export type LanguageProvider =
  'translator' | 'dictionary' | 'speech' | 'language-model' | 'summarizer' | 'extractive' | 'local'
export type LanguageStatus = 'ok' | 'download' | 'unsupported' | 'busy' | 'error' | 'aborted'

export interface LanguageResult {
  status: LanguageStatus
  provider: LanguageProvider
  /** Plain text only. For "download", this can already contain an offline excerpt. */
  text: string
  note?: string
  /** Attribution to keep with an offline result during a confirmed model load. */
  offlineLabel?: string
  /** A confirmed model load timed out. Offer a button, never an automatic retry. */
  retryDownload?: boolean
  source: string
  target?: string
}

export function message(options: LanguageOptions, english: string, chinese: string) {
  return options.locale === 'zh-CN' ? chinese : english
}
