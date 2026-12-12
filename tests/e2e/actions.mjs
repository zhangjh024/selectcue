import { delay, shot, waitFor } from './harness.mjs'
import assert from 'node:assert/strict'
export async function run({
  browser,
  origin,
  storage,
  configure,
  page,
  bar,
  act,
  uiText,
  dismiss,
  log,
}) {
  const p = await page('/?id=20&utm_campaign=ignore&token=ignored#reading')
  for (const [value, pattern] of [
    ['12.5 miles', /20\.1168/],
    ['#D5F78C', /213/],
    ['5 * 17', /\b85\b/],
    ['SGVsbG8=', /Hello/],
    ['1700000000000', /2023/],
    ['3pm PST', /UTC/],
    ['€24', /Refresh ECB/],
    ['¥120', /JPY/],
  ]) {
    const ui = await bar(p, value === '12.5 miles' ? '#walk' : '#sample', value)
    assert.equal((await ui.inspect()).actions[0], 'convert', value)
    await ui.action('convert')
    await uiText(ui, '.panel', pattern)
    if (value === '¥120') {
      const from = 'select[aria-label="Source currency"]'
      assert.equal((await ui.inspect(from)).value, 'JPY')
      await ui.focus(from)
      await p.keyboard.press('c')
      await uiText(ui, '.header', /CNY/)
    }
    if (value === '12.5 miles') await shot(p, 'convert')
    await dismiss(p, ui)
  }
  assert.equal(await storage('rates'), undefined)
  log('Seven conversion families and alternate currency source. No implicit rates request')
  const word = await bar(p, '#words', 'attention residue')
  assert.deepEqual((await word.inspect()).actions.slice(0, 2), ['translate', 'define'])
  await act(word, 'define')
  await uiText(word, '.panel', /switching tasks/i)
  await act(word, 'translate')
  await uiText(word, '.em', /注意力残留/)
  await shot(p, 'translation')
  await word.click('.panel .footer button.olive')
  assert.equal((await word.inspect('.query-text')).text, '注意力残留')
  await word.click('[data-engine="DuckDuckGo"]')
  await waitFor(
    () => storage('settings'),
    (s) => s.engine === 'DuckDuckGo',
  )
  await word.click('.site')
  assert.equal((await word.inspect('.site input')).checked, true)
  assert.equal((await word.inspect('.tools button')).disabled, true)
  await word.click('[data-engine="Wikipedia"]')
  assert.equal((await word.inspect('.site input')).checked, false)
  await word.action('search')
  await word.action('search')
  assert.equal((await word.inspect('.query-text')).text, 'attention residue')
  await shot(p, 'search')
  await dismiss(p, word)
  log('Dictionary, local translation, translated/original, engine and site search')
  const r = await bar(p, '#sample', 'RFC 9110')
  assert.equal((await r.inspect()).actions[0], 'open')
  await p.evaluate(() => {
    const host = document.querySelector('[data-selectcue]')
    const placements = new Set()
    const observer = new MutationObserver(() =>
      placements.add(host.style.getPropertyValue('--cue-y')),
    )
    observer.observe(host, { attributes: true, attributeFilter: ['style'] })
    window.endObservation = () => {
      observer.disconnect()
      return [...placements]
    }
  })
  await r.action('sources')
  const positions = await p.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    return window.endObservation()
  })
  assert.ok(
    positions.length <= 1,
    'The first source link jumped after initial placement ' + positions,
  )
  assert.equal((await r.inspect('a.block')).href, 'https://www.rfc-editor.org/rfc/rfc9110.html')
  await dismiss(p, r)
  log('Primary-source resolution for an RFC without navigation')
  const miles = await bar(p, '#punctuation', '12.5 miles,')
  await miles.action('convert')
  await uiText(miles, '.panel', /20\.1168/)
  await miles.action('formats')
  assert.match((await miles.inspect('[data-format="plain"] small')).text, /12\.5 miles,$/)
  await dismiss(p, miles)
  const wrapped = await bar(p, '#punctuation', '[RFC 9110].')
  await wrapped.action('sources')
  assert.equal(
    (await wrapped.inspect('a.block')).href,
    'https://www.rfc-editor.org/rfc/rfc9110.html',
  )
  assert.equal((await wrapped.inspect('.query-text')).text, '[RFC 9110].')
  await dismiss(p, wrapped)
  log('Sentence punctuation is ignored for recognition and retained in copy and search')
  const clip = await bar(p, '#quote', 'A single line about where to begin tomorrow')
  await clip.action('formats')
  for (const f of ['plain', 'clean', 'markdown', 'source', 'link'])
    assert.ok(await clip.inspect('[data-format="' + f + '"]'))
  await shot(p, 'copy')
  await dismiss(p, clip)
  const denied = await page('/no-clipboard.html?id=20&utm_source=secret#reading')
  const restricted = await bar(denied, '#words', 'attention residue')
  await restricted.action('formats')
  await restricted.click('[data-format="markdown"]')
  const manual = await waitFor(
    () => restricted.inspect('textarea'),
    (r) => !!r?.value,
  )
  assert.match(manual.value, /^> attention residue/)
  assert.match(manual.value, /\?id=20#reading/)
  assert.ok(!manual.value.includes('utm_source'))
  await dismiss(denied, restricted)
  await denied.close()
  log('Copy formats and honest blocked-clipboard fallback with sanitized source')
  if (process.env.CLIPBOARD_TEST === '1') {
    await p.bringToFront()
    const copy = await bar(p, '#words', 'attention residue')
    // Exercise the normal user gesture with Chrome's default write policy.
    // Grant the test origin read access only after a successful write.
    await copy.action('copy')
    await uiText(copy, '.toast', /Copied/)
    try {
      await browser.defaultBrowserContext().overridePermissions(origin, ['clipboard-read'])
      // Return only equality against our just-written fixture.
      assert.equal(
        await p.evaluate(
          async () => (await navigator.clipboard.readText()) === 'attention residue',
        ),
        true,
      )
      await dismiss(p, copy)
    } finally {
      await browser.defaultBrowserContext().clearPermissionOverrides()
    }
    log('Actual clipboard write and test-only equality check')
  }
  await configure({ locale: 'zh-CN', theme: 'dark' })
  await p.bringToFront()
  const zh = await bar(p, '#sample', 'API')
  assert.equal((await zh.inspect()).theme, 'dark')
  assert.equal((await zh.inspect()).actions[0], 'translate')
  await zh.action('translate')
  await uiText(zh, '.panel', /应用程序编程接口/)
  await shot(p, 'dark-zh')
  await dismiss(p, zh)
  await p.close()
  log('Simplified Chinese and dark theme')
}
