// Live, opt-in integration probes. Only use the public sample strings here.
import { fixture, launch, selectText, surface, shot, waitFor, delay } from './harness.mjs'
import assert from 'node:assert/strict'
const { browser } = await launch()
const { origin, stop } = await fixture()
const report = []
try {
  const page = await browser.newPage()
  await page.goto(origin)
  await delay(200)
  for (const [name, sel, text, action, control, match] of [
    ['rates', '#sample', '€24', 'convert', '.panel .block', /ECB rates · \d{4}/],
    ['dictionary', '#words', 'attention', 'define', '.panel .block', /Wiktionary/],
    ['wiki', '#words', 'attention residue', 'search', '.tools button:first-child', /CC BY-SA/],
    ['papers', '#words', 'attention residue', 'search', '.tools button:last-child', /Follow a DOI/],
  ]) {
    try {
      await page.mouse.click(30, 30)
      await selectText(page, sel, text)
      const ui = await surface(page)
      await ui.action(action)
      await delay(180)
      await ui.click(control)
      const result = await waitFor(
        async () => (await ui.inspect('.panel'))?.text,
        (text) =>
          match.test(text) ||
          /unavailable|failed|No connection|No results|No matching|limit reached/.test(text),
        16500,
      )
      await shot(page, 'service-' + name)
      await ui.detach()
      assert.match(result, match)
      report.push({ name, status: 'pass' })
    } catch (e) {
      report.push({ name, status: 'check', reason: e.message.slice(-300) })
    } finally {
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
    }
    console.log(report.at(-1))
  }
} finally {
  await browser.close()
  stop()
}
if (report.some((r) => r.status !== 'pass')) process.exitCode = 1
