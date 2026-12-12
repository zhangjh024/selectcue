import { CueError, type Message, type Result, type Kind } from '../core/bridge.ts'
import {
  addClip,
  decodeSettings,
  deleteClips,
  loadSettings,
  openCard,
  updateSettings,
} from '../core/storage.ts'
import { engines, type Settings, isEnabled } from '../core/settings.ts'
import { approved, hasConsent, openWelcome, isPractice, practice } from '../core/consent.ts'
import { toggleSite } from '../core/sites.ts'
import { pageURL, webURL, MAX_QUERY } from '../core/text.ts'
import { lookup, preview, rates } from './online.ts'

async function protectStorage() {
  try {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  } catch {
    console.warn('SelectCue could not restrict local storage access.')
  }
}
chrome.runtime.onInstalled.addListener(({ reason }) => {
  void protectStorage()
  if (reason === 'install')
    void hasConsent()
      .then((ready) => {
        if (!ready) return openWelcome()
      })
      .catch(() => {
        /* The action popup also offers the welcome page. */
      })
})
chrome.runtime.onStartup.addListener(() => {
  void protectStorage()
})
type Sender = chrome.runtime.MessageSender
async function preferences(host: string, sender: Sender) {
  const s = await loadSettings()
  if (isPractice(sender.url)) return { ...s, trigger: 'auto' as const, exclude: [], include: [] }
  if (!isEnabled(s, host)) return null
  if (sender.frameId !== 0 && sender.tab?.id !== undefined) {
    // Both the frame and its top-level site must permit activation.
    try {
      const top = await chrome.tabs.sendMessage(sender.tab.id, { cue: 'site' }, { frameId: 0 })
      if (typeof top !== 'string' || !isEnabled(s, top)) return null
    } catch {
      return null
    }
  }
  return { ...s, include: [], exclude: [] }
}
async function handle(m: Message, sender: Sender): Promise<Result<Kind>> {
  if (m.kind === 'approved') return hasConsent()
  // The side panel must open synchronously in the click task, even on
  // a cold worker. Panel management remains available after withdrawal.
  if (m.kind !== 'edit' && m.kind !== 'panel' && !(await hasConsent()))
    throw new CueError('disabled')
  const tab = sender.tab
  const host = isPractice(sender.url)
    ? new URL(practice).hostname
    : sender.url && pageURL(sender.url)?.hostname
  if (!tab || !host || tab.incognito) throw new CueError('invalid')
  if (m.kind === 'edit') {
    const draft = m.payload
    if (
      typeof draft?.query !== 'string' ||
      draft.query.length > MAX_QUERY ||
      !engines.includes(draft.engine)
    )
      throw new CueError('invalid')
    // Opening the native panel must happen in the original click task.
    let fallback = false
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId })
    } catch {
      fallback = true
    }
    if (!(await hasConsent()) || !(await preferences(host, sender))) throw new CueError('disabled')
    // A fallback tab consumes only its own draft. Existing panel tabs must
    // never pick up a later query or observe another window's selection.
    const key = fallback ? 'edit-' + crypto.randomUUID() : 'query-' + tab.windowId
    await chrome.storage.session.set({
      [key]: {
        query: draft.query,
        site: host,
        scoped: draft.scoped === true,
        engine: draft.engine,
        created: Date.now(),
      },
    })
    if (fallback) {
      try {
        await chrome.tabs.create({
          windowId: tab.windowId,
          url: chrome.runtime.getURL('panel.html') + '#' + key,
        })
      } catch (e) {
        await chrome.storage.session.remove(key)
        throw e
      }
    }
    return null
  }
  if (
    !['settings', 'panel', 'options', 'forget'].includes(m.kind) &&
    !(await preferences(host, sender))
  )
    throw new CueError('disabled')
  switch (m.kind) {
    case 'settings':
      return preferences(host, sender)
    case 'panel':
      await chrome.sidePanel.open({ windowId: tab.windowId })
      return null
    case 'options':
      await chrome.runtime.openOptionsPage()
      return null
    case 'setEngine':
      if (!engines.includes(m.payload)) throw new CueError('invalid')
      await updateSettings({ engine: m.payload })
      return null
    case 'pauseSite':
      if (isPractice(sender.url)) throw new CueError('invalid')
      await updateSettings((s) => toggleSite(s, host, false))
      return null
    case 'save':
      if (m.payload?.url !== undefined && webURL(m.payload.url)?.hostname === host)
        return addClip(m.payload)
      throw new CueError('invalid')
    case 'forget':
      if (typeof m.payload !== 'string') throw new CueError('invalid')
      await deleteClips([m.payload])
      return null
    case 'share':
      await openCard(m.payload)
      return null
    case 'rates':
      return rates(m.payload)
    case 'dictionary':
      if (typeof m.payload !== 'string') throw new CueError('invalid')
      return lookup(m.payload)
    case 'preview': {
      const p = m.payload
      if (typeof p?.query !== 'string' || !['en', 'zh-CN'].includes(p.locale))
        throw new CueError('invalid')
      return preview(p.provider, p.query, p.locale)
    }
    default:
      throw new CueError('invalid')
  }
}
chrome.runtime.onMessage.addListener((m: Message, sender, send) => {
  if (sender.id !== chrome.runtime.id || typeof m?.kind !== 'string') return
  void (async () => {
    try {
      const value = await handle(m, sender)
      send({ ok: true, value })
    } catch (err) {
      send({ ok: false, reason: err instanceof CueError ? err.message : 'failed' })
    }
  })()
  return true
})
chrome.commands.onCommand.addListener((name, tab) => {
  if (tab?.id === undefined || tab.incognito) return
  const id = tab.id
  void (async () => {
    try {
      if (name === 'open-clips') await chrome.sidePanel.open({ windowId: tab.windowId })
      if (name === 'show-actions') await chrome.tabs.sendMessage(id, { cue: 'show' })
    } catch {
      // Privileged pages and tabs opened before installation have no receiver.
    }
  })()
})

async function notifyTabs(message: { cue: 'approval'; active: boolean } | { cue: 'dismiss' }) {
  const tabs = await chrome.tabs.query({})
  await Promise.allSettled(
    tabs
      .filter((t) => t.id !== undefined && !t.incognito)
      .map((t) => chrome.tabs.sendMessage(t.id!, message)),
  )
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  if (changes.approval) {
    const active = approved(changes.approval.newValue)
    void notifyTabs({ cue: 'approval', active }).catch(() => {})
    if (!active) void chrome.storage.session.clear().catch(() => {})
  }
  if (!changes.settings) return
  const { oldValue, newValue } = changes.settings
  const important = (p: Settings) => {
    return [
      p.enabled,
      p.trigger,
      p.exclude,
      p.include,
      p.siteMode,
      p.locale,
      p.theme,
      p.pinned,
      p.hidden,
      p.actionCount,
    ]
  }
  void (async () => {
    try {
      const [a, b] = await Promise.all([decodeSettings(oldValue), decodeSettings(newValue)])
      if (JSON.stringify(important(a)) === JSON.stringify(important(b))) return
    } catch {
      // Close stale surfaces if the current site rules cannot be read.
    }
    try {
      await notifyTabs({ cue: 'dismiss' })
    } catch {
      /* Window closed during a preference change. */
    }
  })()
})
