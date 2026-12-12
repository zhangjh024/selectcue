import { guideURL, isPractice } from '../core/consent.ts'
import { looksPrivate, rank } from '../core/rank.ts'
import { MAX_TEXT, sourceTitle, sourceURL } from '../core/text.ts'
import { language } from '../core/settings.ts'
import { request } from '../core/bridge.ts'
import { Surface } from './surface.ts'
import { perform } from './actions.ts'

const excluded =
  'input,textarea,select,option,button,[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[contenteditable]:not([contenteditable="false"]),[data-selectcue-ignore],.monaco-editor,.cm-editor,.CodeMirror,.ProseMirror'
function onExcludedPath(node: EventTarget) {
  // composedPath already includes every ancestor, including the shadow host.
  return node instanceof Element && node.matches(excluded)
}
function editable(node: EventTarget | null): boolean {
  let el = node instanceof Element ? node : node instanceof Node ? node.parentElement : null
  while (el) {
    if ((el instanceof HTMLElement && el.isContentEditable) || el.closest(excluded)) return true
    const root = el.getRootNode()
    el = root instanceof ShadowRoot ? root.host : null
  }
  return false
}
function modalAncestor(node: Node) {
  let el = node instanceof Element ? node : node.parentElement
  while (el) {
    const dialog = el.closest('dialog:modal')
    if (dialog instanceof HTMLDialogElement) return dialog
    const root = el.getRootNode()
    el = root instanceof ShadowRoot ? root.host : null
  }
}
function isCode(node: Node) {
  const e = node instanceof Element ? node : node.parentElement
  return !!e?.closest('code,pre,kbd,samp')
}
function isFocusOwner() {
  return document.hasFocus() && !document.activeElement?.matches('iframe,frame,object,embed')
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
// Check the entire selected range, including an editable or excluded subtree
// between two otherwise ordinary endpoints. Bound work on very large ranges.
function crossesEditor(range: Range) {
  if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) return false
  let node: Node | null = range.startContainer
  if (node.nodeType === Node.ELEMENT_NODE && node.childNodes[range.startOffset])
    node = node.childNodes[range.startOffset]
  const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_ALL)
  walker.currentNode = node
  let seen = 0
  while (node) {
    if (++seen > 3200) return true
    if (!range.intersectsNode(node)) break
    if (onExcludedPath(node)) return true
    if (node === range.endContainer && node.nodeType === Node.TEXT_NODE) break
    node = walker.nextNode()
  }
  return false
}
function endpoints(s: Selection | null) {
  return s && !s.isCollapsed ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null
}
function snapshot(sel: Selection | null, manual: boolean, locale: ReturnType<typeof language>) {
  if (!sel || !sel.rangeCount || sel.isCollapsed || !sel.anchorNode || !sel.focusNode) return null
  const demo = isPractice(location.href)
  const practiceButton =
    demo && manual && document.activeElement?.matches('.samples button[data-practice]')
  if (
    editable(sel.anchorNode) ||
    editable(sel.focusNode) ||
    (!practiceButton && editable(document.activeElement))
  )
    return null
  const r = sel.getRangeAt(0)
  if (r.collapsed || !r.startContainer.isConnected || !r.endContainer.isConnected) return null
  if (crossesEditor(r)) return null
  // Avoid materializing a giant page selection if its endpoints span the root.
  if (!manual && r.commonAncestorContainer === document.body && sel.anchorNode === document.body)
    return null
  const text = sel.toString().trim()
  if (!text || text.length > MAX_TEXT) return null
  if (!manual && looksPrivate(text)) return null
  if (demo && !document.querySelector('.samples')?.contains(r.commonAncestorContainer)) return null
  const url = demo ? guideURL(locale) : sourceURL(location.href)
  if (!url) return null
  const range = r.cloneRange()
  const excerpt = {
    text,
    title: demo
      ? locale === 'zh-CN'
        ? 'SelectCue · 试着划选'
        : 'SelectCue · Try it'
      : sourceTitle(document.title),
    url,
  }
  const code = isCode(sel.anchorNode) && isCode(sel.focusNode)
  return { range, excerpt, code, dialog: modalAncestor(sel.anchorNode) }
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
  let recentRoot: WeakRef<ShadowRoot> | undefined
  let previous: ReturnType<typeof endpoints> = null
  let pending = 0,
    timer = 0
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal, capture: true }
  function dismiss() {
    clearTimeout(timer)
    pending++
    ui?.close()
  }
  function activate(
    manual: boolean,
    modified = false,
    path?: EventTarget[],
    example?: 'translate' | 'convert' | 'sources',
  ) {
    dismiss()
    const last = recentRoot?.deref()
    if (!path && last?.isConnected) path = [last]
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
        !isFocusOwner() ||
        document.visibilityState !== 'visible'
      )
        return
      try {
        const s = await request('settings', null)
        if (!s || key !== pending || href !== location.href || !isFocusOwner()) return
        if (!manual && (s.trigger === 'keyboard' || (s.trigger === 'modifier' && !modified))) return
        const locale = language(s)
        const input = snapshot(selectionFrom(path), manual, locale)
        if (!input || !bounds(input.range)) return
        const { range, excerpt, code, dialog } = input
        const root = range.startContainer.getRootNode()
        recentRoot = root instanceof ShadowRoot ? new WeakRef(root) : undefined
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
        surface.show(manual, dialog, range.commonAncestorContainer)
        if (example) perform(surface, example)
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
  // The packaged practice page has its own keyboard-accessible examples.
  // There is no corresponding event or selector on websites.
  if (isPractice(location.href))
    document.addEventListener(
      'click',
      (event) => {
        if (!event.isTrusted || !(event.target instanceof Element)) return
        const b = event.target.closest<HTMLButtonElement>('.samples button[data-practice]')
        const action = b?.dataset.practice
        const sample = b?.parentElement?.querySelector('.example')
        if (
          !b ||
          !sample ||
          (action !== 'translate' && action !== 'convert' && action !== 'sources')
        )
          return
        b.focus({ preventScroll: true })
        const selection = document.getSelection()
        if (!selection) return
        selection.selectAllChildren(sample)
        activate(true, false, undefined, action)
      },
      options,
    )
  document.addEventListener(
    'pointerdown',
    (event) => {
      gesture = null
      if (!event.isTrusted || ui?.contains(event)) return
      dismiss()
      if (
        !event.isPrimary ||
        event.pointerType === 'touch' ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey
      )
        return
      const path = event.composedPath()
      if (path.some(onExcludedPath)) return
      previous = endpoints(selectionFrom(path))
      gesture = event
    },
    options,
  )
  document.addEventListener(
    'pointerup',
    (event) => {
      const start = gesture,
        before = previous
      gesture = null
      previous = null
      if (
        !start ||
        !event.isTrusted ||
        event.pointerId !== start.pointerId ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        ui?.contains(event)
      )
        return
      const path = event.composedPath()
      if (path.some(onExcludedPath)) return
      const moved = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY)
      // A second click can select a word without pointer movement. A stationary
      // single click on a pre-existing selection must not reopen the toolbar.
      if (moved < 3 && !start.shiftKey) {
        const now = endpoints(selectionFrom(path))
        if (!now || before?.every((p, i) => p === now[i])) return
      }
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
      if (!event.isTrusted || ui?.contains(event) || event.isComposing) return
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
      if (!event.isTrusted || event.isComposing || ui?.contains(event) || editable(event.target))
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
      if (!ui || gesture) return
      // A page can replace the selected node while a result has focus. The
      // saved live range still tells us whether its anchor has disappeared.
      if (ui.inFocus) return ui.schedule()
      const root = recentRoot?.deref()
      const sel = selectionFrom(root?.isConnected ? [root] : undefined)
      if (sel?.anchorNode?.getRootNode() === ui.root || sel?.anchorNode === ui.host) return
      if (sel?.isCollapsed && ui.active) return ui.schedule()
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
  window.addEventListener(
    'blur',
    () => {
      if (window !== window.top || document.activeElement?.matches('iframe,frame')) dismiss()
      else if (ui)
        requestAnimationFrame(() => {
          if (document.activeElement?.matches('iframe,frame')) dismiss()
        })
    },
    { signal: lifetime.signal },
  )
  window.addEventListener('pagehide', dismiss, options)
  window.addEventListener('popstate', dismiss, options)
  window.addEventListener('hashchange', dismiss, options)
  window.addEventListener('beforeprint', dismiss, options)
  if ('navigation' in window)
    (window.navigation as EventTarget).addEventListener('navigate', dismiss, options)
  const receive: Parameters<typeof chrome.runtime.onMessage.addListener>[0] = (
    message,
    sender,
    send,
  ) => {
    if (sender.id !== chrome.runtime.id) return
    if (message?.cue === 'site') {
      send(location.hostname)
      return
    }
    if (message?.cue === 'show' && isFocusOwner()) {
      if (ui) ui.focusBar()
      else activate(true)
    }
    if (message?.cue === 'dismiss') dismiss()
  }
  chrome.runtime.onMessage.addListener(receive)
  return () => {
    dismiss()
    lifetime.abort()
    chrome.runtime.onMessage.removeListener(receive)
  }
}
