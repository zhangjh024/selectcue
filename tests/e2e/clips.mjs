import { shot, delay, waitFor } from './harness.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readdir, readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'

export async function run({
  browser,
  home,
  origin,
  settings,
  page,
  storage,
  bar,
  act,
  uiText,
  dismiss,
  downloads,
  log,
  point,
}) {
  await settings.evaluate(() => chrome.storage.local.remove('clips'))
  const a = await page('/?id=1&utm_source=ignore&token=ignore#excerpt')
  const b = await page(origin.replace('127.0.0.1', 'localhost') + '/?p=2&sid=omit')
  async function save(p, sel, value) {
    await p.bringToFront()
    const ui = await bar(p, sel, value)
    await act(ui, 'save')
    return ui
  }
  const alpha = 'A single line about where to begin tomorrow'
  const beta = 'the path to the lake'
  const first = await save(a, '#quote', alpha)
  await uiText(first, '.toast', /Undo/)
  await first.click('.toast button:last-child')
  await uiText(first, '.toast', /Removed/)
  assert.equal((await storage('clips')).length, 0)
  await dismiss(a, first)
  const added = await save(a, '#quote', alpha)
  await uiText(added, '.toast', /Undo/)
  await dismiss(a, added)
  const again = await save(a, '#quote', alpha)
  await uiText(again, '.toast', /Already saved/)
  assert.ok(!(await again.inspect('.toast')).text.includes('Undo'))
  await dismiss(a, again)
  const second = await save(b, '#walk', beta)
  await uiText(second, '.toast', /Undo/)
  await dismiss(b, second)
  const clips = await storage('clips')
  assert.deepEqual(
    clips.map((c) => c.text),
    [beta, alpha],
  )
  assert.ok(clips[0].url.endsWith('/?p=2') && clips[1].url.endsWith('/?id=1#excerpt'))
  log('Two real origins, clean attribution, newest-first order, undo and duplicate protection')
  const search = await bar(b, '#words', 'attention residue')
  await search.action('search')
  await search.click('.query button[title*="Edit"]')
  const target = await browser.waitForTarget((t) => t.url() === home + 'panel.html', {
    timeout: 5000,
  })
  const native = await target.asPage()
  point(native)
  await native.waitForSelector('dialog[open] textarea', { timeout: 5000 })
  assert.ok(
    await settings.evaluate(async () =>
      (await chrome.runtime.getContexts({})).some((c) => c.contextType === 'SIDE_PANEL'),
    ),
  )
  assert.equal(await native.$eval('dialog textarea', (el) => el.value), 'attention residue')
  assert.equal(await native.evaluate(() => document.activeElement?.tagName), 'TEXTAREA')
  await b.evaluate(() => {
    window.keys = 0
    window.addEventListener('keydown', () => window.keys++, true)
  })
  await native.keyboard.type('a new query')
  assert.equal(await b.evaluate(() => window.keys), 0)
  assert.equal(await native.$eval('dialog textarea', (el) => el.value), 'a new query')
  await shot(native, 'native-query')
  await native.keyboard.press('Escape')
  await native.waitForSelector('dialog', { hidden: true, timeout: 2000 })
  await shot(native, 'native-clips')
  await search.detach()
  assert.deepEqual(
    await settings.evaluate(async () => Object.keys(await chrome.storage.session.get(null))),
    [],
  )
  log('Native side panel handoff, query editing isolated from the web page, draft consumed')
  for (let i = 0; i < 2; i++) {
    const key = 'edit-' + randomUUID()
    await settings.evaluate(
      async (key, i) =>
        chrome.storage.session.set({
          [key]: {
            query: 'Draft ' + i,
            site: 'example.org',
            scoped: false,
            engine: 'Google',
            created: Date.now(),
          },
        }),
      key,
      i,
    )
    const fallback = await page(home + 'panel.html#' + key)
    await fallback.waitForSelector('dialog textarea')
    assert.equal(await fallback.$eval('dialog textarea', (el) => el.value), 'Draft ' + i)
    assert.equal(fallback.url(), home + 'panel.html')
    assert.equal(await storage(key, 'session'), undefined)
    await fallback.keyboard.press('Escape')
    await fallback.waitForSelector('dialog', { hidden: true })
  }
  log('Independent fallback tabs consume only their own single-use search token')
  const p = await page(home + 'panel.html', 388, 775)
  await p.waitForSelector('article')
  await p.click('article:nth-child(2) input')
  await p.type('.search input', 'lake')
  assert.equal(await p.$$eval('article', (nodes) => nodes.length), 1)
  assert.equal(await p.$eval('.batch button', (el) => el.disabled), true)
  await p.click('.selection button')
  async function download(type) {
    await p.select('.export select', type)
    await p.click('.export button')
    const file = await waitFor(
      () => readdir(downloads),
      (fs) => fs.some((f) => f.endsWith('.' + type)),
    )
    return readFile(
      path.join(
        downloads,
        file.find((f) => f.endsWith('.' + type)),
      ),
      'utf8',
    )
  }
  const json = JSON.parse(await download('json'))
  assert.deepEqual(json, [clips[0]])
  await p.click('.selection button')
  await p.$eval('.search input', (el) => {
    el.value = ''
    el.dispatchEvent(new Event('input'))
  })
  await p.click('.selection button')
  await p.select('.selection select', 'oldest')
  const md = await download('md')
  assert.ok(md.includes('> ' + alpha) && md.includes('> ' + beta) && md.includes(clips[0].url))
  assert.ok(!/ignore|sid=/.test(md))
  assert.ok(md.indexOf(alpha) < md.indexOf(beta))
  await p.select('.selection select', 'newest')
  const txt = await download('txt')
  assert.ok(txt.startsWith(beta) && txt.includes(alpha))
  if (process.env.CLIPBOARD_TEST === '1') {
    await browser
      .defaultBrowserContext()
      .overridePermissions(home, ['clipboard-read', 'clipboard-write'])
    try {
      await p.select('.batch select', 'plain')
      await p.click('.batch button.primary')
      await waitFor(
        () => p.$eval('.snack', (n) => n.innerText),
        (v) => v.includes('Copied'),
      )
      assert.equal(
        await p.evaluate(
          async (s) => (await navigator.clipboard.readText()) === s,
          beta + '\n\n' + alpha,
        ),
        true,
      )
    } finally {
      await browser.defaultBrowserContext().clearPermissionOverrides()
    }
    log('Merged clipboard result across two pages')
  }
  await shot(p, 'clips')
  log('Filtering and order preserved across real MD, TXT and JSON downloads')
  await p.click('.batch .danger')
  await p.waitForSelector('dialog[open]')
  await p.keyboard.press('Escape')
  assert.equal((await storage('clips')).length, 2)
  await p.click('.batch .danger')
  await p.waitForSelector('dialog[open]')
  await p.click('dialog .danger')
  await p.waitForSelector('.snack button')
  await waitFor(
    () => storage('clips'),
    (v) => v.length === 0,
  )
  await p.click('.snack button')
  await waitFor(
    () => storage('clips'),
    (v) => v.length === 2,
  )
  await p.waitForSelector('article:nth-child(2)')
  await p.click('article [title="Remove"]')
  await p.waitForSelector('article:nth-child(2)', { hidden: true })
  await p.click('article [title="Remove"]')
  await waitFor(
    () => p.$eval('.snack', (el) => el.innerText),
    (v) => v.includes('2 removed'),
  )
  await p.click('.snack button')
  await waitFor(
    () => storage('clips'),
    (v) => v.length === 2,
  )
  log('Batch removal confirmation, Escape, grouped undo and restore')
  await settings.evaluate(async (base) => {
    const samples = Array.from({ length: 42 }, (_, i) => ({
      ...base,
      id: crypto.randomUUID(),
      text: 'Clip ' + i,
      created: Date.now() - i * 3000,
    }))
    samples.unshift({ ...base, created: 1e28 })
    await chrome.storage.local.set({ clips: samples })
  }, clips[0])
  await p.waitForSelector('.body button.more')
  await p.focus('.body button.more')
  await p.keyboard.press('Enter')
  assert.equal(
    await p.evaluate(
      () => document.activeElement === document.querySelector('article:nth-child(31) input'),
    ),
    true,
  )
  await p.focus('article:nth-child(12) [title="Remove"]')
  await p.keyboard.press('Enter')
  await p.waitForFunction(() => document.activeElement === document.querySelector('.snack button'))
  await p.keyboard.press('Enter')
  await p.waitForFunction(
    () => document.activeElement === document.querySelector('article:nth-child(12) input'),
  )
  assert.equal((await storage('clips')).length, 42)
  log('Invalid timestamp isolated. Show more and keyboard removal preserve the reading position')
  await settings.evaluate(async (items) => chrome.storage.local.set({ clips: items }), clips)
  await p.close()
  await a.close()
  await b.close()
}
