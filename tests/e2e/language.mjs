// Deterministic component lifecycle checks on the extension's own practice page.
// Only this throwaway page uses a simulated factory. No component is downloaded.
import assert from 'node:assert/strict'
import { shot, waitFor } from './harness.mjs'

export async function run({ home, page, bar, act, dismiss, uiText, log }) {
  const p = await page(home + 'welcome.html')
  const passage =
    'A stream flows into the lake. The lake feeds two rivers. People use the rivers for fishing.'
  await p.waitForSelector('.samples')
  await p.evaluate((text) => {
    const sample = document.createElement('p')
    sample.id = 'passage'
    sample.textContent = text
    document.querySelector('.samples').replaceChildren(sample)
    globalThis.calls = { create: 0, destroyed: 0 }
    Object.defineProperty(globalThis, 'Summarizer', {
      configurable: true,
      value: {
        availability: async () => 'downloadable',
        async create({ monitor, signal }) {
          calls.create++
          const events = new EventTarget()
          monitor(events)
          events.dispatchEvent(new ProgressEvent('downloadprogress', { loaded: 4, total: 10 }))
          globalThis.operation = signal
          await new Promise((resolve) => {
            globalThis.finish = resolve
          })
          return {
            summarize: async () => 'A simulated response.',
            destroy() {
              calls.destroyed++
            },
          }
        },
      },
    })
  }, passage)
  const start = async () => {
    const ui = await bar(p, '#passage', passage)
    await act(ui, 'summarize')
    await uiText(ui, '.panel', /several GB/)
    const before = (await ui.inspect('.panel .prose')).text
    assert.ok(passage.includes(before))
    const previous = await p.evaluate(() => calls.create)
    await ui.click('.panel .btn.block')
    await uiText(ui, '.panel [role="status"]', /40%/)
    assert.equal(await p.evaluate(() => calls.create), previous + 1)
    assert.equal((await ui.inspect('.panel .preview .prose')).text, before)
    await uiText(ui, '.preview .note', /Excerpt from your selection/)
    await uiText(ui, '.preview button', /Copy/)
    return ui
  }
  const first = await start()
  assert.equal(await p.evaluate(() => calls.create), 1)
  await shot(p, 'model-progress')
  await dismiss(p, first)
  assert.equal(await p.evaluate(() => operation.aborted), true)
  await p.evaluate(() => finish())
  await waitFor(
    () => p.evaluate(() => calls.destroyed),
    (n) => n === 1,
  )
  assert.equal(await p.$('[data-selectcue]'), null)
  const second = await start()
  await p.evaluate(() => finish())
  await uiText(second, '.panel', /Generated on this device/)
  assert.match((await second.inspect('.panel')).text, /A simulated response/)
  assert.equal(await second.inspect('.panel .preview'), null)
  // This extension-owned test page only records a synthetic value in memory.
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value) => {
          globalThis.testValue = value
        },
      },
    })
  })
  await second.focus('.compare')
  await p.keyboard.press('Enter')
  await uiText(second, '.checked-answer .note', /Original selection/)
  assert.equal((await second.inspect('.checked-answer .prose')).text, passage)
  await second.click('.checked-answer .footer button:last-child')
  await p.waitForFunction((s) => globalThis.testValue === s, {}, passage)
  await second.click('.compare')
  await uiText(second, '.checked-answer .note', /Generated on/)
  assert.equal((await second.inspect('.checked-answer .prose')).text, 'A simulated response.')
  await second.click('.checked-answer .footer button:last-child')
  await p.waitForFunction(() => globalThis.testValue === 'A simulated response.')
  log('Keyboard and pointer source checks copy the visible text without another model request')
  assert.deepEqual(await p.evaluate(() => calls), { create: 2, destroyed: 2 })
  await dismiss(p, second)
  log(
    'Simulated setup keeps a copyable excerpt, rejects stale results and releases both model sessions',
  )
  await p.evaluate(() => {
    Object.defineProperty(globalThis, 'Summarizer', {
      configurable: true,
      value: {
        availability: async () => 'available',
        async create() {
          return {
            summarize: () =>
              new Promise((resolve) => {
                globalThis.completeSummary = resolve
              }),
            destroy() {},
          }
        },
      },
    })
  })
  const cold = await bar(p, '#passage', passage)
  await act(cold, 'summarize')
  await uiText(cold, '.preview .note', /Excerpt from your selection/)
  await uiText(cold, '.preview button', /Copy/)
  assert.ok(passage.includes((await cold.inspect('.preview .prose')).text))
  await p.waitForFunction(() => typeof globalThis.completeSummary === 'function', { timeout: 5000 })
  await p.evaluate(() => globalThis.completeSummary('The lake receives water from 9 rivers.'))
  await uiText(cold, '.panel', /number/)
  assert.equal(await cold.inspect('.preview'), null)
  const shown = await cold.inspect('.panel')
  assert.doesNotMatch(shown.text, /9 rivers|Generated on this device/)
  assert.ok(passage.includes((await cold.inspect('.panel .prose')).text))
  await shot(p, 'model-checked-excerpt')
  await dismiss(p, cold)
  log(
    'An installed model leaves excerpts available during startup. A new numeral restores the source excerpt',
  )

  await p.evaluate(() =>
    Object.defineProperty(globalThis, 'Translator', {
      configurable: true,
      value: {
        availability: async () => 'unavailable',
        create: async () => {
          throw Error('No component available')
        },
      },
    }),
  )
  const translated = await bar(p, '#passage', passage)
  await act(translated, 'translate')
  await uiText(translated, '.panel', /Open in Google Translate/)
  const languages = (await translated.inspect('.langs select:first-child')).text
  for (const name of ['Urdu', 'Persian', 'Hebrew', 'Telugu'])
    assert.ok(languages.includes(name), name)
  const query = async () => new URL((await translated.inspect('.panel a.olive')).href).searchParams
  assert.equal((await query()).get('sl'), 'auto')
  await translated.focus('.langs select:first-child')
  await p.keyboard.press('j')
  await waitFor(
    async () => (await query()).get('sl'),
    (value) => value === 'ja',
  )
  assert.equal((await query()).get('text'), passage)
  assert.equal((await query()).get('tl'), 'zh-CN')
  assert.equal((await translated.inspect()).focusLabel, 'Source language')
  await translated.action('translate')
  await translated.action('translate')
  await uiText(translated, '.panel', /Open in Google Translate/)
  assert.equal((await query()).get('sl'), 'ja')
  await dismiss(p, translated)
  log(
    'Manual language corrections stay with the selection and carry through to the optional web link',
  )
  await p.close()
}
