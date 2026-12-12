import { looksPrivate, rank } from '../core/rank.ts'
import { MAX_TEXT, sourceTitle, sourceURL } from '../core/text.ts'
import { language } from '../core/settings.ts'
import { request } from '../core/bridge.ts'
import { Surface } from './surface.ts'
import { perform } from './actions.ts'

function editable(node: EventTarget | null): boolean {
  const el = node instanceof Element ? node : node instanceof Node ? node.parentElement : null
  if (!el) return false
  if (el instanceof HTMLElement && el.isContentEditable) return true
  return !!el.closest(
    'input,textarea,select,option,button,[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[contenteditable]:not([contenteditable="false"]),[data-selectcue-ignore],.monaco-editor,.cm-editor,.CodeMirror,.ProseMirror',
  )
}
function isCode(node: Node) {
  const e = node instanceof Element ? node : node.parentElement
  return !!e?.closest('code,pre,kbd,samp')
}
function selectionFrom(path?: EventTarget[]) {
  for (const node of path ?? []) {
    if (node instanceof ShadowRoot && 'getSelection' in node) {
      const inner = (node as ShadowRoot & { getSelection: () => Selection | null }).getSelection()
      if (inner && !inner.isCollapsed) return inner
    }
  }
  return document.getSelection()
}
function snapshot(sel: Selection | null, manual: boolean) {
  if (!sel || !sel.rangeCount || sel.isCollapsed || !sel.anchorNode || !sel.focusNode) return null
  if (editable(sel.anchorNode) || editable(sel.focusNode) || editable(document.activeElement))
    return null
  const r = sel.getRangeAt(0)
  if (r.collapsed || !r.startContainer.isConnected || !r.endContainer.isConnected) return null
  // Avoid materializing a giant page selection if its endpoints span the root.
  if (!manual && r.commonAncestorContainer === document.body && sel.anchorNode === document.body)
    return null
  const text = sel.toString().trim()
  if (!text || text.length > MAX_TEXT) return null
  if (!manual && looksPrivate(text) && !/^\d{13}$/.test(text)) return null
  const url = sourceURL(location.href)
  if (!url) return null
  const range = r.cloneRange()
  const excerpt = { text, title: sourceTitle(document.title), url }
  const code = isCode(sel.anchorNode) && isCode(sel.focusNode)
  return { range, excerpt, code }
}
function bounds(r: Range) {
  if (!r.startContainer.isConnected || !r.endContainer.isConnected || r.collapsed) return null
  const rect = r.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  return rect
}
export function init() {
  if (document.contentType !== 'text/html' || chrome.extension.inIncognitoContext) return
  let ui: Surface | null = null,
    gesture: PointerEvent | null = null
  let pending = 0,
    timer = 0
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal, capture: true }
  function dismiss() {
    clearTimeout(timer)
    pending++
    ui?.close()
  }
  function activate(manual: boolean, modified = false, path?: EventTarget[]) {
    dismiss()
    const key = pending
    const href = location.href
    async function check() {
      if (!chrome.runtime?.id) {
        lifetime.abort()
        return
      }
      const selection = selectionFrom(path)
      if (
        !selection?.rangeCount ||
        selection.isCollapsed ||
        !document.hasFocus() ||
        document.visibilityState !== 'visible'
      )
        return
      try {
        const s = await request('settings', null)
        if (!s || key !== pending || href !== location.href || !document.hasFocus()) return
        if (!manual && (s.trigger === 'keyboard' || (s.trigger === 'modifier' && !modified))) return
        const input = snapshot(selectionFrom(path), manual)
        if (!input || !bounds(input.range)) return
        const { range, excerpt, code } = input
        const locale = language(s)
        const cues = rank(excerpt.text, s, locale, code)
        const surface: Surface = new Surface(
          excerpt,
          cues,
          s,
          locale,
          () => bounds(range),
          (action) => perform(surface, action),
          () => {
            if (ui === surface) ui = null
          },
        )
        ui = surface
        surface.show(manual)
      } catch {
        // An update can invalidate the isolated world while the selection is pending.
        dismiss()
        if (!chrome.runtime?.id) lifetime.abort()
      }
    }
    timer = window.setTimeout(
      () => {
        void check()
      },
      manual ? 0 : 80,
    )
  }
  document.addEventListener(
    'pointerdown',
    (event) => {
      gesture = null
      if (!event.isTrusted || ui?.contains(event.target)) return
      dismiss()
      if (
        !event.isPrimary ||
        event.pointerType === 'touch' ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.composedPath().some(editable)
      )
        return
      gesture = event
    },
    options,
  )
  document.addEventListener(
    'pointerup',
    (event) => {
      const start = gesture
      gesture = null
      if (
        !start ||
        !event.isTrusted ||
        event.pointerId !== start.pointerId ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        ui?.contains(event.target)
      )
        return
      const path = event.composedPath()
      if (path.some(editable)) return
      const moved = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY)
      // A second click can select a word without pointer movement. A stationary
      // single click on a pre-existing selection must not reopen the toolbar.
      if (
        moved < 3 &&
        !start.shiftKey &&
        document.getSelection()?.isCollapsed &&
        !path.some((n) => n instanceof ShadowRoot)
      )
        return
      activate(false, event.altKey || start.altKey, path)
    },
    options,
  )
  document.addEventListener(
    'pointercancel',
    () => {
      gesture = null
    },
    options,
  )
  document.addEventListener(
    'dragstart',
    () => {
      gesture = null
      dismiss()
    },
    options,
  )
  document.addEventListener(
    'keydown',
    (event) => {
      if (!event.isTrusted || ui?.contains(event.target) || event.isComposing) return
      if (event.key === 'Escape') {
        if (ui) ui.back()
        else dismiss()
        return
      }
      if (
        event.key === 'Shift' ||
        event.key === 'Alt' ||
        event.key === 'Meta' ||
        event.key === 'Control'
      )
        return
      if (event.key === 'Tab' && ui?.inFocus) return
      dismiss()
    },
    options,
  )
  document.addEventListener(
    'keyup',
    (event) => {
      if (
        !event.isTrusted ||
        event.isComposing ||
        ui?.contains(event.target) ||
        editable(event.target)
      )
        return
      if (
        event.shiftKey &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)
      )
        activate(false, event.altKey)
    },
    options,
  )
  document.addEventListener(
    'selectionchange',
    () => {
      if (!ui || ui.inFocus || ui.active || gesture) return
      const sel = selectionFrom()
      if (sel?.isCollapsed || sel?.toString().trim() !== ui.excerpt.text) dismiss()
    },
    options,
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) dismiss()
    },
    options,
  )
  window.addEventListener('pagehide', dismiss, options)
  window.addEventListener('popstate', dismiss, options)
  window.addEventListener('hashchange', dismiss, options)
  window.addEventListener('beforeprint', dismiss, options)
  if ('navigation' in window)
    (window.navigation as EventTarget).addEventListener('navigate', dismiss, options)
  chrome.runtime.onMessage.addListener((message, sender, send) => {
    if (sender.id !== chrome.runtime.id) return
    if (message?.cue === 'site') {
      send(location.hostname)
      return
    }
    if (message?.cue === 'show' && document.hasFocus()) {
      if (ui) ui.focusBar()
      else activate(true)
    }
    if (message?.cue === 'dismiss') dismiss()
  })
}
