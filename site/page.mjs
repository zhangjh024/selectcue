import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  BookOpen,
  Download,
  Languages,
  Ruler,
  Bookmark,
  Images,
  FileSearch,
  ChevronDown,
  Maximize2,
  MousePointer2,
  Globe2,
  X,
} from 'lucide'

export const url = 'https://zhangjh024.github.io/selectcue/'
export const repo = 'https://github.com/zhangjh024/selectcue'
export const route = (name, zh) => (zh ? 'zh/' : '') + (name === 'index' ? '' : name + '/')

function icon(glyph, css = '') {
  const children = glyph
    .map(
      ([tag, props]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(props)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return (
    '<svg class="icon ' +
    css +
    '" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    children +
    '</svg>'
  )
}

export function page({ zh, name, prefix, version, size, article }) {
  const t = (en, cn) => (zh ? cn : en)
  const locale = t('en', 'zh-CN'),
    other = t('zh-CN', 'en')
  const assets = prefix + 'assets/'
  const local = (dest) => prefix + route(dest, zh) || './'
  const home = local('index')
  const guide = local('guide')
  const policy = local('privacy')
  const release = repo + '/releases/tag/v' + version
  const file = 'selectcue-' + version + '.zip'
  const download = repo + '/releases/download/v' + version + '/' + file
  const base = url + route(name, zh)
  const langLink = prefix + route(name, !zh) || './'
  const label = t('Free, open-source Chrome extension', '免费开源的 Chrome 划词助手')
  const title = {
    index: t(
      'SelectCue — Translate, search and copy selected text in Chrome',
      'SelectCue 划词助手 · 划词翻译、搜索和带出处复制',
    ),
    guide: t(
      'How to translate, convert and collect quotes in Chrome · SelectCue',
      '在 Chrome 上划词翻译、换算和摘录 · SelectCue 使用指南',
    ),
    privacy: t('Privacy notice · SelectCue', '隐私说明 · SelectCue 划词助手'),
  }[name]
  const description = {
    index: t(
      'A free, open-source toolbar for selected text. Translate a term, search a source, convert units or keep quotes from multiple pages with their links.',
      '选中文字，工具栏就会推荐翻译、搜索、换算或暂存等操作。支持跨页摘录、带出处复制和双语分享卡片。免费开源，无需账号。',
    ),
    guide: t(
      'Try a glossary translation, convert miles to kilometers, follow an RFC and move quotes across pages with these short reading exercises.',
      '用可以直接划选的例子，试试术语翻译、英里换算、追溯 RFC 原文和跨页收集摘录。',
    ),
    privacy: t(
      'How SelectCue handles selections, site access, local storage, optional online actions and removal.',
      '了解 SelectCue 如何处理选中文字、网站权限、本地数据和可选的联网操作，以及怎样删除数据。',
    ),
  }[name]
  const brand = `<a class="brand" href="${home}" aria-label="${t('SelectCue home', 'SelectCue 首页')}"><img width="33" height="33" src="${assets}icon-128.png" alt="">SelectCue</a>`
  const header = `<header class="wrap top">
  ${brand}
  <nav aria-label="${t('Main', '主导航')}">
    <a class="optional" href="${guide}">${t('Try it', '试一试')}</a>
    <a class="optional" href="${policy}">${t('Privacy', '隐私说明')}</a>
    <a href="${repo}" class="repo">GitHub ${icon(ArrowUpRight)}</a>
    <a class="locale" hreflang="${other}" lang="${other}" href="${langLink}">${icon(Globe2)}${t('简体中文', 'English')}</a>
  </nav></header>`
  const footer = `<footer class="wrap bottom">
    ${brand}
    <nav aria-label="${t('Project', '项目')}">
      <a href="${home}#install">${t('Install', '安装')}</a>
      <a href="${guide}">${t('Guide', '使用指南')}</a>
      <a href="${policy}">${t('Privacy', '隐私说明')}</a>
      <a href="${repo}/issues">${t('Support', '问题反馈')} ${icon(ArrowUpRight)}</a>
      <a href="${prefix}licenses.txt">${t('Licenses', '许可协议')}</a>
    </nav></footer>`
  const cta = `<a class="btn primary" href="${download}">${icon(Download)}${t('Download ZIP', '下载 ZIP')}</a>`
  const gallery = [
    [
      '01-translate',
      Languages,
      t('Translate', '翻译'),
      t(
        'Look up a phrase. Search the translation or return to the original.',
        '查一个短语，再用译文或原文搜索。',
      ),
      t(
        'An English phrase translated into Spanish with the built-in glossary',
        '内置术语表将 attention residue 翻译为注意力残留',
      ),
    ],
    [
      '02-convert',
      Ruler,
      t('Convert', '换算'),
      t('Check a measurement without leaving the page.', '读到英里，划一下就知道是多少公里。'),
      t('12.5 miles converted to kilometers beside an article', '在原文旁把 12.5 英里换算为千米'),
    ],
    [
      '03-source',
      FileSearch,
      t('Find sources', '找原文'),
      t(
        'Follow a reference to its publisher or check an original specification.',
        '从引用编号跳到论文出版方或标准原文。',
      ),
      t(
        'An RFC reference with a link to the original specification',
        'RFC 9110 编号和标准原文链接',
      ),
    ],
    [
      '04-clips',
      Bookmark,
      t('Collect', '暂存'),
      t(
        'Bring passages from several tabs together with their sources.',
        '收集不同页面的选文，合并时保留出处。',
      ),
      t('Excerpts and their sources in Clips', '暂存夹中的多条摘录与来源'),
    ],
    [
      '05-card',
      Images,
      t('Share', '制卡'),
      t(
        'Turn a quote and an optional translation into a PNG.',
        '把摘录、译文和来源排成一张可保存的 PNG 图片。',
      ),
      t('A bilingual quote card in the card editor', '卡片编辑器中的双语摘录'),
    ],
  ].map(([file, glyph, action, hint, alt]) => ({
    src: assets + t('en/', 'zh_CN/') + file + '.png',
    glyph,
    action,
    hint,
    alt,
  }))
  const questions = [
    [
      t('Does selecting text send it anywhere?', '划词时，选中文字会被上传吗？'),
      t(
        'Selecting text alone makes no external request. You choose when to search, preview a result, fetch an online definition or open a web translation. Each service receives the query you request.',
        '只划词不会发送选文。主动提交搜索、预览、在线查词或打开网页翻译时，对应服务才会接收查询内容。',
      ) +
        ' <a href="' +
        policy +
        '">' +
        t('Read the privacy notice', '查看隐私说明') +
        '</a>',
    ],
    [
      t('What works offline?', '离线能用哪些功能？'),
      t(
        'Copying, clips, card design, most conversions and a small glossary work locally. Chrome can provide additional translation, summaries and explanations on supported devices. Check availability in Settings before approving any downloads. Large models can take several GB.',
        '复制、暂存、制卡、大多数换算和内置术语可在本机使用。部分设备上的 Chrome 还支持翻译、摘要和解释。先在设置中检查可用性，再决定是否下载。大型模型可能需要数 GB 空间。',
      ),
    ],
    [
      t('Can I hide the toolbar on a site?', '怎样停用某个网站的工具栏？'),
      t(
        'Open the extension icon to pause a site. You can also switch to a list of allowed sites, require Alt / Option, or show actions only with a shortcut. Editors, private windows and protected browser pages are excluded.',
        '点击扩展图标可停用当前网站。还可改成仅在允许的网站上启用、按住 Alt 或 Option 时触发，或只用快捷键。扩展跳过编辑区、无痕窗口和浏览器受保护页面。',
      ),
    ],
    [
      t('How do I keep my clips when updating?', '更新时怎样保留摘录？'),
      t(
        'Export all clips as JSON first. Keep the file private. Replace the extension files in the same directory and click Reload in Chrome. For a separate installation, use Import in Clips. Uninstalling clears local data.',
        '先导出全部 JSON 摘录并妥善保管。用新文件替换原目录内容，然后在扩展管理页点击重新加载。换到另一份安装时，可在暂存夹中导入。卸载扩展会清除本机数据。',
      ),
    ],
  ]
  function galleryHTML() {
    const first = gallery[0]
    return `<figure class="gallery" data-selectcue-ignore>
      <div class="switches" role="group" aria-label="${t('Product screenshots', '产品截图')}">
        ${gallery.map(({ glyph, action, alt, hint, src }, i) => `<button type="button" aria-pressed="${i === 0}" data-src="${src}" data-alt="${alt}" data-hint="${hint}">${icon(glyph)}${action}</button>`).join('')}
      </div>
      <button type="button" class="picture" aria-haspopup="dialog" aria-label="${t('Enlarge screenshot', '放大截图')}">
        <img width="1280" height="800" alt="${first.alt}" src="${first.src}" fetchpriority="high">
        <span>${icon(Maximize2)}</span>
      </button>
      <figcaption aria-live="polite">${first.hint}</figcaption>
      <dialog aria-label="${t('Product screenshots', '产品截图')}"><button type="button" aria-label="${t('Close', '关闭')}">${icon(X)}</button><img width="1280" height="800" src="${first.src}" alt="${first.alt}"></dialog>
    </figure>`
  }
  function overview() {
    return `<main id="main">
      <section class="wrap overview" aria-label="${label}">
        <div class="intro">
          <p class="small">${icon(MousePointer2)} ${label}</p>
          <h1 lang="en">Select anything,<br><em>do <span>anything.</span></em></h1>
          <p class="sub">${t('A small toolbar for the text you select. Translate a phrase, check a value or save a quote with its source, right where you’re reading.', '选中文字，就能翻译、搜索、换算，或把摘录连同出处一起带走。小工具栏会根据选文推荐三至五项操作。')}</p>
          <div class="buttons">${cta}<a class="textLink" href="#install">${t('How to install', '如何安装')} ${icon(ArrowDown)}</a></div>
          <p class="fine">v${version} <b>·</b> ${size} KiB <b>·</b> ${t('Desktop Chrome 120+', '桌面版 Chrome 120+')}</p>
        </div>
        ${galleryHTML()}
      </section>
      <section class="wrap practice" id="practice">
        <div class="introText">
          <p class="small">${icon(BookOpen)} ${t('Reading practice', '阅读练习')}</p>
          <h2>${t('Try it on this page.', '就在这里试一试。')}</h2>
          <p>${t('After enabling SelectCue, select the highlighted words in the passage. Compare the suggested actions.', '启用后，试着划选文中标出的文字，看看工具栏如何随选文变化。')}</p>
          <a href="${guide}">${t('Explore the guide', '查看练习指南')} ${icon(ArrowRight)}</a>
        </div>
        <div class="fieldnotes"><p lang="en">We had walked <mark>12.5 miles</mark> when the lake came into view. On a bench by the water, I finished an essay on <mark>attention residue</mark> and drew a line under the last sentence.</p><a href="${prefix}read/">Fieldnotes &nbsp; ${t('Open the reader', '打开英文读本')} ${icon(ArrowUpRight)}</a></div>
      </section>
      <section class="wrap split" id="install">
        <div><h2>${t('Install in Chrome', '安装到 Chrome')}</h2><p>${t('Download the GitHub release. The Chrome Web Store listing has not been submitted.', '目前通过 GitHub 发布。Chrome 网上应用店尚未提交审核。')}</p>
        <a class="textLink" href="${release}">${t('Release notes & checksum', '版本说明与校验值')} ${icon(ArrowUpRight)}</a></div>
        <ol>
          <li><div><h3>${t('Download and extract', '下载并解压')}</h3><p>${t('Keep', '将')} <a href="${download}">${file}</a> ${t('in a permanent folder and extract it there.', '解压到准备长期保留的目录。')}</p></div></li>
          <li><div><h3>${t('Load the folder', '加载文件夹')}</h3><p>${t('Open', '打开')} <code>chrome://extensions</code>${t(', turn on Developer mode, then choose Load unpacked. Select the folder containing', '，开启开发者模式，点“加载已解压的扩展程序”。选择含有')} <code>manifest.json</code>${t('.', ' 的文件夹。')}</p></div></li>
          <li><div><h3>${t('Enable and try', '启用并试用')}</h3><p>${t('Read the local notice and choose Agree and enable. Reload any existing tabs, then try a selection.', '阅读欢迎页上的本地说明，点“同意并启用”。刷新已打开的网页，试着划词。')}</p></div></li>
        </ol>
      </section>
      <section class="wrap split help">
        <div><h2>${t('Common questions', '常见问题')}</h2><p>${t('Free to use. No sign-in, ads, analytics or API key.', '免费使用，无需登录或 API 密钥，无广告和使用统计。')}</p>
        <a class="textLink" href="${repo}/issues">${t('Ask on GitHub', '在 GitHub 反馈')} ${icon(ArrowUpRight)}</a></div>
        <div class="faq">${questions.map(([q, a]) => `<details><summary>${q}${icon(ChevronDown)}</summary><p>${a}</p></details>`).join('')}</div>
      </section>
    </main>`
  }
  return `<!doctype html>
  <html lang="${locale}">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <meta name="referrer" content="no-referrer">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
      <title>${title}</title>
      <meta name="description" content="${description}">
      <link rel="canonical" href="${base}">
      <link rel="alternate" hreflang="en" href="${url + route(name, false)}">
      <link rel="alternate" hreflang="zh-Hans" href="${url + route(name, true)}">
      <link rel="alternate" hreflang="x-default" href="${url + route(name, false)}">
      <meta property="og:title" content="${title}">
      <meta property="og:description" content="${description}">
      <meta property="og:type" content="website">
      <meta property="og:image" content="${url}assets/marquee.png">
      <meta property="og:url" content="${base}">
      <meta property="og:image:alt" content="${t('SelectCue text selection assistant', 'SelectCue 划词助手')}">
      <meta name="twitter:card" content="summary_large_image">
      ${
        name === 'index'
          ? '<script type="application/ld+json">' +
            JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'SoftwareApplication',
              name: 'SelectCue',
              description,
              url: base,
              downloadUrl: download,
              softwareVersion: version,
              softwareHelp: url + route('guide', zh),
              inLanguage: ['en', 'zh-CN'],
              applicationCategory: 'BrowserApplication',
              operatingSystem: 'Desktop Chrome 120+',
              license: repo + '/blob/main/LICENSE',
              screenshot: url + gallery[0].src.slice(prefix.length),
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            }).replaceAll('<', '\\u003c') +
            '</script>'
          : ''
      }
      <link rel="icon" href="${assets}icon-128.png">
      <link rel="stylesheet" href="${assets}style.css">
      ${name === 'index' ? `<script defer src="${assets}gallery.js"></script>` : ''}
    </head>
    <body>
      <a class="skip" href="#main">${t('Skip to content', '跳到正文')}</a>
      ${header}
      ${
        name === 'index'
          ? overview()
          : `<main id="main" class="document"><article>${article}</article>
      <a class="textLink" href="${home}">${t('Back to SelectCue', '返回 SelectCue')} ${icon(ArrowRight)}</a></main>`
      }
      ${footer}
    </body>
  </html>`
}
