import assert from 'node:assert/strict'
import test from 'node:test'
import { compact, sourceTitle } from '../../src/core/text.ts'

test('preview and title caps never split a grapheme', () => {
  for (const cluster of ['🌿', '🌤️', 'e\u0301', '🇯🇵', '👩🏽‍💻', '👩‍👩‍👦‍👦']) {
    const unit = '茶'.repeat(83)
    const title = 'ب'.repeat(255)
    assert.equal(compact(unit + cluster + 'z', 84), unit + '…')
    assert.equal(compact(unit + cluster + 'z', 83 + cluster.length), unit + cluster + '…')
    assert.equal(sourceTitle(title + cluster), title)
  }
})
