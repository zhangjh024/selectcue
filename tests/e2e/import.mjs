import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { exportClipFile } from './clip-export.mjs'
import path from 'node:path'
import { waitFor, shot } from './harness.mjs'

export async function run({ settings, seed, storage, home, page, downloads, log, configure }) {
  const first = {
    id: randomUUID(),
    text: 'A star rises over the water. 月色温柔。',
    url: 'https://notes.example/autumn?id=7',
    title: 'The river',
    created: Date.now() - 1000,
  }
  const second = {
    ...first,
    id: randomUUID(),
    text: 'From the next tab 👋',
    created: first.created + 100,
    url: 'https://other.example/',
  }
  const remaining = { ...first, id: randomUUID(), text: 'Made on this device', created: Date.now() }
  await seed({ clips: [second, first] })
  const p = await page(home + 'panel.html', 358, 800)
  await p.waitForSelector('article')
  const directory = path.join(downloads, 'restore')
  await mkdir(directory)
  // Chrome's automated download directory can replace an earlier export
  // with the same name. Read only this test's local round trip.
  const backup = await exportClipFile(p, directory, 'json')
  assert.deepEqual(JSON.parse(await readFile(backup, 'utf8')), [second, first])
  await seed({ clips: [] })
  await p.waitForSelector('.empty')
  const invalid = path.join(directory, 'invalid.json')
  await writeFile(invalid, JSON.stringify([first, { ...second, url: 'javascript:alert(1)' }]))
  const mixed = path.join(directory, 'notes-多语言.json')
  await writeFile(
    mixed,
    JSON.stringify([first, second, { ...second, url: second.url + '?utm_medium=notes' }]),
  )
  async function open() {
    await p.click('.restore-file')
    await p.waitForSelector('.import-dialog[open]')
    assert.equal(await p.evaluate(() => document.activeElement?.classList.contains('choose')), true)
  }
  const enabled = () => p.$eval('.import-dialog .primary', (el) => !el.disabled)
  async function upload(file, expression) {
    const choosing = p.waitForFileChooser({ timeout: 4000 })
    await p.click('.import-dialog .choose')
    await (await choosing).accept([file])
    await waitFor(
      () => p.$eval('.import-preview', (el) => el.innerText),
      (text) => expression.test(text),
    )
  }
  const closed = () => p.waitForSelector('.import-dialog', { hidden: true })
  await open()
  await upload(invalid, /Invalid or empty/)
  assert.equal(await enabled(), false)
  await upload(backup, /notes\.example/)
  assert.equal(await enabled(), true)
  await p.keyboard.press('Escape')
  await closed()
  assert.deepEqual(await storage('clips'), [])
  assert.ok(await p.evaluate(() => document.activeElement?.classList.contains('restore-file')))
  log('Actual JSON export and file picker, invalid row rejection and cancel without writing')
  await open()
  await upload(mixed, /notes\.example/)
  await shot(p, 'import-preview')
  // Save an identical quote and a new one from a different window between preview and commit.
  await settings.evaluate(
    async (first, other) => {
      await testRecords.addClip(first)
      await testRecords.addClip(other)
    },
    first,
    remaining,
  )
  await p.click('.import-dialog .primary')
  await closed()
  const updated = await waitFor(
    () => storage('clips'),
    (rows) => rows.length === 3,
  )
  assert.deepEqual(
    updated.map((x) => x.text).sort(),
    [first.text, second.text, remaining.text].sort(),
  )
  const restored = updated.find((x) => x.text === second.text)
  assert.notEqual(restored.id, second.id)
  assert.deepEqual({ ...restored, id: second.id }, second)
  assert.ok(
    await settings.evaluate(
      async (needle) => !JSON.stringify(await chrome.storage.local.get('clips')).includes(needle),
      second.text,
    ),
  )
  await p.waitForSelector('.snack button')
  await p.click('.snack button')
  const kept = await waitFor(
    () => storage('clips'),
    (rows) => rows.length === 2,
  )
  assert.deepEqual(
    kept,
    updated.filter((x) => x.id !== restored.id),
  )
  log('Recheck at commit, fresh IDs, encrypted storage and undo restricted to imported clips')
  await configure({ locale: 'zh-CN', theme: 'dark' })
  await p.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  await open()
  await upload(mixed, /新增 1 条，跳过重复 2 条/)
  await shot(p, 'import-zh')
  await p.focus('.import-dialog .primary')
  await p.keyboard.press('Enter')
  await closed()
  await waitFor(
    () => storage('clips'),
    (clips) => clips.length === 3,
  )
  await p.waitForFunction(() => document.activeElement === document.querySelector('.snack button'))
  await open()
  await upload(backup, /都已存在/)
  assert.equal(await enabled(), false)
  await p.click('.import-dialog .cancel')
  await closed()
  const sources = path.join(directory, 'sources.json')
  const hosts = Array.from({ length: 15 }, (_, i) => 'archive-' + (i + 1) + '.example')
  hosts[2] = 'a'.repeat(49) + '.example'
  const items = hosts.map((host) => ({ ...first, url: 'https://' + host + '/article' }))
  items.push({ ...items[0], text: 'Another passage from this site' })
  await writeFile(sources, JSON.stringify(items))
  for (const [locale, theme] of [
    ['zh-CN', 'dark'],
    ['en', 'light'],
  ]) {
    await configure({ locale, theme })
    await p.waitForFunction((lang) => document.documentElement.lang === lang, {}, locale)
    await p.setViewport({ width: 320, height: 550, deviceScaleFactor: 1 })
    await open()
    await upload(sources, /15 (source sites|个来源网站)/)
    assert.equal(await p.$eval('.source-sites', (details) => details.open), false)
    await p.focus('.source-sites summary')
    await p.keyboard.press('Enter')
    assert.deepEqual(
      await p.$$eval('.source-sites li', (nodes) => nodes.map((n) => n.innerText)),
      hosts,
    )
    assert.equal(await p.$('.source-sites a'), null)
    await p.keyboard.press('Tab')
    assert.ok(
      await p.evaluate(() => document.activeElement === document.querySelector('.source-sites ul')),
    )
    for (const selector of ['.source-sites ul', '.import-dialog']) {
      assert.ok(await p.$eval(selector, (el) => el.scrollWidth <= el.clientWidth + 1))
    }
    await shot(p, 'import-sources-' + locale)
    await p.keyboard.press('Escape')
    await closed()
  }
  assert.equal((await storage('clips')).length, 3)
  log('All distinct import domains stay local, scroll by keyboard and wrap in a narrow panel')
  await p.close()
  log('Simplified Chinese import confirmation and duplicate-only files')
}
