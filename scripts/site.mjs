// Build a flat, self-contained GitHub Pages site. Only files copied or
// generated below enter the output. The extension never loads this code.
import { cp, readFile, rm, mkdir, writeFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'
import { page, url, repo, route } from '../site/page.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const out = 'artifacts/site/'
const read = (name) => readFile(name, 'utf8')
const { version } = JSON.parse(await read('package.json'))
const size = Math.round((await stat('artifacts/selectcue-' + version + '.zip')).size / 1024)
await rm(out, { recursive: true, force: true })
await mkdir(out + 'assets', { recursive: true })
for (const file of ['style.css', 'gallery.js']) await cp('site/' + file, out + 'assets/' + file)
for (const file of ['landscape.js', 'reading.css', 'reading.js'])
  await cp('docs/demo/' + file, out + 'read/' + file)
await cp('site/reader.css', out + 'read/site.css')
const reader = (await read('docs/demo/index.html'))
  .replace(
    '</head>',
    '<link rel="stylesheet" href="site.css"><meta name="robots" content="noindex,follow"></head>',
  )
  .replace(
    '</main>',
    `</main>
    <footer>
      <a href="../">SelectCue</a>
      <a href="../guide/">Reading guide</a>
      <a lang="zh-CN" href="../zh/guide/">使用指南</a>
      <a href="../privacy/">Privacy</a>
    </footer>`,
  )
await writeFile(out + 'read/index.html', reader)
for (const file of ['en', 'zh_CN', 'icon-128.png', 'marquee.png'])
  await cp('docs/store/' + file, out + 'assets/' + file, { recursive: true })
await cp('dist/LICENSE.txt', out + 'licenses.txt')
await writeFile(out + '.nojekyll', '')
const links = []
for (const zh of [false, true]) {
  for (const name of ['index', 'guide', 'privacy']) {
    const here = route(name, zh)
    const folder = out + here
    await mkdir(folder, { recursive: true })
    const prefix = '../'.repeat(here.split('/').length - 1)
    let article = ''
    if (name !== 'index') {
      const source =
        name === 'privacy'
          ? zh
            ? 'PRIVACY.zh-CN.md'
            : 'PRIVACY.md'
          : zh
            ? 'site/guide.zh-CN.md'
            : 'site/guide.md'
      const md = (await read(source))
        .replace(/\]\(PRIVACY\.zh-CN\.md\)/g, '](' + prefix + route('privacy', true) + ')')
        .replace(/\]\(PRIVACY\.md\)/g, '](' + prefix + route('privacy', false) + ')')
        .replace(/\]\((src\/[^)]+|SECURITY\.md)\)/g, '](' + repo + '/blob/main/$1)')
        .replaceAll('](demo/)', '](' + prefix + 'read/)')
        .replaceAll('](install)', '](' + prefix + route('index', zh) + '#install)')
      const host =
        'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages'
      const notice =
        name !== 'privacy'
          ? ''
          : zh
            ? '\n\n## 访问本站\n\n本站不添加统计脚本、追踪像素或第三方字体。网站由 [GitHub Pages](' +
              host +
              ') 托管。出于安全目的，GitHub 会记录并保存访问者的 IP 地址。浏览本站无需安装扩展。'
            : '\n\n## Visiting this website\n\nThis site includes no analytics, tracking pixels or third-party fonts. [GitHub Pages](' +
              host +
              ") hosts these pages. GitHub logs and stores visitors' IP addresses for security. You can read the site without installing the extension."
      article = (await marked.parse(md + notice, { gfm: true }))
        .replaceAll(
          '<table>',
          '<div class="scroll" tabindex="0" role="region" aria-label="' +
            (zh ? '数据说明表' : 'Data details') +
            '"><table>',
        )
        .replaceAll('</table>', '</table></div>')
    }
    await writeFile(folder + 'index.html', page({ zh, name, prefix, version, size, article }))
    links.push(url + here)
  }
}
await writeFile(
  out + 'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    links.map((l) => '<url><loc>' + l + '</loc></url>').join('\n') +
    '\n</urlset>\n',
)
console.log('Generated ' + links.length + ' localized pages, practice reader and sitemap in ' + out)
