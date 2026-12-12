import assert from 'node:assert/strict'
import test from 'node:test'
import { ratesUrl, readRates, previewUrl, readPreview } from '../../src/search/providers.ts'

test('a complete, consistent ECB day is required before replacing a cached set', () => {
  const data = ['USD', 'CAD', 'CNY', 'JPY', 'GBP'].map((quote) => ({
    quote,
    base: 'EUR',
    date: '2025-09-25',
    rate: 1.14,
  }))
  assert.equal(readRates(data)?.rates.EUR, 1)
  assert.equal(readRates(data)?.rates.USD, 1.14)
  const euro = { ...data[0], quote: 'EUR', rate: 1 }
  assert.deepEqual(readRates(data), readRates([...data, euro]))
  assert.equal(readRates([...data, euro, euro]), null)
  assert.equal(readRates([...data, { ...euro, rate: 1.2 }]), null)
  assert.equal(readRates(data, Date.parse('2025-09-24T20:00:00Z')), null)
  for (const bad of [
    { rate: -3 },
    { rate: Infinity },
    { date: '2024-12-22' },
    { quote: '__proto__' },
    { base: 'USD' },
  ]) {
    assert.equal(readRates([{ ...data[0], ...bad }, ...data.slice(1)]), null)
  }
  assert.equal(readRates([]), null)
  assert.equal(
    readRates([...data.slice(0, 4), euro]),
    null,
    'identity does not replace a missing quote',
  )
  assert.equal(ratesUrl, 'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR')
})
test('preview only constructs approved destinations and returns plain snippets', () => {
  const raw = {
    query: {
      search: [
        { title: 'Test', pageid: 9, snippet: 'a <span>test</span> and <img>' },
        { title: 'Bad', pageid: '//bad' },
      ],
    },
  }
  const items = readPreview(raw, 'wiki', 'zh-CN')
  assert.equal(items.length, 1)
  assert.equal(items[0].annotation, 'a test and')
  assert.equal(items[0].url, 'https://zh.wikipedia.org/?curid=9')
  assert.equal(previewUrl('papers', 'x'.repeat(301), 'en'), null)
  assert.equal(
    new URL(previewUrl('papers', 'why & what', 'en')!).searchParams.get('query.bibliographic'),
    'why & what',
  )
  const data = {
    message: {
      items: [
        { title: ['OK'], DOI: '10.1111/x', published: { 'date-parts': [[2020]] } },
        { title: ['bad'], DOI: 'javascript:void(0)' },
      ],
    },
  }
  assert.deepEqual(readPreview(data, 'papers', 'en'), [
    { title: 'OK', annotation: '2020', url: 'https://doi.org/10.1111/x' },
  ])
})
