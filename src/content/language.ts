import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Copy,
  Download,
  RefreshCw,
  Search,
  Volume2,
} from 'lucide'
import {
  runLanguage,
  extractSummary,
  suggestedTarget,
  dictionaryUrl,
  type LanguageAction,
  type LanguageResult,
} from '../language/index.ts'
import { targets } from '../core/settings.ts'
import { MAX_QUERY } from '../core/text.ts'
import { CueError, request } from '../core/bridge.ts'
import { translateURL } from '../search/urls.ts'
import { el, button, icon, langName, link, option, select, tools } from '../ui/dom.ts'
import type { Surface } from './surface.ts'
import { search } from './search.ts'

function wording(value: string) {
  const body = el('div', value.length <= 26 ? 'em' : 'prose', value)
  body.dir = 'auto'
  return body
}

// Keep the original one click away. The copy action always follows the
// visible version and switching never prompts the model a second time.
function showAnswer(ui: Surface, data: HTMLElement, result: LanguageResult) {
  const t = ui.tr
  const generated =
    result.status === 'ok' &&
    (result.provider === 'summarizer' || result.provider === 'language-model')
  if (!generated || !result.text) {
    if (result.text) data.append(wording(result.text))
    if (result.note) data.append(ui.note(result.note, result.status === 'error'))
    return { compare: null, copy: result.text && ui.copyButton(result.text) }
  }
  data.className = 'checked-answer'
  let original = false
  const words = el('div', 'prose', result.text)
  words.dir = 'auto'
  const note = ui.note(result.note || '')
  note.setAttribute('aria-live', 'polite')
  data.append(words, note)
  const originalLabel = t('Show original', '查看原文')
  const compare = button(
    originalLabel,
    () => {
      original = !original
      words.textContent = original ? ui.excerpt.text : result.text
      words.scrollTop = 0
      note.textContent = original ? t('Original selection.', '选中的原文。') : result.note || ''
      compare.querySelector('span')!.textContent = original
        ? t('Show result', '查看结果')
        : originalLabel
      ui.schedule()
    },
    BookOpenText,
    'olive compare',
  )
  const copy = button(
    t('Copy', '复制'),
    () => void ui.copy(original ? ui.excerpt.text : result.text),
    Copy,
    'quiet',
  )
  return { compare, copy }
}

