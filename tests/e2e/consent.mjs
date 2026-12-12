import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { delay, selectText, shot, surface, waitFor, welcomePage } from './harness.mjs'

export async function run({
  browser,
  home,
  extension,
  page,
  settings,
  point,
  storage,
  command,
  inactive,
  bar,
  dismiss,
  uiText,
  log,
}) {
  const first = await welcomePage(browser, home)
  const web = await page('/')
  await selectText(web, '#words', 'attention residue')
  await inactive(web)
  await command()
  await inactive(web)
  assert.equal(await storage('approval'), undefined)
  assert.deepEqual(await settings.evaluate(() => chrome.storage.local.get(null)), {})
  await first.bringToFront()
  point(first)
  const axe = await readFile(
    new URL('../../node_modules/axe-core/axe.min.js', import.meta.url),
    'utf8',
  )
  await first.evaluate(axe)
  for (const locale of ['en', 'zh-CN']) {
    if (locale === 'zh-CN') await first.click('.locale')
    assert.equal(await first.evaluate(() => document.documentElement.lang), locale)
    assert.equal(
      await first.$eval('.policy', (a) => a.href.split('/').at(-1)),
      locale === 'en' ? 'PRIVACY.md' : 'PRIVACY.zh-CN.md',
    )
    assert.deepEqual(await settings.evaluate(() => chrome.storage.local.get(null)), {})
    const hits = await first.evaluate(async () => {
      const audit = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
      return audit.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))
    })
    assert.deepEqual(hits, [])
    await shot(first, locale === 'en' ? 'welcome' : 'welcome-zh')
  }
  await first.click('.later')
  await waitFor(() => first.isClosed(), Boolean)
  await web.bringToFront()
  await web.mouse.click(2, 2)
  await selectText(web, '#walk', '12.5 miles')
  await inactive(web)
  await extension.triggerAction(web)
  const popup = await (
    await browser.waitForTarget((t) => t.url() === home + 'popup.html', { timeout: 5000 })
  ).asPage()
  await popup.waitForSelector('.setup', { timeout: 5000 })
  await popup.click('.setup')
  const second = await welcomePage(browser, home)
  second.setDefaultTimeout(5500)
  point(second)
  await second.click('#accept')
  await second.waitForSelector('.ready')
  assert.equal(await storage('approval'), 1)
  log('Installation, bilingual privacy disclosures and axe, deferral and popup recovery')
  const practice = await bar(second, '.samples .example', 'attention residue')
  await practice.action('translate')
  await uiText(practice, '.em', /residuo de atención/)
  await shot(second, 'first-run')
  await dismiss(second, practice)
  await second.click('.locale')
  await second.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  await waitFor(
    () => storage('settings'),
    (v) => v.locale === 'zh-CN',
  )
  assert.equal(
    await second.$eval('.try', (a) => decodeURI(a.href).endsWith('/README.zh-CN.md#试着划选')),
    true,
  )
  await settings.waitForSelector('#privacy a[href$="PRIVACY.zh-CN.md"]')
  await shot(second, 'ready-zh')
  for (const [action, key, match] of [
    ['translate', 'Enter', /注意力残留/],
    ['convert', 'Space', /20\.1168/],
    ['sources', 'Enter', /rfc-editor/],
  ]) {
    await second.focus('[data-practice="' + action + '"]')
    await second.keyboard.press(key)
    const panel = await surface(second)
    await uiText(panel, '.panel', match)
    assert.ok((await panel.inspect()).active, 'keyboard toolbar has focus')
    if (action === 'translate') await shot(second, 'practice-zh')
    await second.keyboard.press('Escape')
    await second.keyboard.press('Escape')
    await second.waitForSelector('[data-selectcue]', { hidden: true })
    assert.equal(await second.evaluate(() => document.activeElement.dataset.practice), action)
    await panel.detach()
  }
  await settings.bringToFront()
  await settings.select('#basics select', 'en')
  await waitFor(
    () => second.evaluate(() => document.documentElement.lang),
    (lang) => lang === 'en',
  )
  log(
    'Language changes sync after consent. All three local examples work with the keyboard and return focus.',
  )
  await web.bringToFront()
  await web.mouse.click(1, 1)
  const a = await bar(web, '#words', 'attention residue')
  await dismiss(web, a)
  log('In-page practice uses the real toolbar. Already open pages respond after permission')
  await settings.bringToFront()
  point(settings)
  await settings.click('#privacy .danger')
  await settings.waitForSelector('dialog[open] .danger')
  await settings.click('dialog .danger')
  await waitFor(
    () => storage('approval'),
    (v) => v === undefined,
  )
  await second.waitForSelector('#accept')
  await web.bringToFront()
  await selectText(web, '#quote', 'a place to rest')
  await inactive(web)
  await command()
  await inactive(web)
  await second.bringToFront()
  await second.click('#accept')
  await second.waitForSelector('.ready')
  await second.close()
  await web.bringToFront()
  await web.mouse.click(1, 1)
  await delay(125)
  const b = await bar(web, '#walk', '12.5 miles')
  assert.equal(await web.$$eval('[data-selectcue]', (nodes) => nodes.length), 1)
  await dismiss(web, b)
  await web.close()
  log('Revocation and reactivation in the same tab, including keyboard requests')
}
