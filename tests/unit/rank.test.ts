import { rank, looksPrivate } from '../../src/core/rank.ts'
import { defaultSettings, parseSettings } from '../../src/core/settings.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
test('the first action follows the selection and reading language', () => {
  const examples = [
    ['attention residue', 'translate'],
    ['中文', 'define'],
    ['https://example.org/page', 'open'],
    ['RFC 9110', 'open'],
    ['PMID: 1234', 'open'],
    ['doi:10.1289/foobar', 'open'],
    ['12.5 miles', 'convert'],
    ['#D4F88B', 'convert'],
    ['10 USD', 'convert'],
    ['1700000000', 'convert'],
    ['3pm PST', 'convert'],
    ['12 * (3 + 8)', 'convert'],
    ['const open = true', 'copy'],
    ['demo@example.org', 'copy'],
    ['这篇很长的文章在讲一个有关科技、文化与社会变迁的故事。'.repeat(5), 'summarize'],
  ]
  for (const [text, action] of examples) {
    const cue = rank(text, defaultSettings, 'zh-CN')
    assert.equal(cue.first[0], action, text)
    assert.ok(cue.first.length >= 2 && cue.first.length <= 4)
    const all = [...cue.first, ...cue.extra]
    assert.equal(new Set(all).size, all.length)
  }
  assert.equal(rank('world', defaultSettings, 'en').first[0], 'define')
  assert.equal(rank('世界', defaultSettings, 'en').first[0], 'translate')
  assert.equal(rank('document.body', defaultSettings, 'en', true).first[0], 'copy')
})
test('changing preferences never promotes an unavailable action', () => {
  const s = parseSettings({ pinned: ['summarize', 'save'], hidden: ['copy'], actionCount: 3 })
  const cue = rank('12.5 miles', s, 'en')
  assert.deepEqual(cue.first, ['save', 'convert'])
  assert.ok(cue.extra.includes('copy'))
  assert.ok(!cue.extra.includes('summarize'))
})
test('avoid automatic prompts for obvious sensitive selections', () => {
  assert.equal(looksPrivate('password: example'), true)
  assert.equal(looksPrivate('0011 2200 3311 4422'), true)
  assert.equal(looksPrivate('the weight is 12 kg'), false)
})
