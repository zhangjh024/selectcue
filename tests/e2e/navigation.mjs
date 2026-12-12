// Click through real navigation paths in Chrome without sending sample text to
// third parties. DNS is blocked outside loopback. DevTools supplies an empty
// destination at the document request stage. See services.mjs for live APIs.
import assert from 'node:assert/strict'
import { launch, fixture, selectText, surface, delay, waitFor } from './harness.mjs'
import { records } from './records.mjs'

const { browser, home } = await launch(undefined, undefined, true, true)
const { origin, stop } = await fixture()
const received = [],
  failures = []
const term = 'attention residue'
const sample = 'https://www.rfc-editor.org/rfc/rfc9110.html'
const root = await browser.target().createCDPSession()
async function intercept(session) {
  session.on('Fetch.requestPaused', ({ requestId, request }) => {
    received.push(request)
    void session
      .send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/html;charset=utf-8' }],
        body: Buffer.from(
          '<title>Test destination</title><link rel="icon" href="data:,"><p>Received</p>',
        ).toString('base64'),
      })
      .catch((e) => failures.push(e.message))
  })
  await session.send('Fetch.enable', {
    patterns: [{ urlPattern: 'https://*/*', resourceType: 'Document' }],
  })
  await session.send('Runtime.runIfWaitingForDebugger')
}

try {
  const prefs = await browser.newPage()
  await prefs.goto(home + 'options.html')
  const { seed } = await records(prefs)
  await seed({ settings: { locale: 'en', target: 'zh' } })
  const p = await browser.newPage()
  await p.goto(origin + '/?token=kept-private#reading')
  await delay(220)
  root.on('sessionattached', (s) => void intercept(s).catch((e) => failures.push(e.message)))
  await root.send('Target.setAutoAttach', {
    autoAttach: true,
    waitForDebuggerOnStart: true,
    flatten: true,
    filter: [{ type: 'page', exclude: false }, { exclude: true }],
  })

  async function select(selector, value, action) {
    await p.bringToFront()
    await p.mouse.click(1, 1)
    await selectText(p, selector, value)
    const ui = await surface(p)
    await ui.action(action)
    return ui
  }
  async function navigate(click, expected) {
    const before = received.length
    await click()
    const request = await waitFor(() => received[before], Boolean, 6000)
    assert.equal(request.url, expected)
    assert.equal(request.method, 'GET')
    assert.ok(!Object.keys(request.headers).some((key) => /^referer$/i.test(key)))
    assert.ok(!request.url.includes('kept-private'))
    const target = await browser.waitForTarget((t) => t.url() === expected, { timeout: 6000 })
    const child = await target.asPage()
    await child.waitForSelector('p', { timeout: 5000 })
    assert.deepEqual(await child.evaluate(() => [document.referrer, !!window.opener]), ['', false])
    await child.close()
    assert.equal(received.length, before + 1)
  }

  for (const [engine, base] of Object.entries({
    Google: 'https://www.google.com/search?q=',
    Bing: 'https://www.bing.com/search?q=',
    DuckDuckGo: 'https://duckduckgo.com/?q=',
    Baidu: 'https://www.baidu.com/s?wd=',
    GitHub: 'https://github.com/search?q=',
    YouTube: 'https://www.youtube.com/results?search_query=',
    Wikipedia: 'https://en.wikipedia.org/w/index.php?search=',
    Scholar: 'https://scholar.google.com/scholar?q=',
  })) {
    const ui = await select('#words', term, 'search')
    await ui.click('[data-engine="' + engine + '"]')
    await navigate(() => ui.click('.query button[type=submit]'), base + 'attention+residue')
    await ui.detach()
  }
  console.log('✓ All eight search engines receive the expected query without a referrer or opener')
  const translated = await select('#words', term, 'translate')
  await translated.click('.footer button.olive')
  await translated.click('[data-engine="Bing"]')
  await translated.click('.site')
  await navigate(
    () => translated.click('.query button[type=submit]'),
    'https://www.bing.com/search?q=site%3A127.0.0.1+' + encodeURIComponent('注意力残留'),
  )
  await translated.detach()
  const reference = await select('#sample', 'RFC 9110', 'sources')
  await navigate(() => reference.click('.source-result a'), sample)
  await reference.detach()
  console.log('✓ Translated site search and direct RFC destination')
  const edit = await select('#words', term, 'search')
  await edit.click('[data-engine="Google"]')
  await edit.click('.query button[title*="Edit"]')
  const panel = await (
    await browser.waitForTarget((t) => t.url() === home + 'panel.html', { timeout: 6000 })
  ).asPage()
  await panel.waitForSelector('dialog[open] textarea', { timeout: 5000 })
  await panel.keyboard.type('step #1 + tea & milk')
  const editedURL = 'https://www.google.com/search?q=step+%231+%2B+tea+%26+milk'
  const known = new Set((await browser.pages()).map((tab) => tab.target()))
  await panel.keyboard.press('Enter')
  await panel.waitForSelector('dialog', { hidden: true, timeout: 4000 })
  // A chrome.tabs.create navigation can begin before the browser attaches a
  // Fetch session. External DNS stays disabled. The history entry records
  // the actual destination both on the mock response and on a network error.
  const destination = await waitFor(
    async () => (await browser.pages()).find((tab) => !known.has(tab.target())),
    Boolean,
  )
  const inspector = await destination.createCDPSession()
  const entry = await waitFor(
    async () => {
      const { entries, currentIndex } = await inspector.send('Page.getNavigationHistory')
      return entries[currentIndex]?.url
    },
    (url) => url === editedURL,
  )
  assert.equal(entry, editedURL)
  await inspector.detach()
  assert.ok(received.length === 10 || (received.length === 11 && received[10].url === editedURL))
  await edit.detach()
  assert.deepEqual(failures, [])
  console.log('✓ Edited panel query preserves punctuation, no extra navigations')
} finally {
  await root.detach().catch(() => {})
  await browser.close()
  stop()
}
