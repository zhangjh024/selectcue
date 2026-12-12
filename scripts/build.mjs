import { build, transform } from 'esbuild'
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises'
import { iconPng } from './icons.mjs'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const manifest = JSON.parse(await readFile('public/manifest.json', 'utf8'))
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
if (manifest.version !== pkg.version) throw Error('Package and manifest versions must match.')
const outdir = path.resolve('dist')
await rm(outdir, { recursive: true, force: true })
await mkdir(path.join(outdir, 'icons'), { recursive: true })
await cp('public', outdir, { recursive: true })
for (const [size, file] of Object.entries(manifest.icons)) {
  await writeFile(path.join(outdir, file), iconPng(Number(size)))
}
const notice = await readFile('node_modules/lucide/LICENSE', 'utf8')
await writeFile(
  path.join(outdir, 'LICENSE.txt'),
  (await readFile('LICENSE', 'utf8')) + '\nLucide icons\n\n' + notice,
)
const entries = { worker: 'src/background/index.ts', content: 'src/content/index.ts' }
for (const name of ['options', 'popup', 'panel', 'share', 'welcome'])
  entries[name] = 'src/' + name + '/index.ts'
await build({
  entryPoints: entries,
  outdir,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome' + manifest.minimum_chrome_version,
  charset: 'utf8',
  minify: true,
  legalComments: 'none',
  plugins: [
    {
      name: 'shadow-css',
      setup(ctx) {
        ctx.onLoad({ filter: /\.inline\.css$/ }, async ({ path }) => {
          const styles = await transform(await readFile(path, 'utf8'), {
            loader: 'css',
            minify: true,
            target: 'chrome120',
          })
          return { contents: styles.code, loader: 'text' }
        })
      },
    },
  ],
  logLevel: 'warning',
})
const script = await readFile(path.join(outdir, 'content.js'))
console.log(
  'MV3 v' +
    manifest.version +
    ' · content script ' +
    script.length +
    ' B · ' +
    gzipSync(script).length +
    ' B gzipped',
)
