import { checkAnswer } from './answer.ts'
import { modelDeadline } from './abort.ts'
import { detectLanguage, modelLanguage, resolveLanguage } from './detect.ts'
import { extractDefinition, extractSummary } from './extract.ts'
import { glossaryEntry, glossaryTranslation, matchingTerms, type GlossaryTerm } from './glossary.ts'
import { ModelIssue, explain, generativeLanguages, summarize, translate } from './native.ts'
import { speak } from './speech.ts'
import {
  message,
  type LanguageOptions,
  type LanguageAction,
  type LanguageProvider,
  type LanguageResult,
} from './types.ts'

export { detectLanguage }
export { dictionaryUrl, parseDictionary, type DictionaryEntry } from './dictionary.ts'
export { extractSummary }
export { stopSpeaking, SPEECH_LIMIT } from './speech.ts'
export type {
  LanguageAction,
  LanguageOptions,
  LanguageProvider,
  LanguageResult,
  LanguageStatus,
} from './types.ts'

// Exclude region-only duplicates when selecting a user's next preferred language.
export function suggestedTarget(source: string, options: LanguageOptions): string {
  if (options.target && options.target.toLowerCase() !== 'auto')
    return modelLanguage(options.target)
  const input = modelLanguage(source).split('-')[0]
  if (options.locale === 'zh-CN') return input === 'zh' ? 'en' : 'zh'
  const preferences = options.preferredLanguages ?? globalThis.navigator?.languages ?? []
  for (const tag of preferences) {
    const candidate = modelLanguage(tag)
    if (candidate !== 'und' && candidate.split('-')[0] !== input) return candidate
  }
  return input === 'en' ? 'es' : 'en'
}

const providers: Record<LanguageAction, LanguageProvider> = {
  translate: 'translator',
  define: 'dictionary',
  speak: 'speech',
  explain: 'language-model',
  summarize: 'summarizer',
}

function localDefinition(
  term: GlossaryTerm,
  source: string,
  options: LanguageOptions,
): LanguageResult {
  const [name, chinese, spanish, enDefinition, zhDefinition] = term
  const [termName, alias] = name.split('|')
  const related =
    source === 'zh'
      ? chinese
      : source === 'es'
        ? spanish
        : /^[A-Z]+$/.test(termName)
          ? alias
          : undefined
  return {
    status: 'ok',
    provider: 'dictionary',
    source,
    text: message(
      options,
      termName + (related ? ' · ' + related : '') + '\n' + enDefinition,
      chinese + ' · ' + (source === 'es' ? spanish : termName) + '\n' + zhDefinition,
    ),
    note: message(options, 'From the built-in glossary.', '来自内置术语表。'),
  }
}

function unavailable(options: LanguageOptions, action: LanguageAction): string {
  switch (action) {
    case 'translate':
      return message(
        options,
        'On-device translation is unavailable for this language pair, page or device.',
        '当前语言组合、页面或设备无法使用本地翻译。',
      )
    case 'summarize':
      return message(
        options,
        'On-device AI is unavailable. Select a passage with several sentences for a local excerpt.',
        '设备端 AI 不可用。可以选取包含多句话的段落来提取原句。',
      )
    case 'explain':
      return message(
        options,
        'No built-in definition or local model is available. Try selecting a passage that includes a definition.',
        '未找到内置释义，当前无法使用本地模型。可尝试选择含定义的段落。',
      )
    case 'define':
      return message(options, 'No match in the built-in glossary.', '内置术语表中没有匹配的词条。')
    case 'speak':
      return message(options, 'A local voice is unavailable.', '本地语音不可用。')
  }
}

