import { rank, looksPrivate } from '../../src/core/rank.ts'
import { defaultSettings, parseSettings } from '../../src/core/settings.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
test('the first action follows the selection and reading language', () => {
  const examples = [
    ['attention residue', 'translate'],
    ['中文', 'search'],
    ['世界', 'define'],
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
  assert.equal(looksPrivate('note\n  password: demo'), true)
  assert.equal(looksPrivate('password: demo' + 'a'.repeat(10000)), true)
  assert.equal(looksPrivate('a'.repeat(3000) + '\nAPI_KEY=demo'), true)
  assert.equal(looksPrivate('0000000000000'), true)
  assert.equal(looksPrivate('1700000000000'), false)
})
test('recommend a definition only for supported words and local terms', () => {
  for (const term of ['attention residue', 'machine learning'])
    assert.equal(rank(term, defaultSettings, 'en').first[0], 'define', term)
  for (const term of ['咖啡', '北京', '中文', 'あした', 'Спасибо'])
    assert.ok(!rank(term, defaultSettings, 'zh-CN').first.includes('define'), term)
})
test('programming keywords alone do not turn natural language into code', () => {
  for (const words of [
    'let me know',
    'class of 2026',
    'function of time',
    'import taxes',
    'export growth',
  ])
    assert.equal(rank(words, defaultSettings, 'en').kind, 'phrase', words)
  for (const words of [
    'const val = 3',
    'def f(a):',
    'import foo from "bar"',
    'git status',
    'git pull',
    'npm install',
    'pip install pandas',
    'docker compose up',
  ])
    assert.equal(rank(words, defaultSettings, 'en').kind, 'code', words)
})
test('compact ambiguous values keep conversion accessible without taking over', () => {
  for (const text of ['3D', '2D', '24/7', '12/25', '#1234']) {
    const cue = rank(text, defaultSettings, 'en')
    assert.notEqual(cue.first[0], 'convert')
    assert.ok(cue.first.includes('convert'), text)
  }
  assert.equal(rank('#1234', defaultSettings, 'en', true).first[0], 'convert')
  assert.equal(rank('24 / 7', defaultSettings, 'en').first[0], 'convert')
})
test('every saved toolbar keeps two useful actions and More at length boundaries', () => {
  for (let mask = 0; mask < 16; mask++) {
    const hidden = ['copy', 'share', 'save', 'clean'].filter((_, i) => mask & (1 << i))
    const s = parseSettings({
      hidden: [
        ...hidden,
        'search',
        'open',
        'sources',
        'speak',
        'translate',
        'explain',
        'convert',
        'define',
      ],
      pinned: ['summarize'],
    })
    for (const n of [5, 35, 60, 301, 1001, 1500, 1501, 2000]) {
      for (const text of [
        'https://example.org/' + 'x'.repeat(n),
        'a'.repeat(n) + '@b.com',
        'a'.repeat(n),
        '3'.repeat(n),
      ]) {
        const cue = rank(text, s, 'en')
        assert.ok(cue.first.length >= 2 && cue.first.length <= 4)
        assert.ok(cue.first.every((a) => !s.hidden.includes(a)))
        if (['address', 'url', 'plain'].includes(cue.kind))
          assert.ok(!cue.first.includes('summarize'))
      }
    }
  }
})
