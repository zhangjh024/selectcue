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

test('use side space for vertical text and honor a panned visual viewport', () => {
  const viewport = { left: 220, top: 100, right: 1500, bottom: 900 }
  for (const left of [320, 763, 1330]) {
    const column = { left, top: 60, right: left + 104, bottom: 846 }
    for (const height of [44, 413, 815]) {
      const pos = position(column, viewport, 415, height, 44)
      assert.equal(pos.flip, false)
      assert.ok(pos.left + 415 < column.left || pos.left > column.right)
      assert.ok(pos.left >= viewport.left + 8 && pos.left + 415 <= viewport.right - 8)
      assert.ok(pos.top >= 108 && pos.top + Math.min(height, pos.maxHeight) <= 892)
      assert.equal(pos.maxHeight, 784)
    }
  }
})

test('keep a normal horizontal selection centered above or below when either side fits', () => {
  const viewport = { left: 0, top: 0, right: 1400, bottom: 900 }
  const text = { left: 500, right: 840, top: 300, bottom: 325 }
  const pos = position(text, viewport, 408, 350, 44)
  assert.equal(pos.left, 466)
  assert.equal(pos.top, 334)
})
