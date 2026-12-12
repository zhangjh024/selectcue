import { CueError } from './bridge.ts'
import { normalizeHost, type Settings } from './settings.ts'

export function checkedList(raw: string[]): string[] {
  const names = new Set<string>()
  for (const s of raw) {
    const rule = normalizeHost(s)
    if (!rule) throw Error('Invalid domain')
    names.add(rule)
    if (names.size > 500) throw new CueError('siteLimit')
  }
  return [...names]
}
export function toggleSite(s: Settings, host: string, enabled: boolean): Partial<Settings> {
  const name = normalizeHost(host)
  if (!name) throw Error('Invalid domain')
  const exclude = enabled ? s.exclude.filter((h) => h !== name) : checkedList([name, ...s.exclude])
  const include =
    s.siteMode === 'include' && enabled ? checkedList([name, ...s.include]) : s.include
  return { include, exclude }
}
/** Apply only the additions/removals the editor saw, inside the write lock. */
export function mergeRules(initial: string[], latest: string[], edited: string[]) {
  const removed = new Set(initial.filter((host) => !edited.includes(host)))
  const added = edited.filter((host) => !initial.includes(host))
  return checkedList([...latest.filter((host) => !removed.has(host)), ...added])
}
