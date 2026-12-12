import './style.css'
import {
  ArrowUpRight,
  Globe2,
  LockKeyhole,
  MousePointer2,
  Settings2,
  Languages,
  Check,
} from 'lucide'
import { landscape } from '../../docs/demo/landscape.js'
import { consent, hasConsent, privacyURL, project } from '../core/consent.ts'
import { language, type Locale } from '../core/settings.ts'
import { loadSettings, updateSettings } from '../core/storage.ts'
import { app, brand, fatal, view } from '../ui/page.ts'
import { el, link, icon, button } from '../ui/dom.ts'

async function main() {
  const prefs = await loadSettings()
  let enabled = await hasConsent()
  let locale: Locale = language(prefs)
  const art = el('canvas')
  art.width = 576
  art.height = 1000
  art.setAttribute('aria-hidden', 'true')
  const cover = el(
    'aside',
    'art',
    art,
    el('div', 'motto', 'Select anything,', el('br'), el('em', '', 'do anything.')),
  )
  cover.setAttribute('lang', 'en')
  const page = el('div', 'page')
  app.replaceChildren(cover, page)
  function draw() {
    const t = view({ ...prefs, locale })
    document.title = t('Welcome to SelectCue', '欢迎使用 SelectCue')
    const other = button(
      t('简体中文', 'English'),
      () => {
        locale = locale === 'en' ? 'zh-CN' : 'en'
        draw()
        page.querySelector<HTMLButtonElement>('.locale')?.focus()
      },
      Languages,
      'locale quiet',
    )
    other.lang = locale === 'en' ? 'zh-CN' : 'en'
    const intro = el('header', 'row', brand(), other)
    if (enabled) {
      const next = el('h1', '', t('Ready to start.', '可以开始划词了。'))
      next.tabIndex = -1
      const tryIt = link(
        t('Open the GitHub guide', '在 GitHub 查看指南'),
        project + '#try-it',
        'try',
        ArrowUpRight,
      )
      page.replaceChildren(
        intro,
        el(
          'div',
          'ready',
          el('span', 'pill', icon(Check), t('Enabled', '已启用')),
          next,
          el(
            'p',
            'lead',
            t(
              'Drag across a highlighted example to try the toolbar here.',
              '试着划选下方标出的文字，看看工具栏如何随内容变化。',
            ),
          ),
          el(
            'div',
            'samples',
            el('div', 'line', el('span', 'example', 'attention residue'), t('Translate', '翻译')),
            el('div', 'line', el('span', 'example', '12.5 miles'), t('Convert', '换算')),
            el(
              'div',
              'line',
              el('span', 'example', 'RFC 9110'),
              t('Find the original', '查找原文'),
            ),
          ),
          el(
            'p',
            'quiet',
            t(
              'These examples come from the GitHub guide. Reload any tabs that were open during installation before using SelectCue there.',
              '示例摘自 GitHub 使用指南。安装前已经打开的网页需要刷新一次才能划词。',
            ),
          ),
        ),
        el(
          'footer',
          'line',
          tryIt,
          button(
            t('Settings', '设置'),
            () => void chrome.runtime.openOptionsPage().catch(fatal),
            Settings2,
            'soft',
          ),
        ),
      )
      next.focus({ preventScroll: true })
      return
    }
    const agree = button(
      t('Agree and enable', '同意并启用'),
      async () => {
        agree.disabled = true
        later.disabled = true
        other.disabled = true
        try {
          const selected = locale === language(prefs) ? prefs.locale : locale
          await updateSettings({ enabled: true, locale: selected })
          await consent(true)
          // Best effort. The browser can deny protection from storage eviction.
          void navigator.storage.persist?.().catch(() => {})
          enabled = true
          draw()
        } catch (error) {
          fatal(error)
        }
      },
      undefined,
      'lime',
    )
    agree.id = 'accept'
    const later = button(t('Maybe later', '稍后再说'), () => window.close(), undefined, 'later')
    const local = el(
      'div',
      'detail',
      icon(MousePointer2),
      el(
        'div',
        '',
        el('h2', '', t('On the page', '网页划词')),
        el(
          'p',
          '',
          t(
            'SelectCue uses selection gestures, selected text and the site address to suggest actions and respect site rules. Selecting alone sends nothing outside Chrome.',
            'SelectCue 根据划词操作、选中文字和网站地址在本地推荐操作并应用站点规则。仅划词不会向外发送内容。',
          ),
        ),
      ),
    )
    const clips = el(
      'div',
      'detail',
      icon(LockKeyhole),
      el(
        'div',
        '',
        el('h2', '', t('On this device', '本机存储')),
        el(
          'p',
          '',
          t(
            'Saving a clip stores the text, page title and cleaned source link, encrypted in this profile. Remove it in Clips. Exports and copies may include the source.',
            '暂存时会把选文、网页标题和清理后的来源链接加密保存在当前浏览器中，可在暂存夹删除。导出和复制的内容可能包含出处。',
          ),
        ),
      ),
    )
    const online = el(
      'div',
      'detail',
      icon(Globe2),
      el(
        'div',
        '',
        el('h2', '', t('When you go online', '联网操作')),
        el(
          'p',
          '',
          t(
            'If you request a web search, preview, online definition or web translation, the named service gets your query. Site searches include the domain. Chrome can download language packs on request.',
            '选择网页搜索、预览、在线查词或网页翻译时，界面标明的服务会收到查询内容。站内搜索包含域名。经你确认，Chrome 可下载语言包。',
          ),
        ),
      ),
    )
    const policy = link(t('Privacy policy', '隐私说明'), privacyURL, 'policy', ArrowUpRight)
    page.replaceChildren(
      intro,
      el(
        'div',
        'body',
        el('h1', '', t('Your selection tools', '你的划词工具')),
        el(
          'p',
          'lead',
          t(
            'Translate, search, convert or save the text you select.',
            '选中文字，随手翻译、搜索、换算或暂存。',
          ),
        ),
        el('div', 'details', local, clips, online),
        el(
          'div',
          'line fine',
          el('span', 'quiet', t('No accounts, ads or analytics.', '无需账号，无广告或使用统计。')),
          policy,
        ),
      ),
      el('footer', 'inline', agree, later),
    )
  }
  draw()
  requestAnimationFrame(() => landscape(art, 0))
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.approval)
      void hasConsent()
        .then((value) => {
          if (enabled === value) return
          enabled = value
          draw()
        })
        .catch(fatal)
  })
}
void main().catch(fatal)