/** Explicit actions only. No call in this module sends a selection over the network. */
export async function runLanguage(
  action: LanguageAction,
  input: string,
  options: LanguageOptions,
): Promise<LanguageResult> {
  const text = input.trim()
  const match = glossaryEntry(text)
  const explicit = options.source && options.source.toLowerCase() !== 'auto'
  let source = explicit ? modelLanguage(options.source) : (match?.language ?? detectLanguage(text))
  const provider = providers[action]
  let target: string | undefined
  const fail = (status: LanguageResult['status'], note: string): LanguageResult => ({
    status,
    source,
    target,
    provider,
    text: '',
    note,
  })
  const success = (output: string, note?: string): LanguageResult => ({
    status: 'ok',
    provider,
    text: output,
    note,
    source,
    target,
  })
  const t = (en: string, zh: string) => message(options, en, zh)
  if (options.signal?.aborted) return fail('aborted', '')
  if (!text) return fail('unsupported', t('Select some text first.', '请先选中文字。'))
  if (text.length > 20000)
    return fail(
      'unsupported',
      t('Select up to 20,000 characters at a time.', '每次最多选择 20,000 个字符。'),
    )
  if (action === 'define' || action === 'explain') {
    if (match?.language === source) return localDefinition(match.term, source, options)
    if (action === 'define') return fail('unsupported', unavailable(options, action))
  }
  const deadline = modelDeadline(
    options.allowDownload && action !== 'speak'
      ? action === 'translate'
        ? 'translation'
        : 'generation'
      : 'request',
  )
  const signal = options.signal
    ? AbortSignal.any([options.signal, deadline.signal])
    : deadline.signal
  const nativeOptions = {
    ...options,
    signal,
    onProgress(fraction: number) {
      deadline.progress(fraction)
      options.onProgress?.(fraction)
    },
  }
  try {
    if (!explicit && !match) {
      source = await resolveLanguage(text, source, signal)
    }
    signal.throwIfAborted()
    if (action === 'speak') return await speak(text, source, options)
    if (action === 'translate') {
      target = suggestedTarget(source, options)
      if (target === 'und' || source === 'und')
        return fail(
          'unsupported',
          t('Choose a source and target language.', '请选择源语言和目标语言。'),
        )
      if (target === source)
        return fail('unsupported', t('Choose a different target language.', '请换一种目标语言。'))
      const entry = match?.language === source ? glossaryTranslation(match, target) : undefined
      if (entry)
        return {
          ...success(entry, t('From the built-in glossary.', '来自内置术语表。')),
          provider: 'dictionary',
        }
      return success(await translate(text, source, target, nativeOptions))
    }
    // Unsupported language declarations trigger page console warnings in Chrome.
    // Keep an extractive path for all languages, including Chinese.
    if (!generativeLanguages.includes(source)) throw new ModelIssue('unsupported')
    target = source
    const output =
      action === 'summarize'
        ? await summarize(text, source, nativeOptions)
        : await explain(text, source, source, nativeOptions)
    const issue = checkAnswer(action, text, output)
    if (issue) {
      const note =
        issue === 'number'
          ? t(
              'The generated result was hidden because a number did not match the selection.',
              '未能在选文中匹配模型所用的数字，已隐藏生成结果。',
            )
          : t(
              'The generated summary was too close to the original length or longer.',
              '模型生成的摘要不够简短，已隐藏生成结果。',
            )
      const quote = (action === 'explain' && extractDefinition(text)) || extractSummary(text)
      if (!quote || quote === text) return fail('unsupported', note)
      const label = t('Excerpt from your selection.', '从选区提取的原句。')
      return {
        status: 'ok',
        provider: 'extractive',
        source,
        text: quote,
        offlineLabel: label,
        note: label + ' ' + note,
      }
    }
    return success(
      action === 'summarize' ? output.replace(/^[*] /gm, '• ') : output,
      t(
        'Generated on this device. Verify details against the source.',
        '由设备端模型生成，请对照原文核实。',
      ),
    )
  } catch (error) {
    if (options.signal?.aborted) return fail('aborted', '')
    const kind = error instanceof ModelIssue ? error.reason : undefined
    const name = error instanceof Error ? error.name : ''
    const download =
      kind === 'download' ||
      kind === 'gesture' ||
      (name === 'NotAllowedError' && !options.allowDownload)
    const quota = kind === 'quota' || name === 'QuotaExceededError'
    const timedOut = name === 'TimeoutError' || deadline.signal.aborted
    const retryDownload = timedOut && options.allowDownload === true
    const unsupported =
      kind === 'unsupported' ||
      name === 'NotSupportedError' ||
      name === 'SecurityError' ||
      name === 'NotAllowedError'
    let note = unavailable(options, action)
    if (retryDownload) {
      note =
        action === 'translate'
          ? t(
              'Chrome timed out loading the language pack. A retry may restart the download.',
              'Chrome 加载语言包超时。重试时可能需要重新下载。',
            )
          : t(
              'Chrome timed out loading the model. Retrying may download several GB.',
              'Chrome 加载本地模型超时。重试可能需要重新下载数 GB。',
            )
    } else if (download) {
      note =
        action === 'translate'
          ? t(
              'Allow Chrome to load the language pack? A download may be needed. Your text stays on this device.',
              '允许 Chrome 加载语言包吗？可能需要下载。选中文字保留在本机。',
            )
          : t(
              'Allow Chrome to load the on-device model? The download can be several GB.',
              '允许 Chrome 加载设备端模型吗？下载量可能达数 GB。',
            )
    } else if (quota)
      note = t(
        'The selection exceeds the local model limit. Try a shorter passage.',
        '选区超出本地模型限制，请缩短选区。',
      )
    else if (timedOut)
      note = t('The local model timed out. Try again.', '本地模型响应超时，请重试。')
    else if (!unsupported)
      note = t(
        'The local operation failed. Try again or choose a different language.',
        '本地处理失败，请重试或换一种语言。',
      )
    const excerpt =
      action === 'summarize'
        ? extractSummary(text)
        : action === 'explain'
          ? extractDefinition(text)
          : ''
    const terms = action === 'explain' && (!excerpt || excerpt === text) ? matchingTerms(text) : []
    let result: LanguageResult
    if (excerpt || terms.length) {
      const label = terms.length
        ? t('Terms in your selection · built-in glossary.', '选区内的术语 · 来自内置术语表。')
        : t('Excerpt from your selection.', '从选区提取的原句。')
      result = {
        status: download ? 'download' : 'ok',
        provider: terms.length ? 'dictionary' : 'extractive',
        source,
        text: terms.length
          ? terms.map((term) => localDefinition(term, source, options).text).join('\n\n')
          : excerpt,
        offlineLabel: label,
        note: download || retryDownload ? label + ' ' + note : label,
      }
    } else {
      result = fail(download ? 'download' : unsupported || quota ? 'unsupported' : 'error', note)
    }
    if (retryDownload) result.retryDownload = true
    return result
  } finally {
    deadline.dispose()
  }
}
