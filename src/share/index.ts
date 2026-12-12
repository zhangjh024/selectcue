import './style.css'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Languages,
  Copy,
  ArrowLeft,
  Quote,
  Check,
} from 'lucide'
import { app, brand, fatal, notice, segmented, toggle, view } from '../ui/page.ts'
import { button, el, icon, select, option, langName } from '../ui/dom.ts'
import { language, targets } from '../core/settings.ts'
import { loadSettings, takeCard } from '../core/storage.ts'
import { runLanguage } from '../language/index.ts'
import { MAX_TEXT } from '../core/text.ts'
import { paint, prepare, type Card } from './paint.ts'
import { templates, dimensions, type Layout, type Template } from './layout.ts'

function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('PNG export failed'))),
      'image/png',
    ),
  )
}
async function main() {
  const settings = await loadSettings()
  const locale = language(settings),
    t = view(settings)
  const title = t('Share card', '分享卡片')
  document.title = title + ' · SelectCue'
  const draft = await takeCard(location.hash.slice(1))
  history.replaceState(null, '', location.pathname)
  if (!draft) {
    app.replaceChildren(
      el(
        'div',
        'expired paper',
        brand(),
        el('h1', '', t('Open a new card', '重新制作卡片')),
        el(
          'p',
          '',
          t(
            'Card drafts are private and single use. Select text on a page or choose a saved clip to start again.',
            '卡片草稿仅可打开一次。请重新划词或从暂存夹中的片段开始。',
          ),
        ),
        button(
          t('Open clips', '打开暂存夹'),
          () => location.replace(chrome.runtime.getURL('panel.html')),
          ArrowLeft,
          'primary',
        ),
      ),
    )
    return
  }
  const state: Card = {
    text: draft.text,
    translation: draft.translation || '',
    site: new URL(draft.url).hostname,
    title: draft.title,
    source: true,
    theme: 'grove',
    size: 'wide',
  }
  let page = 0,
    layout: Layout | undefined,
    frame = 0
  const canvas = el('canvas')
  canvas.setAttribute('aria-label', t('Card preview', '卡片预览'))
  const ctx = canvas.getContext('2d')!
  const dim = el('span', 'small quiet')
  const status = el('span', 'small')
  const prev = button(
    t('Previous page', '上一页'),
    () => {
      page--
      renderPage()
    },
    ChevronLeft,
    'square',
    true,
  )
  const next = button(
    t('Next page', '下一页'),
    () => {
      page++
      renderPage()
    },
    ChevronRight,
    'square',
    true,
  )
  const pager = el('div', 'inline', prev, status, next)
  const save = button(
    t('Save PNG', '保存 PNG'),
    async () => {
      try {
        if (!flush()) return
        const filename = 'selectcue-' + state.theme + '-' + (page + 1) + '.png'
        const data = await png(canvas)
        const url = URL.createObjectURL(data)
        const a = el('a')
        a.href = url
        a.download = filename
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 30000)
      } catch {
        notice(t('Could not export the image.', '图片导出失败。'), undefined, true)
      }
    },
    Download,
    'primary',
  )
  const copy = button(
    t('Copy image', '复制图片'),
    async () => {
      try {
        if (!flush()) return
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(canvas) })])
        notice(t('Image copied', '图片已复制'))
      } catch {
        notice(
          t('Copy unavailable. Save the PNG instead.', '复制图片不可用，请保存 PNG。'),
          undefined,
          true,
        )
      }
    },
    Copy,
    'soft',
  )
  const hint = el('p', 'small')
  hint.setAttribute('aria-live', 'polite')
  const original = el('textarea')
  original.value = state.text
  original.rows = 4
  original.maxLength = MAX_TEXT
  original.dir = 'auto'
  original.setAttribute('aria-label', t('Selected text', '选中文字'))
  const translated = el('textarea')
  translated.rows = 3
  translated.value = state.translation
  translated.maxLength = MAX_TEXT
  translated.dir = 'auto'
  translated.placeholder = t(
    'Enter a translation or translate on this device',
    '填写译文，或在设备上翻译',
  )
  translated.setAttribute('aria-label', t('Second language', '译文'))
  let controller: AbortController | undefined
  let allowDownload = false
  const note = el('p', 'small')
  note.setAttribute('role', 'status')
  const translate = button(
    t('Translate locally', '本机翻译'),
    () => void translateDraft(),
    Languages,
    'soft',
  )
  const dest = select(
    t('Target language', '目标语言'),
    targets.map((code) => option(code, langName(code, locale))),
    settings.target,
    () => cancel(),
  )
  const dualControls = el('div', 'dual', el('div', 'row', dest, translate), translated, note)
  dualControls.hidden = !state.translation
  const dual = toggle(t('Bilingual', '双语对照'), !!state.translation, (enabled) => {
    dualControls.hidden = !enabled
    if (!enabled) cancel()
    schedule()
  })
  const source = toggle(t('Include source', '附上来源'), state.source, (v) => {
    state.source = v
    schedule()
  })
  function cancel() {
    controller?.abort()
    controller = undefined
    allowDownload = false
    translate.disabled = false
    translate.replaceChildren(icon(Languages), t('Translate locally', '本机翻译'))
    note.textContent = ''
  }
  async function translateDraft() {
    if (!original.value.trim()) return
    const task = new AbortController()
    controller?.abort()
    controller = task
    translate.disabled = true
    const preparing = t(
      'Chrome is preparing the language pack. The first download may take several minutes.',
      'Chrome 正在准备语言包，首次下载可能需要几分钟。',
    )
    note.textContent = allowDownload ? preparing : t('Working locally…', '正在本机处理…')
    try {
      const result = await runLanguage('translate', original.value, {
        locale,
        target: dest.value,
        allowDownload,
        signal: task.signal,
        onProgress: (f) => {
          if (!task.signal.aborted)
            note.textContent =
              f <= 0
                ? preparing
                : f >= 1
                  ? t('Preparing the model…', '正在准备模型…')
                  : t('Downloading… ', '正在下载… ') + Math.round(f * 100) + '%'
        },
      })
      if (task.signal.aborted) return
      cancel()
      if (result.status === 'download') {
        allowDownload = true
        translate.replaceChildren(icon(Download), t('Load language pack', '加载语言包'))
      }
      if (result.text) {
        translated.value = result.text
        schedule()
      }
      note.textContent = result.note || ''
    } catch {
      if (!task.signal.aborted) {
        cancel()
        note.textContent = t('Enter a translation manually.', '请手动填写译文。')
      }
    }
  }
  for (const ta of [original, translated]) {
    ta.addEventListener('input', () => {
      cancel()
      schedule()
    })
  }
  function renderPage() {
    if (!layout) return
    page = Math.max(0, Math.min(page, layout.pages.length - 1))
    paint(canvas, state, layout, page)
    const many = layout.pages.length > 1
    pager.hidden = !many
    status.textContent = page + 1 + ' / ' + layout.pages.length
    prev.disabled = page === 0
    next.disabled = page === layout.pages.length - 1
    save.querySelector('span')!.textContent = many
      ? t('Save this page', '保存当前页')
      : t('Save PNG', '保存 PNG')
    hint.textContent = many
      ? t(
          'Split across multiple pages to keep text readable. Save each page separately.',
          '内容较长，已自动分页，请逐页保存。',
        )
      : t('Rendered locally. No upload.', '在本机生成，不上传图片。')
    dim.textContent = dimensions[state.size].join(' × ') + ' px'
  }
  // An edit and a click on Export can occur in the same display frame.
  // Always snapshot the current privacy controls, including the source toggle.
  function flush(): boolean {
    if (!frame) return !!layout
    cancelAnimationFrame(frame)
    frame = 0
    state.text = original.value.trim()
    state.translation = dualControls.hidden ? '' : translated.value.trim()
    layout = undefined
    if (state.text) {
      try {
        layout = prepare(ctx, state)
        page = 0
        renderPage()
        save.disabled = copy.disabled = canvas.hidden = false
        return true
      } catch {
        layout = undefined
        hint.textContent = t(
          'Could not render. Try a shorter excerpt.',
          '生成失败，请缩短选文重试。',
        )
      }
    } else hint.textContent = t('Enter text to see a preview.', '输入文字后可预览。')
    save.disabled = copy.disabled = canvas.hidden = pager.hidden = true
    // Never retain an old bitmap after the input is cleared.
    canvas.width = 0
    dim.textContent = ''
    return false
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(flush)
  }
  const labels: Record<Template, string> = {
    grove: t('Grove', '松烟'),
    paper: t('Paper', '杏纸'),
    blue: t('Dusk', '暮蓝'),
    type: t('Type', '黑白'),
  }
  const swatches = el('div', 'templates')
  for (const theme of templates) {
    const b = button(
      labels[theme],
      () => {
        state.theme = theme
        for (const el of swatches.querySelectorAll('button'))
          el.setAttribute('aria-pressed', String(el === b))
        schedule()
      },
      undefined,
      'tile ' + theme,
    )
    b.setAttribute('aria-pressed', String(theme === state.theme))
    b.prepend(el('span', 'chip', icon(Quote), icon(Check)))
    swatches.append(b)
  }
  const shape = segmented(
    t('Aspect ratio', '画幅'),
    [
      ['wide', t('Wide', '横版')],
      ['square', t('Square', '方形')],
      ['portrait', t('Portrait', '竖版')],
    ] as const,
    state.size,
    (size) => {
      state.size = size
      schedule()
    },
  )
  const header = el(
    'header',
    'line',
    el('div', 'inline', brand(), el('h1', '', title)),
    el('div', 'inline', copy, save),
  )
  const settingsPane = el(
    'aside',
    'paper',
    el('section', '', el('h2', '', t('Template', '模板')), swatches, shape),
    el('section', '', el('h2', '', t('Selected text', '选中文字')), original, dual, dualControls),
    el('section', '', source, el('p', 'small', state.title + ' · ' + state.site)),
  )
  const preview = el(
    'div',
    'stage',
    el('div', 'canvas', canvas),
    el('div', 'line', dim, pager),
    hint,
  )
  app.replaceChildren(header, el('div', 'work', preview, settingsPane))
  window.addEventListener('pagehide', () => controller?.abort())
  schedule()
}
void main().catch(fatal)
