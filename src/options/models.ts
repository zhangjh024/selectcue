import { ArrowLeftRight, CheckCircle2, Download, RefreshCw } from 'lucide'
import { targets, type Locale, type Target } from '../core/settings.ts'
import { modelDeadline } from '../language/abort.ts'
import {
  checkModel,
  generativeLanguages,
  prepareModel,
  type ModelChoice,
} from '../language/native.ts'
import { button, el, icon, langName, local, option, select } from '../ui/dom.ts'
import { dialog, segmented } from '../ui/page.ts'

/** Check capabilities on demand. No selection enters the settings page. */
export function modelDialog(locale: Locale, target: Target) {
  const t = local(locale)
  const languages = targets.filter((l) => l !== 'auto')
  const other = locale === 'zh-CN' ? 'zh' : 'es'
  const pair: { source: string; target: string } = {
    source: target === 'en' ? other : 'en',
    target: target === 'auto' ? other : target,
  }
  let reading = 'en'
  let mode: ModelChoice['action'] = 'translate'
  let pending: AbortController | undefined
  const tabs = segmented<ModelChoice['action']>(
    t('Tool', '操作'),
    [
      ['translate', t('Translate', '翻译')],
      ['summarize', t('Summarize', '总结')],
      ['explain', t('Explain', '解释')],
    ],
    mode,
    (value) => {
      if (mode === value) return
      mode = value
      render()
    },
  )
  const fields = el('div', 'pair')
  const status = el('div', 'model-status')
  status.setAttribute('role', 'status')
  const controls = el('div', 'line model-controls')
  const d = dialog(
    t('On-device languages', '本机语言支持'),
    t,
    tabs,
    fields,
    status,
    controls,
    el(
      'p',
      'small quiet',
      t(
        'Keep this tab open during setup. A site may still ask for approval or restrict these tools.',
        '准备期间请保留此标签页。部分网站可能仍需单独确认，或不支持这些功能。',
      ),
    ),
  )
  d.className = 'models'
  d.addEventListener('close', () => pending?.abort(), { once: true })

  function picker(label: string, list: string[], current: string, update: (value: string) => void) {
    return el(
      'label',
      'small',
      label,
      select(
        label,
        list.map((l) => option(l, langName(l, locale))),
        current,
        (value) => {
          update(value)
          void check()
        },
      ),
    )
  }
  function render() {
    fields.replaceChildren()
    if (mode === 'translate') {
      const swap = button(
        t('Swap languages', '互换语言'),
        () => {
          ;[pair.source, pair.target] = [pair.target, pair.source]
          render()
          fields.querySelector('button')?.focus()
        },
        ArrowLeftRight,
        'square quiet',
        true,
      )
      fields.append(
        picker(t('From', '源语言'), languages, pair.source, (value) => (pair.source = value)),
        swap,
        picker(t('To', '目标语言'), languages, pair.target, (value) => (pair.target = value)),
      )
    } else
      fields.append(
        picker(
          t('Passage language', '原文语言'),
          generativeLanguages,
          reading,
          (value) => (reading = value),
        ),
      )
    void check()
  }
  function lock(active: boolean) {
    for (const parent of [tabs, fields])
      for (const control of parent.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
        'button, select',
      ))
        control.disabled = active
  }
  function ready() {
    status.replaceChildren(
      el('div', 'inline olive', icon(CheckCircle2), t('Ready on this device', '本机已就绪')),
    )
    controls.replaceChildren(button(t('Done', '完成'), () => d.close(), undefined, 'primary'))
  }
  function retry(message: string) {
    status.textContent = message
    controls.replaceChildren(
      button(t('Check again', '重新检查'), () => void check(), RefreshCw, 'soft'),
    )
  }
  async function check() {
    pending?.abort()
    pending = new AbortController()
    const choice: ModelChoice =
      mode === 'translate' ? { action: mode, ...pair } : { action: mode, source: reading }
    controls.replaceChildren()
    if (mode === 'translate' && pair.source === pair.target) {
      status.textContent = t('Choose two different languages.', '请选择两种不同的语言。')
      return
    }
    const { signal } = pending
    const deadline = modelDeadline('request')
    status.textContent = t('Checking Chrome…', '正在检查 Chrome…')
    try {
      const state = await checkModel(choice, AbortSignal.any([signal, deadline.signal]))
      if (signal.aborted || !d.open) return
      if (state === 'available') return ready()
      if (state !== 'downloadable' && state !== 'downloading')
        return retry(
          choice.action === 'translate'
            ? t(
                'Chrome can’t load this language pair here. Try another pair.',
                '当前 Chrome 无法加载这组语言，请尝试其他组合。',
              )
            : t(
                'Chrome can’t load this model here. SelectCue can still extract sentences from a passage.',
                '当前 Chrome 无法加载这个模型，你仍可从选文中提取原句。',
              ),
        )
      status.textContent =
        choice.action === 'translate'
          ? t(
              'Chrome may need to download a language pack. This can take several minutes.',
              'Chrome 可能需要下载语言包，首次准备可能需要几分钟。',
            )
          : t(
              'Chrome may need to download several GB for this model. Check your connection and free space first.',
              'Chrome 可能需要下载数 GB 的模型，请先检查网络与剩余空间。',
            )
      controls.replaceChildren(
        button(
          t('Load in Chrome', '允许 Chrome 加载'),
          () => void load(choice),
          Download,
          'primary load',
        ),
      )
    } catch {
      if (!signal.aborted)
        retry(t('Couldn’t check Chrome. Try again.', '暂时无法检查 Chrome，请重试。'))
    } finally {
      deadline.dispose()
    }
  }
  async function load(choice: ModelChoice) {
    pending?.abort()
    pending = new AbortController()
    const { signal } = pending
    const deadline = modelDeadline(choice.action === 'translate' ? 'translation' : 'generation')
    lock(true)
    const label = el('span', '', t('Preparing on this device…', '正在本机准备…'))
    const meter = el('progress')
    meter.setAttribute('aria-label', t('Download progress', '下载进度'))
    status.replaceChildren(label, meter)
    const stop = button(t('Stop waiting', '停止等待'), () => d.close(), undefined, 'soft')
    controls.replaceChildren(
      stop,
      el('span', 'small quiet', t('Chrome may continue the download.', 'Chrome 可能会继续下载。')),
    )
    stop.focus()
    try {
      await prepareModel(choice, {
        locale,
        signal: AbortSignal.any([signal, deadline.signal]),
        allowDownload: true,
        onProgress(fraction) {
          deadline.progress(fraction)
          if (signal.aborted || !d.open) return
          meter.value = fraction
          label.textContent =
            fraction >= 1
              ? t('Finishing setup…', '正在完成准备…')
              : t('Downloading… ', '正在下载… ') + Math.round(fraction * 100) + '%'
        },
      })
      if (!signal.aborted && d.open) ready()
    } catch {
      if (!signal.aborted && d.open)
        retry(
          t(
            'Setup did not finish. A retry may restart the download.',
            '准备未完成，重试时可能需要重新下载。',
          ),
        )
    } finally {
      deadline.dispose()
      lock(false)
      if (d.open && !signal.aborted) controls.querySelector('button')?.focus()
    }
  }
  render()
  return d
}
