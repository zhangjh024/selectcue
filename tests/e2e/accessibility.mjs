import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { delay, shot } from './harness.mjs'
import assert from 'node:assert/strict'

export async function run({ home, page, settings, seed, configure, bar, dismiss, log }) {
  const axe = await readFile(
    new URL('../../node_modules/axe-core/axe.min.js', import.meta.url),
    'utf8',
  )
  const clip = {
    text: 'A place to rest a thought.',
    title: 'A guide to reading',
    url: 'https://example.org/notes',
    id: randomUUID(),
    created: Date.now(),
  }
  await seed({ clips: [clip] })
  const issues = []
  for (const [locale, theme] of [
    ['en', 'light'],
    ['zh-CN', 'dark'],
  ]) {
    await configure({ locale, theme })
    const key = 'draft-' + randomUUID()
    await settings.evaluate(
      async (key, clip) =>
        chrome.storage.session.set({
          [key]: {
            data: { ...clip, translation: '让一个念头有个安放之处。' },
            created: Date.now(),
          },
        }),
      key,
      clip,
    )
    for (const [name, width, height] of [
      ['welcome', 1280, 800],
      ['options', 1260, 835],
      ['panel', 360, 760],
      ['popup', 332, 520],
      ['share', 1260, 875],
    ]) {
      const p = await page(
        home + name + '.html' + (name === 'share' ? '#' + key : ''),
        width,
        height,
      )
      await p.waitForSelector('#app button')
      await p.evaluate(axe)
      const scan = () =>
        p.evaluate(async () => {
          const results = await window.axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          })
          return results.violations.map((r) => ({
            id: r.id,
            targets: r.nodes.slice(0, 3).map((n) => n.target),
            summary: r.nodes[0].failureSummary,
          }))
        })
      const violations = await scan()
      if (violations.length) issues.push({ name, locale, violations })
      if (name === 'options') {
        await p.click('.models-open')
        await p.waitForSelector('.models[open]')
        const modal = await scan()
        if (modal.length) issues.push({ name: 'device-setup', locale, violations: modal })
        for (const w of [320, 390, 700, width]) {
          await p.setViewport({ width: w, height, deviceScaleFactor: 1 })
          if (await p.$eval('.models', (d) => d.scrollWidth > d.clientWidth + 1))
            issues.push({ name: 'device-setup', locale, w, overflow: true })
        }
        await p.keyboard.press('Escape')
        await p.waitForSelector('.models', { hidden: true })
      }
      if (name === 'panel') {
        await p.click('.restore-file')
        await p.waitForSelector('.import-dialog[open]')
        const modal = await scan()
        if (modal.length) issues.push({ name: 'import', locale, violations: modal })
        await p.keyboard.press('Escape')
        await p.waitForSelector('.import-dialog', { hidden: true })
      }
      const widths = new Set([width, name === 'popup' ? 332 : 360])
      // A segmented group can collapse when its preceding label *almost*
      // fills the row. Exercise intermediate widths as well as the extremes.
      if (name === 'options') {
        for (const candidate of [320, 390, 412, 460, 500, 532, 555, 640, 700, 701, 940])
          widths.add(candidate)
      }
      for (const w of widths) {
        if (w !== width) await p.setViewport({ width: w, height: 800, deviceScaleFactor: 1 })
        await delay(70)
        const size = await p.evaluate(() => ({
          viewport: innerWidth,
          width: document.documentElement.scrollWidth,
          lang: document.documentElement.lang,
        }))
        if (size.width > size.viewport + 1) issues.push({ name, locale, overflow: size })
        if (name === 'options') {
          const collapsed = await p.$$eval('.control .tabs', (groups) =>
            groups.filter((g) => g.scrollWidth > g.clientWidth + 1).map((g) => g.ariaLabel),
          )
          if (collapsed.length) issues.push({ name, locale, w, collapsed })
        }
        assert.equal(size.lang, locale)
        if (w === 360 && name === 'options') await shot(p, 'narrow-settings-' + locale)
      }
      await p.close()
    }
  }
  if (issues.length) console.error(JSON.stringify(issues))
  assert.equal(issues.length, 0)
  log('axe WCAG A/AA automated checks on all five extension pages, two languages and two themes')
  await configure()
  const p = await page('/')
  const ui = await bar(p, '#words', 'attention residue')
  await ui.action('search')
  const cdp = await p.createCDPSession()
  await cdp.send('Accessibility.enable')
  const { nodes } = await cdp.send('Accessibility.getFullAXTree')
  assert.ok(nodes.some((n) => n.role.value === 'toolbar' && n.name?.value === 'Selection actions'))
  const btns = nodes.filter((n) => n.role.value === 'button' && !n.ignored)
  assert.ok(btns.length >= 10)
  assert.ok(btns.every((n) => n.name?.value?.trim()))
  await cdp.detach()
  await dismiss(p, ui)
  await p.close()
  log('Chrome accessibility tree exposes the closed-shadow toolbar, controls and labels')
}
