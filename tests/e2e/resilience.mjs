// Deterministic failures in an installed extension, independent of provider uptime.
// Chrome's test profile blocks public DNS. Only loopback documents can load.
import assert from 'node:assert/strict'
import { delay, fixture, launch, selectText, surface, waitFor } from './harness.mjs'
const { browser, extension } = await launch(undefined, undefined, true, true)
const { origin, stop } = await fixture()
const requests = [],
  errors = []
const queue = []
const daily = 'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR'
const table = (date) =>
  ['USD', 'CNY', 'JPY', 'GBP', 'CHF'].map((quote) => ({ base: 'EUR', quote, date, rate: 2 }))
const wiki = 'https://en.wikipedia.org/w/api.php'
const papers = 'https://api.crossref.org/works'
const dictionary = 'https://api.dictionaryapi.dev/api/v2/entries/en/attention'
const recent = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10)
const older = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10)
const article = {
  query: { search: [{ pageid: 75, title: 'A slow result', snippet: 'A <span>study</span>' }] },
}
const paper = { message: { items: [{ title: ['A newer paper'], DOI: '10.1234/reading' }] } }
try {
  const p = await browser.newPage()
  await p.goto(origin + '/?private=discard')
  await delay(160)
  const worker = (await extension.workers())[0]
  const client = worker.client
  async function respond({ request, requestId }) {
    requests.push(request.url)
    const response = queue.shift()
    try {
      assert.ok(response, 'Unrequested network operation')
      assert.equal(request.method, 'GET')
      assert.ok(
        !Object.keys(request.headers).some((k) => /^(cookie|authorization|referer)$/i.test(k)),
      )
      assert.ok(!request.url.includes('private'))
      const url = new URL(request.url)
      const route = url.origin + url.pathname
      if (response.url === wiki || response.url === papers) {
        assert.equal(route, response.url)
        assert.equal(
          url.searchParams.get(response.url === wiki ? 'srsearch' : 'query.bibliographic'),
          'attention residue',
        )
      } else assert.equal(request.url, response.url)
      if (response.until) await response.until
      if (response.offline)
        return await client.send('Fetch.failRequest', {
          requestId,
          errorReason: 'InternetDisconnected',
        })
      await client.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: response.code || 200,
        responseHeaders: [{ name: 'Content-Type', value: response.type || 'application/json' }],
        body: Buffer.from(response.raw ?? JSON.stringify(response.data ?? {})).toString('base64'),
      })
    } catch (e) {
      errors.push(e.message)
      await client.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {})
    }
  }
  client.on('Fetch.requestPaused', (ev) => void respond(ev))
  await client.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*/*' }] })
  const select = async (selector, text, action) => {
    await p.mouse.click(2, 2)
    await selectText(p, selector, text)
    const ui = await surface(p)
    await ui.action(action)
    return ui
  }
  const check = async (ui, pattern) => {
    const text = await waitFor(
      async () => (await ui.inspect('.panel'))?.text,
      (s) => s && pattern.test(s),
      6000,
    )
    assert.deepEqual(errors, [])
    return text
  }
  const click = async (ui, selector, response) => {
    const before = requests.length
    queue.push(response)
    await ui.click(selector)
    await waitFor(
      () => requests.length,
      (value) => value === before + 1,
    )
    assert.deepEqual(errors, [])
  }
  const currency = await select('#sample', '€24', 'convert')
  await check(currency, /Refresh ECB/)
  assert.equal(requests.length, 0)
  const refresh = '.panel button.olive.block'
  await click(currency, refresh, { url: daily, data: table(recent) })
  await check(currency, new RegExp(recent))
  for (const failure of [
    { offline: true },
    { code: 503 },
    { type: 'text/html' },
    { raw: '[invalid' },
    { data: table(older) },
    { data: table(recent).slice(0, 2) },
  ]) {
    await click(currency, refresh, { url: daily, ...failure })
    const text = await check(currency, /Refresh failed/)
    assert.ok(text.includes(recent) && !text.includes(older))
  }
  let unblock
  const gate = new Promise((resolve) => {
    unblock = resolve
  })
  await click(currency, refresh, { url: daily, data: table(recent), until: gate })
  const cold = await browser.newPage()
  await cold.goto(origin)
  await delay(160)
  await selectText(cold, '#sample', '€24')
  const twin = await surface(cold)
  await twin.action('convert')
  await check(twin, new RegExp(recent))
  const before = requests.length
  await twin.click(refresh)
  await check(twin, /Fetching ECB/)
  await delay(150)
  assert.equal(requests.length, before, 'coalesce concurrent refreshes')
  unblock()
  await check(twin, new RegExp(recent))
  await twin.detach()
  await cold.close()
  await p.bringToFront()
  await currency.detach()
  console.log(
    '✓ Offline, HTTP, malformed, older and incomplete tables leave the last verified rates in place',
  )

  console.log('✓ Two tabs share one explicit reference table refresh')
  const search = await select('#words', 'attention residue', 'search')
  const first = '.tools button:first-child',
    second = '.tools button:last-child'
  await click(search, first, { url: wiki, code: 429 })
  await check(search, /Rate limit/)
  for (const failure of [
    { offline: true },
    { raw: ' '.repeat(524288) + '{}' },
    { data: { error: { code: 'disabled' } } },
  ]) {
    await click(search, first, { url: wiki, ...failure })
    await check(search, /No connection/)
  }
  let finish
  const until = new Promise((resolve) => {
    finish = resolve
  })
  await click(search, first, { url: wiki, until, data: article })
  await click(search, second, { url: papers, data: paper })
  await check(search, /A newer paper/)
  finish()
  await delay(260)
  assert.doesNotMatch((await search.inspect('.panel')).text, /A slow result/)
  assert.equal((await search.inspect('.hit a')).href, 'https://doi.org/10.1234/reading')
  await click(search, first, { url: wiki, data: article })
  await check(search, /A slow result/)
  assert.equal((await search.inspect('.hit a')).href, 'https://en.wikipedia.org/?curid=75')
  await search.detach()
  console.log(
    '✓ Rate limitation, offline and oversized previews recover. A slow reply cannot replace a newer search.',
  )

  for (const [response, expected] of [
    [{ code: 429 }, /Rate limit/],
    [{ offline: true }, /Dictionary unavailable/],
    [{ code: 404 }, /No matching dictionary entry/],
  ]) {
    const word = await select('#words', 'attention', 'define')
    await click(word, '.panel .block', { url: dictionary, ...response })
    await check(word, expected)
    await word.detach()
  }
  assert.equal(queue.length, 0)
  assert.deepEqual(errors, [])
  console.log('✓ Online definitions distinguish rate limits, outages and missing entries')
} finally {
  await browser.close()
  stop()
}
