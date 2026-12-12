import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeRules, toggleSite } from '../../src/core/sites.ts'
import { defaultSettings, normalizeHost } from '../../src/core/settings.ts'
test('a stale settings editor only changes the rules edited in that tab', () => {
  assert.deepEqual(mergeRules(['old.org'], ['old.org', 'another.org'], ['new.org']), [
    'another.org',
    'new.org',
  ])
  assert.deepEqual(mergeRules(['existing.net'], [], ['existing.net']), [])
  assert.deepEqual(mergeRules([], [], ['Example.COM', 'example.com']), ['example.com'])
})
test('new pauses cannot silently evict existing rules', () => {
  const exclude = Array.from({ length: 500 }, (_, i) => 'example' + i + '.org')
  assert.throws(() => toggleSite({ ...defaultSettings, exclude }, 'site.org', false))
  assert.equal(
    toggleSite({ ...defaultSettings, exclude }, 'example1.org', false).exclude?.length,
    500,
  )
  assert.equal(normalizeHost('apps_test.example.org'), 'apps_test.example.org')
})
