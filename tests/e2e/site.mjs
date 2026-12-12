// Run against the generated directory by default. --public is a signed-out,
// read-only check of the published GitHub Pages site.
import { relative, join, sep } from 'node:path'
import { createServer } from 'node:http'
import { readFile, readdir, mkdtemp } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { exportClipFile } from './clip-export.mjs'
import { launch, selectText, surface, waitFor, shot, out } from './harness.mjs'
import { route, repo, url } from '../../site/page.mjs'

const published = process.argv.includes('--public')
const base = new URL(url).pathname
const folder = 'artifacts/site/'
const pages = ['', 'guide/', 'privacy/', 'zh/', 'zh/guide/', 'zh/privacy/']
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const axe = await readFile('node_modules/axe-core/axe.min.js', 'utf8')
const files = new Map()
const errors = []
const links = new Set()
for (const file of await readdir(folder, { recursive: true, withFileTypes: true })) {
  assert.ok(!file.isSymbolicLink())
  if (!file.isFile() || file.name.startsWith('.')) continue
  const name = relative(folder, join(file.parentPath, file.name)).split(sep).join('/')
  files.set(
    base + name.replace(/index\.html$/, ''),
    await readFile(file.parentPath + '/' + file.name),
  )
}
const sitemap = files.get(base + 'sitemap.xml').toString()
for (const page of pages) assert.ok(sitemap.includes('<loc>' + url + page + '</loc>'))

