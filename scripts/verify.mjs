// The same acceptance suite runs locally, on reviewable PRs and on release.
// npm ci is deliberately separate. This command neither installs nor publishes.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { verifyPackage } from './release-check.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const name = 'selectcue-' + version + '.zip'
const readPackage = () => readFile(join('artifacts', name))
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' })
const npm = (script) => run(process.env.npm_execpath, 'run', script)
assert.ok(process.env.npm_execpath, 'Run with npm run verify')
npm('format:check')
npm('store:kit')
const data = await readPackage()
const payload = unzipSync(data)
verifyPackage(payload)
const extracted = await mkdtemp(join('artifacts', 'verify-'))
try {
  for (const [file, bytes] of Object.entries(payload)) {
    assert.ok(file.split('/').every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part)))
    const path = join(extracted, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, bytes, { flag: 'wx' })
  }
  process.env.EXTENSION_DIR = extracted
  for (const suite of ['chrome', 'navigation', 'resilience', 'vault', 'store']) {
    run('tests/e2e/' + suite + '.mjs')
  }
  run('scripts/site.mjs')
  run('tests/e2e/site.mjs')
  npm('build')
  run('scripts/pack.mjs')
  assert.ok((await readPackage()).equals(data), 'The two package builds differ')
  const hash = createHash('sha256').update(data).digest('hex')
  assert.equal(
    (await readFile(join('artifacts', name + '.sha256'), 'utf8')).trim(),
    hash + '  ' + name,
  )
  console.log('Verified reproducible release', name, hash)
} finally {
  await rm(extracted, { recursive: true, force: true })
}
