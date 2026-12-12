// A fresh, short-lived profile tests persistence across an actual Chrome restart.
import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { launch } from './harness.mjs'
import { records } from './records.mjs'

const profile = await mkdtemp(path.join(tmpdir(), 'selectcue-vault-'))
const host = 'local-only.example'
const sample = {
  url: 'https://' + host + '/spot',
  text: '三亩田 · a line for tomorrow 🌱',
  title: 'My reading notes',
}
async function inspect(browser, home) {
  const p = await browser.newPage()
  await p.goto(home + 'options.html')
  const store = await records(p)
  return { p, ...store, raw: () => p.evaluate(() => chrome.storage.local.get(null)) }
}
async function first() {
  const { browser, home } = await launch(undefined, profile)
  try {
    const a = await inspect(browser, home)
    const b = await inspect(browser, home)
    await Promise.all([
      a.p.evaluate((sample) => testRecords.addClip(sample), sample),
      b.p.evaluate((host) => testRecords.updateSettings({ exclude: [host] }), host),
    ])
    const original = await a.raw()
    for (const value of Object.values(sample).concat(host))
      assert.ok(!JSON.stringify(original).includes(value))
    assert.equal((await b.read('clips'))[0].text, sample.text)
    assert.deepEqual((await a.read('settings')).exclude, [host])
    await a.p.evaluate(() => testRecords.updateSettings({}))
    assert.notEqual((await a.raw()).settings.iv, original.settings.iv)
    assert.notEqual((await a.raw()).settings.body, original.settings.body)
    console.log('✓ Concurrent first writes, sealed clips and domains, fresh nonce per write')
    await Promise.all(
      Array.from({ length: 18 }, (_, i) =>
        (i % 2 ? a : b).p.evaluate((s) => testRecords.addClip(s), { ...sample, text: 'item ' + i }),
      ),
    )
    assert.equal((await a.read('clips')).length, 19)
    console.log('✓ Concurrent writes from two tabs retain all excerpts')
  } finally {
    await browser.close()
  }
}
async function restart() {
  const { browser, home } = await launch(undefined, profile)
  try {
    const a = await inspect(browser, home)
    const list = await a.read('clips')
    assert.equal(list.length, 19)
    assert.equal(list.at(-1).text, sample.text)
    assert.deepEqual((await a.read('settings')).exclude, [host])
    console.log('✓ Closed and relaunched Chrome, decrypted with the same profile')
    const panel = await browser.newPage()
    await panel.goto(home + 'panel.html')
    await panel.waitForSelector('article', { timeout: 4500 })
    assert.equal(await panel.$$eval('article', (rows) => rows.length), 19)
    const { clips, settings } = await a.raw()
    const broken = [
      { ...clips, v: 2 },
      settings,
      { ...clips, iv: clips.iv.slice(1) },
      { ...clips, body: (clips.body[0] === 'A' ? 'B' : 'A') + clips.body.slice(1) },
      [],
      null,
    ]
    for (const value of broken) {
      await a.p.evaluate((clips) => chrome.storage.local.set({ clips }), value)
      await assert.rejects(
        a.p.evaluate((s) => testRecords.addClip(s), sample),
        /could not be opened/,
      )
      assert.deepEqual((await a.raw()).clips, value)
    }
    await panel.waitForFunction(() => document.body.innerText.includes('unlock local data'), {
      timeout: 4000,
    })
    console.log(
      '✓ Swapped records, unknown versions, corrupt data and invalid envelopes fail closed',
    )
    const seed = await a.p.evaluate(
      (sample) =>
        Array.from({ length: 180 }, (_, i) => ({
          ...sample,
          id: crypto.randomUUID(),
          text: '春'.repeat(13000) + i,
          created: Date.now() - i,
        })),
      sample,
    )
    await a.seed({ clips: seed })
    await assert.rejects(
      a.p.evaluate((s) => testRecords.addClip(s), { ...sample, text: '夏'.repeat(20000) }),
      /full/,
    )
    await assert.rejects(
      a.p.evaluate(
        (s) =>
          testRecords.importClips([
            { ...s, text: 'The first row would fit', created: 1 },
            { ...s, text: '夏'.repeat(20000), created: 2 },
          ]),
        sample,
      ),
      /full/,
    )
    assert.equal(await a.p.evaluate(async () => (await testRecords.loadClips()).length), 180)
    await a.p.evaluate((id) => testRecords.deleteClips([id]), seed[0].id)
    assert.equal(await a.p.evaluate(async () => (await testRecords.loadClips()).length), 179)
    console.log('✓ Atomic import refusal and deletion near the byte limit with non-Latin data')
    await a.p.evaluate((clips) => chrome.storage.local.set({ clips }), clips)
    await a.p.evaluate(async () => {
      await new Promise((resolve, reject) => {
        const req = indexedDB.deleteDatabase('selectcue-keys')
        req.onsuccess = resolve
        req.onerror = reject
      })
    })
    await assert.rejects(a.read('clips'), /could not be opened/)
    await assert.rejects(
      a.p.evaluate(() => testRecords.updateSettings({})),
      /could not be opened/,
    )
    assert.deepEqual((await a.raw()).settings, settings)
    assert.deepEqual((await a.raw()).clips, clips)
    console.log('✓ Missing profile key cannot silently reset permissions or overwrite saved data')
  } finally {
    await browser.close()
  }
}
try {
  await first()
  await restart()
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 })
}
