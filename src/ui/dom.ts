import type { IconNode } from 'lucide'
import type { Locale, Action, Theme } from '../core/settings.ts'
import type { Format } from '../core/text.ts'
import {
  Languages,
  BookOpenText,
  Volume2,
  BookA,
  AlignLeft,
  Search,
  FileSearch,
  Copy,
  RemoveFormatting,
  Bookmark,
  Share,
  ArrowRightLeft,
  ArrowUpRight,
  Ellipsis,
  Link,
  Quote,
  FileText,
} from 'lucide'

export type Child = Node | string | null | false | undefined
export function append<T extends Node>(target: T, ...children: Child[]): T {
  for (const item of children)
    if (item) target.appendChild(typeof item === 'string' ? document.createTextNode(item) : item)
  return target
}
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', ...items: Child[]) {
  const e = document.createElement(tag)
  if (css) e.className = css
  return append(e, ...items)
}
export function icon(parts: IconNode) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'icon')
  for (const [name, attrs] of parts) {
    const child = document.createElementNS(ns, name)
    for (const [key, value] of Object.entries(attrs)) child.setAttribute(key, String(value))
    svg.append(child)
  }
  return svg
}
export function button(
  name: string,
  fn: (e: MouseEvent) => void,
  glyph?: IconNode,
  css = '',
  iconOnly = false,
) {
  const b = el('button', css, glyph && icon(glyph), !iconOnly && el('span', '', name))
  b.type = 'button'
  if (iconOnly) {
    b.title = name
    b.setAttribute('aria-label', name)
  }
  b.addEventListener('click', (e) => {
    if (e.isTrusted) fn(e)
  })
  return b
}
export function link(name: string, url: string, css = '', glyph?: IconNode) {
  const a = el('a', css, glyph && icon(glyph), name)
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.referrerPolicy = 'no-referrer'
  a.href = url
  return a
}
export function option(value: string, label: string) {
  const o = el('option', '', label)
  o.value = value
  return o
}
export function select(
  label: string,
  options: HTMLOptionElement[],
  current: string,
  change: (value: string) => void,
) {
  const element = el('select', '', ...options)
  element.setAttribute('aria-label', label)
  element.value = current
  element.addEventListener('change', () => change(element.value))
  return element
}
export function setTheme(node: HTMLElement, theme: Theme, locale: Locale) {
  node.lang = locale
  node.dataset.theme = theme
  node.dir = 'ltr'
}
export type Label = (en: string, zh: string) => string
export const local =
  (locale: Locale): Label =>
  (en, zh) =>
    locale === 'zh-CN' ? zh : en
export function langName(target: string, locale: Locale) {
  if (target === 'auto' || target === 'und') return local(locale)('Auto', '自动')
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(target) ?? target
  } catch {
    return target
  }
}
type Descriptor = [IconNode, string, string]
export const tools: Record<Action | 'more', Descriptor> = {
  translate: [Languages, 'Translate', '翻译'],
  define: [BookOpenText, 'Define', '查词'],
  speak: [Volume2, 'Listen', '发音'],
  explain: [BookA, 'Explain', '解释'],
  summarize: [AlignLeft, 'Summarize', '总结'],
  search: [Search, 'Search', '搜索'],
  sources: [FileSearch, 'Sources', '找原文'],
  copy: [Copy, 'Copy', '复制'],
  clean: [RemoveFormatting, 'Clean up', '清理'],
  save: [Bookmark, 'Save', '暂存'],
  share: [Share, 'Card', '制卡'],
  convert: [ArrowRightLeft, 'Convert', '换算'],
  open: [ArrowUpRight, 'Open', '打开'],
  more: [Ellipsis, 'More actions', '更多操作'],
}
export const formatLabels: Record<Format, Descriptor> = {
  plain: [AlignLeft, 'Plain text', '纯文本'],
  clean: [RemoveFormatting, 'Cleaned text', '智能清理'],
  source: [FileText, 'Text with source', '带出处'],
  markdown: [Quote, 'Markdown quote', 'Markdown 引用'],
  link: [Link, 'Markdown link', 'Markdown 链接'],
}
