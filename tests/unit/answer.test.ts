import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkAnswer } from '../../src/language/answer.ts'

test('model output checks complete numeric tokens, signs, fractions, dates and percentage marks', () => {
  for (const [source, answer] of [
    ['At 10:30', 'At 10:05'],
    ['The change was 0.5.', 'The change was 5.'],
    ['Use 12%', 'Use 12'],
    ['Use 12 units', 'Use 12%'],
    ['On 2026-01-08', 'On 2026-08-01'],
    ['4/5', '5/4'],
    ['٥ items', '٦ items'],
    ['−3 degrees', '3 degrees'],
    ['Thirty meters', '30 meters'],
    ['Open daily', 'Open daily at 9 a.m.'],
  ])
    assert.equal(checkAnswer('explain', source, answer), 'number', source)
  assert.equal(checkAnswer('explain', 'Change of −３ % in 2026.', '-3% in 2026'), null)
  assert.equal(checkAnswer('explain', '١٠٫٥٪ / 12,000', '١٠٫٥٪ and 12,000'), null)
  assert.equal(checkAnswer('explain', 'One line.', 'One idea, expressed across two lines.'), null)
  assert.equal(checkAnswer('summarize', 'An      example.', 'Another test.'), 'length')
  assert.equal(checkAnswer('summarize', 'a'.repeat(100), 'b'.repeat(91)), 'length')
  assert.equal(checkAnswer('summarize', 'a'.repeat(100), 'b'.repeat(90)), null)
})
