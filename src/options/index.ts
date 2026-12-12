import './style.css'
import { mergeRules } from '../core/sites.ts'
import {
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Keyboard,
  SlidersHorizontal,
  Shield,
  MousePointer2,
  Globe,
  ExternalLink,
  RotateCcw,
  Languages,
  Layers,
} from 'lucide'
import {
  language,
  engines,
  targets,
  actions,
  normalizeHost,
  defaultSettings,
  type Settings,
  type Engine,
  type Action,
  type Target,
} from '../core/settings.ts'
import { loadSettings, updateSettings } from '../core/storage.ts'
import { rank } from '../core/rank.ts'
import { currencyCodes } from '../convert/index.ts'
import { app, brand, dialog, fatal, notice, segmented, toggle, triggers, view } from '../ui/page.ts'
import { button, el, icon, langName, link, option, select, tools, type Child } from '../ui/dom.ts'

const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = [...new Set(['UTC', systemZone, ...Intl.supportedValuesOf('timeZone')])]
const urls = {
  code: 'https://github.com/zhangjh024/selectcue',
  privacy: 'https://github.com/zhangjh024/selectcue/blob/main/PRIVACY.md',
}
let sample = 0
async function main() {
  let state = await loadSettings()
  const commands = await chrome.commands.getAll()
  let revision = 0
  function build() {
    const t = view(state),
      locale = language(state)
    document.title = t('SelectCue settings', 'SelectCue 设置')
    const desc = t('Preferences stay on this device.', '设置仅保存在本机。')
    const preview = el('div', 'preview')
    const toolList = el('div', 'tool-list')
    const word = t('Term', '词语'),
      number = t('Value', '数值'),
      passage = t('Passage', '段落')
    function showPreview() {
      const examples = [
        'attention residue',
        '12.5 miles',
        t(
          'Read a paragraph all the way through. Choose a line that captures the idea. When you come back later, it can serve as a starting point.',
          '读完一个段落，再回头选出你想留下的句子。重读时，你也许会发现自己在不同的地方停了下来。当一段文字带来新的想法，记得把它和原来的出处一起留下。这样，笔记就有了可以追溯的起点。',
        ),
      ]
      const cue = rank(examples[sample], state, locale)
      const bar = el('div', 'sample-bar')
      for (const id of [...cue.first, 'more'] as const) {
        const [glyph, en, zh] = tools[id]
        bar.append(
          el(
            'span',
            '',
            icon(glyph),
            id === 'more' ? null : t(en, zh),
            id === 'copy' ? icon(ChevronDown) : null,
          ),
        )
      }
      preview.replaceChildren(
        el(
          'div',
          'line',
          el('h3', '', t('Toolbar preview', '工具栏预览')),
          segmented(
            t('Preview type', '预览类型'),
            [
              ['0', word],
              ['1', number],
              ['2', passage],
            ] as const,
            String(sample) as '0' | '1' | '2',
            (v) => {
              sample = Number(v)
              showPreview()
              preview.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
            },
          ),
        ),
        el(
          'div',
          'example',
          el(
            'mark',
            '',
            sample === 2
              ? examples[sample].slice(0, locale === 'en' ? 42 : 23) + '…'
              : examples[sample],
          ),
        ),
        bar,
      )
    }
    async function save(
      patch: Partial<Settings>,
      mode: 'normal' | 'actions' | 'refresh' = 'normal',
      id?: Action,
    ) {
      const key = ++revision
      try {
        const next = await updateSettings(patch)
        if (key !== revision) return
        state = next
        if (mode === 'refresh') build()
        else {
          view(state)
          showPreview()
          if (mode === 'actions') {
            renderTools()
            if (id)
              toolList
                .querySelector<HTMLSelectElement>('[data-tool="' + id + '"] select')
                ?.focus({ preventScroll: true })
          }
        }
        notice(t('Saved locally', '已保存到本机'))
      } catch {
        notice(t('Could not save. Try again.', '保存失败，请重试。'), undefined, true)
      }
    }
    const row = (label: string, control: HTMLElement, note?: string) => {
      if (control instanceof HTMLSelectElement) control.setAttribute('aria-label', label)
      const text = el('div', 'words', el('h3', '', label), note ? el('p', '', note) : null)
      return el('div', 'control', text, control)
    }
    function section(name: string, heading: string, ...nodes: Child[]) {
      const box = el('section', 'paper', el('h2', '', heading), ...nodes)
      box.id = name
      return box
    }
    const anchors = [
      ['basics', t('General', '通用'), MousePointer2],
      ['actions', t('Toolbar', '工具栏'), SlidersHorizontal],
      ['preferences', t('Languages & units', '语言与单位'), Languages],
      ['sites', t('Sites', '网站'), Globe],
      ['keys', t('Shortcuts', '快捷键'), Keyboard],
      ['privacy', t('Privacy', '隐私'), Shield],
    ] as const
    const nav = el('nav', '')
    nav.setAttribute('aria-label', t('Sections', '设置分类'))
    for (const [id, title, glyph] of anchors) {
      const a = el('a', '', icon(glyph), title)
      a.href = '#' + id
      nav.append(a)
    }
    const reset = button(
      t('Restore defaults', '恢复默认设置'),
      () => {
        const apply = button(
          t('Reset settings', '重置设置'),
          () => {
            d.close()
            void save(defaultSettings, 'refresh')
          },
          RotateCcw,
          'primary',
        )
        const d = dialog(
          t('Restore defaults?', '恢复默认设置？'),
          t,
          el(
            'p',
            '',
            t(
              'This clears your site rules, toolbar preferences and language choices. Saved clips are kept.',
              '会清除站点规则、工具栏偏好和语言设置，暂存内容将保留。',
            ),
          ),
          apply,
        )
      },
      RotateCcw,
      'quiet reset',
    )
    const side = el('aside', '', brand(), nav, reset)
    const main = el('div', 'content')
    const general = section(
      'basics',
      anchors[0][1],
      toggle(
        t('Show actions on selected text', '启用划词工具栏'),
        state.enabled,
        (enabled) => void save({ enabled }),
      ),
      row(
        t('Trigger', '触发方式'),
        segmented(
          t('Trigger', '触发方式'),
          triggers(t),
          state.trigger,
          (v) => void save({ trigger: v }),
        ),
        t(
          'Hold Alt (Option on Mac) during selection, or use the assigned shortcut.',
          '划词时按住 Alt（Mac 上是 Option），或使用已分配的快捷键。',
        ),
      ),
      row(
        t('Appearance', '外观'),
        segmented(
          t('Appearance', '外观'),
          [
            ['auto', t('System', '系统')],
            ['light', t('Light', '浅色')],
            ['dark', t('Dark', '深色')],
          ] as const,
          state.theme,
          (theme) => void save({ theme }),
        ),
      ),
      row(
        t('Interface language', '界面语言'),
        select(
          '',
          [
            option('auto', t('System', '跟随系统')),
            option('en', 'English'),
            option('zh-CN', '简体中文'),
          ],
          state.locale,
          (v) => void save({ locale: v as Settings['locale'] }, 'refresh'),
        ),
      ),
    )
    function setTool(id: Action, value: string) {
      const pinned = state.pinned.filter((a) => a !== id),
        hidden = state.hidden.filter((a) => a !== id)
      if (value === 'pin') pinned.push(id)
      if (value === 'hide') hidden.push(id)
      const next = { ...state, pinned, hidden }
      if (
        [
          '12 km',
          'https://example.com/',
          'A'.repeat(1600),
          'First paragraph.\n\nNext paragraph.',
          'hello',
          '12788',
          'user@example.com',
        ].some((text) => rank(text, next, locale).first.length < 2)
      ) {
        renderTools()
        notice(
          t(
            'Keep at least two available actions for every selection type.',
            '每类选区至少要保留两个可见操作。',
          ),
          undefined,
          true,
        )
        return
      }
      void save({ pinned, hidden }, 'actions', id)
    }
    function renderTools() {
      toolList.replaceChildren()
      const sorted = [...new Set([...state.pinned, ...actions])]
      for (const id of sorted) {
        const [glyph, en, zh] = tools[id],
          name = t(en, zh)
        const pinIndex = state.pinned.indexOf(id)
        const pin = option('pin', t('Pin first', '固定在前'))
        pin.disabled = pinIndex < 0 && state.pinned.length >= 2
        const choices = [
          option('auto', t('When relevant', '智能推荐')),
          option('hide', t('More only', '放入更多')),
        ]
        if (id !== 'open' && id !== 'convert') choices.splice(1, 0, pin)
        const mode = select(
          name,
          choices,
          pinIndex >= 0 ? 'pin' : state.hidden.includes(id) ? 'hide' : 'auto',
          (v) => setTool(id, v),
        )
        const move =
          pinIndex >= 0 && state.pinned.length === 2
            ? button(
                pinIndex === 0 ? t('Move down', '下移') : t('Move up', '上移'),
                () => void save({ pinned: [...state.pinned].reverse() }, 'actions', id),
                pinIndex === 0 ? ArrowDown : ArrowUp,
                'square quiet',
                true,
              )
            : null
        const tool = el(
          'div',
          'row tool',
          el('div', 'inline', icon(glyph), name),
          el('div', 'inline', move, mode),
        )
        tool.dataset.tool = id
        toolList.append(tool)
      }
    }
    renderTools()
    showPreview()
    const toolbar = section(
      'actions',
      anchors[1][1],
      row(
        t('Visible actions', '显示数量'),
        segmented(
          t('Visible actions', '显示数量'),
          [
            ['3', '3'],
            ['4', '4'],
            ['5', '5'],
          ] as const,
          String(state.actionCount) as '3' | '4' | '5',
          (v) => void save({ actionCount: Number(v) as 3 | 4 | 5 }),
        ),
        t(
          'Includes the More button. Up to two actions can be pinned when applicable.',
          '包含「更多」按钮。最多可固定两个操作，适用时优先显示。',
        ),
      ),
      preview,
      toolList,
    )
    const preferences = section(
      'preferences',
      anchors[2][1],
      row(
        t('Translate into', '翻译目标'),
        select(
          '',
          targets.map((v) => option(v, langName(v, locale))),
          state.target,
          (v) => void save({ target: v as Target }),
        ),
        t(
          'Choose Auto to use your reading language. You can switch in the result.',
          '选「自动」将优先使用阅读语言，结果中可随时切换。',
        ),
      ),
      row(
        t('Search engine', '搜索引擎'),
        select(
          '',
          engines.map((v) => option(v, v === 'Baidu' ? t('Baidu', '百度') : v)),
          state.engine,
          (v) => void save({ engine: v as Engine }),
        ),
        t('The last engine used on a page is remembered.', '记住网页上最后选用的引擎。'),
      ),
      row(
        t('Default currency', '默认币种'),
        select(
          '',
          [option('', t('Auto · USD', '自动 · CNY')), ...currencyCodes.map((v) => option(v, v))],
          state.currency,
          (v) => void save({ currency: v }),
        ),
        t(
          'Rates update only when you ask. A stated target takes priority.',
          '汇率仅在手动刷新时更新，选文明确指定目标时优先使用。',
        ),
      ),
      row(
        t('Time zone', '时区'),
        select(
          '',
          [option('', t('Device · ', '本机 · ') + systemZone), ...zones.map((v) => option(v, v))],
          state.timeZone,
          (v) => void save({ timeZone: v }),
        ),
      ),
    )
    function rules(key: 'include' | 'exclude', title: string) {
      const area = el('textarea')
      area.rows = 3
      area.spellcheck = false
      area.autocomplete = 'off'
      area.placeholder = 'example.org\nnews.example.com'
      let initial = state[key]
      area.value = initial.join('\n')
      area.setAttribute('aria-label', title)
      const info = el('span', 'small danger')
      info.setAttribute('role', 'alert')
      const apply = button(
        t('Save list', '保存列表'),
        async () => {
          const raw = area.value
            .split(/\s*[\n,，]\s*/)
            .map((v) => v.trim())
            .filter(Boolean)
          const list = raw.map(normalizeHost)
          const invalid = list.indexOf(null)
          if (invalid >= 0 || list.length > 500) {
            info.textContent =
              invalid >= 0
                ? t('Check this domain · ', '请检查域名 · ') + raw[invalid]
                : t('Maximum 500 domains.', '最多 500 个域名。')
            return
          }
          info.textContent = ''
          apply.disabled = true
          try {
            state = await updateSettings((latest) => ({
              [key]: mergeRules(initial, latest[key], list as string[]),
            }))
            initial = state[key]
            area.value = initial.join('\n')
            notice(t('Site list saved', '站点规则已保存'))
          } catch {
            info.textContent = t(
              'Could not save. Check the 500-domain limit.',
              '保存失败，请检查 500 个域名的上限。',
            )
          } finally {
            apply.disabled = false
          }
        },
        undefined,
        'soft',
      )
      return el('div', 'rules', el('h3', '', title), area, el('div', 'line', info, apply))
    }
    const sites = section(
      'sites',
      anchors[3][1],
      row(
        t('Enable on', '启用范围'),
        segmented(
          t('Enable on', '启用范围'),
          [
            ['exclude', t('All sites', '全部网站')],
            ['include', t('Allowed only', '仅允许列表')],
          ] as const,
          state.siteMode,
          (v) => void save({ siteMode: v }),
        ),
      ),
      el(
        'p',
        '',
        t(
          'Enter one domain per line. Rules include subdomains. Paused sites take priority over allowed sites.',
          '每行一个域名，规则包括子域名。停用规则优先于允许列表。',
        ),
      ),
      rules('include', t('Allowed sites', '允许列表')),
      rules('exclude', t('Paused sites', '停用列表')),
    )
    const shortcut = (key: string) =>
      el('kbd', '', commands.find((c) => c.name === key)?.shortcut || t('Not assigned', '未分配'))
    const keys = section(
      'keys',
      anchors[4][1],
      row(t('Show and focus the toolbar', '显示并聚焦工具栏'), shortcut('show-actions')),
      row(t('Open clips', '打开暂存夹'), shortcut('open-clips')),
      row(t('Move between actions', '在操作间移动'), el('kbd', '', '←   →')),
      row(t('Enter the result', '进入结果区'), el('kbd', '', '↓ / Tab')),
      row(t('Dismiss one layer', '逐层收起'), el('kbd', '', 'Esc')),
      button(
        t('Change in Chrome', '在 Chrome 中更改'),
        async () => {
          try {
            await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
          } catch {
            notice('chrome://extensions/shortcuts', undefined, true)
          }
        },
        ExternalLink,
        'soft',
      ),
    )
    const privacy = section(
      'privacy',
      anchors[5][1],
      el(
        'p',
        '',
        t(
          'Selecting text alone makes no external request. Translation, summaries and speech use local features when available. Chrome may ask to download a language pack or model.',
          '仅选中文字不会发起外部请求。翻译、总结与发音优先使用设备上的能力，Chrome 可能需要下载语言包或模型。',
        ),
      ),
      el(
        'p',
        '',
        t(
          'When you submit a search, request a preview or open a web translation, the named service receives the query. Dictionary lookup sends the chosen word to DictionaryAPI.dev. Exchange rates use a fixed ECB table from Frankfurter.',
          '提交搜索、请求预览或打开网页翻译时，对应服务会收到查询内容。在线查词会将单词发送给 DictionaryAPI.dev。汇率从 Frankfurter 获取固定的欧洲央行汇率表。',
        ),
      ),
      el(
        'p',
        '',
        t(
          'Saved clips include text, titles and cleaned source links. Remove them in Clips. Private windows, protected pages and editable fields are excluded.',
          '暂存包含选文、标题和清理后的来源链接，可在暂存夹中删除。无痕窗口、受限页面与编辑框不启用划词。',
        ),
      ),
      el(
        'div',
        'inline',
        link(t('Privacy policy', '隐私说明'), urls.privacy, '', Shield),
        link('GitHub', urls.code, '', ExternalLink),
      ),
    )
    main.append(
      el(
        'div',
        'row intro',
        el('div', '', el('h1', '', t('Settings', '设置')), el('p', '', desc)),
        button(
          t('Clips', '暂存夹'),
          () => {
            void chrome.tabs.create({ url: chrome.runtime.getURL('panel.html') }).catch(fatal)
          },
          Layers,
          'primary',
        ),
      ),
      general,
      toolbar,
      preferences,
      sites,
      keys,
      privacy,
      el('p', 'version', 'SelectCue ' + chrome.runtime.getManifest().version),
    )
    app.replaceChildren(side, main)
  }
  build()
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
}
void main().catch(fatal)
