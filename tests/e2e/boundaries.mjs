import { delay, selectText, surface, shot, waitFor } from './harness.mjs'
import assert from 'node:assert/strict'
export async function run({
  page,
  command,
  bar,
  uiText,
  act,
  inactive,
  dismiss,
  configure,
  origin,
  log,
}) {
  const long = await page('/?id=42&utm_campaign=' + 'x'.repeat(6500))
  const demo = await bar(long, '#walk', '12.5 miles')
  await demo.action('formats')
  const formatted = (await demo.inspect('[data-format="link"] small')).text
  assert.ok(formatted.includes('/?id=42)') && !formatted.includes('utm_campaign'))
  await dismiss(long, demo)
  await long.close()
  log('Overlong tracking strings leave the toolbar and clean attribution intact')
  const p = await page('/complex.html')
  for (const s of ['#field', '#role', '#skip', '#ide', '.sensitive']) {
    await selectText(p, s)
    await inactive(p)
    await p.mouse.click(3, 3)
  }
  for (const s of ['#pass', '#text']) {
    await p.click(s)
    await p.$eval(s, (input) => input.select())
    await command()
    await inactive(p)
  }
  await p.mouse.click(3, 3)
  for (const [start, end] of [
    ['#start', '#end'],
    ['#ordinary', '#start'],
  ]) {
    await p.evaluate(
      (a, b) => {
        const s = getSelection()
        const end = document.querySelector(b).firstChild
        s.setBaseAndExtent(document.querySelector(a).firstChild, 0, end, end.length)
      },
      start,
      end,
    )
    await command()
    await inactive(p)
  }
  log('Editors, exclusion markers, sensitive values and selections spanning excluded elements')
  await p.mouse.click(3, 3)
  const ui = await bar(p, '#ordinary', 'A passage')
  await p.keyboard.press('Escape')
  await inactive(p)
  await ui.detach()
  await p.evaluate(() => {
    const r = getSelection().getRangeAt(0).getBoundingClientRect()
    window.spot = [r.x + 9, r.y + 6]
  })
  await p.mouse.click(...(await p.evaluate(() => window.spot)))
  await inactive(p)
  await p.mouse.click(3, 3)
  await selectText(p, '#ordinary', 'outside')
  await p.mouse.click(3, 3)
  await inactive(p)
  await p.evaluate(() => {
    const el = document.querySelector('#ordinary'),
      s = getSelection()
    s.setBaseAndExtent(el.firstChild, 0, el.firstChild, 6)
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  await inactive(p)
  await command()
  const keys = await surface(p)
  assert.equal((await keys.inspect()).active, (await keys.inspect()).actions[0])
  await p.keyboard.press('End')
  assert.equal((await keys.inspect()).active, 'more')
  await p.keyboard.press('ArrowRight')
  assert.equal((await keys.inspect()).active, (await keys.inspect()).actions[0])
  await p.keyboard.press('End')
  await p.keyboard.press('Enter')
  await uiText(keys, '.panel', /More actions/)
  await p.keyboard.press('ArrowDown')
  assert.equal((await keys.inspect()).focus, 'BUTTON')
  await p.keyboard.press('Escape')
  assert.equal((await keys.inspect()).active, 'more')
  await p.keyboard.press('Escape')
  await inactive(p)
  await keys.detach()
  log(
    'Rapid dismissal, synthetic events, keyboard command dispatch, arrow navigation and two-level Escape',
  )
  await p.mouse.click(3, 3)
  const shadow = await bar(p, '#shadow >>> #nested', 'Shadow passage')
  await shadow.action('search')
  assert.equal((await shadow.inspect('.query-text')).text, 'Shadow passage')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await shadow.detach()
  await inactive(p)
  await command()
  const recovered = await surface(p)
  assert.equal((await recovered.inspect()).active, (await recovered.inspect()).actions[0])
  await dismiss(p, recovered)
  await p.evaluate(() => document.querySelector('dialog').showModal())
  const modal = await bar(p, '#dialogText', 'Inside a native dialog')
  const initialClicks = await p.evaluate(() => window.pageClicks)
  await modal.action('search')
  await uiText(modal, '.query-text', /Inside a native dialog/)
  assert.equal(await p.evaluate(() => window.pageClicks), initialClicks, 'no modal click-through')
  await shot(p, 'modal')
  await p.evaluate(() => document.querySelector('dialog').close())
  await inactive(p)
  await modal.detach()
  log('Open shadow root shortcut and native modal hit testing')
  const route = await bar(p, '#ordinary', 'outside')
  await p.evaluate(() => history.pushState(null, '', '/complex.html?id=2'))
  await inactive(p)
  await route.detach()
  await p.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.src = '/frame.html'
    document.querySelector('#frame').append(frame)
  })
  await p.waitForSelector('iframe')
  let frame = await (await p.$('iframe')).contentFrame()
  await frame.waitForSelector('#inner')
  await delay(200)
  const inner = await bar(p, '#inner', 'Hello there', frame)
  assert.equal(await p.$('[data-selectcue]'), null)
  await command()
  await waitFor(
    () => inner.inspect(),
    (r) => r.active === r.actions[0],
  )
  await p.mouse.click(3, 3)
  await inactive(p, frame)
  await inner.detach()
  await frame.evaluate(() => getSelection().removeAllRanges())
  await p.$eval('iframe', (el) => (el.style.width = '184px'))
  const tiny = await bar(p, '#inner', 'Hello there', frame)
  await act(tiny, 'save')
  await uiText(tiny, '.toast', /Undo/)
  const toast = await tiny.inspect('.toast')
  assert.ok(toast.scrollWidth <= toast.clientWidth + 1, 'toast fits narrow frame')
  await tiny.click('.toast button:last-child')
  await uiText(tiny, '.toast', /Removed/)
  await tiny.detach()
  await p.mouse.click(3, 3)
  const cross = origin.replace('127.0.0.1', 'localhost') + '/frame.html'
  await p.$eval(
    'iframe',
    (el, url) => {
      el.style.width = '520px'
      el.src = url
    },
    cross,
  )
  // A process swap can temporarily leave the old execution context attached.
  await waitFor(async () => {
    const candidate = p.frames().find((f) => f.url() === cross)
    return candidate?.evaluate(
      () => document.readyState === 'complete' && !!document.querySelector('#inner'),
    )
  }, Boolean)
  frame = await p.waitForFrame((f) => f.url() === cross)
  await delay(180)
  await frame.evaluate(() => getSelection().removeAllRanges())
  await selectText(p, '#inner', 'Hello there', frame)
  await frame.waitForSelector('[data-selectcue]')
  await configure({ exclude: ['127.0.0.1'] })
  await inactive(p, frame)
  await p.mouse.click(3, 3)
  await frame.evaluate(() => getSelection().removeAllRanges())
  await selectText(p, '#inner', 'Hello there', frame)
  await inactive(p, frame)
  await configure({ exclude: ['localhost'] })
  await p.mouse.click(3, 3)
  await frame.evaluate(() => getSelection().removeAllRanges())
  await selectText(p, '#inner', 'Hello there', frame)
  await inactive(p, frame)
  await p.close()
  log('SPA navigation, same- and cross-origin frames, both site lists and a 184px frame')
  await configure()
  const strict = await page('/strict.html', 820, 650)
  const code = await bar(strict, '#code', 'const count = 42')
  assert.equal((await code.inspect()).actions[0], 'copy')
  await code.action('formats')
  await shot(strict, 'strict')
  await strict.$eval('.scroll', (el) => (el.scrollTop = 900))
  await inactive(strict)
  await code.detach()
  await strict.$eval('.scroll', (el) => (el.scrollTop = 0))
  await strict.setViewport({ width: 360, height: 640, deviceScaleFactor: 2 })
  await delay(100)
  const narrow = await bar(strict, '#conversion', '24 km')
  await narrow.action('convert')
  await uiText(narrow, '.panel', /miles/i)
  const box = await narrow.inspect()
  assert.ok(box.x >= 0 && box.x + box.width <= 360 && box.y + box.height <= 640)
  await shot(strict, 'narrow')
  await dismiss(strict, narrow)
  await strict.close()
  const xml = await page('/data.xml')
  await xml.evaluate(() => getSelection().selectAllChildren(document.documentElement))
  await command().catch(() => {})
  await inactive(xml)
  await xml.close()
  log('Strict CSP, hostile CSS, nested scrolling, high-DPI narrow viewport and XML exclusion')
}
