// Local, signed-out Chrome captures. Every visible extension control belongs
// to the installed build. No text, screenshot or asset is fetched from the web.
import assert from 'node:assert/strict'
import { mkdir, readFile, copyFile } from 'node:fs/promises'
import { launch, selectText, surface, delay, waitFor } from '../tests/e2e/harness.mjs'
import { promo } from './tiles.mjs'
const dir = 'docs/store'
const { browser, home } = await launch()
const origins = ['https://fieldnotes.example', 'https://walking.example', 'https://notes.example']
const sample = {
  '/': 'index.html',
  '/reading.css': 'reading.css',
  '/reading.js': 'reading.js',
  '/landscape.js': 'landscape.js',
}
const high = { width: 1024, height: 640, deviceScaleFactor: 1.25 }
const normal = { width: 1280, height: 800, deviceScaleFactor: 1 }
const settle = (p) =>
  p.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
  })
const original =
  'A single line about where to begin tomorrow gives an unfinished thought a place to rest.'
async function capture(p, file) {
  await p.mouse.move(4, 4)
  await settle(p)
  await delay(220)
  const bytes = await p.screenshot({ path: file + '.png', type: 'png' })
  const data = Buffer.from(bytes)
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1280, 800])
  console.log(file)
}
async function article(i) {
  const p = await browser.newPage()
  await p.setViewport(high)
  // Use reserved .example origins so screenshots show readable sources
  // without local file paths, user data or third-party branding.
  await p.setRequestInterception(true)
  p.on('request', async (req) => {
    const u = new URL(req.url())
    const file = sample[u.pathname]
    if (!origins.includes(u.origin) || !Object.hasOwn(sample, u.pathname)) return req.abort()
    const type = file.endsWith('.js')
      ? 'text/javascript'
      : file.endsWith('.css')
        ? 'text/css'
        : 'text/html'
    await req.respond({
      status: 200,
      contentType: type + '; charset=utf-8',
      body: await readFile('docs/demo/' + file),
    })
  })
  await p.goto(origins[i - 1] + '/?p=' + i)
  await p.waitForSelector('#prose p')
  await settle(p)
  await delay(120)
  return p
}
async function invoke(p, paragraph, text, command) {
  await p.bringToFront()
  await p.mouse.click(5, 5)
  await selectText(p, '#prose p:nth-child(' + paragraph + ')', text)
  assert.equal(await p.evaluate(() => getSelection().toString().trim()), text)
  const ui = await surface(p)
  if ((await ui.inspect()).actions.includes(command)) await ui.action(command)
  else {
    await ui.action('more')
    await ui.click('[data-extra="' + command + '"]')
  }
  return ui
}
async function keep(p, paragraph, text) {
  const ui = await invoke(p, paragraph, text, 'save')
  await waitFor(
    async () => (await ui.inspect('.toast')).text,
    (s) => /Saved|已暂存/.test(s),
  )
  await ui.detach()
  await p.mouse.click(5, 5)
}

try {
  await mkdir(dir, { recursive: true })
  await copyFile('dist/icons/icon-128.png', dir + '/icon-128.png')
  if (!process.argv.includes('tiles')) {
    const prefs = await browser.newPage()
    await prefs.goto(home + 'options.html')
    const cases = process.argv.slice(2)
    for (const locale of ['en', 'zh-CN']) {
      if (cases.length && !cases.includes(locale)) continue
      const zh = locale === 'zh-CN'
      const prefix = dir + '/' + (zh ? 'zh_CN' : 'en') + '/'
      await mkdir(prefix, { recursive: true })
      await prefs.evaluate(
        async ({ locale, zh }) => {
          await chrome.storage.local.set({
            clips: [],
            settings: { locale, target: zh ? 'zh' : 'es', theme: 'light' },
          })
        },
        { locale, zh },
      )
      const a = await article(1)
      const translation = await invoke(a, 1, 'attention residue', 'translate')
      await waitFor(
        async () => (await translation.inspect('.em'))?.text,
        (v) => v === (zh ? '注意力残留' : 'residuo de atención'),
      )
      await capture(a, prefix + '01-translate')
      await translation.detach()
      await keep(a, 3, original)
      const b = await article(2)
      const conversion = await invoke(b, 1, '12.5 miles', 'convert')
      await capture(b, prefix + '02-convert')
      await conversion.detach()
      await keep(
        b,
        1,
        'We walked 12.5 miles before the first patch of silver appeared between the trees.',
      )
      const c = await article(3)
      const sources = await invoke(c, 1, 'RFC 9110', 'sources')
      assert.equal(
        (await sources.inspect('a.block')).href,
        'https://www.rfc-editor.org/rfc/rfc9110.html',
      )
      await capture(c, prefix + '03-source')
      await sources.detach()
      await keep(c, 4, 'I kept the sentence and its source together.')
      const clips = await browser.newPage()
      await clips.setViewport(normal)
      await clips.goto(home + 'panel.html')
      await clips.waitForSelector('article:nth-child(3)')
      await clips.click('.selection button')
      await capture(clips, prefix + '04-clips')
      const loaded = browser.waitForTarget((t) => t.url().startsWith(home + 'share.html'), {
        timeout: 6000,
      })
      await clips.click('article:nth-child(3) .meta button:nth-child(2)')
      const card = await (await loaded).asPage()
      await card.setViewport(normal)
      await card.bringToFront()
      await card.waitForSelector('canvas')
      await card.click('aside section:nth-child(2) input')
      await card.focus('.dual textarea')
      await card.keyboard.sendCharacter(
        zh
          ? '写下明天从何处继续，未完的思绪便有了归处。'
          : 'Una línea sobre dónde empezar mañana le da a una idea inconclusa un lugar para descansar.',
      )
      await card.click('h1')
      await capture(card, prefix + '05-card')
      await card.close()
      await clips.close()
      await c.close()
      await b.close()
      await a.close()
    }
    await prefs.close()
  }
  if (!process.argv[2] || process.argv.includes('tiles')) await promo(browser, dir)
} finally {
  await browser.close()
}
