import './style.css'
import { importButton } from './import.ts'
import { listenForEdits } from './query.ts'
import {
  Bookmark,
  Settings2,
  Copy,
  Share,
  Trash2,
  Search,
  X,
  Download,
  ArrowUpRight,
  Check,
  CheckCheck,
  FilterX,
} from 'lucide'
import { button, el, link, select, option, icon, formatLabels, type Label } from '../ui/dom.ts'
import { app, view, notice, fatal, copy, brand, dialog } from '../ui/page.ts'
import { loadSettings, loadClips, restoreClips, deleteClips, openCard } from '../core/storage.ts'
import { combine, compact, formatClip, formats, type Format, type Clip } from '../core/text.ts'
import { language } from '../core/settings.ts'

function exportFile(items: Clip[], type: string) {
  const data =
    type === 'json'
      ? JSON.stringify(items, null, 2)
      : combine(items, type === 'md' ? 'markdown' : 'source') + '\n'
  const contentType =
    type === 'json' ? 'application/json' : type === 'md' ? 'text/markdown' : 'text/plain'
  const url = URL.createObjectURL(new Blob([data], { type: contentType + ';charset=utf-8' }))
  const a = el('a')
  a.href = url
  a.download = 'selectcue-' + new Date().toISOString().slice(0, 10) + '.' + type
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
async function main() {
  const settings = await loadSettings()
  let t: Label = view(settings)
  let locale = language(settings)
  let clips: Clip[] = []
  let visible: Clip[] = []
  let marked = new Set<string>()
  const expanded = new Set<string>()
  let recentlyRemoved: Clip[] = []
  let forgetTimer = 0
  let batch: Format = 'markdown'
  let type = 'md'
  let revision = 0
  let refreshing = false
  let review: 'selection' | 'filter' | undefined
  let invalidateReview: (() => void) | undefined
  let filtered = false
  let shown = 30
  let oldest = false
  const count = el('span', 'pill')
  const query = el('input')
  query.type = 'search'
  query.dir = 'auto'
  query.spellcheck = false
  query.autocapitalize = 'none'
  query.autocomplete = 'off'
  const search = el('search', 'search', icon(Search), query)
  const body = el('section', 'body')
  const bar = el('footer')
  const fileNote = el('p', 'small file-note')
  fileNote.id = 'file-note'
  fileNote.setAttribute('role', 'status')
  const label = el('span', 'stat')
  const tools = el('div', 'row selection')
  const toolbar = el('section', 'head')
  const title = el('h1', '')
  function patchText() {
    title.textContent = t('Clips', '暂存夹')
    document.title = title.textContent + ' · SelectCue'
    query.placeholder = t('Filter by text, site or title', '搜索片段、网站或标题')
    query.setAttribute('aria-label', query.placeholder)
    const prefs = button(
      t('Settings', '设置'),
      () => {
        void chrome.runtime.openOptionsPage().catch(fatal)
      },
      Settings2,
      'square quiet',
      true,
    )
    toolbar.replaceChildren(
      el(
        'div',
        'row',
        brand(),
        el(
          'div',
          'inline panel-actions',
          importButton(t, () => clips),
          prefs,
        ),
      ),
      el('div', 'inline', title, count),
      search,
      tools,
    )
  }
  function chooseAll() {
    const all = visible.every((c) => marked.has(c.id))
    for (const c of visible)
      if (all) marked.delete(c.id)
      else marked.add(c.id)
    renderList(true)
    tools.querySelector('button')?.focus({ preventScroll: true })
  }
  function exportClips(items: Clip[], label: string, note: string) {
    if (refreshing || !items.length) return
    if (!review) return exportFile(items, type)
    const reason = el(
      'p',
      '',
      review === 'selection'
        ? t(
            'Your selection was cleared by a filter or removal.',
            '筛选或移除片段后，原来的勾选已清空。',
          )
        : t('The filter now includes other clips.', '筛选范围已变化，结果包含其他片段。'),
    )
    reason.setAttribute('role', 'status')
    const cancel = button(t('Cancel', '取消'), () => d.close(), undefined, 'quiet')
    const confirm = button(
      label,
      () => {
        if (confirm.disabled || refreshing) return
        d.close()
        exportFile(items, type)
        review = undefined
        refreshControls()
      },
      Download,
      'primary',
    )
    const d = dialog(
      t('Review export', '核对导出范围'),
      t,
      reason,
      el('p', 'small', note),
      el('div', 'line', cancel, confirm),
    )
    d.className = 'export-dialog'
    cancel.focus()
    // Keep the dialog in place if a second window changes the collection.
    // A click already in flight must not land on the list underneath.
    const invalidate = () => {
      if (!d.open || confirm.disabled) return
      confirm.disabled = true
      reason.textContent = t(
        'Clips changed. Close this window and review the list again.',
        '片段有变化，请关闭此窗口并重新核对列表。',
      )
      cancel.focus()
    }
    invalidateReview = invalidate
    d.addEventListener(
      'close',
      () => {
        if (invalidateReview === invalidate) invalidateReview = undefined
        if (document.activeElement === document.body)
          bar.querySelector<HTMLButtonElement>('.export button:not(:disabled)')?.focus()
      },
      { once: true },
    )
  }
  function refreshControls() {
    const focusedExport = bar.querySelector('.export :focus')?.localName
    const total = marked.size
    if (total || !clips.length) review = undefined
    const items = visible.filter((c) => marked.has(c.id))
    count.textContent = String(clips.length)
    const all = visible.length > 0 && visible.every((c) => marked.has(c.id))
    label.textContent = total
      ? total + t(' selected', ' 条已选')
      : visible.length +
        (filtered
          ? t(visible.length === 1 ? ' match' : ' matches', ' 条匹配')
          : t(' total', ' 条记录'))
    const allButton = button(
      all ? t('Deselect all', '取消全选') : t('Select all', '全选'),
      chooseAll,
      all ? Check : CheckCheck,
      'quiet',
    )
    allButton.disabled = !visible.length
    const order = select(
      t('Clip order', '片段排序'),
      [
        option('newest', t('Newest first', '从新到旧')),
        option('oldest', t('Oldest first', '从旧到新')),
      ],
      oldest ? 'oldest' : 'newest',
      (value) => {
        oldest = value === 'oldest'
        shown = 30
        renderList()
        tools.querySelector('select')?.focus({ preventScroll: true })
      },
    )
    const jump = button(
      t('Jump to copy and export', '跳到合并与导出'),
      () => bar.querySelector('select')?.focus(),
      undefined,
      'jump',
    )
    jump.hidden = !visible.length
    tools.replaceChildren(
      allButton,
      order,
      el(
        'div',
        'inline',
        label,
        total && !all
          ? button(
              t('Clear selection', '清除选择'),
              () => {
                marked.clear()
                renderList(true)
                tools.querySelector('button')?.focus()
              },
              X,
              'square quiet',
              true,
            )
          : undefined,
      ),
      jump,
    )
    const clear = button(
      t('Delete selected', '删除选中片段'),
      (e) => {
        const ids = [...marked]
        if (ids.length < 2) return void remove(ids, e.detail === 0)
        const confirm = button(
          t('Remove', '移除') + ' · ' + ids.length,
          (event) => {
            d.close()
            void remove(ids, event.detail === 0)
          },
          Trash2,
          'danger soft',
        )
        const d = dialog(
          t('Remove selected clips?', '移除所选片段？'),
          t,
          el(
            'p',
            '',
            t('This removes the selected clips from this device.', '将从本机移除所选的暂存片段。'),
          ),
          confirm,
        )
      },
      Trash2,
      'square danger',
      true,
    )
    clear.disabled = !total
    const format = select(
      t('Copy format', '复制格式'),
      formats.map((f) => option(f, t(formatLabels[f][1], formatLabels[f][2]))),
      batch,
      (value) => {
        batch = value as Format
      },
    )
    const merge = button(
      t('Copy', '合并复制') + (total ? ' · ' + total : ''),
      () => void copy(t, combine(items, batch)),
      Copy,
      'primary',
    )
    merge.disabled = !total
    merge.title = t('Copy the selected excerpts in the order shown', '按显示顺序合并复制所选片段')
    const exportSet = total ? items : visible
    const scope = total
      ? t('Export selected', '导出所选')
      : filtered
        ? t('Export matches', '导出匹配')
        : t('Export all', '导出全部')
    const caption = scope + ' · ' + exportSet.length
    const note = t(
      'Unencrypted file with text, titles and links.',
      '文件未加密，含选文、标题和链接。',
    )
    const hint = !review
      ? note
      : review === 'selection'
        ? t('Selection cleared. Review before export.', '勾选已清空，导出前请核对范围。')
        : t('Filter changed. Review before export.', '筛选范围已变化，导出前请核对。')
    if (fileNote.textContent !== hint) fileNote.textContent = hint
    const download = button(caption, () => exportClips(exportSet, caption, note), Download, 'soft')
    download.disabled = refreshing || !exportSet.length
    download.setAttribute('aria-describedby', fileNote.id)
    if (review) download.setAttribute('aria-haspopup', 'dialog')
    const saveAs = select(
      t('Export format', '导出格式'),
      ['md', 'txt', 'json'].map((v) => option(v, v === 'md' ? 'Markdown' : v.toUpperCase())),
      type,
      (v) => {
        type = v
      },
    )
    bar.replaceChildren(
      el('h2', 'wide', t('Merge & copy', '合并复制')),
      el(
        'p',
        'wide small',
        t('Choose clips to copy in the order shown.', '按列表顺序合并所选片段。'),
      ),
      el('div', 'row batch', format, merge, clear),
      el('h2', 'wide', t('Save to a file', '保存为文件')),
      el('div', 'row export', saveAs, download),
      fileNote,
    )
    if (focusedExport) bar.querySelector<HTMLElement>('.export ' + focusedExport)?.focus()
  }
  function fail() {
    notice(t('Could not complete that action.', '操作失败，请稍后重试。'), undefined, true)
  }
  function focusRow(index: number) {
    const rows = body.querySelectorAll<HTMLElement>('article input')
    const target =
      rows[Math.min(Math.max(index, 0), rows.length - 1)] ??
      toolbar.querySelector<HTMLElement>('button')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }
  async function remove(ids: string[], keyboard = false) {
    if (!ids.length) return
    const index = visible.findIndex((c) => c.id === ids[0])
    try {
      const gone = await deleteClips(ids)
      if (!gone.length) return
      clearTimeout(forgetTimer)
      recentlyRemoved.push(...gone)
      forgetTimer = window.setTimeout(() => {
        recentlyRemoved = []
      }, 6500)
      const undo = button(t('Undo', '撤销'), async (e) => {
        undo.disabled = true
        const batch = recentlyRemoved
        recentlyRemoved = []
        clearTimeout(forgetTimer)
        try {
          await restoreClips(batch)
          if (!recentlyRemoved.length) {
            notice(t('Restored', '已恢复'))
            if (e.detail === 0) {
              await refresh()
              focusRow(visible.findIndex((c) => c.id === ids[0]))
            }
          }
        } catch {
          fail()
        }
      })
      notice(recentlyRemoved.length + t(' removed', ' 条已移除'), undo, false, () =>
        focusRow(index),
      )
      if (keyboard) undo.focus({ preventScroll: true })
    } catch {
      fail()
    }
  }
  function card(c: Clip) {
    const selected = marked.has(c.id)
    const check = el('input')
    check.type = 'checkbox'
    check.checked = selected
    check.setAttribute('aria-label', t('Select ', '选择 ') + compact(c.text, 45))
    const first = c.text
      .slice(0, 340)
      .split('\n')
      .slice(0, 6)
      .join('\n')
      .replace(/[\ud800-\udbff]$/u, '')
    const preview = first.length === c.text.length ? first : first + '…'
    const quote = el('p', 'quote', expanded.has(c.id) ? c.text : preview)
    quote.dir = 'auto'
    const top = el('label', 'top', check, quote)
    const node = el('article', 'paper clip' + (selected ? ' chosen' : ''), top)
    node.dataset.clip = c.id
    check.addEventListener('change', () => {
      if (check.checked) marked.add(c.id)
      else marked.delete(c.id)
      node.classList.toggle('chosen', check.checked)
      refreshControls()
    })
    if (first.length < c.text.length) {
      const label = () =>
        expanded.has(c.id) ? t('Show less', '收起') : t('Show full text', '完整内容')
      const expand = button(
        label(),
        () => {
          if (expanded.has(c.id)) expanded.delete(c.id)
          else expanded.add(c.id)
          quote.textContent = expanded.has(c.id) ? c.text : preview
          expand.textContent = label()
          expand.setAttribute('aria-expanded', String(expanded.has(c.id)))
        },
        undefined,
        'readmore olive',
      )
      expand.setAttribute('aria-expanded', String(expanded.has(c.id)))
      node.append(expand)
    }
    const host = new URL(c.url).hostname
    const source = link(host, c.url, 'source', ArrowUpRight)
    source.title = c.title + '\n' + c.url
    const cardAction = button(
      t('Create card', '制作分享卡片'),
      () => void openCard(c).catch(fail),
      Share,
      'square quiet',
      true,
    )
    const copyOne = button(
      t('Copy plain text', '复制纯文本'),
      () => void copy(t, formatClip(c, 'plain')),
      Copy,
      'square quiet',
      true,
    )
    const trash = button(
      t('Remove', '移除'),
      (e) => void remove([c.id], e.detail === 0),
      Trash2,
      'square quiet',
      true,
    )
    const date = new Date(c.created)
    const stamp = el(
      'time',
      '',
      date.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
    )
    stamp.dateTime = date.toISOString()
    stamp.title = date.toLocaleString(locale)
    node.append(
      el('div', 'byline', source, stamp),
      el(
        'div',
        'row meta',
        el('bdi', 'title', c.title),
        el('div', 'inline', copyOne, cardAction, trash),
      ),
    )
    return node
  }
  function renderList(keep = false) {
    const saved = body.scrollTop
    const active = document.activeElement
    const previous = active?.closest('article')
    const current = previous?.dataset.clip
    const order = previous
      ? Array.from(previous.querySelectorAll('input,a,button')).indexOf(active!)
      : -1
    const q = query.value.toLocaleLowerCase().trim()
    const prior = filtered && !marked.size && !review ? new Set(visible.map((c) => c.id)) : null
    visible = clips.filter(
      (c) => !q || [c.text, c.url, c.title].some((s) => s.toLocaleLowerCase().includes(q)),
    )
    if (oldest) visible.reverse()
    // Never merge, export or remove a selection hidden by the current filter.
    // If a filter or a deletion clears the last check, download would otherwise
    // switch from those specific clips to every result at the same click target.
    if (marked.size) {
      marked = new Set(visible.filter((c) => marked.has(c.id)).map((c) => c.id))
      if (!marked.size) review = 'selection'
    } else if (prior && visible.some((c) => !prior.has(c.id))) review = 'filter'
    filtered = !!q
    search.hidden = !clips.length
    tools.hidden = !clips.length
    bar.hidden = !clips.length
    refreshControls()
    if (!visible.length) {
      body.replaceChildren(
        el(
          'div',
          'empty',
          el('div', 'empty-icon', icon(q ? FilterX : Bookmark)),
          el('h2', '', q ? t('No matches', '没有匹配结果') : t('Keep a passage', '收集第一段文字')),
          el(
            'p',
            '',
            q
              ? t('Try another word or domain.', '试试其他文字或域名。')
              : t(
                  'Select text on a web page and choose Save. Look in More actions if it is hidden.',
                  '在网页上选中文字，点击「暂存」。工具栏里没有时，可在「更多操作」中找到它。',
                ),
          ),
          q
            ? button(
                t('Clear filter', '清空搜索'),
                () => {
                  query.value = ''
                  renderList()
                  query.focus()
                },
                X,
                'soft',
              )
            : el(
                'p',
                'small',
                t(
                  'Clips stay in this browser until you remove them or uninstall SelectCue.',
                  '内容保存在本浏览器中，直到你手动移除或卸载扩展。',
                ),
              ),
        ),
      )
    } else {
      body.replaceChildren(...visible.slice(0, shown).map(card))
      if (shown < visible.length)
        body.append(
          button(
            t('Show more', '加载更多') + ' · ' + shown + ' / ' + visible.length,
            () => {
              const first = shown
              shown += 30
              renderList(true)
              focusRow(first)
            },
            undefined,
            'more soft',
          ),
        )
    }
    body.scrollTop = keep ? saved : 0
    if (current && order >= 0) {
      const row = Array.from(body.querySelectorAll('article')).find(
        (x) => x.dataset.clip === current,
      )
      row?.querySelectorAll<HTMLElement>('input,a,button')[order]?.focus({ preventScroll: true })
    }
  }
  async function refresh() {
    const key = ++revision
    invalidateReview?.()
    // Keep the focused export control in the tab order during decryption.
    // The click handler also checks this flag before constructing any file.
    refreshing = true
    bar.setAttribute('aria-busy', 'true')
    const latest = await loadClips()
    if (key !== revision) return
    refreshing = false
    bar.removeAttribute('aria-busy')
    clips = latest
    const ids = new Set(clips.map((x) => x.id))
    for (const id of expanded) if (!ids.has(id)) expanded.delete(id)
    if (!clips.length) query.value = ''
    renderList(true)
  }
  query.addEventListener('input', () => {
    shown = 30
    renderList()
  })
  patchText()
  app.replaceChildren(toolbar, body, bar)
  let settingsRevision = 0
  async function refreshPreferences() {
    const token = ++settingsRevision
    const next = await loadSettings()
    if (token !== settingsRevision) return
    locale = language(next)
    t = view(next)
    patchText()
    renderList(true)
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    if (changes.settings) void refreshPreferences().catch(fatal)
    if (changes.clips) void refresh().catch(fatal)
  })
  await refresh()
  await listenForEdits()
}
void main().catch(fatal)
