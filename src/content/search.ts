import { ArrowUpRight, BookOpen, FileSearch, Search, PenLine } from 'lucide'
import { engines, type Engine } from '../core/settings.ts'
import { MAX_QUERY } from '../core/text.ts'
import { CueError, request } from '../core/bridge.ts'
import { queryURL, siteEngines, primary } from '../search/urls.ts'
import type { Provider } from '../search/providers.ts'
import { el, button, icon, link, select, option } from '../ui/dom.ts'
import type { Surface } from './surface.ts'

export function search(ui: Surface, mode: 'search' | 'sources', translated = false) {
  const signal = ui.start(mode),
    t = ui.tr
  const host = new URL(ui.excerpt.url).hostname
  let sequence = 0
  let query = translated ? ui.translation : ui.excerpt.text
  const label = el('span', 'query-text', query)
  label.dir = 'auto'
  // A page can observe composed keyboard events even with a closed shadow root.
  // Only the extension panel accepts typed queries.
  const edit = button(
    t('Edit in side panel', '在侧边栏编辑搜索词'),
    async () => {
      try {
        await request('edit', { query, engine: ui.settings.engine, scoped: scope.checked })
        ui.close()
      } catch {
        ui.fail()
      }
    },
    PenLine,
    'small quiet',
    true,
  )
  const choices = el('div', 'chips')
  const scope = el('input')
  scope.type = 'checkbox'
  const site = el('label', 'site', scope, el('span', '', t('Only on ', '仅搜索 ') + host))
  const go = el('button', 'btn', icon(ArrowUpRight))
  go.type = 'submit'
  const form = el('form', 'query', icon(Search), label, edit, go)
  const results = el('div')
  results.setAttribute('aria-live', 'polite')
  const previewNote = el('p', 'note')
  const previewButtons = el('div', 'tools')
  const source = el('div', 'source-result')
  const showPrimary = (query: string) => {
    const href = primary(query)
    results.replaceChildren()
    source.replaceChildren()
    source.hidden = !href
    if (href)
      source.append(
        link(
          t('Open original', '打开原文') + ' · ' + new URL(href).hostname,
          href,
          'olive block',
          ArrowUpRight,
        ),
      )
  }
  function update() {
    sequence++
    query = query.replace(/\s*\r?\n\s*/gu, ' ')
    label.textContent = query
    label.title = query
    const engine = ui.settings.engine,
      q = query.trim()
    const name = t('Search with ', '用 ') + engine + t('', ' 搜索')
    go.setAttribute('aria-label', name)
    go.title = name
    go.disabled = !q || q.length > MAX_QUERY
    const supported = siteEngines.includes(engine)
    site.hidden = !supported
    if (!supported) scope.checked = false
    for (const chip of choices.querySelectorAll('button')) {
      chip.classList.toggle('on', chip.dataset.engine === engine)
      chip.setAttribute('aria-pressed', String(chip.dataset.engine === engine))
    }
    for (const b of previewButtons.querySelectorAll('button'))
      b.disabled = !q || q.length > 300 || scope.checked
    previewNote.textContent =
      q.length > MAX_QUERY
        ? t('Shorten the query to 1,500 characters.', '请将搜索内容缩短至 1,500 个字符内。')
        : scope.checked
          ? t('Site search uses the selected engine.', '站内搜索将使用上方选定的引擎。')
          : q.length > 300
            ? t('Use up to 300 characters for previews.', '预览最多支持 300 个字符。')
            : t(
                'Preview sends this query to the named service.',
                '点预览会将搜索词发送给所选服务。',
              )
    showPrimary(q)
    if (form.isConnected) ui.updatePosition()
  }
  async function showResults(provider: Provider) {
    const token = ++sequence
    const q = query.trim()
    results.replaceChildren(ui.note(t('Looking up results…', '正在查询…')))
    try {
      const list = await request('preview', { query: q, provider, locale: ui.locale })
      if (signal.aborted || token !== sequence) return
      results.replaceChildren(
        ...list.map((hit) => {
          const a = link(hit.title, hit.url, '', ArrowUpRight)
          a.dir = 'auto'
          const sub = el('small', '', hit.annotation)
          sub.dir = 'auto'
          return el('div', 'hit', a, sub)
        }),
      )
      if (!list.length)
        results.append(
          ui.note(t('No results. Try a shorter phrase.', '暂无结果，试试更短的关键词。')),
        )
      else if (provider === 'wiki')
        results.append(
          link(
            'Wikipedia · CC BY-SA 4.0',
            'https://creativecommons.org/licenses/by-sa/4.0/',
            'quiet',
          ),
        )
      else
        results.append(
          ui.note(
            t(
              'Crossref · Follow a DOI to check the publisher and article type.',
              'Crossref · 点击 DOI 后请核实出版方和文章类型。',
            ),
          ),
        )
      ui.schedule()
    } catch (e) {
      if (!signal.aborted && token === sequence) {
        const error =
          e instanceof CueError && e.message === 'limit'
            ? t('Rate limit reached. Try later.', '请求过多，请稍后再试。')
            : t(
                'No connection to this service. Try web search.',
                '无法连接此服务，可尝试网页搜索。',
              )
        results.replaceChildren(ui.note(error, true))
      }
    }
  }
  for (const engine of engines) {
    const b = button(
      engine === 'Baidu'
        ? t('Baidu', '百度')
        : engine === 'Wikipedia'
          ? t('Wikipedia', '维基百科')
          : engine,
      () => {
        ui.settings.engine = engine as Engine
        update()

        void remember(engine)
      },
    )
    b.dataset.engine = engine
    choices.append(b)
  }
  async function remember(engine: Engine) {
    try {
      await request('setEngine', engine)
    } catch {
      if (!signal.aborted) ui.fail()
    }
  }
  const wiki = button(
    t('Wikipedia preview', '维基百科预览'),
    () => void showResults('wiki'),
    BookOpen,
  )
  const papers = button(
    t('Crossref papers', 'Crossref 论文'),
    () => void showResults('papers'),
    FileSearch,
  )
  previewButtons.append(...(mode === 'search' ? [wiki, papers] : [papers, wiki]))
  const heading = ui.translation
    ? select(
        t('Query source', '搜索对象'),
        [
          option('original', t('Original', '原文')),
          option('translation', t('Translation', '译文')),
        ],
        translated ? 'translation' : 'original',
        (v) => {
          query = v === 'translation' ? ui.translation : ui.excerpt.text
          update()
        },
      )
    : mode === 'search'
      ? t('Search in a new tab', '在新标签页搜索')
      : t('Find sources', '查找一手资料')
  const details = ui.footer(previewButtons)
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!e.isTrusted || !navigator.userActivation.isActive) return
    const href = queryURL(ui.settings.engine, query, ui.locale, scope.checked ? host : undefined)
    if (href) window.open(href, '_blank', 'noopener,noreferrer')
  })

  scope.addEventListener('change', update)
  // A primary link can add a full row. Measure it before the very first
  // placement so a press cannot land on a control that moved underneath it.
  update()
  ui.draw(ui.header(heading), source, form, choices, site, details, previewNote, results)
}
