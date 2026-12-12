import assert from 'node:assert/strict'
import { shot, surface } from './harness.mjs'

// Measure the end glyphs but let Chrome do the selection, including line wraps.
async function drag(page, mode, text) {
  const points = await page.evaluate(
    (mode, text) => {
      const p = document.createElement('p')
      p.lang = mode === 'rtl' ? 'ar' : 'ja'
      p.dir = mode === 'rtl' ? 'rtl' : 'ltr'
      p.style.cssText =
        'font:28px/1.6 sans-serif; margin:0; inline-size:' + (mode === 'rtl' ? '455px' : '635px')
      if (mode !== 'rtl') p.style.writingMode = mode
      p.textContent = text
      document.body.style.cssText = 'height:100vh;margin:auto;display:grid;place-items:center'
      document.body.replaceChildren(p)
      return [0, text.length - 1].map((i) => {
        const r = document.createRange()
        r.setStart(p.firstChild, i)
        r.setEnd(p.firstChild, i + 1)
        const b = r.getBoundingClientRect()
        if (mode === 'rtl') return [i === 0 ? b.right - 0.5 : b.left + 0.5, b.top + b.height / 2]
        return [b.left + b.width / 2, i === 0 ? b.top + 0.5 : b.bottom - 0.5]
      })
    },
    mode,
    text,
  )
  await page.mouse.move(...points[0])
  await page.mouse.down()
  await page.mouse.move(...points[1], { steps: 14 })
  await page.mouse.up()
  assert.equal(await page.evaluate(() => getSelection().toString().trim()), text)
  return surface(page)
}
export async function run({ page, dismiss, act, uiText, log }) {
  const p = await page('/', 1440, 800)
  for (const mode of ['vertical-rl', 'vertical-lr']) {
    const text =
      '静かな朝の光が山の向こうから少しずつ差し込んできた。川の向こう岸では小鳥たちが目を覚まし始めた。水面には白い雲の影が映っていた。'
    const ui = await drag(p, mode, text)
    const rect = await p.evaluate(() =>
      getSelection().getRangeAt(0).getBoundingClientRect().toJSON(),
    )
    for (const action of ['bar', 'search', 'formats']) {
      if (action !== 'bar') await act(ui, action)
      const b = await ui.inspect()
      assert.ok(
        b.x + b.width <= rect.left || b.x >= rect.right,
        'Panel overlaps the vertical selection',
      )
      assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1441 && b.y + b.height <= 801)
      if (action === 'search') {
        assert.equal((await ui.inspect('.query-text')).text, text)
        if (mode === 'vertical-rl') await shot(p, 'vertical-search')
      }
    }
    await dismiss(p, ui)
  }
  const arabic =
    'في الصباح الباكر نفتح النافذة ونقرأ صفحات من كتاب قديم بينما تمتلئ المدينة بأصوات الطيور'
  const ui = await drag(p, 'rtl', arabic)
  await act(ui, 'search')
  assert.equal((await ui.inspect('.query-text')).text, arabic)
  await act(ui, 'formats')
  const preview = '[data-format="plain"] small'
  await uiText(ui, preview, /في الصباح/)
  assert.equal((await ui.inspect(preview)).direction, 'rtl')
  await shot(p, 'rtl-copy')
  await dismiss(p, ui)
  await p.close()
  log(
    'Vertical Japanese in both directions and multi-line Arabic selection, search and copy preview',
  )
}
