import {
  Copy,
  Layers,
  Settings2,
  Pause,
  RefreshCw,
  ChevronDown,
  Languages,
  ExternalLink,
} from 'lucide'
import { button, el, icon, link, tools, formatLabels, select, option } from '../ui/dom.ts'
import { isPractice } from '../core/consent.ts'
import { formats, formatClip, compact } from '../core/text.ts'
import { type Action, currencyFor } from '../core/settings.ts'
import { CueError, request } from '../core/bridge.ts'
import {
  convert,
  currencyCodes,
  currencySourceOptions,
  getCurrencyPair,
  type RateTable,
} from '../convert/index.ts'
import { languageAction } from './language.ts'
import { search } from './search.ts'
import type { Surface } from './surface.ts'

export function perform(ui: Surface, action: Action | 'more' | 'formats' | 'manual') {
  if (!ui.alive) return
  switch (action) {
    case 'search':
    case 'sources':
      search(ui, action)
      break
    case 'define':
    case 'translate':
    case 'speak':
    case 'summarize':
    case 'explain':
      void languageAction(ui, action)
      break
    case 'open':
      if (ui.cues.href) window.open(ui.cues.href, '_blank', 'noopener,noreferrer')
      break
    case 'more':
      more(ui)
      break
    case 'formats':
      copyOptions(ui)
      break
    case 'copy':
    case 'clean':
      void ui.copy(formatClip(ui.excerpt, action === 'copy' ? 'plain' : 'clean'))
      break
    case 'share':
      void openShare(ui)
      break
    case 'save':
      void save(ui)
      break
    case 'convert':
      void conversion(ui)
      break
  }
}
async function openShare(ui: Surface) {
  try {
    await request('share', { ...ui.excerpt, translation: ui.translation || undefined })
    ui.close()
  } catch {
    ui.fail()
  }
}
function more(ui: Surface) {
  ui.start('more')
  const t = ui.tr
  const list = el('div', 'grid')
  for (const action of ui.cues.extra) {
    const [glyph, en, zh] = tools[action]
    const item = button(t(en, zh), () => ui.dispatch(action), glyph)
    item.dataset.extra = action
    list.append(item)
  }
  if (!ui.cues.first.includes('copy'))
    list.append(button(t('Copy as…', '复制为…'), () => copyOptions(ui), ChevronDown))
  if (ui.cues.conversion !== 'encoding' && ui.excerpt.text.length <= 500)
    list.append(button(t('Encode', '编码'), () => encoding(ui), ExternalLink))
  async function go(key: 'options' | 'pauseSite') {
    try {
      await request(key, null)
      ui.close()
    } catch (e) {
      if (e instanceof CueError && e.message === 'siteLimit')
        ui.notice(
          t('Site list full. Remove a site in Settings.', '列表已满，请先在设置中移除站点。'),
          [],
          false,
        )
      else ui.fail()
    }
  }
  ui.draw(
    ui.header(t('More actions', '更多操作')),
    list,
    ui.footer(
      button(t('Clips', '暂存夹'), () => void ui.openPanel(), Layers, 'olive'),
      !isPractice(location.href) &&
        button(t('Pause site', '停用本站'), () => void go('pauseSite'), Pause, 'quiet'),
      button(t('Settings', '设置'), () => void go('options'), Settings2, 'quiet'),
    ),
  )
}
function copyOptions(ui: Surface) {
  ui.start('formats')
  const list = el('div', 'list')
  for (const format of formats) {
    const [glyph, en, zh] = formatLabels[format]
    const body = formatClip(ui.excerpt, format)
    const b = button(ui.tr(en, zh), () => void ui.copy(body), glyph)
    const col = b.querySelector('span')!
    col.className = 'col'
    const value =
      format === 'source' ? ui.excerpt.title + ' · ' + new URL(ui.excerpt.url).hostname : body
    const preview = el('small', '', compact(value, 84))
    preview.dir = 'auto'
    col.append(preview)
    b.append(icon(Copy))
    b.dataset.format = format
    list.append(b)
  }
  ui.draw(ui.header(ui.tr('Copy as', '复制为')), list)
}
async function save(ui: Surface) {
  const t = ui.tr
  if (ui.saving) return
  if (ui.saved) {
    await ui.openPanel()
    return
  }
  const signal = ui.signal
  ui.saving = true
  try {
    const { id, existed } = await request('save', ui.excerpt)
    if (signal.aborted) return
    ui.saved = true
    async function undo() {
      try {
        await request('forget', id)
        ui.saved = false
        ui.notice(t('Removed', '已移除'))
      } catch {
        ui.fail()
      }
    }
    const buttons = [button(t('Open clips', '打开暂存夹'), () => void ui.openPanel())]
    if (!existed) buttons.push(button(t('Undo', '撤销'), () => void undo()))
    ui.notice(existed ? t('Already saved', '已在暂存夹') : t('Saved', '已暂存'), buttons)
  } catch (e) {
    if (signal.aborted) return
    ui.notice(
      e instanceof CueError && e.message === 'full'
        ? t('Clips full', '暂存夹已满')
        : t('Could not save', '保存失败'),
      [button(t('Manage', '管理'), () => void ui.openPanel())],
      false,
    )
  } finally {
    ui.saving = false
  }
}
function valueRow(
  ui: Surface,
  row: { label: string; value: string; swatch?: string },
  index: number,
) {
  const { label, value, swatch } = row
  const element = el('div', 'value' + (index === 0 && value.length < 22 ? ' primary' : ''))
  if (swatch && CSS.supports('color', swatch)) {
    const s = el('div', 'swatch')
    s.style.backgroundColor = swatch
    element.append(s)
  }
  const pair = el('div', 'pair', el('div', 'label', label), el('div', 'number', value))
  const copy = ui.copyButton(value, true)
  copy.title = ui.tr('Copy ', '复制 ') + label
  copy.setAttribute('aria-label', copy.title)
  element.append(pair, copy)
  return element
}
function encoding(ui: Surface) {
  ui.start('convert')
  const results = ['Base64', 'URL'].map((kind, i) => {
    const result = convert('encode ' + kind + ': ' + ui.excerpt.text, { locale: ui.locale })
    return result?.rows[0] ? valueRow(ui, { label: kind, value: result.rows[0].value }, i) : null
  })
  ui.draw(ui.header(ui.tr('Encode selection', '编码选文')), ...results)
}
async function conversion(ui: Surface, refresh = false, destination?: string, origin?: string) {
  const signal = ui.start('convert')
  const t = ui.tr,
    text = ui.excerpt.text
  let rates: RateTable | null = null,
    err = false
  const isCurrency = ui.cues.conversion === 'currency'
  if (isCurrency) {
    ui.waiting(
      ui.header(t('Currency', '汇率换算')),
      ui.note(
        refresh
          ? t('Fetching ECB reference rates…', '正在获取欧洲央行参考汇率…')
          : t('Checking local rates…', '正在读取本地汇率…'),
      ),
    )
    try {
      rates = await request('rates', refresh ? 'refresh' : 'read')
    } catch {
      err = true
      if (refresh) {
        try {
          rates = await request('rates', 'read')
        } catch {
          /* show retry */
        }
      }
    }
    if (signal.aborted) return
  }
  const options = {
    locale: ui.locale,
    sourceCurrency: origin,
    targetCurrency: destination ?? currencyFor(ui.settings, ui.locale),
    timeZone: ui.settings.timeZone || undefined,
    rates: rates ?? undefined,
  }
  const pair = isCurrency ? getCurrencyPair(text, options.targetCurrency, origin) : null
  const converted = convert(text, options)
  if (!converted) {
    ui.collapse()
    ui.fail()
    return
  }
  const items: HTMLElement[] = converted.rows.map((row, i) => valueRow(ui, row, i))
  if (pair) {
    const choose = select(
      t('Currency', '目标币种'),
      currencyCodes.filter((c) => c !== pair.from).map((c) => option(c, c)),
      pair.to,
      (v) => void conversion(ui, false, v, origin),
    )
    // An explicitly written target currency takes precedence over the preference.
    if (getCurrencyPair(text, 'JPY')?.to !== getCurrencyPair(text, 'GBP')?.to)
      items.unshift(el('div', 'row', el('span', 'meta', t('Convert to', '目标币种')), choose))
    const sources = currencySourceOptions(text)
    if (sources.length > 1) {
      const from = select(
        t('Source currency', '原币种'),
        sources.map((c) => option(c, c)),
        pair.from,
        (v) => void conversion(ui, false, pair.to, v),
      )
      items.unshift(el('div', 'row', el('span', 'meta', t('Interpret as', '原币种')), from))
    }
  }
  if (converted.note) items.push(ui.note(converted.note))
  if (err)
    items.push(
      ui.note(
        t('Refresh failed. Any rates shown are cached.', '刷新失败，仅显示已有的本地参考价。'),
        true,
      ),
    )
  if (isCurrency) {
    items.push(
      button(
        t('Refresh via Frankfurter', '从 Frankfurter 刷新'),
        () => void conversion(ui, true, destination, origin),
        RefreshCw,
        'olive block',
      ),
    )
    items.push(
      ui.note(
        t(
          'Only downloads the ECB rate table. No amount or selection is sent.',
          '仅下载欧洲央行参考汇率表，不发送金额或选文。',
        ),
      ),
    )
  }
  if (converted.kind === 'encoding') {
    const more = button(t('Encode selection', '编码选文'), () => encoding(ui), undefined, 'olive')
    if (text.length <= 500) items.push(ui.footer(more))
  }
  if (converted.kind === 'timezone' || converted.kind === 'timestamp') {
    items.push(
      ui.footer(
        button(t('Translate', '翻译'), () => ui.dispatch('translate'), Languages, 'quiet'),
        link(t('Time zones', '时区信息'), 'https://www.iana.org/time-zones', 'quiet', ExternalLink),
      ),
    )
  }
  ui.draw(ui.header(converted.title), ...items)
}
