// Publish only the intended MV3 entries. This catches missing pages,
// changed permissions, unsafe build flags and locale drift before zipping.
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'

export function checkPng(bytes, w, h, alpha) {
  const data = Buffer.from(bytes)
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(data.toString('ascii', 12, 16), 'IHDR')
  assert.equal(data.readUInt32BE(16), w)
  assert.equal(data.readUInt32BE(20), h)
  assert.equal(data[24], 8)
  assert.equal(data[25], alpha ? 6 : 2)
}

export function verifyPackage(files) {
  const str = (name) => Buffer.from(files[name]).toString('utf8')
  const manifest = JSON.parse(str('manifest.json'))
  const icons = [16, 32, 48, 128]
  const locales = ['en', 'zh_CN']
  const pages = ['welcome', 'popup', 'options', 'panel', 'share']
  const expected = [
    'manifest.json',
    'LICENSE.txt',
    'worker.js',
    'content.js',
    ...icons.map((n) => 'icons/icon-' + n + '.png'),
    ...locales.map((locale) => '_locales/' + locale + '/messages.json'),
    ...pages.flatMap((p) => ['css', 'js', 'html'].map((ext) => p + '.' + ext)),
  ]
  assert.deepEqual(Object.keys(files).sort(), expected.sort())
  assert.equal(manifest.manifest_version, 3)
  assert.equal(manifest.default_locale, 'en')
  assert.equal(manifest.incognito, 'not_allowed')
  assert.deepEqual(manifest.permissions.slice().sort(), ['sidePanel', 'storage'])
  for (const field of [
    'host_permissions',
    'optional_host_permissions',
    'optional_permissions',
    'web_accessible_resources',
    'externally_connectable',
    'key',
    'update_url',
    'oauth2',
  ])
    assert.equal(field in manifest, false, 'Review permission or release change in ' + field)
  assert.equal(manifest.action.default_popup, 'popup.html')
  assert.equal(manifest.background.service_worker, 'worker.js')
  assert.equal(manifest.options_ui.page, 'options.html')
  assert.equal(manifest.side_panel.default_path, 'panel.html')
  assert.equal(manifest.content_scripts.length, 1)
  assert.deepEqual(manifest.content_scripts[0], {
    matches: ['https://*/*', 'http://*/*'],
    all_frames: true,
    run_at: 'document_idle',
    js: ['content.js'],
  })
  const csp = manifest.content_security_policy.extension_pages
  assert.ok(csp.includes("script-src 'self';") && csp.includes("object-src 'none';"))
  assert.doesNotMatch(csp, /unsafe-|http:|[*]/)
  assert.deepEqual(
    csp.match(/https?:\/\/[^;\s]+/g)?.sort(),
    [
      'https://api.dictionaryapi.dev',
      'https://api.crossref.org',
      'https://api.frankfurter.dev',
      'https://en.wikipedia.org',
      'https://zh.wikipedia.org',
    ].sort(),
  )
  for (const n of icons) {
    assert.equal(manifest.icons[n], 'icons/icon-' + n + '.png')
    checkPng(files[manifest.icons[n]], n, n, true)
  }
  const messages = [...str('manifest.json').matchAll(/__MSG_(\w+)__/g)].map((m) => m[1]).sort()
  for (const locale of locales) {
    const fields = JSON.parse(str('_locales/' + locale + '/messages.json'))
    assert.deepEqual(Object.keys(fields).sort(), messages)
    for (const field of messages) assert.ok(fields[field].message.trim())
    assert.ok(fields.description.message.length <= 132 && fields.name.message.length <= 75)
  }
  for (const entry of pages) {
    const html = str(entry + '.html')
    assert.ok(html.includes('href="' + entry + '.css"'))
    assert.deepEqual(
      [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map((m) => m[1]),
      entry === 'welcome' ? ['welcome.js', 'content.js'] : [entry + '.js'],
    )
    assert.doesNotMatch(html, /https?:| on\w+=|javascript:/i)
    assert.doesNotMatch(str(entry + '.css'), /@import|url\(https?:/i)
  }
  for (const file of expected.filter((name) => name.endsWith('.js'))) {
    assert.doesNotMatch(
      str(file),
      /\beval\(|\bnew Function\(|WebAssembly\.compile|\.innerHTML\s*=|sourceMappingURL=|__checkStore|testRecords\b|\/Users\/|[A-Z]:\\Users\\/u,
    )
  }
  assert.match(str('LICENSE.txt'), /MIT License/)
  assert.match(str('LICENSE.txt'), /Lucide icons/)
  // Regression budgets set for this project. Revisit with measured evidence.
  assert.ok(files['content.js'].byteLength < 120 * 1024, 'Content script exceeded 120 KiB')
  assert.ok(gzipSync(files['content.js']).length < 50 * 1024, 'Content script exceeded 50 KiB gzip')
  console.log('Checked ' + expected.length + ' MV3 files, locales, permissions, CSP and size')
}
