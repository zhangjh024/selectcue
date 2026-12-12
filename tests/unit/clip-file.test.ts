import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_CLIP_FILE,
  InvalidClipFile,
  previewClips,
  readClipFile,
} from '../../src/core/clip-file.ts'
import { MAX_CLIPS, MAX_TEXT } from '../../src/core/text.ts'

const quote = {
  id: 'original',
  text: 'A single note.  今天 👩🏽‍💻',
  title: 'Quiet water',
  url: 'https://example.org/guide?id=1',
  created: 1234,
}
const file = (data: unknown) => new Blob([JSON.stringify(data, null, 2)])

test('a JSON export keeps text and time, sanitizes sources and drops file identifiers and unrelated properties', async () => {
  const { text, title, url, created } = quote
  const rows = await readClipFile(
    file([
      {
        ...quote,
        title: 'Quiet\nwater',
        url: quote.url + '&utm_medium=web&access_token=unused',
        settings: { enabled: true },
        unsafe: '<div>Not part of a clip</div>',
      },
    ]),
  )
  assert.deepEqual(rows, [{ text, title, url, created }])
  assert.deepEqual(await readClipFile(new Blob(['\uFEFF', file([quote])])), rows)
})

test('a malformed row rejects the entire file before any selection can be changed', async () => {
  for (const bad of [
    null,
    {},
    false,
    'text',
    ...[
      { text: '  ' },
      { text: 'x'.repeat(MAX_TEXT + 1) },
      { url: 'javascript:alert(1)' },
      { url: 'https://person:password@example.org' },
      { url: 'data:text/plain,no' },
      { created: -1 },
      { created: 0.01 },
      { created: 1e31 },
      { id: null },
      { title: 33 },
      { title: 'z'.repeat(257) },
    ].map((patch) => ({ ...quote, ...patch })),
  ])
    await assert.rejects(readClipFile(file([quote, bad])), InvalidClipFile)
  for (const input of [[], {}, [[]], quote, Array.from({ length: MAX_CLIPS + 1 }, () => quote)])
    await assert.rejects(readClipFile(file(input)), InvalidClipFile)
  await assert.rejects(readClipFile(new Blob(['{'])), InvalidClipFile)
  await assert.rejects(readClipFile(new Blob([new Uint8Array([0xff])])), InvalidClipFile)
  await assert.rejects(readClipFile(new Blob([new Uint8Array(MAX_CLIP_FILE + 1)])), /size/)
})
test('deduplication compares text and cleaned URL across the file and the current device', async () => {
  const imported = await readClipFile(
    file([
      { ...quote, title: 'A renamed article' },
      { ...quote, url: quote.url + '&token=abc' },
      { ...quote, text: 'Other text' },
      { ...quote, text: 'Other text', created: 5432 },
      { ...quote, url: 'https://example.org/second' },
    ]),
  )
  const plan = previewClips([quote], imported)
  assert.deepEqual(plan, {
    duplicates: 3,
    available: MAX_CLIPS - 1,
    additions: [imported[2], imported[4]],
  })
  assert.equal(previewClips([quote], []).additions.length, 0)
  assert.equal(previewClips(Array(MAX_CLIPS).fill(quote), imported).available, 0)
})
