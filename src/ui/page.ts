import { Check, X } from 'lucide'
import { LockedRecord } from '../core/vault.ts'
import { selectAll, writeText } from './clipboard.ts'
import { button, el, icon, setTheme, local, type Label } from './dom.ts'
import { language, type Settings } from '../core/settings.ts'
export const app = document.querySelector<HTMLElement>('#app')!
const snack = el('div', 'snack')
snack.setAttribute('role', 'status')
snack.setAttribute('aria-live', 'polite')
document.body.append(snack)
let timer = 0
export function notice(
  text: string,
  action?: HTMLButtonElement,
  error = false,
  restoreFocus?: () => void,
) {
  clearTimeout(timer)
  snack.replaceChildren()
  if (!error) snack.append(icon(Check))
  snack.append(el('span', '', text))
  if (action) snack.append(action)
  timer = window.setTimeout(
    () => {
      const focused = action === document.activeElement
      snack.replaceChildren()
      if (focused) restoreFocus?.()
    },
    action ? 6500 : 2450,
  )
}
export function brand() {
  const logo = el('img')
  logo.src = 'icons/icon-48.png'
  logo.alt = ''
  return el('div', 'brand', logo, 'SelectCue')
}
// Resolve auto explicitly so system appearance also works before Chrome 123.
const colorScheme = matchMedia('(prefers-color-scheme: dark)')
let appearance: Settings['theme'] = 'auto'
function appliedTheme() {
  return appearance === 'auto' ? (colorScheme.matches ? 'dark' : 'light') : appearance
}
function syncAppearance() {
  document.documentElement.dataset.theme = appliedTheme()
}
colorScheme.addEventListener('change', syncAppearance)
syncAppearance()
export function view(s: Settings) {
  const locale = language(s)
  appearance = s.theme
  setTheme(document.documentElement, appliedTheme(), locale)
  return local(locale)
}
export function toggle(label: string, checked: boolean, change: (value: boolean) => void) {
  const input = el('input', 'switch')
  input.type = 'checkbox'
  input.checked = checked
  input.setAttribute('role', 'switch')
  input.addEventListener('change', () => change(input.checked))
  return el('label', 'switchlabel', el('span', '', label), input)
}
export function segmented<T extends string>(
  label: string,
  items: readonly (readonly [T, string])[],
  current: T,
  choose: (v: T) => void,
) {
  const tabs = el('div', 'tabs')
  tabs.setAttribute('role', 'group')
  tabs.setAttribute('aria-label', label)
  for (const [key, name] of items) {
    const b = button(name, () => {
      for (const other of tabs.querySelectorAll('button'))
        other.setAttribute('aria-pressed', String(other === b))
      choose(key)
    })
    b.setAttribute('aria-pressed', String(key === current))
    b.dataset.value = key
    tabs.append(b)
  }
  return tabs
}
export function triggers(t: Label) {
  return [
    ['auto', t('Automatic', '自动')],
    ['modifier', t('Hold Alt', '按住 Alt')],
    ['keyboard', t('Shortcut', '仅快捷键')],
  ] as const
}
export function dialog(title: string, t: Label, ...children: Node[]) {
  const d = el('dialog')
  const heading = el('h2', '', title)
  heading.id = 'dialog-' + crypto.randomUUID()
  d.setAttribute('aria-labelledby', heading.id)
  d.append(
    el(
      'div',
      'row',
      heading,
      button(t('Close', '关闭'), () => d.close(), X, 'square quiet', true),
    ),
    ...children,
  )
  d.addEventListener('close', () => d.remove(), { once: true })
  document.body.append(d)
  d.showModal()
  return d
}
export async function copy(t: Label, text: string) {
  if (await writeText(text)) {
    notice(t('Copied', '已复制'))
    return
  }
  const ta = el('textarea')
  ta.setAttribute('aria-label', t('Text to copy', '待复制文本'))
  ta.readOnly = true
  ta.value = text
  dialog(
    t('Copy manually', '手动复制'),
    t,
    el(
      'p',
      '',
      t('Clipboard unavailable. Press Ctrl+C or ⌘C.', '无法写入剪贴板，请按 Ctrl+C 或 ⌘C。'),
    ),
    ta,
  )
  selectAll(ta)
}
export function fatal(error?: unknown) {
  const t = local(language({ locale: 'auto' } as Settings))
  app.replaceChildren(
    el(
      'p',
      '',
      error instanceof LockedRecord
        ? t(
            'Could not unlock local data. It has been left untouched. Restart Chrome with the same profile before trying again.',
            '无法解锁本地数据，原有记录已保留。请使用同一个 Chrome 个人资料重启浏览器后再试。',
          )
        : t(
            'Could not load SelectCue. Reload this page to try again.',
            '无法加载 SelectCue，请刷新后重试。',
          ),
    ),
  )
}
