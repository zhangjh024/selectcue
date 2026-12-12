import assert from 'node:assert/strict'
import { shot, waitFor } from './harness.mjs'

// Only the extension's own settings page gets these deterministic test doubles.
export async function run({ page, home, configure, settings, log }) {
  const p = await page(home + 'options.html')
  await p.waitForSelector('.models-open')
  await p.evaluate(() => {
    const state = (globalThis.sim = { checks: [], created: [], destroyed: 0 })
    for (const name of ['Translator', 'Summarizer', 'LanguageModel']) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        value: {
          async availability(options) {
            state.checks.push([name, options])
            if (name === 'Summarizer') {
              await new Promise((resolve) => {
                state.resolve = resolve
              })
              return 'available'
            }
            return 'downloadable'
          },
          async create({ signal, monitor, ...options }) {
            state.created.push([name, options])
            state.signal = signal
            const events = new EventTarget()
            monitor(events)
            events.dispatchEvent(new ProgressEvent('downloadprogress', { loaded: 0.18, total: 1 }))
            await new Promise((resolve) => {
              state.finish = resolve
            })
            return {
              destroy() {
                state.destroyed++
              },
            }
          },
        },
      })
    }
  })
  const counts = () => p.evaluate(() => [sim.checks.length, sim.created.length, sim.destroyed])
  assert.deepEqual(await counts(), [0, 0, 0])
  const click = async (selector) => {
    await p.waitForSelector(selector, { visible: true })
    await p.click(selector)
  }
  const msg = (pattern) =>
    waitFor(
      () => p.$eval('.model-status', (el) => el.textContent),
      (v) => pattern.test(v),
    )
  await click('.models-open')
  await msg(/language pack/)
  await shot(p, 'setup-translation')
  await click('.pair button')
  await msg(/language pack/)
  assert.deepEqual(await p.evaluate(() => sim.checks.at(-1)), [
    'Translator',
    { sourceLanguage: 'zh', targetLanguage: 'en' },
  ])
  await p.select('.pair select', 'en')
  await msg(/different languages/)
  assert.equal(await p.$('.models .load'), null)
  assert.deepEqual(await counts(), [2, 0, 0])
  await click('.models [data-value=summarize]')
  await click('.models [data-value=explain]')
  await p.evaluate(() => sim.resolve())
  await msg(/several GB/)
  assert.deepEqual(await counts(), [4, 0, 0])
  await p.select('.models .pair select', 'ja')
  await click('.models .load')
  await msg(/18%/)
  assert.equal(await p.$eval('.models progress', (v) => v.value), 0.18)
  assert.equal(await p.$eval('.models .pair select', (v) => v.disabled), true)
  const [f, spec] = await p.evaluate(() => sim.created.at(-1))
  assert.equal(f, 'LanguageModel')
  assert.deepEqual(spec.expectedOutputs, [{ type: 'text', languages: ['ja'] }])
  assert.deepEqual(spec.expectedInputs, [{ type: 'text', languages: ['en', 'ja'] }])
  await shot(p, 'setup-progress')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.models', { hidden: true })
  await p.waitForFunction(() => sim.signal.aborted)
  await p.evaluate(() => sim.finish())
  await p.waitForFunction(() => sim.destroyed === 1)
  await click('.models-open')
  await click('.models .load')
  await msg(/18%/)
  await p.evaluate(() => sim.finish())
  await msg(/Ready on this device/)
  assert.deepEqual(await p.evaluate(() => sim.created.at(-1)), [
    'Translator',
    { sourceLanguage: 'en', targetLanguage: 'zh' },
  ])
  assert.equal(await p.evaluate(() => sim.destroyed), 2)
  assert.equal(await p.$eval('.models .pair select', (v) => v.disabled), false)
  await click('.model-controls button')
  await p.waitForSelector('.models', { hidden: true })
  log(
    'Simulated device setup checks pairs without downloading, ignores stale states, needs approval and closes sessions',
  )
  await configure({ locale: 'zh-CN', theme: 'dark' })
  await p.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  await p.setViewport({ width: 320, height: 690 })
  await click('.models-open')
  await click('.models [data-value=explain]')
  await msg(/数 GB/)
  await shot(p, 'setup-narrow-zh')
  await click('.models .load')
  await msg(/18%/)
  await settings.evaluate(() => chrome.storage.local.remove('approval'))
  await p.waitForSelector('.models', { hidden: true })
  await p.waitForFunction(() => sim.signal.aborted)
  await p.evaluate(() => sim.finish())
  await p.waitForFunction(() => sim.destroyed === 3)
  assert.equal(await p.$('.models-open'), null)
  await settings.evaluate(() => chrome.storage.local.set({ approval: 1 }))
  await p.waitForSelector('.models-open')
  await p.close()
  await configure()
  log('Withdrawing consent in another tab dismisses the setup dialog and cancels its observer')
}
