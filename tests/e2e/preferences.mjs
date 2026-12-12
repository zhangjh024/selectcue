import { surface, selectText, shot, delay, waitFor } from './harness.mjs'
import assert from 'node:assert/strict'

export async function run({
  browser,
  home,
  extension,
  settings,
  page,
  storage,
  bar,
  command,
  inactive,
  dismiss,
  configure,
  point,
  log,
}) {
  const system = async (theme) => {
    await settings.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
    await settings.waitForFunction((v) => document.documentElement.dataset.theme === v, {}, theme)
    return settings.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  }
  assert.equal(await system('dark'), 'rgb(23, 25, 22)')
  assert.equal(await system('light'), 'rgb(243, 244, 240)')
  log('System theme follows light and dark preferences while the page is open')
  const p = await page('/')
  await extension.triggerAction(p)
  const pop = await (
    await browser.waitForTarget((t) => t.url() === home + 'popup.html', { timeout: 5000 })
  ).asPage()
  await pop.waitForSelector('#site input')
  point(pop)
  assert.equal(await pop.$eval('#site span', (s) => s.innerText), '127.0.0.1')
  await shot(pop, 'popup')
  await pop.click('#site')
  await waitFor(
    () => storage('settings'),
    (s) => s.exclude.includes('127.0.0.1'),
  )
  await waitFor(
    () => pop.$eval('#site input', (i) => i.checked),
    (v) => v === false,
  )
  await pop.click('#global')
  await waitFor(
    () => storage('settings'),
    (s) => !s.enabled,
  )
  await waitFor(
    () => pop.$eval('#site input', (i) => i.disabled),
    (v) => v === true,
  )
  await pop.click('#global')
  await waitFor(
    () => storage('settings'),
    (s) => s.enabled,
  )
  await pop.evaluate(() => window.close()).catch(() => {})
  await p.bringToFront()
  await p.mouse.click(1, 1)
  await selectText(p, '#words', 'attention')
  await inactive(p)
  await command()
  await inactive(p)
  log('Real action popup, global switch and disabled sites including manual activation')
  await configure({ siteMode: 'include', include: ['127.0.0.1'], trigger: 'modifier' })
  await p.mouse.click(1, 1)
  await selectText(p, '#words', 'attention')
  await inactive(p)
  await p.mouse.click(1, 1)
  await p.keyboard.down('Alt')
  const alt = await bar(p, '#words', 'attention')
  await p.keyboard.up('Alt')
  await dismiss(p, alt)
  await configure({ trigger: 'keyboard' })
  await selectText(p, '#words', 'residue')
  await inactive(p)
  await command()
  const manual = await surface(p)
  await dismiss(p, manual)
  log('Allowlist, hold Alt, shortcut only and forced keyboard activation')
  await configure()
  await settings.bringToFront()
  await settings.waitForSelector('[data-tool="copy"] select')
  await shot(settings, 'options')
  const b = await page(home + 'options.html')
  await b.waitForSelector('[data-tool="save"] select')
  await Promise.all([
    settings.select('[data-tool="copy"] select', 'pin'),
    b.select('[data-tool="save"] select', 'hide'),
  ])
  await waitFor(
    () => storage('settings'),
    (s) => s.pinned.includes('copy') && s.hidden.includes('save'),
  )
  await waitFor(
    () => settings.$eval('[data-tool="save"] select', (s) => s.value),
    (s) => s === 'hide',
  )
  await waitFor(
    () => b.$eval('[data-tool="copy"] select', (s) => s.value),
    (s) => s === 'pin',
  )
  await b.click('#actions [data-value="3"]')
  await waitFor(
    () => storage('settings'),
    (s) => s.actionCount === 3,
  )
  await p.bringToFront()
  const custom = await bar(p, '#walk', '12.5 miles')
  assert.deepEqual(
    (await custom.inspect()).actions.filter((a) => a !== 'formats'),
    ['copy', 'convert', 'more'],
  )
  await dismiss(p, custom)
  const list = '#sites .rules:last-child textarea'
  await b.bringToFront()
  await b.type(list, 'example.org')
  await b.focus('#basics select')
  await b.select('#basics select', 'zh-CN')
  await b.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  assert.equal(await b.$eval(list, (t) => t.value), 'example.org')
  assert.equal(
    await b.evaluate(() => document.activeElement === document.querySelector('#basics select')),
    true,
  )
  await b.click('#sites .rules:last-child button')
  await waitFor(
    () => storage('settings'),
    (s) => s.exclude.includes('example.org'),
  )
  await b.click('#basics [data-value="dark"]')
  await b.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await b.evaluate(() => scrollTo(0, 0))
  await shot(b, 'options-zh')
  await b.close()
  log('Concurrent options editors, live updates, pinning, hidden actions, locale and site drafts')
  await configure()
  await p.close()
}
