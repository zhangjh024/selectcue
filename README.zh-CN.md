# SelectCue 划词助手

**Select anything, do anything.** 一款面向桌面 Chrome 的免费开源划词助手。

[English](README.md) · [下载扩展](https://github.com/zhangjh024/selectcue/releases/latest) · [隐私说明](PRIVACY.zh-CN.md) · [竞品调研](docs/research/competition.zh-CN.md) · [开发计划](ROADMAP.md)

在读外文文章时选中一个词，查完意思，可以直接搜译文。看到一条数据，划选就能换算。碰上值得引用的段落，把出处一起带走。工具栏根据选文推荐操作，首行只显示三至五个控件。

![在文章中划选 attention residue 后显示中文译文](docs/store/zh_CN/01-translate.png)

## 安装

首个版本通过 GitHub 分发，Chrome 网上应用店尚未提交审核。

1. 在 [GitHub Releases](https://github.com/zhangjh024/selectcue/releases/tag/v0.1.0) 下载 **selectcue-0.1.0.zip**，解压到准备长期保留的目录。GitHub 自动生成的 Source code 压缩包需要另行编译。
2. 打开 `chrome://extensions`，开启“开发者模式”，点击“加载已解压的扩展程序”，选择包含 `manifest.json` 的目录。
3. 阅读本地欢迎页上的数据说明，点击“同意并启用”。选择“稍后再说”会保持关闭，随时可以通过扩展图标重新进入。
4. 在欢迎页直接划选示例。安装前已打开的网页刷新后即可使用。

手动安装的版本需要自行更新。先导出重要摘录，把新版文件放在**同一个目录**，再到扩展管理页点“重新加载”。卸载扩展会清除本地数据。

**迁移暂存夹。** 在暂存夹中清空搜索并取消勾选，选择 JSON，点击“导出结果”。在另一份安装中点“导入 → 选择 JSON 文件”，核对来源、新增数和重复数，再点“添加片段”。原有摘录会保留。核对完成后再卸载旧版本。JSON 文件含可直接阅读的选文和来源，请妥善保管。

## 试着划选

可以直接选中以下加粗内容。暂时看不到某项操作时，点工具栏右侧的“更多”。

- 切换任务后，**attention residue** 会影响下一项工作。选择“翻译”可从内置术语表直接看到中文。接着点“搜索译文”，也能切回原文。
- 沿着山脊走了 **12.5 miles**，点“换算”查看 20.1168 公里。
- 查证 HTTP 语义时，选中 **RFC 9110**，通过“查找一手资料”查看原始标准的链接。
- **写下明天从何处继续，未完的思绪便有了归处。** 暂存这句话，再从另一篇文章暂存一段，在暂存夹中选中两段，按阅读顺序导出。

## 主要能力

| 场景 | 能做的事                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- |
| 理解 | 翻译、查词、本地发音、解释和总结。模型不可用时提供内置词条、原文摘句或手动查询入口。                                         |
| 搜索 | 八种引擎，支持原文、译文和站内搜索。在侧边栏编辑查询，预览维基百科或 Crossref 论文，识别 DOI、arXiv、PubMed ID 和 RFC。      |
| 复制 | 点击“复制”旁的箭头，可选择纯文本、智能清理、带来源复制、Markdown 引用和链接。支持多段合并。                                  |
| 换算 | 单位、货币、时区、时间戳、颜色、编码和算式。[更多示例](docs/design/conversions.md)                                           |
| 暂存 | 跨页保存文字、标题和清理后的链接。可过滤、按时间排序、批量选择、删除、撤销，导出 Markdown、纯文本或 JSON，支持从 JSON 恢复。 |
| 卡片 | 四种模板，三种尺寸，可编辑原文与译文、切换出处、复制或下载 PNG。长文自动分页。                                               |

| [单位换算](docs/store/zh_CN/02-convert.png)            | [追溯原始资料](docs/store/zh_CN/03-source.png)          |
| ------------------------------------------------------ | ------------------------------------------------------- |
| ![英里换算为千米](docs/store/zh_CN/02-convert.png)     | ![RFC 的原始标准链接](docs/store/zh_CN/03-source.png)   |
| [跨页暂存](docs/store/zh_CN/04-clips.png)              | [双语分享卡片](docs/store/zh_CN/05-card.png)            |
| ![多篇文章中保存的摘录](docs/store/zh_CN/04-clips.png) | ![双语卡片预览和署名选项](docs/store/zh_CN/05-card.png) |

## 使用偏好

- 触发方式可选自动、按住 **Alt**（Mac 上是 **Option**）或仅快捷键。可以暂停某个站点，或仅在允许名单中的站点启用。规则覆盖子域名，停用规则优先。
- 可固定两项常用动作，把不常用的移入“更多”。工具栏可选三至五个控件，包含“更多”。界面支持英文和简体中文，可选浅色、深色或跟随系统。
- 默认建议用 **Alt + Shift + S** 显示当前选区的操作，**Alt + Shift + C** 打开暂存夹。在 `chrome://extensions/shortcuts` 核实实际分配。可用方向键切换、回车执行、Esc 逐层返回。

## 数据与限制

无需账号和 API Key，无广告或使用统计。扩展需要普通网页访问权来定位选区。清单中的两项具名权限为 `storage` 和 `sidePanel`。

- 仅选中文字不会触发外部请求。偏好和摘录经 AES-GCM 加密，密钥保存在同一个 Chrome 个人资料中。导出文件和剪贴板不受这层保护。分享前请检查选文及出处。
- 主动提交搜索、预览、在线查词或网页翻译时，对应服务将收到查询内容。手动刷新参考汇率只请求固定表格。[隐私说明与有限使用声明](PRIVACY.zh-CN.md)
- 目标浏览器为 Chrome 120 及以上。语音和模型取决于设备、语言及网页策略。经你确认，Chrome 可能下载组件。缺少可用语言包时，只能在本地翻译内置术语。解释和总结有时只能提供原文摘句。重要内容请回到原始资料核对。
- 无痕窗口、浏览器内部页面、扩展商店和普通编辑区域不会启用划词。内置 PDF 阅读器、画布文字与网站封闭的影子树不在支持范围内。

## 本地开发

使用 Node.js 22.14 或更高版本及 npm。浏览器测试需要本机的桌面版 Google Chrome，也可将 `CHROME_PATH` 指向兼容的较新版 Chrome for Testing 可执行文件。

```sh
npm ci
npm run check
npm run demo
```

将 `dist/` 作为已解压扩展加载。打开终端打印出的本机地址，可以阅读三篇配有原创插画的练习文章。

```sh
npm run test:chrome
npm run test:navigation
npm run test:vault
npm run zip
```

ZIP 与 SHA-256 校验文件生成在 `artifacts/`。详见[测试说明](docs/testing/README.md)、[架构](docs/design/architecture.md)、[贡献指南](CONTRIBUTING.md)、[安全报告](SECURITY.md)与[进展](PROGRESS.md)。

[MIT 许可证](LICENSE) · 打包文件保留了 [Lucide 图标许可](https://lucide.dev/license)。示例文章与插图均为原创。
