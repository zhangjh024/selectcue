// Optional read-only smoke test. Use only signed-out public documents, in a
// disposable Chrome profile. Never send phrases to search or speech providers.
import { launch, surface, selectText, delay, shot, out } from './harness.mjs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const cases = [
  ['wikipedia', 'https://en.wikipedia.org/wiki/Attention', 'main .mw-parser-output p,main h1'],
  ['github', 'https://github.com/microsoft/TypeScript', 'article p,article h2,article li'],
  ['mdn', 'https://developer.mozilla.org/en-US/docs/Web/API/Selection', 'main p,main h1'],
  ['hacker-news', 'https://news.ycombinator.com/newsguidelines.html', 'td,body'],
  ['arxiv', 'https://arxiv.org/abs/1706.03762', 'blockquote.abstract,h1.title'],
  [
    'stackoverflow',
    'https://stackoverflow.com/questions/11227809/why-is-processing-a-sorted-array-faster-than-processing-an-unsorted-array',
    'main .s-prose p,.s-prose p,#question-header h1',
  ],
  ['w3c', 'https://www.w3.org/TR/WCAG22/', 'main p,#abstract p,body p'],
  ['mdn-zh', 'https://developer.mozilla.org/zh-CN/docs/Web/API/Selection', 'main p,main h1'],
  ['vue-zh', 'https://cn.vuejs.org/guide/introduction.html', 'main p,.vp-doc p,article p'],
  [
    'chrome',
    'https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts',
    'main p,main h1',
  ],
  ['bbc', 'https://www.bbc.com/news', 'main p,main h2'],
  ['react', 'https://react.dev/learn', 'main p,article p'],
]
// Require a word in the local script so an English footer cannot pass the check.
const languages = [
  [
    'ar',
    'https://ar.wikipedia.org/wiki/اللغة_العربية',
    'main .mw-parser-output p',
    '[\\p{Script=Arabic}\\p{M}]{4,14}',
  ],
  [
    'he',
    'https://he.wikipedia.org/wiki/ירושלים',
    'main .mw-parser-output p',
    '[\\p{Script=Hebrew}\\p{M}]{4,14}',
  ],
  [
    'es',
    'https://es.wikipedia.org/wiki/Lectura',
    'main .mw-parser-output p',
    '[\\p{Script=Latin}]{6,14}',
  ],
  [
    'fa',
    'https://fa.wikipedia.org/wiki/زبان_فارسی',
    'main .mw-parser-output p',
    '[\\p{Script=Arabic}\\p{M}]{4,14}',
  ],
  [
    'fr',
    'https://developer.mozilla.org/fr/docs/Web/API/Selection',
    'main p',
    '[\\p{Script=Latin}]{6,14}',
  ],
  [
    'ja',
    'https://developer.mozilla.org/ja/docs/Web/API/Selection',
    'main p',
    '[\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Han}ー]{5,12}',
  ],
  [
    'de',
    'https://de.wikipedia.org/wiki/Lesen',
    'main .mw-parser-output p',
    '[\\p{Script=Latin}]{6,14}',
  ],
  ['ko', 'https://ko.react.dev/learn', 'main p,article p', '[\\p{Script=Hangul}]{3,8}'],
  [
    'hi',
    'https://hi.wikipedia.org/wiki/हिन्दी',
    'main .mw-parser-output p',
    '[\\p{Script=Devanagari}\\p{M}]{5,14}',
  ],
  [
    'th',
    'https://th.wikipedia.org/wiki/ภาษาไทย',
    'main .mw-parser-output p',
    '[\\p{Script=Thai}\\p{M}]{5,12}',
  ],
  [
    'pl',
    'https://pl.wikipedia.org/wiki/Tekst',
    'main .mw-parser-output li',
    '[\\p{Script=Latin}]{6,14}',
  ],
]
const international = process.argv.includes('--languages')
const subset = process.argv.slice(2).filter((x) => x !== '--languages')
const list = (international ? languages : cases).filter(
  ([site]) => !subset.length || subset.includes(site),
)
assert.ok(list.length, 'No matching public site checks')
const report = (international ? 'languages' : 'web') + (subset.length ? '-retry' : '') + '.json'
const { browser } = await launch()
const results = []
const version = await browser.version()
try {
  for (const [site, url, scope, pattern] of list) {
    const page = await browser.newPage()
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.location().url?.startsWith('chrome-extension://'))
        errors.push(msg.text().slice(0, 120))
    })
    try {
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 58000 })
      if (!res?.ok()) throw Error('HTTP ' + res?.status())
      // GitHub can restore its scroll position during delayed hydration.
      if (site === 'github')
        await page.waitForNetworkIdle({ idleTime: 550, timeout: 7500 }).catch(() => {})
      await delay(international ? 1800 : 1200)
      if (new URL(page.url()).hostname !== new URL(url).hostname)
        throw Error('Unexpected destination')
      const sample = await page.evaluate(
        async (selector, pattern) => {
          const word = pattern ? new RegExp(pattern, 'u') : /[\p{Script=Han}]{3,8}|[a-zA-Z]{6,16}/u
          const candidates = document.querySelectorAll(selector)
          if (
            /(just a moment|captcha|access denied|security check|not a robot)/i.test(document.title)
          )
            return
          for (const el of Array.from(candidates).slice(0, 25)) {
            if (!el.checkVisibility() || el.closest('a,button,[contenteditable=true]')) continue
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
            let node
            while ((node = walker.nextNode())) {
              if (node.parentElement.closest('a,button,style,script,[aria-hidden=true]')) continue
              const match = node.textContent.match(word)
              if (!match) continue
              const r = document.createRange()
              r.setStart(node, match.index)
              r.setEnd(node, match.index + match[0].length)
              let rect = r.getBoundingClientRect()
              if (rect.top < 100 || rect.bottom > innerHeight - 80) {
                scrollBy({ top: rect.top - 260, behavior: 'instant' })
                await new Promise(requestAnimationFrame)
                rect = r.getBoundingClientRect()
              }
              if (
                rect.width < 20 ||
                rect.height < 10 ||
                rect.top < 15 ||
                rect.bottom > innerHeight - 30 ||
                r.getClientRects().length > 1
              )
                continue
              if (
                !node.parentElement.contains(
                  document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2),
                )
              )
                continue
              const parts = []
              let n = node.parentElement
              while (n && n !== document.body) {
                parts.unshift(
                  n.localName +
                    ':nth-child(' +
                    (Array.from(n.parentElement.children).indexOf(n) + 1) +
                    ')',
                )
                n = n.parentElement
              }
              return {
                selector: 'body' + (parts.length ? ' > ' + parts.join(' > ') : ''),
                phrase: match[0],
                length: document.body.innerText.length,
              }
            }
          }
        },
        scope,
        pattern,
      )
      if (!sample) throw Error('No unobscured article text')
      await delay(100)
      await selectText(page, sample.selector, sample.phrase)
      const sel = await page.evaluate(() => getSelection().toString().trim())
      if (!sel || sel.toLowerCase() !== sample.phrase.toLowerCase())
        throw Error('Layout shifted or selection unavailable')
      const start = Date.now()
      const ui = await surface(page)
      const latency = Date.now() - start
      const bar = await ui.inspect()
      const actions = bar.actions.filter((a) => a !== 'formats')
      assert.ok(actions.length >= 3 && actions.length <= 5)
      assert.ok(bar.x >= 0 && bar.y >= 0 && bar.x + bar.width <= 1281 && bar.y + bar.height <= 801)
      const act = actions.includes('search') ? 'search' : 'more'
      await ui.action(act)
      const panel = await ui.inspect('.panel')
      assert.ok(
        panel.width > 140 && panel.height > 0 && panel.y >= 0 && panel.y + panel.height < 801,
      )
      if (act === 'search') assert.equal((await ui.inspect('.query-text')).text, sel)
      await shot(page, 'web-' + site)
      await page.keyboard.press('Escape')
      await delay(60)
      await page.keyboard.press('Escape')
      await delay(100)
      assert.equal(await page.$('[data-selectcue]'), null)
      await ui.detach()
      assert.deepEqual(errors, [])
      results.push({ site, url, status: 'pass', latency, actions })
    } catch (e) {
      results.push({ site, url, status: 'check', reason: e.message.slice(0, 150), errors })
      if (page.url().startsWith('https://'))
        try {
          await shot(page, 'issue-' + site)
        } catch {}
    } finally {
      await page.close()
      console.log(results.at(-1))
      await writeFile(path.join(out, report), JSON.stringify({ version, results }, null, 2))
    }
  }
} finally {
  await browser.close()
}
if (results.some((r) => r.status !== 'pass')) process.exitCode = 1