async function localServer() {
  const mime = {
    js: 'text/javascript',
    css: 'text/css',
    png: 'image/png',
    txt: 'text/plain',
    xml: 'application/xml',
  }
  const server = createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname
    if (!files.has(name)) return res.writeHead(404).end()
    res.setHeader('Content-Type', (mime[name.split('.').at(-1)] || 'text/html') + '; charset=utf-8')
    res.end(files.get(name))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return server
}
const {
  browser,
  home: extensionBase,
  extension,
} = await launch(undefined, undefined, true, !published)
const server = published ? null : await localServer()
const root = server ? 'http://127.0.0.1:' + server.address().port + base : url
async function scan(p, title) {
  const results = await p.evaluate(async () => {
    const audit = await window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    })
    return audit.violations.map((x) => [
      x.id,
      x.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
    ])
  })
  if (results.length) errors.push([title, results])
}
async function practice(p, selector, phrase, action, check, image) {
  await p.$eval(selector, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await selectText(p, selector, phrase)
  assert.equal(await p.evaluate(() => getSelection().toString().trim()), phrase)
  const ui = await surface(p)
  try {
    const buttons = (await ui.inspect()).actions.filter((k) => k !== 'formats')
    assert.ok(buttons.length >= 3 && buttons.length <= 5)
    if (buttons.includes(action)) await ui.action(action)
    else {
      await ui.action('more')
      await ui.click('[data-extra="' + action + '"]')
    }
    await waitFor(
      () => ui.inspect(action === 'save' ? '.toast' : '.panel'),
      (panel) => panel && check.test(panel.text),
    )
    await shot(p, 'site-' + image)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Escape')
    await p.mouse.click(2, 2)
    await waitFor(
      () => p.$('[data-selectcue]'),
      (el) => !el,
    )
  } finally {
    await ui.detach()
  }
}
async function collect(p) {
  const source = 'zh/guide/'
  await p.goto(root + source)
  const first = '写下明天从何处继续，未完的思绪便有了归处。'
  await practice(p, 'blockquote:nth-of-type(4) strong', first, 'save', /Undo/, 'save-first')
  const address = await p.$eval('.document a[href$="read/"]', (a) => a.href)
  assert.equal(address, root + 'read/')
  const next = await browser.newPage()
  await next.goto(address)
  const second =
    'Sometimes the most useful thing you can put between two tasks is a little empty space.'
  await practice(next, '#prose p:last-child', second, 'save', /Undo/, 'save-second')
  await extension.triggerAction(next)
  async function openPage(name) {
    const target = await browser.waitForTarget((t) => t.url() === extensionBase + name + '.html', {
      timeout: 6000,
    })
    return target.asPage()
  }
  const popup = await openPage('popup')
  await popup.waitForFunction(() => document.querySelector('.clips .total')?.textContent === '2', {
    timeout: 5500,
  })
  await popup.click('.clips')
  const panel = await openPage('panel')
  await panel.waitForSelector('article:nth-child(2)', { timeout: 5500 })
  await panel.select('.selection select', 'oldest')
  // The native panel can mount at width 0 during Chrome's opening animation.
  await panel.waitForFunction(
    () =>
      innerWidth > 100 &&
      document.querySelector('.selection button')?.getBoundingClientRect().width > 0,
    { timeout: 5000 },
  )
  await shot(panel, 'site-clips')
  await panel.click('.selection button')
  assert.equal(await panel.$eval('.export button', (b) => b.innerText), 'Export selected · 2')
  const files = await mkdtemp(join(out, 'site-export-'))
  const file = await exportClipFile(panel, files, 'md')
  const text = await readFile(file, 'utf8')
  assert.ok(text.includes('> ' + first) && text.includes('> ' + second))
  assert.ok(text.indexOf(first) < text.indexOf(second))
  assert.ok(text.includes(root + source) && text.includes(address))
  console.log('Guide and reader exported from the popup and Clips with both source links')
}
try {
  const p = await browser.newPage()
  p.on('request', (req) => {
    if (!req.url().startsWith(root) && !req.url().startsWith('data:'))
      errors.push(['unexpected request', req.url()])
  })
  p.on('response', (res) => {
    if (res.status() >= 400) errors.push([res.status(), res.url()])
  })
  p.on('pageerror', (e) => errors.push(['page error', e.message]))
  for (const path of [...pages, 'read/', 'read/?p=2', 'read/?p=3']) {
    const zh = path.startsWith('zh/')
    const locale = zh ? 'zh-CN' : 'en'
    const reader = path.startsWith('read/')
    const home = path === route('index', zh)
    const kind = home
      ? 'index'
      : reader
        ? 'read' + (path.at(-1) === '/' ? 1 : path.at(-1))
        : path.split('/').at(-2)
    const id = locale + '-' + kind
    const res = await p.goto(root + path, { waitUntil: 'load', timeout: 35000 })
    assert.ok(res.ok() || res.status() === 304, path)
    assert.equal(await p.$eval('html', (el) => el.lang), locale)
    assert.ok((await p.$eval('h1', (el) => el.innerText)).trim())
    const anchors = await p.$$eval('a[href],link[rel=stylesheet],img', (els) =>
      els.map((e) => e.href || e.src),
    )
    for (const href of anchors) {
      const link = new URL(href)
      if (href.startsWith(root)) {
        assert.ok(files.has(link.pathname), 'Missing ' + href)
        if (link.hash)
          assert.ok(
            files
              .get(link.pathname)
              .includes('id="' + decodeURIComponent(link.hash.slice(1)) + '"'),
            href,
          )
      } else assert.ok(href.startsWith('https://'), 'Insecure link ' + href)
      links.add(href)
    }
    if (!reader) {
      assert.equal(await p.$eval('[rel=canonical]', (l) => l.href), url + path)
      assert.equal(await p.$eval('a.locale', (l) => l.href), root + route(kind, !zh))
      assert.deepEqual(
        await p.$$eval('[rel=alternate]', (ls) => ls.map((l) => l.href)),
        [false, true, false].map((c) => url + route(kind, c)),
      )
      assert.ok(await p.$eval('meta[name=description]', (m) => m.content.length >= 20))
    }
    await p.evaluate(axe)
    for (const width of [320, 360, 390, 545, 546, 720, 768, 960, 961, 1024, 1152, 1280, 1440]) {
      await p.setViewport({ width, height: width > 780 ? 860 : 844, deviceScaleFactor: 1 })
      const problem = await p.evaluate(() => {
        const doc = document.documentElement
        if (doc.scrollWidth > innerWidth + 1) return ['overflow', doc.scrollWidth]
        if ([...document.images].some((i) => !i.complete || !i.naturalWidth)) return ['image']
        const title = document.querySelector('h1').getBoundingClientRect()
        const pic = document.querySelector('figure')?.getBoundingClientRect()
        if (pic && title.bottom > pic.top && title.right > pic.left + 1) return ['title']
        return null
      })
      if (problem) errors.push([id, width, problem])
      if (width === 390 || width === 1280) await scan(p, id + width)
      if ([390, 1440].includes(width)) await shot(p, 'site-' + id + '-' + width)
    }
    if (home) {
      const download = repo + '/releases/download/v' + version + '/selectcue-' + version + '.zip'
      assert.equal(await p.$eval('a.primary', (a) => a.href), download)
      const info = await p.$eval('script[type="application/ld+json"]', (e) =>
        JSON.parse(e.textContent),
      )
      assert.equal(info.downloadUrl, download)
      assert.equal(info.url, url + path)
      assert.equal(info.screenshot, url + 'assets/' + (zh ? 'zh_CN' : 'en') + '/01-translate.png')
      for (let i = 1; i <= 5; i++) {
        const btn = '.switches button:nth-child(' + i + ')'
        await p.click(btn)
        await p.$eval('.picture img', (i) => i.decode())
        assert.equal(await p.$eval('.picture img', (i) => i.naturalWidth), 1280)
        assert.equal(
          await p.$eval('.picture img', (i) => i.src),
          await p.$eval(btn, (b) => new URL(b.dataset.src, location.href).href),
        )
        assert.equal(
          await p.$eval('.switches [aria-pressed=true]', (b) => b.dataset.hint),
          await p.$eval('figcaption', (el) => el.innerText),
        )
      }
      await p.click('.picture')
      await p.waitForSelector('dialog[open]')
      await p.keyboard.press('ArrowRight')
      await p.$eval('dialog img', (i) => i.decode())
      assert.match(await p.$eval('dialog img', (i) => i.src), /01-translate\.png$/)
      await scan(p, id + ' modal')
      await p.keyboard.press('Escape')
      await p.waitForSelector('dialog[open]', { hidden: true })
      await p.waitForFunction(() => document.activeElement.matches('.picture'))
      await p.$$eval('details', (items) => items.forEach((item) => (item.open = true)))
      await scan(p, id + ' FAQ')
      await practice(p, '#practice mark', '12.5 miles', 'convert', /20\.1168/, locale + '-convert')
      await practice(
        p,
        '#practice mark:nth-of-type(2)',
        'attention residue',
        'translate',
        /residuo de atención/,
        locale + '-translate',
      )
    }
    if (kind === 'guide') {
      await practice(
        p,
        'blockquote:nth-of-type(3) strong',
        'RFC 9110',
        'sources',
        /rfc-editor\.org/i,
        locale + '-source',
      )
    }
    console.log(id, 'checked')
  }
  await collect(p)
  console.log(links.size, 'distinct references')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server?.close()
}
