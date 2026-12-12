import assert from 'node:assert/strict'
import { selectText, surface, waitFor } from './harness.mjs'

export async function run({ page, configure, command, inactive, uiText, log }) {
  await configure({ trigger: 'keyboard' })
  const p = await page('/')
  const press = (key) => p.keyboard.press(key)
  await selectText(p, '#words', 'attention residue')
  await command()
  const ui = await surface(p)
  const focused = async (label) =>
    waitFor(
      () => ui.inspect(),
      (r) => r.focusLabel === label,
      1400,
    )
  assert.equal((await ui.inspect()).active, 'translate')
  await press('Enter')
  await uiText(ui, '.panel', /注意力残留/)
  await press('ArrowDown')
  await focused('Source language')
  await press('Tab')
  await focused('Target language')
  // A redraw must leave the next keystroke inside the same picker. The list
  // order must also stay fixed so the arrow keys can reach the entire list.
  for (const [key, value] of [
    ['e', 'en'],
    ['j', 'ja'],
    ['s', 'es'],
  ]) {
    await press(key)
    await waitFor(
      () => ui.inspect('.langs select:last-child'),
      (el) => el?.value === value,
      2200,
    )
    const frame = await ui.inspect()
    assert.equal(frame.focusLabel, 'Target language', 'picker lost focus after ' + key)
  }
  await uiText(ui, '.panel', /residuo de atención/)
  await press('Tab')
  assert.equal((await ui.inspect()).focus, 'BUTTON')
  await press('Enter')
  await uiText(ui, '.query-text', /residuo de atención/)
  await focused('Query source')
  await press('Escape')
  assert.equal((await ui.inspect()).active, 'translate')
  await press('End')
  await press('Enter')
  await press('ArrowDown')
  for (let i = 0; i < 10 && (await ui.inspect()).extra !== 'explain'; i++) await press('Tab')
  assert.equal((await ui.inspect()).extra, 'explain')
  await press('Enter')
  await waitFor(
    () => ui.inspect('.grid'),
    (box) => !box,
  )
  assert.ok((await ui.inspect()).focus, 'More lost focus when the action replaced its button')
  await press('Escape')
  await press('Escape')
  await inactive(p)
  await ui.detach()
  await p.close()
  log('Keyboard navigation through language changes, translated search, More and repeated Escape')
}