export async function languageAction(
  ui: Surface,
  action: LanguageAction,
  download = false,
  explicit = false,
  preview?: Pick<LanguageResult, 'text' | 'offlineLabel'>,
) {
  const {
    tr: t,
    excerpt: { text },
    locale,
  } = ui
  const signal = ui.start(action)
  if (action === 'translate') ui.translation = ''
  const source = ui.manualSource || ui.sourceLanguage
  const target = suggestedTarget(source, { locale, target: ui.targetLanguage })
  const title = tools[action]
  const header = ui.header(el('span', 'meta', icon(title[0]), t(title[1], title[2])))
  const preparing =
    action === 'translate'
      ? t(
          'Chrome is preparing the language pack. The first download can take several minutes.',
          'Chrome 正在准备语言包，首次下载可能需要几分钟。',
        )
      : t(
          'Chrome is preparing the model. The first download may take a while.',
          'Chrome 正在准备本地模型，首次下载可能需要较长时间。',
        )
  const waiting = ui.note(download ? preparing : t('Working on this device…', '正在本机处理…'))
  waiting.setAttribute('role', 'status')
  const fallback =
    download && action === 'translate' && translateURL(text, target, ui.manualSource || undefined)
  // A cached model can also take several seconds to start after a restart.
  // Offer real sentences immediately while the model works.
  if (!preview && action === 'summarize')
    preview = {
      text: extractSummary(text),
      offlineLabel: t('Excerpt from your selection.', '从选区提取的原句。'),
    }
  const excerpt =
    preview?.text && preview.offlineLabel
      ? el(
          'div',
          'preview',
          wording(preview.text),
          ui.note(preview.offlineLabel),
          ui.footer(ui.copyButton(preview.text)),
        )
      : null
  ui.waiting(
    header,
    waiting,
    excerpt,
    fallback
      ? link(
          t('Open in Google Translate', '在 Google 翻译中打开'),
          fallback,
          'olive block',
          ArrowUpRight,
        )
      : null,
  )
  try {
    const result = await runLanguage(action, text, {
      locale,
      source: download || explicit || ui.manualSource ? source : undefined,
      target: ui.targetLanguage,
      allowDownload: download,
      signal,
      onProgress: (progress) => {
        if (!signal.aborted)
          waiting.textContent =
            progress <= 0
              ? preparing
              : progress >= 1
                ? t('Preparing the on-device model…', '正在准备本地模型…')
                : t('Downloading… ', '正在下载… ') + Math.round(progress * 100) + '%'
      },
    })
    if (signal.aborted || result.status === 'aborted') return
    ui.sourceLanguage = result.source
    const actual = result.target || target
    const data = el('div')
    let navigation: HTMLElement | undefined
    if (action === 'translate') {
      ui.translation = result.text
      const languages = [...new Set([...targets, result.source, actual])].filter(
        (l) => l !== 'auto' && l !== 'und',
      )
      function options(current: string) {
        const choose = languages.map((l) => option(l, langName(l, locale)))
        if (current === 'und') choose.unshift(option('und', t('Choose…', '选择语言…')))
        return choose
      }
      const from = select(
        t('Source language', '源语言'),
        options(result.source),
        result.source,
        (value) => {
          ui.manualSource = value
          ui.sourceLanguage = value
          ui.targetLanguage = actual
          void languageAction(ui, 'translate', false, true)
        },
      )
      const to = select(t('Target language', '目标语言'), options(actual), actual, (value) => {
        ui.targetLanguage = value
        void languageAction(ui, 'translate', false, true)
      })
      navigation = el('div', 'langs', from, icon(ArrowRight), to)
    }
    const { compare, copy } = showAnswer(ui, data, result)
    if (result.status === 'download' || result.retryDownload) {
      data.append(
        button(
          result.retryDownload
            ? t('Retry loading', '重试加载')
            : t('Load in Chrome', '允许 Chrome 加载'),
          () => {
            if (action === 'translate') ui.targetLanguage = actual
            void languageAction(ui, action, true, true, result)
          },
          result.retryDownload ? RefreshCw : Download,
          'btn block',
        ),
      )
    }
    if (action === 'translate') {
      const url =
        result.source === actual ? null : translateURL(text, actual, ui.manualSource || undefined)
      if (!result.text && url)
        data.append(
          link(
            t('Open in Google Translate', '在 Google 翻译中打开'),
            url,
            'olive block',
            ArrowUpRight,
          ),
        )
      if (result.text && result.text.length <= MAX_QUERY)
        data.append(
          ui.footer(
            button(
              t('Search translation', '搜索译文'),
              () => search(ui, 'search', true),
              Search,
              'olive',
            ),
            copy,
          ),
        )
      else if (copy) data.append(ui.footer(copy))
    } else if (action === 'define' || action === 'explain') {
      const canDefine = !!dictionaryUrl(text)
      if (canDefine)
        data.append(
          button(
            t('Look up on DictionaryAPI.dev', '用 DictionaryAPI.dev 查询'),
            () => void onlineDictionary(ui),
            ArrowUpRight,
            'olive block',
          ),
        )
      if (!result.text && text.length <= MAX_QUERY && !canDefine)
        data.append(
          button(
            t('Search this phrase', '搜索原文'),
            () => search(ui, 'search'),
            Search,
            'olive block',
          ),
        )
      data.append(
        ui.footer(
          text.length <= 1000 &&
            button(t('Listen', '发音'), () => void languageAction(ui, 'speak'), Volume2, 'quiet'),
          compare,
          copy,
        ),
      )
    } else if (action === 'speak') {
      data.append(button(t('Close', '关闭'), () => ui.collapse(), undefined, 'quiet block'))
    } else if (copy) data.append(ui.footer(compare, copy))
    ui.draw(header, navigation, data)
  } catch {
    if (!signal.aborted)
      ui.draw(
        header,
        ui.note(t('Local processing failed. Try again.', '本机处理失败，请重试。'), true),
      )
  }
}
async function onlineDictionary(ui: Surface) {
  const { tr: t } = ui
  const signal = ui.start('define')
  const header = ui.header('DictionaryAPI.dev')
  ui.waiting(header, ui.note(t('Looking up word…', '正在查询单词…')))
  try {
    const entry = await request('dictionary', ui.excerpt.text)
    if (signal.aborted) return
    if (!entry) {
      ui.draw(
        header,
        ui.note(t('No matching dictionary entry.', '未找到匹配词条。')),
        button(t('Search', '搜索'), () => search(ui, 'search'), Search, 'olive block'),
      )
      return
    }
    const cite = entry.sourceUrl + '\n' + entry.license + ' ' + entry.licenseUrl
    ui.draw(
      header,
      el('div', 'heading', entry.word, ' ', entry.phonetic),
      el('div', 'prose', entry.text),
      ui.footer(
        link('Wiktionary', entry.sourceUrl, 'olive', ArrowUpRight),
        link(entry.license, entry.licenseUrl, 'quiet'),
        ui.copyButton(entry.text + '\n\nWiktionary · ' + cite, true),
      ),
    )
  } catch (error) {
    if (!signal.aborted)
      ui.draw(
        header,
        ui.note(
          error instanceof CueError && error.message === 'limit'
            ? t('Rate limit reached. Try later.', '请求过多，请稍后再试。')
            : t('Dictionary unavailable. Try again later.', '词典服务不可用，请稍后重试。'),
          true,
        ),
      )
  }
}
