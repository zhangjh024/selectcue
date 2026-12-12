import './style.css'
import { modelDialog } from './models.ts'
import { changeTool, ToolbarLimit, type ToolChoice } from '../core/tools.ts'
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
import { approved, consent, hasConsent, openWelcome, project, privacyURL } from '../core/consent.ts'
import { loadSettings, updateSettings } from '../core/storage.ts'
import { rank } from '../core/rank.ts'
import { currencyCodes } from '../convert/index.ts'
import { app, brand, dialog, fatal, notice, segmented, toggle, triggers, view } from '../ui/page.ts'
import { button, el, icon, langName, link, option, select, tools, type Child } from '../ui/dom.ts'

const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = [...new Set(['UTC', systemZone, ...Intl.supportedValuesOf('timeZone')])]
let sample = 0
async function main() {
  function stabilizeControls(root: HTMLElement) {
    for (const scope of root.querySelectorAll<HTMLElement>('section, aside, [data-tool]')) {
      const id = scope.id || scope.dataset.tool || 'nav'
      const controls = scope.querySelectorAll<HTMLElement>('select, button, textarea, input, a')
      controls.forEach((control, i) => (control.dataset.at = id + '-' + i))
    }
  }
  let state = await loadSettings()
  let allowed = await hasConsent()
  let models: HTMLDialogElement | undefined
  const commands = await chrome.commands.getAll()
  let revision = 0
  let writes = 0
  let changes = 0
  const drafts = new Map<string, { initial: string[]; text: string }>()
  // Sync settings across tabs and the popup. Keep unsaved domain edits and
  // their original revision so a later save can be merged inside the lock.
  async function sync() {
    const token = ++changes
    if (writes) return
    const next = await loadSettings()
    if (token !== changes || writes || JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    build()
  }
  chrome.storage.onChanged.addListener((delta, area) => {
    if (area === 'local' && delta.approval) {
      allowed = approved(delta.approval.newValue)
      if (!allowed) models?.close()
      build()
    }
    if (area === 'local' && delta.settings) void sync().catch(fatal)
  })
  function build() {
    const active = document.activeElement
    const focusKey = active instanceof HTMLElement ? active.dataset.at : undefined
    const selection =
      active instanceof HTMLTextAreaElement ? [active.selectionStart, active.selectionEnd] : null
    const scroll = window.scrollY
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
      patch: Parameters<typeof updateSettings>[0],
      mode: 'normal' | 'actions' | 'refresh' = 'normal',
      id?: Action,
    ) {
      const key = ++revision
      writes++
      try {
        const previous = state
        const next = await updateSettings(patch)
        if (key !== revision) return
        state = next
        if (patch === defaultSettings) drafts.clear()
        const external = Object.keys(next).some((raw) => {
          const field = raw as keyof Settings
          if (mode === 'actions' && (field === 'pinned' || field === 'hidden')) return false
          if (typeof patch === 'object' && field in patch) return false
          return JSON.stringify(previous[field]) !== JSON.stringify(next[field])
        })
        if (mode === 'refresh' || external) build()
        else {
          showPreview()
          if (mode === 'actions') {
            renderTools()
            if (id)
              toolList
                .querySelector<HTMLSelectElement>('[data-tool="' + id + '"] select')
                ?.focus({ preventScroll: true })
          }
        }
        notice(view(state)('Saved locally', '已保存到本机'))
      } catch (e) {
        if (key !== revision) return
        state = await loadSettings()
        build()
        const message =
          e instanceof ToolbarLimit
            ? e.message === 'pins'
              ? t('Pin up to two actions.', '最多可固定两个操作。')
              : t(
                  'Keep two of Copy, Clean, Save and Share visible.',
                  '复制、清理、暂存和分享至少要保留两个。',
                )
            : t('Could not save. Try again.', '保存失败，请重试。')
        notice(message, undefined, true)
      } finally {
        writes--
        if (!writes) void sync().catch(fatal)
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
      allowed
        ? toggle(
            t('Show actions on selected text', '启用划词工具栏'),
            state.enabled,
            (enabled) => void save({ enabled }),
          )
        : row(
            t('Selection tools are off', '划词工具尚未开启'),
            button(
              t('Review and set up', '查看并设置'),
              () => void openWelcome().catch(fatal),
              Shield,
              'lime',
            ),
            t(
              'Review site access to turn on selection handling.',
              '请查看网页使用授权后再启用划词。',
            ),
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
    function setTool(id: Action, choice: ToolChoice) {
      void save((latest) => changeTool(latest, id, choice), 'actions', id)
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
          (v) => setTool(id, v as ToolChoice),
        )
        const move =
          pinIndex >= 0 && state.pinned.length === 2
            ? button(
                pinIndex === 0 ? t('Move down', '下移') : t('Move up', '上移'),
                () => setTool(id, pinIndex === 0 ? 'down' : 'up'),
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
      stabilizeControls(toolList)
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
      allowed &&
        row(
          t('On-device languages', '本机语言支持'),
          button(
            t('Check availability', '检查可用性'),
            () => {
              if (allowed && !models?.open) models = modelDialog(locale, state.target)
            },
            Languages,
            'soft models-open',
          ),
          t(
            'Prepare optional Chrome language packs and models while you keep reading.',
            '提前准备 Chrome 语言包和模型，期间可以继续浏览其他网页。',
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
      const draft = drafts.get(key)
      let initial = draft?.initial ?? state[key]
      area.value = draft?.text ?? initial.join('\n')
      area.addEventListener('input', () => {
        if (area.value === initial.join('\n')) drafts.delete(key)
        else drafts.set(key, { initial, text: area.value })
      })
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
          const submitted = area.value
          apply.disabled = true
          writes++
          try {
            const saved = await updateSettings((latest) => ({
              [key]: mergeRules(initial, latest[key], list as string[]),
            }))
            initial = saved[key]
            if (area.value === submitted) {
              drafts.delete(key)
              area.value = initial.join('\n')
            } else drafts.set(key, { initial, text: area.value })
            notice(t('Site list saved', '站点规则已保存'))
          } catch {
            info.textContent = t(
              'Could not save. Check the 500-domain limit.',
              '保存失败，请检查 500 个域名的上限。',
            )
          } finally {
            writes--
            apply.disabled = false
            if (!writes) void sync().catch(fatal)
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
          'Saved text, titles, cleaned source links and site rules are encrypted in this profile. Remove saved text in Clips. Private windows, protected pages and editable fields are excluded.',
          '选文、标题、清理后的来源链接和站点规则在本地加密保存。可在暂存夹中删除摘录。无痕窗口、受限页面与编辑框不启用划词。',
        ),
      ),
      el(
        'div',
        'inline',
        link(t('Privacy policy', '隐私说明'), privacyURL(locale), '', Shield),
        link('GitHub', project, '', ExternalLink),
        button(
          allowed
            ? t('Withdraw site consent', '撤回网页使用授权')
            : t('Review and enable', '查看并启用'),
          () => {
            if (!allowed) return void openWelcome().catch(fatal)
            const d = dialog(
              t('Turn off selection tools?', '要关闭划词工具吗？'),
              t,
              el(
                'p',
                '',
                t(
                  'This stops selection handling in all tabs. Your saved clips and preferences stay on this device. You can enable the tools again from the popup.',
                  '所有标签页都将停止处理选文。已暂存的内容和设置仍保留在本机，之后可在扩展弹窗中重新启用。',
                ),
              ),
              button(
                t('Withdraw consent', '撤回授权'),
                () => {
                  d.close()
                  void consent(false).catch(fatal)
                },
                undefined,
                'danger soft',
              ),
            )
          },
          Shield,
          allowed ? 'danger' : 'lime',
        ),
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
    stabilizeControls(app)
    if (focusKey) {
      const next = app.querySelector<HTMLElement>('[data-at="' + focusKey + '"]')
      next?.focus({ preventScroll: true })
      if (next instanceof HTMLTextAreaElement && selection)
        next.setSelectionRange(selection[0], selection[1])
    }
    if (window.scrollY !== scroll) window.scrollTo({ top: scroll, behavior: 'instant' })
  }
  build()
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
}
void main().catch(fatal)
