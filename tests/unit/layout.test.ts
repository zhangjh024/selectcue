import { layout, lines, dimensions } from '../../src/share/layout.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const count = (s: string) => Array.from(graphemes.segment(s)).length

test('wraps only between grapheme clusters without blank pages or clipped tokens', () => {
  assert.deepEqual(lines('Before\u2028Second\u2029Third', 10, count), ['Before', 'Second', 'Third'])
  const clusters = ['你', '🏳️‍🌈', '👨‍👩‍👧‍👦', '👨🏾‍💻', '🇧🇷', 'e\u0301', '👍🏽', '我']
  assert.deepEqual(lines(clusters.join(''), 1, count), clusters)
  assert.deepEqual(lines('hello world', 5, count), ['hello', 'world'])
  assert.deepEqual(lines('ABCDEFGHI', 4, count), ['ABCD', 'EFGH', 'I'])
  assert.deepEqual(lines('开头\n\n\n\n\n末尾\n', 4, count), ['开头', '', '末尾'])
  assert.deepEqual(lines('你好，朋友。', 2, count), ['你', '好，', '朋', '友。'])
})
test('bilingual pagination preserves text and vertical bounds in every aspect ratio', () => {
  const text = '山路上有一棵大树。'.repeat(180)
  const translation = 'A tree by the mountain trail. '.repeat(180).trim()
  for (const size of Object.keys(dimensions) as (keyof typeof dimensions)[]) {
    const l = layout(text, translation, size, (s, px) => count(s) * px * 0.9)
    assert.ok(l.pages.length > 1)
    for (const p of l.pages) {
      const gap = p.body.length && p.secondary.length ? 40 : 0
      const used = p.body.length * l.line + p.secondary.length * l.subLine + gap
      assert.ok(used > 0 && used <= l.bottom - l.top)
    }
    assert.equal(l.pages.flatMap((p) => p.body).join(''), text)
    assert.equal(
      l.pages
        .flatMap((p) => p.secondary)
        .join('')
        .replaceAll(' ', ''),
      translation.replaceAll(' ', ''),
    )
  }
})
