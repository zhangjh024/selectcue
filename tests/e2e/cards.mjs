import { waitFor, delay, shot } from './harness.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const frame = (p) =>
  p.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
const preview = async (p) =>
  hash(Buffer.from(await p.$eval('canvas', (el) => el.toDataURL().split(',')[1]), 'base64'))
export async function run({
  browser,
  home,
  settings,
  page,
  bar,
  act,
  uiText,
  point,
  downloads,
  log,
}) {
  const source = await page('/?id=3&token=ignored')
  const ui = await bar(source, '#words', 'attention residue')
  await act(ui, 'translate')
  await uiText(ui, '.em', /注意力残留/)
  const loading = browser.waitForTarget((t) => t.url().startsWith(home + 'share.html'), {
    timeout: 5500,
  })
  await act(ui, 'share')
  const p = await (await loading).asPage()
  point(p)
  await p.setViewport({ width: 1360, height: 950, deviceScaleFactor: 1 })
  await ui.detach()
  p.setDefaultTimeout(5500)
  await p.waitForSelector('canvas', { visible: true })
  await p.bringToFront()
  await frame(p)
  assert.equal(p.url(), home + 'share.html')
  assert.equal(await p.$eval('.dual textarea', (el) => el.value), '注意力残留')
  assert.deepEqual(
    await settings.evaluate(async () => Object.keys(await chrome.storage.session.get(null))),
    [],
  )
  await shot(p, 'bilingual')
  log('Translation passed to a single-use card with no source or text in the tab URL')
  const sourceSwitch = 'aside section:last-child input'
  const files = await browser.target().createCDPSession()
  await files.send('Browser.setDownloadBehavior', {
    behavior: 'allowAndName',
    downloadPath: downloads,
    eventsEnabled: true,
  })
  const download = async (click) => {
    let guid
    const done = (ev) => {
      if (ev.state === 'completed') guid = ev.guid
    }
    files.on('Browser.downloadProgress', done)
    try {
      await click()
      const name = await waitFor(() => guid, Boolean, 7000)
      return readFile(path.join(downloads, name))
    } finally {
      files.off('Browser.downloadProgress', done)
    }
  }
  const initial = await preview(p)
  const session = await p.createCDPSession()
  const xy = (selector) =>
    p.$eval(selector, (el) => {
      const box = el.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })
  const control = await xy(sourceSwitch)
  const save = await xy('header button.primary')
  assert.ok(control.y < 950, JSON.stringify(control))
  const file = await download(async () => {
    // Send both clicks together to exercise a save before the next paint.
    await Promise.all(
      [control, save].flatMap((position) =>
        ['mousePressed', 'mouseReleased'].map((type) =>
          session.send('Input.dispatchMouseEvent', {
            ...position,
            type,
            button: 'left',
            clickCount: 1,
          }),
        ),
      ),
    )
  })
  await frame(p)
  assert.equal(await p.$eval(sourceSwitch, (el) => el.checked), false)
  assert.notEqual(await preview(p), initial)
  assert.equal(hash(file), await preview(p), 'no source in a same-frame save')
  await session.detach()
  await p.click(sourceSwitch)
  await frame(p)
  assert.equal(await preview(p), initial)
  log('Rapidly hiding the source before PNG export cannot leak an earlier frame')
  if (process.env.CLIPBOARD_TEST === '1') {
    await p.click('header button.soft')
    await waitFor(
      () => p.$eval('.snack', (n) => n.innerText),
      (text) => text.includes('Image copied'),
    )
    try {
      await browser.defaultBrowserContext().overridePermissions(home, ['clipboard-read'])
      // PNG metadata may change in the OS clipboard. Compare the pixels
      // in the browser and return only whether our fixture matches.
      const matches = await p.$eval('canvas', async (original) => {
        const [item] = await navigator.clipboard.read()
        if (!item?.types.includes('image/png')) return false
        const bitmap = await createImageBitmap(await item.getType('image/png'))
        const { width, height } = original
        if (bitmap.width !== width || bitmap.height !== height) return false
        const copy = new OffscreenCanvas(width, height).getContext('2d')
        copy.drawImage(bitmap, 0, 0)
        bitmap.close()
        const pixels = copy.getImageData(0, 0, width, height).data
        const expected = original.getContext('2d').getImageData(0, 0, width, height).data
        return expected.every((v, i) => pixels[i] === v)
      })
      assert.equal(matches, true)
    } finally {
      await browser.defaultBrowserContext().clearPermissionOverrides()
    }
    log('Clipboard image pixels match the current card')
  }
  const hashes = new Set()
  for (const theme of ['grove', 'paper', 'blue', 'type']) {
    await p.click('.tile.' + theme)
    for (const [name, x, y] of [
      ['wide', 1440, 960],
      ['square', 1200, 1200],
      ['portrait', 1200, 1500],
    ]) {
      await p.click('[data-value="' + name + '"]')
      await frame(p)
      const bytes = await download(() => p.click('header button.primary'))
      assert.equal(bytes.readUInt32BE(16), x)
      assert.equal(bytes.readUInt32BE(20), y)
      assert.equal(hash(bytes), await preview(p))
      hashes.add(hash(bytes))
    }
  }
  assert.equal(hashes.size, 12)
  log('Downloaded 12 distinct PNGs matching the four templates and three aspect ratios')
  const edit = async (v) =>
    p.$eval(
      'aside textarea',
      (el, value) => {
        el.value = value
        el.dispatchEvent(new Event('input'))
      },
      v,
    )
  await edit('Long text 👩🏽‍💻 通向书页。 '.repeat(650))
  await p.waitForSelector('[title="Next page"]', { visible: true })
  const first = await preview(p)
  await p.click('[title="Next page"]')
  assert.notEqual(await preview(p), first)
  await p.click('[title="Previous page"]')
  assert.equal(await preview(p), first)
  await edit('')
  await frame(p)
  assert.equal(await p.$eval('header button.primary', (b) => b.disabled), true)
  assert.equal(await p.$eval('canvas', (c) => c.width), 0)
  await p.reload()
  await p.waitForSelector('.expired')
  assert.equal(await p.$('canvas'), null)
  log('Long-text pagination, empty input invalidation and expired draft state')
  await files.detach()
  await p.close()
  await source.close()
}
