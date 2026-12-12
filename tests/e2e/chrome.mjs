// Real Chrome with an unpacked extension and a disposable user data directory.
// No external web pages, language packs, provider calls or accounts are needed.
import { launch, fixture, surface, selectText, waitFor, delay, out, shot } from './harness.mjs'
import assert from 'node:assert/strict'
import { records } from './records.mjs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import path from 'node:path'
const { browser, extension, home } = await launch(undefined, undefined, false)
const { origin, stop } = await fixture()
const report = {
  chrome: await browser.version(),
  version: extension.version,
  passed: [],
  errors: [],
  requests: [],
}
const log = (label) => {
  console.log('✓ ' + label)
  report.passed.push(label)
}
const downloads = await mkdtemp(path.join(out, 'downloads-'))
let current
async function page(url, width = 1280, height = 800) {
  const p = await browser.newPage()
  current = p
  if (width !== 1280 || height !== 800) await p.setViewport({ width, height, deviceScaleFactor: 1 })
  p.setDefaultTimeout(5500)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' && m.location().url?.startsWith(home))
      report.errors.push(m.text().slice(0, 160))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !/^(?:127\.0\.0\.1|localhost)$/.test(new URL(r.url()).hostname))
      report.requests.push(new URL(r.url()).origin)
  })
  await p.goto(url.startsWith('/') ? origin + url : url)
  await delay(125)
  return p
}
const settings = await page(home + 'options.html')
const { read: storage, seed } = await records(settings)
async function configure(patch = {}) {
  await seed({ settings: { locale: 'en', target: 'zh', ...patch } })
  await delay(70)
}
async function command() {
  // Deliver the same in-extension message as chrome.commands. This checks
  // focus ownership and keyboard use, independently of OS key bindings.
  await settings.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    await chrome.tabs.sendMessage(tab.id, { cue: 'show' })
  })
}
async function bar(p, selector, sub, frame = p.mainFrame()) {
  current = p
  await selectText(p, selector, sub, frame)
  const ui = await surface(p, frame)
  const b = await ui.inspect()
  const actions = b.actions.filter((a) => a !== 'formats')
  assert.ok(actions.length >= 3 && actions.length <= 5, JSON.stringify(actions))
  assert.equal(actions.at(-1), 'more')
  assert.ok(b.width > 1 && b.x >= -1 && b.y >= -1, 'bar is visible')
  return ui
}
async function act(ui, key) {
  if ((await ui.inspect()).actions.includes(key)) return ui.action(key)
  await ui.action('more')
  return ui.click('[data-extra="' + key + '"]')
}
async function inactive(p, frame = p.mainFrame()) {
  await delay(190)
  assert.equal(await frame.$('[data-selectcue]'), null, 'Toolbar should be closed')
}
async function dismiss(p, ui) {
  await ui.detach()
  await p.mouse.click(3, 3)
  await p.waitForSelector('[data-selectcue]', { hidden: true })
}
const uiText = (ui, sel, pattern) =>
  waitFor(
    async () => (await ui.inspect(sel))?.text,
    (x) => !!x && pattern.test(x),
    5500,
  )
const context = {
  browser,
  extension,
  home,
  origin,
  settings,
  configure,
  command,
  storage,
  seed,
  page,
  bar,
  act,
  uiText,
  inactive,
  dismiss,
  downloads,
  log,
  point: (p) => (current = p),
}
try {
  const cdp = await browser.target().createCDPSession()
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
  const worker = (await extension.workers())[0]
  if (worker) {
    const session = worker.client
    await session.send('Network.enable')
    session.on('Network.requestWillBeSent', ({ request }) => {
      if (/^https?:/.test(request.url)) report.requests.push(new URL(request.url).origin)
    })
  }
  const perms = await settings.evaluate(() => chrome.permissions.getAll())
  assert.deepEqual(perms.permissions.sort(), ['sidePanel', 'storage'])
  const commands = await settings.evaluate(() => chrome.commands.getAll())
  for (const name of ['show-actions', 'open-clips'])
    assert.ok(commands.some((c) => c.name === name))
  log('MV3 installed with storage and sidePanel. Both commands registered')
  await (await import('./consent.mjs')).run(context)
  const suites = process.argv.slice(2)
  for (const name of [
    'actions',
    'language',
    'setup',
    'boundaries',
    'reading',
    'keyboard',
    'zoom',
    'preferences',
    'clips',
    'import',
    'cards',
    'accessibility',
  ]) {
    if (suites.length && !suites.includes(name)) continue
    await configure()
    console.log('Checking ' + name)
    await (await import('./' + name + '.mjs')).run(context)
  }
  assert.deepEqual(report.requests, [], 'No unexpected external requests')
  assert.deepEqual(report.errors, [], 'No runtime errors')
  log('No uncaught page errors or web requests from local scenarios')
} catch (e) {
  report.failure = e.message
  if (current && !current.isClosed()) {
    try {
      await shot(current, 'failure')
      console.error(
        'Page',
        current.url().replace(home, 'extension/'),
        await current.evaluate(() => getSelection()?.toString().slice(0, 70)),
      )
      if (await current.$('[data-selectcue]')) {
        const ui = await surface(current)
        console.error((await ui.inspect()).text.slice(0, 300))
        await ui.detach()
      }
    } catch {}
  }
  throw e
} finally {
  await writeFile(
    path.join(out, 'chrome' + (process.argv[2] ? '-partial' : '') + '.json'),
    JSON.stringify(report, null, 2),
  )
  await browser.close()
  stop()
}
