import puppeteer from 'puppeteer-core'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
export const out = path.resolve(process.env.TEST_OUT || 'artifacts/qa')
export async function fixture() {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const name = pathname.slice(1) || 'article.html'
    if (!/^[\w-]+\.(html|xml|js|css)$/.test(name)) {
      res.writeHead(404)
      res.end()
      return
    }
    try {
      const file = name === 'no-clipboard.html' ? 'article.html' : name
      const source = await readFile(new URL('../fixtures/' + file, import.meta.url))
      const type = {
        html: 'text/html',
        xml: 'application/xml',
        js: 'text/javascript',
        css: 'text/css',
      }[name.split('.').at(-1)]
      res.setHeader('Content-Type', type + '; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      if (name === 'no-clipboard.html') res.setHeader('Permissions-Policy', 'clipboard-write=()')
      if (name === 'strict.html')
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; style-src 'self'; require-trusted-types-for 'script'",
        )
      res.end(source)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port
  return { origin, stop: () => server.close() }
}
export async function launch(
  dir = process.env.EXTENSION_DIR || 'dist',
  userDataDir,
  setup = !userDataDir,
  localOnly = false,
) {
  await mkdir(out, { recursive: true })
  const browser = await puppeteer.launch({
    ...(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: 'chrome' }),
    pipe: true,
    enableExtensions: true,
    userDataDir,
    protocolTimeout: 30_000,
    headless: process.env.HEADED !== '1',
    defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 1 },
    args: [
      '--no-first-run',
      '--no-default-browser-check',
      '--lang=en-US',
      ...(localOnly
        ? [
            '--no-proxy-server',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
          ]
        : []),
    ],
  })
  // On macOS an updater helper may keep Chrome's stderr pipe open after
  // Chrome exits. Release only the test runner's stream references.
  const child = browser.process()
  child?.once('exit', () => {
    child.stderr?.unref?.()
    child.stdout?.unref?.()
  })
  try {
    const extension = await browser.installExtension(path.resolve(dir))
    assert.ok(extension.enabled)
    const home = 'chrome-extension://' + extension.id + '/'
    console.log(await browser.version(), extension.name, extension.version)
    if (setup) {
      const welcome = await welcomePage(browser, home)
      await welcome.click('#accept')
      await welcome.waitForSelector('.ready', { timeout: 6000 })
      await welcome.close()
    }
    return { browser, home, extension }
  } catch (e) {
    await browser.close()
    throw e
  }
}
export async function welcomePage(browser, home) {
  const target = await browser.waitForTarget((t) => t.url() === home + 'welcome.html', {
    timeout: 7000,
  })
  const page = await target.page()
  await page.waitForSelector('#accept', { timeout: 6000 })
  return page
}
export async function waitFor(read, expect, timeout = 4000) {
  const until = Date.now() + timeout
  let last
  do {
    try {
      last = await read()
      if (expect(last)) return last
    } catch (e) {
      last = e
    }
    await delay(40)
  } while (Date.now() < until)
  throw Error('Timed out: ' + String(last).slice(0, 350))
}
export async function selectText(page, selector, substring, frame = page.mainFrame()) {
  await page.bringToFront()
  const handle = await frame.waitForSelector(selector, { visible: true, timeout: 6000 })
  const motion = await handle.evaluate((el, sub) => {
    let node = el.firstChild
    if (sub) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      while ((node = walker.nextNode())) {
        if (node.nodeValue.includes(sub)) break
      }
    }
    if (!node) throw Error('Target text not found')
    const range = document.createRange()
    if (sub) {
      let start = node.nodeValue.indexOf(sub)
      range.setStart(node, start)
      range.setEnd(node, start + sub.length)
    } else range.selectNodeContents(el)
    const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
    const start = rects[0],
      end = rects.at(-1)
    return [start.left + 1, start.top + start.height / 2, end.right - 1, end.top + end.height / 2]
  }, substring)
  let ox = 0,
    oy = 0
  if (frame !== page.mainFrame()) {
    const e = await frame.frameElement()
    const r = await e.boundingBox()
    const [left, top] = await e.evaluate((h) => [h.clientLeft, h.clientTop])
    ox = r.x + left
    oy = r.y + top
  }
  await page.mouse.move(ox + motion[0], oy + motion[1])
  await page.mouse.down()
  await page.mouse.move(ox + motion[2], oy + motion[3], { steps: 9 })
  await page.mouse.up()
}
export async function surface(page, frame = page.mainFrame()) {
  const handle = await frame.waitForSelector('[data-selectcue]', { timeout: 4200 })
  const id = await handle.backendNodeId()
  const cdp = await page.createCDPSession()
  const { node } = await cdp.send('DOM.describeNode', { backendNodeId: id, depth: 1, pierce: true })
  const shadow = node.shadowRoots.find((x) => x.shadowRootType === 'closed')
  const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: shadow.backendNodeId })
  // Read only our own closed root via DevTools. Clicks and key presses use Chrome input.
  async function focus(selector) {
    await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function(s) {this.querySelector(s).focus()}',
      arguments: [{ value: selector }],
    })
  }
  async function inspect(selector = '.surface') {
    const response = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration:
        'function(s){const n=this.querySelector(s);if(!n)return null;const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,text:n.innerText||n.textContent,value:n.value,href:n.href,theme:n.dataset.theme,pressed:n.getAttribute("aria-pressed"),checked:n.checked,disabled:n.disabled,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,actions:Array.from(this.querySelectorAll(".bar button"),b=>b.dataset.cue),active:this.activeElement?.dataset.cue,direction:getComputedStyle(n).direction,focus:this.activeElement?.tagName,focusLabel:this.activeElement?.ariaLabel,extra:this.activeElement?.dataset.extra}}',
      arguments: [{ value: selector }],
      returnByValue: true,
    })
    return response.result.value
  }
  async function click(s) {
    const r = await waitFor(
      () => inspect(s),
      (x) => x?.width && x?.height,
    )
    let ox = 0,
      oy = 0
    if (frame !== page.mainFrame()) {
      const el = await frame.frameElement(),
        rect = await el.boundingBox()
      const [x, y] = await el.evaluate((f) => [f.clientLeft, f.clientTop])
      ox = rect.x + x
      oy = rect.y + y
    }
    await page.mouse.click(ox + r.x + r.width / 2, oy + r.y + r.height / 2)
  }
  const action = async (name) => click('[data-cue="' + name + '"]')
  return { inspect, click, action, focus, detach: () => cdp.detach() }
}
export async function shot(p, name) {
  await delay(230)
  await p.screenshot({ path: path.join(out, name + '.png') })
}
export { delay }
