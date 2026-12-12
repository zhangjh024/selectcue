// Check the generated publisher handoff without touching the user's clipboard.
import puppeteer from 'puppeteer-core'
import { readFile, mkdir, access } from 'node:fs/promises'
import { pathToFileURL, fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import path from 'node:path'
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const directory = path.resolve('artifacts/store/selectcue-' + version)
await mkdir('artifacts/qa', { recursive: true })
const b = await puppeteer.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' }),
  headless: true,
  pipe: true,
  defaultViewport: { width: 1360, height: 960 },
})
const p = await b.newPage()
const issues = []
p.on('pageerror', (err) => issues.push(err.message))
p.on('request', (req) => {
  if (!req.url().startsWith('file:')) issues.push(req.url())
})
p.on('console', (msg) => {
  if (msg.type() === 'error') issues.push(msg.text().slice(0, 200))
})
try {
  await p.goto(pathToFileURL(path.join(directory, 'index.html')).href)
  await p.evaluate(async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (v) => {
          window.copied = v
        },
      },
    })
    const imgs = Array.from(document.images)
    for (const img of imgs) img.loading = 'eager'
    await Promise.all(imgs.map((img) => img.decode()))
  })
  for (const url of await p.$$eval('a', (links) => links.map((el) => el.href))) {
    const local = fileURLToPath(url)
    assert.ok(local.startsWith(directory + path.sep))
    await access(local)
  }
  assert.equal(await p.$$eval('.gallery img', (imgs) => imgs.length), 10)
  assert.match(await p.$eval('h1', (el) => el.innerText), /SelectCue/)
  assert.equal(await p.$$eval('[data-copy]', (nodes) => nodes.length), 14)
  assert.deepEqual(await p.$$eval('#privacy textarea', (nodes) => nodes.map((n) => n.value)), [
    'https://zhangjh024.github.io/selectcue/',
    'https://github.com/zhangjh024/selectcue/issues',
    'https://zhangjh024.github.io/selectcue/privacy/',
  ])
  await p.screenshot({ path: 'artifacts/qa/store-kit.png' })
  await p.click('[data-target="zh_CN"]')
  await p.click('[data-lang="zh_CN"] button')
  assert.equal(await p.evaluate(() => window.copied), 'SelectCue 划词助手')
  await p.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: async () => {
        throw Error()
      },
    })
  })
  await p.click('#review [data-copy]')
  assert.equal(
    await p.evaluate(() => {
      const box = document.querySelector('#review textarea')
      return (
        document.activeElement === box && box.selectionEnd - box.selectionStart === box.value.length
      )
    }),
    true,
  )
  for (const w of [1360, 888, 380, 320]) {
    await p.setViewport({ width: w, height: 812 })
    await p.evaluate(() => scrollTo(0, 0))
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w)
    if (w === 380) await p.screenshot({ path: 'artifacts/qa/store-kit-narrow.png' })
  }
  assert.deepEqual(issues, [])
  console.log('✓ Local handoff, 14 copy fields, 13 store assets, local links and narrow screens')
} finally {
  await b.close()
}
