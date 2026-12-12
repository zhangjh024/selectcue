// Build a separate, local handoff. No publishing or external requests.
import { readFile, writeFile, mkdir, rename, mkdtemp, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync, zipSync } from 'fflate'
import assert from 'node:assert/strict'
import { checkPng, verifyPackage } from './release-check.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const text = (file) => readFile(file, 'utf8')
const { version } = JSON.parse(await text('package.json'))
const base = 'selectcue-' + version
const product = base + '.zip'
const expected = (await text('artifacts/' + product + '.sha256')).trim().split('  ')[0]
const data = await readFile('artifacts/' + product)
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
assert.equal(hash(data), expected)
const payload = unzipSync(data)
verifyPackage(payload)
const json = (name) => JSON.parse(Buffer.from(payload[name]).toString())
assert.equal(json('manifest.json').version, version)

const sheet = await text('CHROMEWEBSTORE.md')
const review = await text('docs/release/reviewer.md')
const purpose = [...sheet.matchAll(/^### ([^\n]+)\s+```text\n([^`]+)\n```/gm)].map((m) => [
  m[1],
  m[2],
])
assert.deepEqual(
  purpose.map((p) => p[0]),
  ['Single purpose', 'Storage', 'Side panel', 'Site access for HTTP and HTTPS pages'],
)
const reviewer = review.match(/```text\n([^`]+)\n```/)[1]
assert.ok(reviewer.length <= 500)
const esc = (input) =>
  String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const root = 'https://github.com/zhangjh024/selectcue'
const folder = 'artifacts/store'
const files = {}
const addText = (name, content) => {
  files[name] = Buffer.from(content, 'utf8')
}
function field(title, value, rows = 1) {
  const id = 'f' + ++sequence
  return `<section class="field"><header><label for="${id}">${esc(title)}</label><small>${value.length} 字符</small><button type="button" data-copy="${id}">复制</button></header><textarea rows="${rows}" spellcheck="false" readonly id="${id}">${esc(value)}</textarea></section>`
}
let sequence = 0
const shared = [
  ['icon-128.png', 128, 128, true],
  ['small.png', 440, 280, false],
  ['marquee.png', 1400, 560, false],
]
for (const [file, w, h, alpha] of shared) {
  const key = 'docs/store/' + file
  const png = await readFile(key)
  checkPng(png, w, h, alpha)
  files[key] = png
}
assert.ok(files['docs/store/icon-128.png'].equals(payload['icons/icon-128.png']))
const languages = []
for (const [locale, code, label] of [
  ['en', 'en', 'English'],
  ['zh_CN', 'zh-CN', '简体中文'],
]) {
  const listing = (await text('docs/release/listing.' + code + '.md')).trim()
  const { name, description } = json('_locales/' + locale + '/messages.json')
  for (const item of [name.message, description.message]) assert.ok(sheet.includes(item))
  const thumbs = []
  for (const slide of ['01-translate', '02-convert', '03-source', '04-clips', '05-card']) {
    const key = 'docs/store/' + locale + '/' + slide + '.png'
    const png = await readFile(key)
    checkPng(png, 1280, 800, false)
    files[key] = png
    thumbs.push(
      `<a href="${key}" target="_blank" rel="noopener"><img loading="lazy" alt="${slide}" src="${key}" /><span>${slide}</span></a>`,
    )
  }
  languages.push(
    `<div data-lang="${locale}" ${locale === 'en' ? '' : 'hidden'}>${field(label + ' · 名称', name.message)}${field('简短说明', description.message, 2)}${field('详细介绍', listing, 8)}<div class="gallery">${thumbs.join('')}</div></div>`,
  )
}
const website = 'https://zhangjh024.github.io/selectcue/'
const urls = [
  ['项目主页', website],
  ['问题反馈', root + '/issues'],
  ['隐私政策', website + 'privacy/'],
]
for (const [, link] of urls) assert.ok(sheet.includes(link))
const values = {
  version,
  product,
  checksum: expected,
  size: (data.length / 1024).toFixed(1),
  languages: languages.join(''),
  declarations: purpose
    .map(([name, value]) => field(name, value, Math.ceil(value.length / 90) + 1))
    .join(''),
  reviewer: field('审核步骤 · 无需测试账号', reviewer, 6),
  urls: urls.map(([name, url]) => field(name, url)).join(''),
}
const main = (await text('scripts/store-template.html')).replace(/\{\{(\w+)\}\}/g, (_, name) => {
  assert.ok(Object.hasOwn(values, name))
  return values[name]
})
addText('index.html', main)
for (const page of [
  'CHROMEWEBSTORE.md',
  'PRIVACY.md',
  'PRIVACY.zh-CN.md',
  'SECURITY.md',
  'docs/release/listing.en.md',
  'docs/release/listing.zh-CN.md',
  'docs/release/reviewer.md',
]) {
  const content = (await text(page)).replace(
    /\]\(((?:src|public|scripts|site)\/[^)]+)\)/g,
    '](' + root + '/blob/main/$1)',
  )
  addText(page, content)
}
files['package/' + product] = data
files['package/' + product + '.sha256'] = await readFile('artifacts/' + product + '.sha256')
addText(
  'START-HERE.txt',
  '打开 index.html 查看双语商店资料。仅 package/' +
    product +
    ' 是扩展安装包。没有向 Chrome 商店提交任何内容。\nOpen index.html to review the listing. Only package/' +
    product +
    ' is the extension. No Web Store submission has been made.\n',
)
const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)))
const kit = zipSync(sorted, { level: 9, mtime: new Date(2026, 0, 1) })
const zipped = unzipSync(kit)
for (const [name, bytes] of Object.entries(files))
  assert.ok(Buffer.from(zipped[name]).equals(bytes), name)
await mkdir(folder, { recursive: true })
const stage = await mkdtemp(folder + '/.kit-')
try {
  for (const [name, bytes] of Object.entries(files)) {
    const file = path.join(stage, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, bytes)
  }
  const destination = folder + '/' + base
  // This directory holds only the generated preview of this version.
  await rm(destination, { force: true, recursive: true })
  await rename(stage, destination)
} finally {
  await rm(stage, { force: true, recursive: true })
}
const filename = base + '-store-kit.zip'
await writeFile(folder + '/' + filename, kit)
await writeFile(folder + '/' + filename + '.sha256', hash(kit) + '  ' + filename + '\n')
console.log(
  files['index.html'].length +
    ' byte local guide · ' +
    Object.keys(files).length +
    ' files · ' +
    filename,
)
