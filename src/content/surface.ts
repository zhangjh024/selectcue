import { Check, ChevronDown, Copy, X } from 'lucide'
import { icon, button, el, local, setTheme, tools, type Label, type Child } from '../ui/dom.ts'
import { selectAll, writeText } from '../ui/clipboard.ts'
import type { Settings, Action, Locale } from '../core/settings.ts'
import type { Excerpt } from '../core/text.ts'
import type { Cues } from '../core/rank.ts'
import { intersect, position, type Bounds } from '../core/position.ts'
import css from './toolbar.inline.css'
import { request } from '../core/bridge.ts'

type Route = Action | 'more' | 'formats' | 'manual'

function parent(node: Node): Node | null {
  if (node instanceof ShadowRoot) return node.host
  if (node instanceof Element || node instanceof Text) return node.assignedSlot ?? node.parentNode
  return node.parentNode
}

function pageZoom(mount: Element) {
  if (mount.currentCSSZoom) return mount.currentCSSZoom
  // Early Chrome versions lack currentCSSZoom. A dialog can sit inside
  // several zoomed containers, while the usual mount is just the root.
  let scale = 1
  for (let n: Node | null = mount; n; n = parent(n)) {
    if (n instanceof Element) scale *= Number(getComputedStyle(n).zoom) || 1
  }
  return scale
}

