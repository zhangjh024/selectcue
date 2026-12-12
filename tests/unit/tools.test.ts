import { changeTool, ToolbarLimit } from '../../src/core/tools.ts'
import { parseSettings } from '../../src/core/settings.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

test('late toolbar writes affect only one tool and preserve the latest order', () => {
  const a = parseSettings({ pinned: ['copy'] })
  const b = { ...a, ...changeTool(a, 'save', 'hide') }
  const c = { ...b, ...changeTool(b, 'share', 'pin') }
  assert.deepEqual(c.pinned, ['copy', 'share'])
  assert.deepEqual(c.hidden, ['save'])
  assert.throws(() => changeTool(c, 'search', 'pin'), ToolbarLimit)
  const d = { ...c, ...changeTool(c, 'share', 'up') }
  assert.deepEqual(d.pinned, ['share', 'copy'])
  assert.deepEqual(changeTool(d, 'share', 'up'), {})
  const e = { ...d, ...changeTool(d, 'clean', 'hide') }
  assert.throws(() => changeTool(e, 'copy', 'hide'), ToolbarLimit)
})
