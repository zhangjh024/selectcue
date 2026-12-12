import { type Action, type Settings } from './settings.ts'

// These actions apply even to a very long URL or address. Allow the user to
// hide any of them, while keeping two usable commands plus More for every input.
const universal: readonly Action[] = ['copy', 'clean', 'save', 'share']
export function enoughVisible(hidden: readonly Action[]) {
  return universal.filter((a) => !hidden.includes(a)).length >= 2
}

export type ToolChoice = 'pin' | 'hide' | 'auto' | 'up' | 'down'
export class ToolbarLimit extends Error {}
/** Apply one intent to the latest revision inside the settings lock. */
export function changeTool(latest: Settings, id: Action, choice: ToolChoice) {
  if (choice === 'up' || choice === 'down') {
    const i = latest.pinned.indexOf(id)
    if (latest.pinned.length !== 2 || i < 0 || i === (choice === 'up' ? 0 : 1)) return {}
    return { pinned: [...latest.pinned].reverse() }
  }
  const pinned = latest.pinned.filter((a) => a !== id)
  const hidden = latest.hidden.filter((a) => a !== id)
  if (choice === 'pin') {
    if (id === 'convert' || id === 'open' || pinned.length >= 2) throw new ToolbarLimit('pins')
    pinned.push(id)
  }
  if (choice === 'hide') {
    hidden.push(id)
    if (!enoughVisible(hidden)) throw new ToolbarLimit('visible')
  }
  return { pinned, hidden }
}
