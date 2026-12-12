import assert from 'node:assert/strict'
import { shot, waitFor } from './harness.mjs'

async function fits(p, ui) {
  const [left, top, right, bottom] = await p.evaluate(() => {
    const { offsetLeft: x, offsetTop: y, width, height } = visualViewport
    return [x, y, x + width, y + height]
  })
  for (const selector of ['.surface', '.bar', '.panel']) {
    const r = await ui.inspect(selector)
    assert.ok(
      r.width > 0 &&
        r.height > 0 &&
        r.x >= left &&
        r.y >= top &&
        r.x + r.width <= right &&
        r.y + r.height <= bottom,
      selector + ' is outside the visual viewport',
    )
    assert.ok(r.scrollWidth <= r.clientWidth + 1, selector + ' overflows horizontally')
  }
}

export async function run({ page, configure, bar, command, uiText, inactive, log }) {
  await configure({ pinned: ['search'] })
  // The selected range is measured after CSS zoom. The fixed toolbar must
  // stay next to that same range, even when the page later changes its zoom.
  const article = await page('/', 1000, 820)
  await article.evaluate(() => {
    const text = document.createElement('span')
    text.id = 'zoom'
    text.textContent = 'Notes in motion'
    text.style.cssText =
      'position:absolute;left:310px;top:226px;width:max-content;font:20px/1.5 system-ui'
    document.body.replaceChildren(text)
    document.documentElement.style.zoom = '2'
  })
  const ui = await bar(article, '#zoom')
  const gap = async () =>
    (await ui.inspect('.bar')).y -
    (await article.evaluate(() => getSelection().getRangeAt(0).getBoundingClientRect().bottom))
  const aligned = (x) => x >= 5 && x <= 12
  assert.ok(aligned(await gap()), 'Zoomed toolbar is anchored to the visible selection')
  await article.evaluate(() => {
    document.documentElement.style.zoom = '1.5'
  })
  await waitFor(gap, aligned)
  await ui.action('search')
  await uiText(ui, '.query-text', /Notes in motion/)
  await fits(article, ui)
  await shot(article, 'css-zoom')
  await ui.detach()
  await article.close()

  // Trackpad zoom narrows the visual viewport without changing CSS media queries.
  const pinch = await page('/', 960, 810)
  await pinch.evaluate(() => {
    const text = document.createElement('span')
    text.id = 'pinch'
    text.textContent = 'Notes in motion'
    document.body.style.cssText = 'margin:16px'
    document.body.replaceChildren(text)
  })
  const compact = await bar(pinch, '#pinch')
  const cdp = await pinch.createCDPSession()
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 3 })
  await waitFor(
    () => compact.inspect('.bar'),
    (b) => b.width < 300,
  )
  await command()
  await waitFor(
    () => compact.inspect(),
    (u) => u.active === 'search',
  )
  await pinch.keyboard.press('Enter')
  await uiText(compact, '.query-text', /Notes in motion/)
  await fits(pinch, compact)
  await shot(pinch, 'pinch-zoom')
  await compact.detach()
  await cdp.detach()
  await pinch.close()
  log('CSS zoom and pinch zoom keep the selection toolbar and search panel in view')

  const short = await page('/', 380, 78)
  await short.evaluate(() => {
    document.body.style.margin = '8px'
    document.body.replaceChildren(document.querySelector('#other'))
  })
  const tiny = await bar(short, '#other', 'leaving a note')
  await command()
  await waitFor(
    () => tiny.inspect(),
    (u) => u.active === 'search',
  )
  await short.keyboard.press('Enter')
  await uiText(tiny, '.query-text', /leaving a note/)
  const details = await tiny.inspect('.panel')
  assert.ok(details.height > 50 && details.y >= 0 && details.y + details.height <= 78)
  assert.equal(details.focus, 'BUTTON')
  await short.keyboard.press('Escape')
  await waitFor(
    () => tiny.inspect('.bar'),
    (r) => r.height && r.active === 'search',
  )
  await tiny.action('search')
  await tiny.click('.close')
  await waitFor(
    () => tiny.inspect('.bar'),
    (r) => r.height > 0,
  )
  await tiny.detach()
  await short.close()
  log('Very short windows retain usable details, mouse dismissal and keyboard focus')

  for (const shadow of [false, true]) {
    const p = await page('/')
    await p.evaluate((shadow) => {
      const mount = document.createElement('div')
      mount.id = 'reader'
      mount.style.marginTop = '260px'
      document.body.replaceChildren(mount)
      const root = shadow ? mount.attachShadow({ mode: 'open' }) : mount
      const frame = document.createElement('section')
      frame.style.cssText = 'height:160px;overflow:auto;padding:42px 16px 0'
      const text = document.createElement('span')
      text.textContent = 'Long pauses in a sentence'
      const more = document.createElement('div')
      more.style.height = '700px'
      frame.append(text, more)
      root.append(frame)
    }, shadow)
    const nested = await bar(p, shadow ? '#reader >>> span' : '#reader span')
    const initial = await nested.inspect('.bar')
    const scroll = (y) =>
      p.evaluate((y) => {
        const mount = document.querySelector('#reader')
        ;(mount.shadowRoot ?? mount).querySelector('section').scrollTop = y
      }, y)
    await scroll(34)
    await waitFor(
      () => nested.inspect('.bar'),
      (r) => Math.abs(initial.y - r.y - 34) <= 1,
    )
    await scroll(215)
    await inactive(p)
    await nested.detach()
    await p.close()
  }
  log('The toolbar follows nested scrollers and closes on clipping, including open shadow trees')

  const drawer = await page('/')
  await drawer.evaluate(() => {
    const article = document.querySelector('article')
    article.style.cssText = 'position:fixed;left:100px;top:120px;width:700px;height:440px'
    const line = document.querySelector('#other')
    article.replaceChildren(line)
    document.body.replaceChildren(article)
    document.addEventListener('pointerdown', () => (document.body.dataset.captured = 'yes'), true)
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) {
      document.addEventListener(type, (event) => {
        if (!article.contains(event.target)) article.remove()
      })
    }
  })
  const selected = await bar(drawer, '#other')
  await drawer.evaluate(() => delete document.body.dataset.captured)
  await selected.action('search')
  await uiText(selected, '.query-text', /Try leaving a note/)
  assert.equal(await drawer.evaluate(() => document.body.dataset.captured), 'yes')
  assert.ok(await drawer.$('article'), 'Toolbar clicks keep the page drawer open')
  await drawer.evaluate(() => document.querySelector('#other').replaceWith('A different note'))
  await inactive(drawer)
  await selected.detach()
  await drawer.mouse.click(5, 5)
  assert.equal(await drawer.$('article'), null, 'Normal click-outside actions still work')
  await drawer.close()
  log('Page capture stays active, toolbar presses are isolated and replaced selections close')
}
