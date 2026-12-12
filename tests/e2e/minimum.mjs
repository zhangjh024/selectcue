// Older Chrome for Testing does not offer CDP Extensions.loadUnpacked.
// Use a fresh, isolated browser, blocked external DNS and only local fixtures.
import assert from 'node:assert/strict'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import { delay, fixture, selectText, surface, waitFor } from './harness.mjs'
import { records } from './records.mjs'

const executablePath = process.env.CHROME_PATH
assert.ok(executablePath, 'Set CHROME_PATH to Chrome for Testing')
const dist = path.resolve(process.env.EXTENSION_DIR || 'dist')
const browser = await puppeteer.launch({
  executablePath,
  pipe: true,
  dumpio: process.env.CI === 'true',
  headless: true,
  enableExtensions: true,
  protocolTimeout: 18000,
  defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 1 },
  args: [
    '--load-extension=' + dist,
    '--disable-extensions-except=' + dist,
    '--lang=en-US',
    '--no-default-browser-check',
    '--no-first-run',
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
  ],
})
const { origin, stop } = await fixture()
const issues = []
try {
  const version = await browser.version()
  console.log(version)
  if (process.env.EXPECTED_CHROME) assert.ok(version.endsWith('/' + process.env.EXPECTED_CHROME))
  const welcome = await (
    await browser.waitForTarget(
      (t) => /^chrome-extension:\/\/[a-p]{32}\/welcome\.html$/.test(t.url()),
      { timeout: 10000 },
    )
  ).page()
  welcome.setDefaultTimeout(7000)
  const home = new URL('/', welcome.url()).href
  async function page(url) {
    const p = await browser.newPage()
    p.setDefaultTimeout(7000)
    p.on('pageerror', (e) => issues.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(origin + '/'))
        issues.push(new URL(r.url()).origin)
    })
    await p.goto(url)
    await delay(250)
    return p
  }
  const article = await page(origin)
  await selectText(article, '#words', 'attention residue')
  await delay(200)
  assert.equal(await article.$('[data-selectcue]'), null)
  await welcome.bringToFront()
  await welcome.waitForSelector('#accept')
  await welcome.click('#accept')
  await welcome.waitForSelector('.ready')
  const settings = await page(home + 'options.html')
  const { read, seed } = await records(settings)
  await seed({ settings: { locale: 'en', target: 'zh' } })
  await settings.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
  await settings.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  assert.equal(
    await settings.evaluate(() => getComputedStyle(document.documentElement).backgroundColor),
    'rgb(23, 25, 22)',
  )
  await settings.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
  await settings.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  console.log('✓ Consent before selection and live system theme changes')
  async function pick(selector, text) {
    await article.bringToFront()
    await article.mouse.click(1, 1)
    await selectText(article, selector, text)
    const ui = await surface(article)
    const row = await ui.inspect()
    assert.ok(row.width > 10 && row.x >= 0 && row.x + row.width <= 1281)
    return ui
  }
  const t = await pick('#words', 'attention residue')
  await t.action('translate')
  await waitFor(
    () => t.inspect('.em'),
    (r) => r?.text === '注意力残留',
  )
  await t.detach()
  const length = await pick('#walk', '12.5 miles')
  await length.action('convert')
  await waitFor(
    () => length.inspect('.panel'),
    (r) => r?.text.includes('20.1168'),
  )
  await length.action('save')
  await waitFor(
    () => read('clips'),
    (v) => v.length === 1 && v[0].text === '12.5 miles',
  )
  assert.equal(
    await settings.evaluate(async () =>
      JSON.stringify(await chrome.storage.local.get(null)).includes('12.5 miles'),
    ),
    false,
  )
  await length.detach()
  console.log('✓ Local glossary, unit conversion and encrypted saving')
  const clips = await page(home + 'panel.html')
  await clips.waitForSelector('article')
  assert.match(await clips.$eval('article', (el) => el.innerText), /12.5 miles/)
  const create = await pick('#quote', 'A single line about where to begin tomorrow')
  if ((await create.inspect()).actions.includes('share')) await create.action('share')
  else {
    await create.action('more')
    await create.click('[data-extra="share"]')
  }
  const editor = await (
    await browser.waitForTarget((t) => t.url().startsWith(home + 'share.html'), { timeout: 8000 })
  ).page()
  await editor.waitForFunction(() => document.querySelector('canvas')?.width > 900, {
    timeout: 7000,
  })
  await create.detach()
  console.log('✓ Clips page and share card rendering')
  await settings.evaluate(() => chrome.storage.local.remove('approval'))
  await delay(220)
  await selectText(article, '#walk', '12.5 miles')
  await delay(230)
  assert.equal(await article.$('[data-selectcue]'), null)
  assert.deepEqual(issues, [])
  console.log('✓ Revocation and no unexpected web requests')
} finally {
  await browser.close()
  stop()
}