export class Surface {
  readonly host = el('div')
  readonly root = this.host.attachShadow({ mode: 'closed' })
  readonly body = el('div', 'surface')
  readonly bar = el('div', 'bar')
  readonly panel = el('div', 'panel')
  readonly status = el('div', 'toast')
  readonly tr: Label
  readonly lifetime = new AbortController()
  private task = new AbortController()
  private route: Route | null = null
  private focused = 0
  private restorePicker: string | null = null
  private timer = 0
  private frame = 0
  private keyboard = false
  private originalFocus = document.activeElement
  private observer = new ResizeObserver(() => this.schedule())
  private changes = new MutationObserver(() => this.schedule())
  private clips: { element: Element; x: boolean; y: boolean }[] = []
  private readonly href = location.href
  translation = ''
  sourceLanguage: string
  manualSource = ''
  targetLanguage: string
  saving = false
  saved = false
  constructor(
    readonly excerpt: Excerpt,
    readonly cues: Cues,
    readonly settings: Settings,
    readonly locale: Locale,
    private readonly anchor: () => Bounds | null,
    readonly dispatch: (key: Route) => void,
    private readonly done: () => void,
  ) {
    this.tr = local(locale)
    this.sourceLanguage = cues.sourceLanguage
    this.targetLanguage = settings.target
    const name = this.tr('Selection actions', '划词操作')
    this.bar.setAttribute('role', 'toolbar')
    this.bar.setAttribute('aria-label', name)
    this.bar.setAttribute('focusgroup', 'toolbar inline wrap')
    this.panel.setAttribute('role', 'group')
    this.panel.setAttribute('aria-label', this.tr('Action details', '操作详情'))
    this.panel.id = 'cue-panel'
    this.panel.tabIndex = -1
    this.panel.hidden = true
    this.status.setAttribute('role', 'status')
    this.status.setAttribute('aria-live', 'polite')
    this.body.append(this.bar, this.panel, this.status)
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    this.root.adoptedStyleSheets = [sheet]
    this.root.append(this.body)
    this.host.setAttribute('data-selectcue', '')
    this.host.setAttribute('translate', 'no')
    this.host.popover = 'manual'
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const render = () =>
      setTheme(
        this.body,
        settings.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : settings.theme,
        locale,
      )
    render()
    dark.addEventListener('change', render, { signal: this.lifetime.signal })
    for (const action of [...cues.first, 'more'] as const) {
      const [glyph, en, zh] = tools[action],
        label = this.tr(en, zh)
      const b = button(
        label,
        () => this.click(action),
        glyph,
        action === 'more' ? 'iconOnly' : '',
        action === 'more',
      )
      b.title = action === 'open' && cues.href ? cues.href : label
      b.setAttribute('aria-label', label)
      b.dataset.cue = action
      this.bar.append(b)
      if (action === 'copy') {
        const formats = button(
          this.tr('Copy formats', '复制格式'),
          () => this.click('formats'),
          ChevronDown,
          'iconOnly',
          true,
        )
        formats.dataset.cue = 'formats'
        this.bar.append(formats)
      }
    }
    this.updateButtons()
    this.body.addEventListener('mousedown', (e) => {
      e.stopPropagation()
      if ((e.target as Element).closest('button,a')) e.preventDefault()
    })
    this.body.addEventListener('keydown', (e) => this.onKey(e))
    // Keep a toolbar press from dismissing a page's click-outside drawer.
    // Only stop bubbling inside our own surface. Page capture still runs.
    for (const type of ['keyup', 'pointerdown', 'pointerup', 'mouseup', 'click'])
      this.body.addEventListener(type, (e) => e.stopPropagation())
    this.bar.addEventListener('focusin', (e) => {
      const i = this.buttons.indexOf(e.target as HTMLButtonElement)
      if (i !== -1) {
        this.focused = i
        this.updateButtons()
      }
    })
  }
  get buttons() {
    return Array.from(this.bar.querySelectorAll('button'))
  }
  get signal() {
    return this.task.signal
  }
  get active() {
    return this.route
  }
  get alive() {
    return !this.lifetime.signal.aborted
  }
  get inFocus() {
    return this.root.activeElement !== null
  }
  contains(event: Event) {
    return event.target === this.host || event.composedPath().includes(this.host)
  }
  show(keyboard: boolean, dialog?: HTMLDialogElement, source?: Node) {
    this.keyboard = keyboard
    // A modal dialog makes nodes outside it inert, including top-layer popovers.
    // Mount within the active dialog so clicks can't fall through to page controls.
    const mount = dialog ?? document.documentElement
    mount.append(this.host)
    dialog?.addEventListener('close', () => this.close(), { signal: this.lifetime.signal })
    try {
      this.host.showPopover()
    } catch {
      this.host.removeAttribute('popover')
    }
    const opt = { signal: this.lifetime.signal, passive: true }
    const relay = () => this.schedule()
    this.observer.observe(this.body)
    this.observer.observe(document.documentElement)
    if (document.body) this.observer.observe(document.body)
    // Virtual lists can replace the selected node without a selectionchange
    // or resize. Watch just its ancestor chain, never a page-wide subtree.
    const watch = { childList: true, attributeFilter: ['class', 'style', 'hidden'] }
    let fixed = false
    for (let n: Node | null = source ?? null; n; n = parent(n)) {
      if (n instanceof Text) this.changes.observe(n, { characterData: true })
      else if (n instanceof Element || n instanceof ShadowRoot) this.changes.observe(n, watch)
      // Document listeners cannot see scroll events inside shadow trees.
      if (n instanceof ShadowRoot) n.addEventListener('scroll', relay, { ...opt, capture: true })
      if (fixed || !(n instanceof Element) || n === document.body || n === document.documentElement)
        continue
      const style = getComputedStyle(n)
      const x = style.overflowX !== 'visible',
        y = style.overflowY !== 'visible'
      if ((x || y) && style.display !== 'contents' && style.display !== 'inline') {
        this.clips.push({ element: n, x, y })
        this.observer.observe(n)
      }
      if (n === dialog || style.position === 'fixed') fixed = true
    }
    document.addEventListener('scroll', relay, { ...opt, capture: true })
    window.addEventListener('resize', relay, opt)
    window.visualViewport?.addEventListener('resize', relay, opt)
    window.visualViewport?.addEventListener('scroll', relay, opt)
    this.updatePosition()
    if (keyboard) this.focusBar()
  }
  private click(key: Route) {
    if (this.route === key) {
      this.collapse()
      return
    }
    this.dispatch(key)
  }
  private onKey(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      this.back()
      return
    }
    const i = this.buttons.indexOf(e.target as HTMLButtonElement)
    if (i < 0) return
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (delta || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      this.focused =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? this.buttons.length - 1
            : (i + delta + this.buttons.length) % this.buttons.length
      this.focusBar()
    }
    if (e.key === 'ArrowDown' && !this.panel.hidden) {
      e.preventDefault()
      this.firstControl()?.focus({ preventScroll: true })
    }
  }
  private firstControl() {
    return (
      Array.from(
        this.panel.querySelectorAll<HTMLElement>('button:not(.close),a,select,input,textarea'),
      ).find((el) => !el.matches(':disabled') && el.getClientRects().length) ??
      this.panel.querySelector<HTMLElement>('.close')
    )
  }
  private updateButtons() {
    this.buttons.forEach((b, i) => {
      const act = b.dataset.cue
      b.tabIndex = i === this.focused ? 0 : -1
      const on = act === this.route || (act === 'copy' && this.route === 'formats')
      b.classList.toggle('active', on)
      if (!['copy', 'open', 'save', 'share', 'speak', 'clean'].includes(act!)) {
        b.setAttribute('aria-controls', 'cue-panel')
        b.setAttribute('aria-expanded', String(on))
      }
    })
  }
  focusBar() {
    this.updateButtons()
    const target = this.bar.hidden
      ? this.panel.querySelector<HTMLElement>('.close')
      : this.buttons[this.focused]
    target?.focus({ preventScroll: true })
  }
  schedule() {
    if (this.frame || !this.alive) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.updatePosition()
    })
  }
  updatePosition() {
    if (!this.alive) return
    let bounds = this.anchor()
    for (const { element, x, y } of this.clips) {
      if (!bounds) break
      bounds = intersect(bounds, element.getBoundingClientRect(), x, y)
    }
    const vv = window.visualViewport
    const left = vv?.offsetLeft ?? 0,
      top = vv?.offsetTop ?? 0
    const width = vv?.width ?? innerWidth,
      height = vv?.height ?? innerHeight
    if (
      !this.host.isConnected ||
      !bounds ||
      this.href !== location.href ||
      bounds.bottom < top ||
      bounds.top > top + height ||
      bounds.left > left + width ||
      bounds.right < left ||
      width < 184 ||
      height < 60
    ) {
      this.close()
      return
    }
    // Client rects already include ancestor CSS zoom. Undo it only for the
    // toolbar host, keeping browser zoom and the visual viewport independent.
    const scale = pageZoom(this.host.parentElement ?? document.documentElement)
    this.host.style.setProperty('--cue-zoom', String(1 / scale), 'important')
    this.bar.classList.toggle('narrow', width < 450)
    this.body.classList.toggle('tight', width <= 320)
    this.body.style.setProperty('--cue-width', width - 16 + 'px')
    // A short iframe may have room for just one row. Show the scrollable
    // details in place of the toolbar, with Close returning to its actions.
    const short = height < 145
    const replaceBar = short && !this.panel.hidden
    const moveFocus = replaceBar && this.bar.contains(this.root.activeElement)
    this.body.classList.toggle('short', short)
    this.bar.hidden = replaceBar
    const barHeight = this.bar.offsetHeight
    const gap = replaceBar ? 0 : 7
    const limit = short ? height - 16 : Math.min(480, height * 0.7)
    // Measure natural height so a scroll near either edge does not oscillate.
    const panelHeight = this.panel.hidden ? 0 : Math.min(this.panel.scrollHeight + 2, limit) + gap
    const toastHeight = !short && this.status.childElementCount ? this.status.offsetHeight + 7 : 0
    const pos = position(
      bounds,
      { left, top, right: left + width, bottom: top + height },
      this.body.offsetWidth,
      barHeight + panelHeight + toastHeight,
      barHeight,
    )
    this.body.classList.toggle('up', pos.flip)
    this.panel.style.maxHeight =
      Math.max(40, Math.min(limit, pos.maxHeight - barHeight - toastHeight - gap)) + 'px'
    this.host.style.setProperty('--cue-x', Math.round(pos.left) + 'px', 'important')
    this.host.style.setProperty('--cue-y', Math.round(pos.top) + 'px', 'important')
    if (moveFocus) this.focusBar()
  }
  start(route: Route | null) {
    this.task.abort()
    this.task = new AbortController()
    this.route = route
    this.status.replaceChildren()
    clearTimeout(this.timer)
    this.updateButtons()
    return this.task.signal
  }
  waiting(...items: Child[]) {
    this.render(true, items)
  }
  draw(...items: Child[]) {
    this.render(false, items)
  }
  private render(loading: boolean, items: Child[]) {
    if (!this.alive) return
    const previous = this.root.activeElement
    const restore = previous && this.panel.contains(previous)
    if (previous !== this.panel)
      this.restorePicker = previous instanceof HTMLSelectElement ? previous.ariaLabel : null
    this.panel.setAttribute('aria-busy', String(loading))
    this.panel.replaceChildren()
    this.panel.hidden = false
    this.panel.scrollTop = 0
    for (const item of items) if (item) this.panel.append(item)
    this.updatePosition()
    // Keep keyboard users inside the panel across async swaps. Never move
    // focus into it when the reader is still on the page or the action bar.
    if (!restore || !this.alive) return
    const picker =
      this.restorePicker &&
      Array.from(this.panel.querySelectorAll('select')).find(
        (el) => el.ariaLabel === this.restorePicker,
      )
    const next = loading ? this.panel : picker || this.firstControl() || this.panel
    next.focus({ preventScroll: true })
    if (!loading) next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }
  header(label: string | Node) {
    return el(
      'div',
      'header',
      el('span', '', label),
      button(this.tr('Close', '关闭'), () => this.collapse(), X, 'close', true),
    )
  }
  footer(...items: Child[]) {
    return el('div', 'footer', ...items)
  }
  note(t: string, error = false) {
    return el('p', error ? 'note error' : 'note', t)
  }
  back() {
    if (this.panel.hidden) this.close()
    else this.collapse()
  }
  collapse() {
    const restore = this.panel.contains(this.root.activeElement)
    this.start(null)
    this.panel.hidden = true
    this.panel.replaceChildren()
    this.updatePosition()
    if (restore) this.focusBar()
  }
  close() {
    if (!this.alive) return
    const restore =
      (this.inFocus || (this.keyboard && document.activeElement === this.host)) &&
      this.originalFocus
    this.lifetime.abort()
    this.task.abort()
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.changes.disconnect()
    this.host.remove()
    if (restore instanceof HTMLElement && restore.isConnected && restore !== document.body)
      restore.focus({ preventScroll: true })
    this.done()
  }
  notice(name: string, items: Node[] = [], success = true) {
    if (!this.alive) return
    clearTimeout(this.timer)
    this.status.replaceChildren()
    if (success) this.status.append(icon(Check))
    this.status.append(el('span', '', name), ...items)
    this.updatePosition()
    this.timer = window.setTimeout(
      () => {
        this.status.replaceChildren()
        this.schedule()
      },
      items.length ? 5400 : 2400,
    )
  }
  fail() {
    this.notice(this.tr('Action unavailable. Try again.', '操作暂时不可用，请重试。'), [], false)
  }
  async copy(value: string) {
    const signal = this.signal
    const ok = await writeText(value)
    if (signal.aborted || !this.alive) return
    if (ok) {
      this.notice(this.tr('Copied', '已复制'))
      return
    }
    this.start('manual')
    const t = el('textarea')
    t.readOnly = true
    t.value = value
    t.setAttribute('aria-label', this.tr('Text to copy', '待复制文本'))
    this.draw(
      this.header(this.tr('Copy manually', '手动复制')),
      t,
      this.note(
        this.tr(
          'Clipboard access was blocked. Press Ctrl+C or ⌘C.',
          '剪贴板访问受限，请按 Ctrl+C 或 ⌘C。',
        ),
      ),
    )
    selectAll(t)
  }
  copyButton(value: string, compact = false) {
    return button(
      this.tr('Copy', '复制'),
      () => void this.copy(value),
      Copy,
      compact ? 'small quiet' : 'quiet',
      compact,
    )
  }
  async openPanel() {
    try {
      await request('panel', null)
      this.close()
    } catch {
      this.fail()
    }
  }
}
