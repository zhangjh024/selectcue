import { Search, ArrowUpRight, BookOpen, FileSearch } from 'lucide'
import type { QueryDraft } from '../core/bridge.ts'
import { loadSettings, updateSettings } from '../core/storage.ts'
import { engines, language, type Engine } from '../core/settings.ts'
import { MAX_QUERY } from '../core/text.ts'
import { queryURL, siteEngines } from '../search/urls.ts'
import { preview } from '../background/online.ts'
import { el, button, select, option, link, local, icon } from '../ui/dom.ts'
import { dialog, notice } from '../ui/page.ts'

async function compose(draft: QueryDraft) {
  const prefs = await loadSettings(),
    locale = language(prefs),
    t = local(locale)
  const input = el('textarea')
  input.autocomplete = 'off'
  input.spellcheck = false
  input.maxLength = MAX_QUERY
  input.setAttribute('aria-label', t('Search query', '搜索词'))
  input.dir = 'auto'
  input.value = draft.query
  const scope = el('input')
  scope.type = 'checkbox'
  scope.checked = draft.scoped
  const scoped = el(
    'label',
    'inline restrict',
    scope,
    el('span', '', t('Only on ', '仅在以下站点搜索 ') + draft.site),
  )
  const engine = select(
    t('Search engine', '搜索引擎'),
    engines.map((v) => option(v, v === 'Baidu' ? t('Baidu', '百度') : v)),
    draft.engine,
    async (v) => {
      draft.engine = v as Engine
      update()
      try {
        await updateSettings({ engine: draft.engine })
      } catch {
        notice(t('Could not remember this engine.', '无法记住这个搜索引擎。'), undefined, true)
      }
    },
  )
  const submit = el('button', 'primary', icon(Search), t('Search', '搜索'))
  submit.type = 'submit'
  const results = el('div', 'results')
  results.setAttribute('aria-live', 'polite')
  const note = el('p', 'small')
  const wiki = button(t('Wikipedia', '维基百科'), () => void lookup('wiki'), BookOpen, 'soft')
  const papers = button(
    t('Crossref', 'Crossref 论文'),
    () => void lookup('papers'),
    FileSearch,
    'soft',
  )
  const form = el(
    'form',
    'edit-query',
    input,
    scoped,
    el('div', 'line', engine, submit),
    note,
    el('div', 'inline', wiki, papers),
    results,
  )
  const d = dialog(t('Edit search', '编辑搜索'), t, form)
  let epoch = 0
  async function lookup(provider: 'wiki' | 'papers') {
    const generation = ++epoch
    results.replaceChildren(el('p', '', t('Looking up results…', '正在查询…')))
    try {
      const items = await preview(provider, input.value, locale)
      if (epoch !== generation || !d.open) return
      results.replaceChildren(
        ...items.map((hit) =>
          el(
            'div',
            'entry',
            link(hit.title, hit.url, '', ArrowUpRight),
            el('p', 'small', hit.annotation),
          ),
        ),
      )
      if (!items.length) results.append(el('p', '', t('No results', '没有结果')))
      else if (provider === 'wiki')
        results.append(
          link(
            'Wikipedia · CC BY-SA 4.0',
            'https://creativecommons.org/licenses/by-sa/4.0/',
            'small',
          ),
        )
    } catch {
      if (epoch === generation)
        results.replaceChildren(
          el('p', 'danger', t('Could not load results.', '无法加载搜索结果。')),
        )
    }
  }
  function update() {
    epoch++
    results.replaceChildren()
    scoped.hidden = !siteEngines.includes(draft.engine)
    if (scoped.hidden) scope.checked = false
    const len = input.value.trim().length
    submit.disabled = len < 1 || len > MAX_QUERY
    wiki.disabled = papers.disabled = !len || len > 300 || scope.checked
    note.textContent = scope.checked
      ? t('Site search uses your chosen engine.', '站内搜索使用选定的引擎。')
      : len > 300
        ? t('Use up to 300 characters to preview results.', '预览最多支持 300 个字符。')
        : t('Preview sends this query to the named service.', '点击预览会将搜索词发送到对应服务。')
  }
  input.addEventListener('input', update)
  scope.addEventListener('change', update)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      if (!submit.disabled) form.requestSubmit()
    }
  })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const url = queryURL(draft.engine, input.value, locale, scope.checked ? draft.site : undefined)
    if (!url) return
    try {
      await chrome.tabs.create({ url })
      d.close()
    } catch {
      results.replaceChildren(el('p', 'danger', t('Could not open tab.', '无法打开新标签页。')))
    }
  })
  update()
  input.select()
  return d
}

export async function listenForEdits() {
  const tab = await chrome.tabs.getCurrent()
  const fallback = location.hash.slice(1)
  if (tab && !/^edit-[a-f0-9-]{36}$/.test(fallback)) return
  const key = tab ? fallback : 'query-' + (await chrome.windows.getCurrent()).id
  if (tab) history.replaceState(null, '', location.pathname)
  let active: HTMLDialogElement | undefined
  async function take() {
    try {
      await navigator.locks.request('selectcue-' + key, async () => {
        const data = (await chrome.storage.session.get(key))[key] as
          (QueryDraft & { created: number }) | undefined
        if (!data) return
        await chrome.storage.session.remove(key)
        if (Date.now() - data.created > 60000) return
        active?.close()
        active = await compose(data)
      })
    } catch {
      notice(
        local(language(await loadSettings()))('Could not open the editor.', '无法打开搜索编辑器。'),
        undefined,
        true,
      )
    }
  }
  if (!tab)
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'session' && changes[key]?.newValue) void take()
    })
  await take()
}
