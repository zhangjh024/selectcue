import './style.css'
import { Settings2, Layers, LockKeyhole, ArrowRight, Globe, Keyboard } from 'lucide'
import { hasConsent, openWelcome } from '../core/consent.ts'
import { toggleSite } from '../core/sites.ts'
import { isEnabled, matchesSite } from '../core/settings.ts'
import { loadClips, loadSettings, updateSettings } from '../core/storage.ts'
import { button, el, icon } from '../ui/dom.ts'
import { app, brand, fatal, view, toggle, triggers, segmented, notice } from '../ui/page.ts'

async function main() {
  if (!(await hasConsent())) {
    const t = view(await loadSettings())
    app.replaceChildren(
      el('header', 'row', brand()),
      el(
        'section',
        'box',
        el('h2', '', t('Selection tools are off', '划词工具尚未开启')),
        el(
          'p',
          'quiet',
          t(
            'Review how SelectCue uses your selections before enabling it on websites.',
            '请先了解 SelectCue 如何处理选文，再决定是否在网页上启用。',
          ),
        ),
        button(
          t('Review and set up', '查看并设置'),
          () =>
            void openWelcome()
              .then(() => window.close())
              .catch(fatal),
          ArrowRight,
          'lime setup',
        ),
        button(
          t('Settings', '设置'),
          () => void chrome.runtime.openOptionsPage().catch(fatal),
          Settings2,
          'soft',
        ),
      ),
    )
    return
  }
  const [s, tabs, commands] = await Promise.all([
    loadSettings(),
    chrome.tabs.query({ active: true, currentWindow: true }),
    chrome.commands.getAll(),
  ])
  const tab = tabs[0]
  let host = ''
  if (tab?.id !== undefined) {
    try {
      host = (await chrome.tabs.sendMessage(tab.id, { cue: 'site' }, { frameId: 0 })) || ''
    } catch {
      /* Browser-internal page. */
    }
  }
  const t = view(s)
  const hotkey = commands.find((c) => c.name === 'show-actions')?.shortcut || t('Not set', '未分配')
  document.title = t('SelectCue controls', 'SelectCue 划词助手')
  const settings = async () => {
    try {
      await chrome.runtime.openOptionsPage()
      window.close()
    } catch {
      fatal()
    }
  }
  const openPanel = async () => {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId })
      window.close()
    } catch {
      await chrome.tabs.create({ url: chrome.runtime.getURL('panel.html') })
      window.close()
    }
  }
  async function set(patch: Parameters<typeof updateSettings>[0]) {
    try {
      const active = document.activeElement as HTMLElement | null
      const focusId = active?.getAttribute('data-value') || active?.closest('label')?.id
      await updateSettings(patch)
      if (tab?.id !== undefined && host)
        try {
          await chrome.tabs.sendMessage(tab.id, { cue: 'dismiss' })
        } catch {
          /* tab may have changed */
        }
      await main()
      if (focusId)
        app
          .querySelector<HTMLElement>('[data-value="' + focusId + '"], #' + focusId + ' input')
          ?.focus()
    } catch {
      await main()
      notice(
        t(
          'Check your site lists in Settings (500 domains maximum).',
          '请检查设置中的站点规则，每个列表最多 500 项。',
        ),
        undefined,
        true,
      )
    }
  }
  function setSite(enabled: boolean) {
    void set((prev) => toggleSite(prev, host, enabled))
  }
  const global = toggle(
    t('Selection toolbar', '划词工具栏'),
    s.enabled,
    (v) => void set({ enabled: v }),
  )
  global.id = 'global'
  const blocked = matchesSite(
    host,
    s.exclude.filter((h) => h !== host),
  )
  const site = toggle(host, isEnabled({ ...s, enabled: true }, host), setSite)
  site.id = 'site'
  site.querySelector('input')!.disabled = blocked || !s.enabled
  const permission = host
    ? el('div', 'site', icon(Globe), site)
    : el(
        'p',
        'small',
        t(
          'Try a regular web page. Refresh tabs opened before installation.',
          '请在普通网页上试用。安装前已打开的标签页需要刷新。',
        ),
      )
  const clips = button(
    t('Open clips', '打开暂存夹'),
    () => void openPanel(),
    Layers,
    'primary clips',
  )
  const total = el('span', 'total')
  total.hidden = true
  clips.append(total, icon(ArrowRight))
  // Site controls should not wait for a large collection to decrypt. Keep
  // access to the panel and its recovery message if clips cannot be opened.
  void loadClips()
    .then((list) => {
      total.textContent = String(list.length)
      total.hidden = false
    })
    .catch(() => {})
  app.replaceChildren(
    el(
      'header',
      'row',
      brand(),
      button(t('Settings', '设置'), () => void settings(), Settings2, 'square quiet', true),
    ),
    el(
      'section',
      'box',
      global,
      permission,
      blocked
        ? el('p', 'small', t('A parent domain is paused in settings.', '父域名已在设置中停用。'))
        : null,
    ),
    el(
      'section',
      'box',
      el(
        'div',
        'row',
        el('h2', '', t('Show actions', '触发方式')),
        el('span', 'inline quiet small', icon(Keyboard), hotkey),
      ),
      segmented(
        t('Show actions', '触发方式'),
        triggers(t),
        s.trigger,
        (v) => void set({ trigger: v }),
      ),
    ),
    clips,
    el(
      'p',
      'privacy small',
      icon(LockKeyhole),
      t('Selecting text alone sends nothing.', '仅划词不会向外发送内容。'),
    ),
  )
}
void main().catch(fatal)
