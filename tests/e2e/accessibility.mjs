import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { delay, shot } from './harness.mjs'
import assert from 'node:assert/strict'

export async function run({ home, page, settings, configure, bar, dismiss, log }) {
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
  await settings.evaluate(async (clip) => chrome.storage.local.set({ clips: [clip] }), clip)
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
      const violations = await p.evaluate(async () => {
        const results = await window.axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        })
        return results.violations.map((r) => ({
          id: r.id,
          targets: r.nodes.slice(0, 3).map((n) => n.target),
          summary: r.nodes[0].failureSummary,
        }))
      })
      if (violations.length) issues.push({ name, locale, violations })
      for (const w of new Set([width, name === 'popup' ? 332 : 360])) {
        if (w !== width) await p.setViewport({ width: w, height: 800, deviceScaleFactor: 1 })
        await delay(70)
        const size = await p.evaluate(() => ({
          viewport: innerWidth,
          width: document.documentElement.scrollWidth,
          lang: document.documentElement.lang,
        }))
        if (size.width > size.viewport + 1) issues.push({ name, locale, overflow: size })
        assert.equal(size.lang, locale)
        if (w === 360 && name === 'options') await shot(p, 'narrow-settings-' + locale)
      }
      await p.close()
    }
  }
  if (issues.length) console.error(JSON.stringify(issues))
  assert.equal(issues.length, 0)
  log('axe WCAG A/AA automated checks on all four extension pages, two languages and two themes')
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
