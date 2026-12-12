import { zipSync, unzipSync } from 'fflate'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const root = path.resolve('dist'),
  files = {}
const { version } = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'))
for (const item of (await readdir(root, { recursive: true, withFileTypes: true })).sort((a, b) =>
  a.name.localeCompare(b.name, 'en'),
)) {
  if (item.isDirectory()) continue
  assert(item.isFile())
  const file = path.relative(root, path.join(item.parentPath, item.name)).split(path.sep).join('/')
  assert(
    /^(?:manifest\.json|LICENSE\.txt|_locales\/(en|zh_CN)\/messages\.json|icons\/icon-\d+\.png|(?:worker|content)\.js|(?:popup|options|panel|share|welcome)\.(html|js|css))$/.test(
      file,
    ),
    'Unexpected release file ' + file,
  )
  files[file] = new Uint8Array(await readFile(path.join(root, file)))
}
const payload = Object.fromEntries(
  Object.keys(files)
    .sort()
    .map((f) => [f, files[f]]),
)
const data = zipSync(payload, { level: 9, mtime: new Date(2026, 0, 1, 0, 0, 0) })
const extracted = unzipSync(data)
assert.deepEqual(Object.keys(extracted).sort(), Object.keys(payload))
for (const [file, bytes] of Object.entries(payload)) assert.deepEqual(extracted[file], bytes, file)
const sum = createHash('sha256').update(data).digest('hex')
const name = 'selectcue-' + version + '.zip'
await mkdir('artifacts', { recursive: true })
await writeFile('artifacts/' + name, data)
await writeFile('artifacts/' + name + '.sha256', sum + '  ' + name + '\n')
console.log(name, data.byteLength + ' bytes', sum)
