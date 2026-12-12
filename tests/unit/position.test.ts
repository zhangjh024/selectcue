import assert from 'node:assert/strict'
import test from 'node:test'
import { intersect, position } from '../../src/core/position.ts'

test('nested clipping honors each axis and excludes text touching only an edge', () => {
  const text = { left: 20, right: 255, top: 80, bottom: 115 }
  const scrollport = { left: 80, right: 220, top: 90, bottom: 200 }
  assert.deepEqual(intersect(text, scrollport), { left: 80, right: 220, top: 90, bottom: 115 })
  assert.deepEqual(intersect(text, scrollport, true, false), { ...text, left: 80, right: 220 })
  assert.deepEqual(intersect(text, scrollport, false, true), { ...text, top: 90 })
  assert.equal(intersect(text, { ...scrollport, top: 115 }), null)
  assert.equal(intersect(text, { ...scrollport, right: 19 }), null)
})

test('a zoomed, panned viewport uses its own origin for both edges and vertical flipping', () => {
  const viewport = { left: 205, top: 140, right: 525, bottom: 410 }
  const anchor = { left: 400, top: 357, right: 513, bottom: 390 }
  const box = position(anchor, viewport, 304, 190, 44)
  assert.equal(box.flip, true)
  assert.equal(box.left, 213)
  assert.ok(box.top >= viewport.top + 8 && box.top + 190 < anchor.top)
  const large = position({ ...viewport }, viewport, 304, 420, 44)
  assert.ok(large.maxHeight <= 254)
  assert.ok(large.top >= viewport.top + 8 && large.top + large.maxHeight <= viewport.bottom - 8)
})
