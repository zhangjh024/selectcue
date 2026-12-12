# 划词之后，读者想完成什么

**SelectCue 竞品与机会调研 · 2026 年 12 月 12 日**

[English brief](README.md) · [商店评论主题表](review-topics.csv) · [双语试用脚本](field-test.md) · [项目路线图](../../ROADMAP.md)

## 先验证一个使用场景

技术写作者正在读一份外语规范。她想先理解术语，再找到发布机构的原文，从两个网页里各取一段，最后把原文、译注和出处贴进文档。价格或单位偶尔需要换算，复制和引用每天都用得到。

**建议先争取这类跨语言阅读、需要交付笔记的人。** 试用时看三件事。划选后第一眼能否找到希望的操作，普通复制有没有被打扰，两段摘抄能否带着各自的出处进入同一份笔记。把这三件事做好，才有理由让已经装了词典或搜索扩展的人长期保留 SelectCue。

这是一项产品假设。以下研究依据公开资料和用户反馈，没有安装竞品做端到端对测。文中的优先级、阈值和用例均为建议，实际实现以仓库及测试记录为准。

## 证据与边界

七个 Chrome Web Store 详情页在 2026-12-12 13:05 UTC 左右同批读取。用开发者、官网和扩展 ID 区分同名产品。表内保留当时公开页面显示的数字和精度，K 表示千。商店页面会更新，复查时数字可能变化。

| 商店详情 | 可识别的开发者或项目 | 展示用户数 | 均分 / 5 | 评分数 | 所见版本 | 更新日 |
| --- | --- | ---: | ---: | ---: | --- | --- |
| [SelectON](https://chromewebstore.google.com/detail/selecton-%E2%80%94-selection-popu/pemdbnndbdpbelmfcddaihdihdfmnadi) | [emvaized](https://github.com/emvaized/selecton-extension) | 6K | 4.7 | 125 | 3.9.93 | 2026-04-24 |
| [搜索酱 SearchJumper](https://chromewebstore.google.com/detail/searchjumper-highlight-se/hgepmblbgodbilmfdjkalkgofdcipkhh) | [hoothin](https://github.com/hoothin/SearchJumper) | 4K | 4.7 | 73 | 1.9.3.75 | 2026-10-25 |
| [Selection Search](https://chromewebstore.google.com/detail/selection-search/gipnlpdeieaidmmeaichnddnmjmcakoe) | [Pitmairen](https://github.com/Pitmairen/selection-search) | 30K | 4.5 | 569 | 0.9.9 | 2026-11-28 |
| [Definer](https://chromewebstore.google.com/detail/definer-word-translator-a/noagjioaihamoljcbelhdlldnmlgnkon) | [Lumetrium](https://lumetrium.com/definer) | 40K | 4.7 | 418 | 2.2.0 | 2026-11-24 |
| [沙拉查词 Saladict](https://chromewebstore.google.com/detail/%E6%B2%99%E6%8B%89%E6%9F%A5%E8%AF%8D-%E8%81%9A%E5%90%88%E8%AF%8D%E5%85%B8%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/cdonnmffkdaoajfknoeeecmchibpmkmg) | [CRIMX](https://github.com/crimx/ext-saladict) | 200K | 4.8 | 1.8K | 7.22.13 | 2026-12-07 |
| [划词翻译](https://chromewebstore.google.com/detail/%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/ikhdkkncnoglghljlkmcimlnlhkeamad) | [hcfy.ai](https://www.hcfy.ai/docs/guides/summary/) | 300K | 4.5 | 1.8K | 11.9.1 | 2026-08-28 |
| [Read Frog 陪读蛙](https://chromewebstore.google.com/detail/read-frog-ai-translation/modkelfkcfjpgbfmnbnllalkiogfofhb) | [Read Frog](https://www.readfrog.app/en) | 60K | 4.7 | 151 | 1.68.1 | 2026-12-10 |

[PopClip](https://www.popclip.app/) 面向 macOS，[SnipDo](https://snipdo-app.com/) 面向 Windows。两者用来比较系统级交互，不与浏览器扩展合并计算规模。

从这一次横截面能看出，所选的语言阅读产品拥有较大的公开安装基础。只做搜索的 Selection Search 也有 30K 的展示量。全页翻译、字幕和生词本会吸引不同人群，用户还可以同时装多个扩展。**不能把表内数字相加当作市场容量，也不能据此推算增长率、活跃度、留存率或投放回报。** [Chrome 对商店统计的说明](https://developer.chrome.com/docs/webstore/metrics)也提醒，用户统计反映安装状态，无法直接判断是否在使用。

### 124 条商店评论是怎么选的

约 13:07 UTC，分别打开七个产品的英文、简体中文评论页，按最新排序，各取首屏返回的至多十条独立评论，排除开发者回复。记录商店显示的日期。英文筛选 70 条，中文筛选 54 条，共 124 个不同评论标识，日期跨 2021-07-22 到 2026-12-10。语言筛选不代表评论者的国家。未按星级筛选，也没有把旧评论伪装成当前版本缺陷。

[主题表](review-topics.csv)保留产品、语言筛选、日期、一个主要主题及公开出处，不转载评论正文或列出作者姓名。采样时逐个访问了 124 个单评链接并比对评论开头。少数早期记录的链接较长。GitHub 工单、厂商论坛、Mozilla 评论及第三方评论另作定性参考，不计入 124 条。

| 主要主题 | 条数 | 归类依据 |
| --- | ---: | --- |
| general | 40 | 笼统褒贬或没有足够的可操作细节 |
| reliability | 20 | 复制、网站兼容性、服务报错、设置丢失等 |
| interaction | 16 | 触发、关闭、停留、发现入口、界面或按键 |
| continuity | 16 | 长期使用、重新安装、产品恢复、迁移或得知渠道 |
| configuration | 13 | 自定义、增加引擎、接入服务与导入 |
| task | 10 | 查词、阅读、清理复制结果等具体用途 |
| trust | 9 | 费用、配额、登录、权限、开源与可信来源 |

分类按最具体的诉求或后果单选，既包括称赞也包括抱怨。单次定性归类会有偏差。例如 16 条延续使用或发现渠道的记录中，11 条来自沙拉查词，恰逢不少人讨论恢复更新。一款产品在某个时间点的经历会影响整体样本。下面引用的都是有助于做决策的例子，个别报告没有经过独立复现。

### 分组复核

点击语言列的数量可打开当时所用的商店筛选页。页面排序会随新评论改变，单条链接见[主题表](review-topics.csv)。各行主题计数之和等于两种语言的样本数之和。

| 产品 | 英文 | 中文 | 可靠性 | 交互 | 延续与发现 | 配置 | 任务 | 信任 | 一般 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SelectON | [10](https://chromewebstore.google.com/detail/selecton-%E2%80%94-selection-popu/pemdbnndbdpbelmfcddaihdihdfmnadi/reviews?hl=en) | [3](https://chromewebstore.google.com/detail/selecton-%E2%80%94-selection-popu/pemdbnndbdpbelmfcddaihdihdfmnadi/reviews?hl=zh-CN) | 0 | 7 | 0 | 1 | 1 | 0 | 4 |
| SearchJumper | [10](https://chromewebstore.google.com/detail/searchjumper-highlight-se/hgepmblbgodbilmfdjkalkgofdcipkhh/reviews?hl=en) | [10](https://chromewebstore.google.com/detail/searchjumper-highlight-se/hgepmblbgodbilmfdjkalkgofdcipkhh/reviews?hl=zh-CN) | 5 | 2 | 2 | 3 | 2 | 0 | 6 |
| Selection Search | [10](https://chromewebstore.google.com/detail/selection-search/gipnlpdeieaidmmeaichnddnmjmcakoe/reviews?hl=en) | [10](https://chromewebstore.google.com/detail/selection-search/gipnlpdeieaidmmeaichnddnmjmcakoe/reviews?hl=zh-CN) | 7 | 2 | 1 | 2 | 1 | 0 | 7 |
| Definer | [10](https://chromewebstore.google.com/detail/definer-word-translator-a/noagjioaihamoljcbelhdlldnmlgnkon/reviews?hl=en) | [1](https://chromewebstore.google.com/detail/definer-word-translator-a/noagjioaihamoljcbelhdlldnmlgnkon/reviews?hl=zh-CN) | 1 | 3 | 0 | 1 | 2 | 2 | 2 |
| Saladict | [10](https://chromewebstore.google.com/detail/%E6%B2%99%E6%8B%89%E6%9F%A5%E8%AF%8D-%E8%81%9A%E5%90%88%E8%AF%8D%E5%85%B8%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/cdonnmffkdaoajfknoeeecmchibpmkmg/reviews?hl=en) | [10](https://chromewebstore.google.com/detail/%E6%B2%99%E6%8B%89%E6%9F%A5%E8%AF%8D-%E8%81%9A%E5%90%88%E8%AF%8D%E5%85%B8%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/cdonnmffkdaoajfknoeeecmchibpmkmg/reviews?hl=zh-CN) | 2 | 1 | 11 | 0 | 0 | 2 | 4 |
| 划词翻译 | [10](https://chromewebstore.google.com/detail/%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/ikhdkkncnoglghljlkmcimlnlhkeamad/reviews?hl=en) | [10](https://chromewebstore.google.com/detail/%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/ikhdkkncnoglghljlkmcimlnlhkeamad/reviews?hl=zh-CN) | 3 | 0 | 2 | 3 | 1 | 3 | 8 |
| Read Frog | [10](https://chromewebstore.google.com/detail/read-frog-ai-translation/modkelfkcfjpgbfmnbnllalkiogfofhb/reviews?hl=en) | [10](https://chromewebstore.google.com/detail/read-frog-ai-translation/modkelfkcfjpgbfmnbnllalkiogfofhb/reviews?hl=zh-CN) | 2 | 1 | 0 | 3 | 3 | 2 | 9 |
| 总计 | 70 | 54 | 20 | 16 | 16 | 13 | 10 | 9 | 40 |

两处值得拿去做任务测试。SelectON 的 13 条样本中有 7 条重点谈操作方式，适合用来挑选触发和关闭的测试场景。Selection Search 的 20 条中有 7 条重点谈可靠性，提示我们把复制、页面兼容和设置恢复放进回归。两者都不能解释为当前产品的故障率。

## 九款产品逐一拆解

### 1. SelectON · 最接近的浏览器工具栏

[商店说明](https://chromewebstore.google.com/detail/selecton-%E2%80%94-selection-popu/pemdbnndbdpbelmfcddaihdihdfmnadi)涵盖复制、搜索、单位、货币、链接、地图、CSS 颜色、选区调整、悬停翻译和百科。根据文字类型露出操作，已经有成熟先例。长期使用的理由可能是省掉步骤，并保留个人习惯。

- [2026-06-07 的商店评论](https://chromewebstore.google.com/reviews/aa928c53-167c-4342-98ab-c5a26ac83afb)肯定了少点几步和高度自定义。[2026-07-16 的评论](https://chromewebstore.google.com/reviews/67678e20-9c19-466a-9a26-98aec13a9bc2)想保留格式自动复制、把多种语言都设为熟悉语言，并反映与深色扩展偶有冲突。另有[用户反感更新通知](https://chromewebstore.google.com/reviews/631d59df-0ee0-4647-a29a-919302eef5d2)。
- [2026-03-07 的 #110](https://github.com/emvaized/selecton-extension/issues/110)描述日常选中代码常常只为复制，希望按键才唤起。[#116](https://github.com/emvaized/selecton-extension/issues/116)希望只在指定域名生效，连搜索和复制都想隐藏。[#99](https://github.com/emvaized/selecton-extension/issues/99)希望发送前先补全查询。

**取舍** — 默认保留原生复制，不在划选时写剪贴板。偏好中允许只用快捷键，提供当前站点暂停。查询框保留原文，可修改后再提交。翻译与联网工具需要明确动作。

### 2. 搜索酱 SearchJumper · 强在引擎和分组

[产品页](https://chromewebstore.google.com/detail/searchjumper-highlight-se/hgepmblbgodbilmfdjkalkgofdcipkhh)提供划词、右键、快捷键、分组和批量搜索，以及结果并排对照、页内高亮等。[项目文档](https://github.com/hoothin/SearchJumper)还解释了外部资源、搜索、建议和可选同步的网络行为。

- [2025-07-21 的评论](https://chromewebstore.google.com/reviews/a6c7fbe0-c98b-4cc4-8551-cec4aa70c03d)喜欢用一个动作查多家引擎。[2025-11-16 的评论](https://chromewebstore.google.com/reviews/e96ceaf1-1328-42e5-9609-19932ad69f6f)欣赏筛选导入，起初却觉得新增引擎别扭。另一位[2026-10-29 的新用户](https://chromewebstore.google.com/reviews/ec4c8d9b-c0b4-44c3-b808-0276a2bd7f09)找不到复制入口，也不知道如何恢复隐藏的控件。
- [#295](https://github.com/hoothin/SearchJumper/issues/295)报告更新关键词后跨引擎跳转仍带旧词。[#291](https://github.com/hoothin/SearchJumper/issues/291)希望移除重复的右键快捷项。[#288](https://github.com/hoothin/SearchJumper/issues/288)提出希望自行决定某些权限。

**取舍** — 操作条只给搜索一个位置。打开后再见当前引擎、可编辑查询、原文与译文切换、站内范围。用户改词后切引擎，当前输入值就是搜索依据。预览有来源和显式加载入口，内容不可用时保留直接打开网页的路径。

### 3. Selection Search · 老用户的搜索工作流

这里特指 [Pitmairen 的条目](https://chromewebstore.google.com/detail/selection-search/gipnlpdeieaidmmeaichnddnmjmcakoe)。选中后点击可打开引擎菜单。[更新记录](https://github.com/Pitmairen/selection-search)覆盖子菜单、快捷键、触发延迟、排除网站、输入法兼容与设置导入导出。配置本身就能成为迁移成本。

- [2024-11-28 的一位用户](https://chromewebstore.google.com/reviews/3d1e2ab0-6ab1-4f6e-9b9f-fbe9f01dcc3f)提到多年使用以及自定义 POST 搜索对自己的价值。[2026-05-26 的反馈](https://chromewebstore.google.com/reviews/2ae4d353-e612-48a9-b403-5ee638a3f79f)描述浏览器修复扩展后设置丢失。
- 另外两位在 [2026-03-08](https://chromewebstore.google.com/reviews/f37efd3a-f1aa-4e54-9442-3800b36397d3) 和 [2026-05-18](https://chromewebstore.google.com/reviews/dfc0b18e-4fdb-4274-8a67-1b89423282a9) 分别提到 Google Docs 打印多一页和 XML 中出现样式文本。[商店 0.9.9 更新记录](https://chromewebstore.google.com/detail/selection-search/gipnlpdeieaidmmeaichnddnmjmcakoe)提及针对 Docs 和打印空白页的改进。[#179](https://github.com/Pitmairen/selection-search/issues/179)则报告偶发复制后仍是旧内容。

**取舍** — 把打印、XML、中文输入法确认键和设置跨升级保留加入回归。复制成功以前不显示成功提示。设置导出只携带明确的配置，摘抄与可能敏感的链接另行导出。

### 4. Definer · 在原文旁理解语境

[产品页](https://chromewebstore.google.com/detail/definer-word-translator-a/noagjioaihamoljcbelhdlldnmlgnkon)给出先点小图标再读解释的路径，也支持双击、快捷键与右键。可以查看语境翻译、发音、例句、自定义或离线词典，继续到阅读器和学习记录。[官网](https://lumetrium.com/definer)介绍了免费层和付费额度。

- [2026-10-25 的 Chrome 评论](https://chromewebstore.google.com/reviews/a6eb8c14-4e62-4f2c-8ebd-73023b59998d)专门肯定了离线词典导入。[2026-06-11 的 Mozilla 评论](https://addons.mozilla.org/en-US/firefox/addon/lumetrium-definer/reviews/2719497/)称双击查看语境减少了来回切标签。
- [2026-11-08 的 Chrome 评论](https://chromewebstore.google.com/reviews/afc88a0c-567f-48e8-952d-e6789cbc82fb)觉得菜单分散注意力，不容易理解朗读。[2026-11-30 的评论](https://chromewebstore.google.com/reviews/6e3644b5-48d7-4307-b2b6-bec3ad00c2eb)在意查词和翻译额度。[2026-09-29 的评论](https://chromewebstore.google.com/reviews/05263881-a57d-410e-b47c-62f187e993be)赞赏研究时原地查词，又报告在一个复杂网页上需禁用扩展。

**取舍** — 单词优先显示一个主要释义和清晰的发音入口。区分词典释义、机器翻译和根据语境给出的解释。离线能力不可用时说明原因与下一步，让复制、暂存和本地换算继续工作。

### 5. 沙拉查词 Saladict · 多词典和积累的生词

[CRIMX 的原版条目](https://chromewebstore.google.com/detail/%E6%B2%99%E6%8B%89%E6%9F%A5%E8%AF%8D-%E8%81%9A%E5%90%88%E8%AF%8D%E5%85%B8%E5%88%92%E8%AF%8D%E7%BF%BB%E8%AF%91/cdonnmffkdaoajfknoeeecmchibpmkmg)支持图标、双击、组合键、悬浮等触发方式，按语言、词数筛选词典，包含生词本、PDF、独立窗口及多种导出或同步方式。这类使用习惯随资料积累而加深。

- [2026-06-28 的评论](https://chromewebstore.google.com/reviews/0d99be97-54ae-4967-8658-f3ba9dc04098)描述每换电脑都会重装。[2026-06-07](https://chromewebstore.google.com/reviews/e720d435-529f-4107-bccf-3f303222a82c) 和 [2026-06-15](https://chromewebstore.google.com/reviews/11a2e0a0-92fc-41cf-a3f9-56a1ab681519) 有人反映目标语言回到默认值。[2026-07-02 的反馈](https://chromewebstore.google.com/reviews/d2bc4024-169a-42fe-85fb-9b5eabd78732)显示复杂功能的入口和说明会影响实际使用。
- [2026-11-06 的 #2376](https://github.com/crimx/ext-saladict/issues/2376)希望缩减重复原文和导航，只留一个优先译文。[#2336](https://github.com/crimx/ext-saladict/issues/2336)描述复制网址时被自动翻译。[#2342](https://github.com/crimx/ext-saladict/issues/2342)指出同一个词在航海资料里可能有不同含义。

**取舍** — 结果与来源相邻，一次先给一个可信答案。链接、代码和数值默认按其用途处理。目标语言、界面语言分别持久化。术语识别不确定时，把查阅原始资料留给人选择。

### 6. 划词翻译 · 服务覆盖和触发方式

[官方操作说明](https://www.hcfy.ai/docs/guides/cross/)中，选区旁默认出现翻译按钮，也可走右键和快捷键。[官方另有单独教程](https://www.hcfy.ai/docs/guides/nobtn/)介绍怎样取消自动显示按钮。其[功能范围](https://www.hcfy.ai/docs/guides/summary/)还包括多源对照、整页、截图、PDF 与音视频。

- [2024-01-14 的评论](https://chromewebstore.google.com/reviews/3e966bd9-05df-4bef-8c4c-6b301df2abe0)自述使用至少五年。[2026-04-23 的评论](https://chromewebstore.google.com/reviews/76e5d56f-4c0f-44c2-9ba2-b2c18ba0e306)用自定义指令把翻译改作搜索，说明有用户愿意进一步编排动作。
- 对价格的预期也有差别。[2025-02-08 的评论](https://chromewebstore.google.com/reviews/f9da2df0-3393-4a0c-9992-03b16c78b877)希望提前知道免费限额，[2026-04-01 的评论](https://chromewebstore.google.com/reviews/24ca41f6-5f61-416a-9777-c39643346e2b)认为免费能力已经够用。[2026-08-26 的反馈](https://chromewebstore.google.com/reviews/faf0efd8-3c86-43e2-923b-140535e6efa5)与 [#2435](https://github.com/hcfyapp/crx-selection-translate/issues/2435) 分别涉及不同翻译服务的失败。

**取舍** — 先展示本机可用能力，明确联网对象与依赖。联网失败保留选区和重试，不能偷偷更换服务商，也不把网页跳转包装成本地翻译。外部服务发生变化时，不让整个工具栏失去用途。

### 7. Read Frog 陪读蛙 · 让学习在查词后继续

[商店](https://chromewebstore.google.com/detail/read-frog-ai-translation/modkelfkcfjpgbfmnbnllalkiogfofhb)与[官网](https://www.readfrog.app/en)把双语网页、字幕、划词 AI 动作、笔记和间隔复习串在一起。用户有机会下一次为自己的学习材料再回来。是否真的形成复用，需要独立验证。

- [2026-12-04 的评论](https://chromewebstore.google.com/reviews/820b14f9-1e1d-4fb7-8a41-91b6162d06d7)赞赏字幕可调与接入第三方服务。[2026-12-09 的评论](https://chromewebstore.google.com/reviews/c56daa85-ef52-4247-b9ec-a7ee196adb67)肯定开源。[2026-11-10 的评论](https://chromewebstore.google.com/reviews/388df405-8992-4a1d-a339-5894697306af)却反感选中文字后软件就假定其需要翻译。这是个体经历，具体版本、配置和触发方式未复现。
- [#2699](https://github.com/mengxi-ream/read-frog/issues/2699)希望长翻译无须滚到底部才能复制。[#2581](https://github.com/mengxi-ream/read-frog/issues/2581)描述 Ctrl 加点击开新标签时误触悬停翻译。[#2382](https://github.com/mengxi-ream/read-frog/issues/2382)讨论中文夹英文产品名的误判。另有 [#2597 代码审查报告](https://github.com/mengxi-ream/read-frog/issues/2597)提出朗读可能拿到后一次选区，属于风险线索。

**取舍** — 试验把暂存、合并、导出作为跨页复用的理由。长结果的复制按钮始终可达。按下动作时绑定原始选区，旧请求的结果不能覆盖下一次查词。中英混排不能只看首个英文单词。

### 8. PopClip · 系统级动作的可预期性

[内置操作说明](https://www.popclip.app/guide/actions)展示了只有上下文相关的动作才出现，内置按钮也能重排和删除。[开发文档](https://www.popclip.app/dev/actions)给出按文字类型和匹配条件显示的办法。[扩展库](https://www.popclip.app/extensions/)把细分需求留给可选操作。

- [2025-02-26 的用户讨论](https://forum.popclip.app/t/how-to-hide-popclip-without-hiding-a-website-pop-over/3194)描述了网页本身的引用菜单与系统浮条同时出现，按 Escape 可能一起消失。讨论中有人按任务切到只靠快捷键唤起。
- [2026-09-14 的用户提问和作者解释](https://forum.popclip.app/t/navigating-popclip-by-keyboard/3908)区分鼠标与键盘唤起。鼠标划选后直接抓走方向键，可能干扰原本的编辑动作。

**取舍** — 鼠标触发不抢焦点，主动快捷键进入时才能用方向键移动。按 Escape 逐层退出，尽可能保留网页原有选区和焦点。与原生浮层经常冲突的站点，提供显眼的暂停或快捷键模式。

### 9. SnipDo · Windows 的文字与粘贴工作流

[官方介绍](https://snipdo-app.com/)提供文字操作、粘贴菜单、扩展排序和应用排除。[扩展文档](https://github.com/poochie89/SnipDo-Extensions)把动作适用条件、执行后的反馈和适用应用分别描述。

- [AlternativeTo 上的评论](https://alternativeto.net/software/pantherbar/about/)中，2025-06-13 有人赞赏其 AI 扩展，2022-04-05 有人对授权变化表示失望。这是小样本的历史反馈，不能用旧评论判断当前定价。
- [2024-11-08 的 #136](https://github.com/poochie89/SnipDo-Extensions/issues/136)报告选中文件或文件夹名时冒出打开网址。[2024-12-03 的 #138](https://github.com/poochie89/SnipDo-Extensions/issues/138)希望靠近任务栏时菜单向上展开。[#126](https://github.com/poochie89/SnipDo-Extensions/issues/126)提出批量排除需求。

**取舍** — 对路径、带点文件名和 URL 保守判定。改变窗口尺寸、缩放、嵌套滚动时重新检查浮层边界。域名规则给出命中示例，避免一条宽泛规则影响不相干的网站。

## 功能重叠已经很高

只看上面九款容易高估差异。以下是进一步找到的邻近产品，信息来自各自商店说明，未混入前述七个样本。

| 相近任务 | 已有供给 | 值得验证的区别 |
| --- | --- | --- |
| 识别文字并提示动作 | [Selection Toolbar](https://chromewebstore.google.com/detail/selection-toolbar-highlig/gohhgjnbbililjpadahbendjaodoofeo)描述了站内搜索、按类型出现的金额、颜色、时间戳等动作。[Select to Action](https://chromewebstore.google.com/detail/select-to-action/ehiiodgjjgibclbmfbiflepipnlmbkkc)也提供 AI 与自定义操作。 | 用同一组含歧义的样本比较误判和操作位置的稳定性。 |
| 跨国阅读数值 | [Select & Do](https://chromewebstore.google.com/detail/select-do/hamkjjifbkkbipfcbgifhkdbapggpkjl)强调货币、单位、时区与算式。[Lighthouse](https://chromewebstore.google.com/detail/lighthouse-%E2%80%94-selection-to/fhgapjifcipfjalcfoipbpfdhlioncmk)还涉及翻译、预览、摘录和回到输入框。 | 将换算依据、时区日期和可复制结果讲清楚，支持离线失败恢复。 |
| 保留网页证据 | [Highlight to Markdown](https://chromewebstore.google.com/detail/highlight-to-markdown/oghghangmjnglkpfoabkhmkcjgfpjplf)描述了多页导出、出处、笔记和时间。 | 在选区当下就可直接复制引用。跨页积累后仍可核对每段原文。 |
| 摘录做图 | [Selected Text Card Share](https://chromewebstore.google.com/detail/selected-text-card-share/fbppgnhgjadoakegadbcldincmomlnog)支持追加段落、标题、URL 和二维码。 | 双语内容分别标识，导出前检查是否泄露私有来源、是否溢出或被截断。 |

因此，宣传上建议避免“首创”“唯一”以及不受条件限制的“任何地方都能翻译”。对外可以保留 **Select anything, do anything.** 作为品牌理念。商店第一屏用更具体的一句话说明适用范围，例如 *Select text, check its meaning and copy a quote with its source.*

品牌识别也值得提前处理。商店已有[拾句](https://chromewebstore.google.com/detail/%E6%8B%BE%E5%8F%A5/elnjkiclmjmechjmkpldpopkmgihkcne)、[拾句 · Obsidian 网页批注](https://chromewebstore.google.com/detail/%E6%8B%BE%E5%8F%A5-%C2%B7-obsidian-%E7%BD%91%E9%A1%B5%E6%89%B9%E6%B3%A8/pidknklkjfbgconflmbgmagpjaaifoac)和[拾句 - 微信读书划线](https://chromewebstore.google.com/detail/%E6%8B%BE%E5%8F%A5-%E5%BE%AE%E4%BF%A1%E8%AF%BB%E4%B9%A6%E5%88%92%E7%BA%BF/gfdjmmobefbnjpgaecjpahmdiibkgamj)。为减少与同类产品混淆，建议中英文都保留 SelectCue 主名，副标题再描述划词用途。

## 产品取舍与验收场景

以下示例说明理想的推荐顺序。可见动作总数控制在 3–5 个，复制位置尽量一致。只有识别足够明确时才替换主动作。次级设置随动作展开。

| 选择内容 | 首个建议 | 仍可快速执行 | 应拒绝的推断或副作用 |
| --- | --- | --- | --- |
| 单词、短语 | 查词或翻译 | 发音、搜索、复制、暂存 | 划选本身就发起请求或朗读 |
| 普通长段落 | 翻译或摘要，依据语言和可用性 | 搜索、复制、暂存、制卡 | 只看长度便自动上传全文 |
| 两段来自不同网页的引文 | 复制引用或暂存 | 查找来源、合并、制卡 | 丢掉第二段出处，或把译文当原文 |
| 论文编号或明确引用 | 打开对应注册机构或原始文档 | 搜索、复制、暂存 | 把搜索首条或百科摘要称作原始证据 |
| 12.5 miles、EUR 30 | 单位或汇率换算 | 复制结果、搜索、暂存 | 汇率缺失或过期却给出“实时”结果 |
| 有日期和时区的时间 | 按所选时区换算 | 复制原文或结果 | 静默把 CST 当成唯一时区，或忽略夏令时 |
| 颜色、编码或算式 | 明确匹配时展示本地结果 | 复制、转换格式 | 把普通单词都当编码、执行来自网页的代码 |
| 任意文件名、代码或混合文字 | 复制，代码保持缩进 | 搜索、暂存 | 把 README.md 或缩写当成一定要开的链接 |
| 密码、敏感编辑区或组合输入过程 | 不自动出现 | 浏览器原生操作 | 读取输入、遮挡候选栏、拦截换行 |

### 哪些场景最影响长期使用

| 顺序 | 验收任务 | 建议观察标准 |
| --- | --- | --- |
| 发布前 | 在编辑器、网页原生引用菜单、对话框、XML、打印预览和快捷键选择中操作 | 不改原文、不自动覆盖剪贴板、不自动提交查询，误触可逆。页面限制要有明确说明。 |
| 发布前 | 快速从 A 选到 B，先返回 B 的结果，再返回 A 的结果 | B 保持不变。切引擎、站内范围、原文或译文时，待发查询与可见输入相同。 |
| 发布前 | 翻译模型不可用、离线、预览超时、剪贴板拒绝 | 说明失败原因和可行替代，复制失败不显示成功，不静默转交第三方。 |
| 发布前 | 跨两个域名各存一段，休眠或重启后再打开，合并复制和导出 | 每条出处和原文对应。检查重复、顺序、特殊字符、删除撤销和分享时隐藏来源。 |
| 发布后优先 | 组织中英两组短访谈，比较固定三项和只替换首项的布局 | 观察第一次点对的操作、完成时间、误触与恢复。若普通复制明显变慢，先修排序和入口。 |
| 后续 | 社区请求新增动作 | 要求提交正例、歧义反例、涉及的数据、权限和错误状态。优先合并能复用现有权限的动作。 |

## 自然增长如何验证

评论中可以看到三种不同的路径。它们都是个例，适合提出假设，不能据此计算各渠道占比。

| 阶段 | 已有线索 | SelectCue 可测试的做法 |
| --- | --- | --- |
| 被发现 | [搜索酱 2026-08-26 的评论](https://chromewebstore.google.com/reviews/f90bf221-8ba0-4ae5-bb47-fbe8f96c4e08)提到从同一作者的另一款工具得知产品。 | 在开源项目主页、任务教程、发布说明之间提供准确的双向链接。让用户能认出官方商店条目。 |
| 第一次成功 | [Definer 2026-09-06 的评论](https://chromewebstore.google.com/reviews/f84f11d9-7910-4d0e-80a0-5a67ad3ce2f3)肯定有图示的上手说明，同时说明自己尚未充分使用。 | 在帮助页放一段能立即试选的文字，第一步就能离线复制或换算。单独检验首日成功与后续复用。 |
| 愿意留下 | [沙拉查词的重装经历](https://chromewebstore.google.com/reviews/0d99be97-54ae-4967-8658-f3ba9dc04098)和 [Selection Search 的设置丢失反馈](https://chromewebstore.google.com/reviews/2ae4d353-e612-48a9-b403-5ee638a3f79f)显示，长期习惯与迁移成本可以同时存在。 | 用户应能导出自己的成果，升级时保留设置。用一周后的主动复用来验证产品价值。 |

**早期定位** — 优先测试两组任务。第一组是读外语资料并写技术笔记，第二组是跨地域协作中核对数值、日期和时间。分别用真实网页演示，比较谁更容易在第二周主动再用。单纯需要全页字幕、系统级跨应用粘贴的需求已有专门产品，首版暂不扩散到这些范围。

| 时间 | 建议试验 | 观察与改变方向的依据 |
| --- | --- | --- |
| 首轮可安装版本 | 按[双语试用脚本](field-test.md)招募 6–10 名自愿参与者，英语和中文使用者各半，交替安排固定与动态工具栏的试用顺序。给示例页面及任务，不事先演示步骤。 | 记录第一次点击、能否完成、花费时间、哪里想关闭。小样本用于发现问题，不作显著性推断。 |
| 发布首周 | 英文和中文各展示同一条完整路径，首图为选区与动作，第二图为数值处理，第三图为跨页带出处导出。写清支持页面、模型条件和外部服务。 | 比较各语言的商店曝光、安装、卸载与版本变化。若安装后短期卸载增加，优先查权限说明、误触和默认站点设置。 |
| 第 7 到 14 天 | 对自愿测试者做一次回访，询问是否在真实任务中主动重用，哪一步仍需换工具。 | 只收集经同意的任务结果，避免收集原文、网址、查询或截图。记录实际回访人数，区分未回访和明确未再使用。 |
| 第 3 到 4 周 | 各写一篇有可复制示例的教程，如跨页引用到 Markdown、核对远程会议时间。每次只改变一个商店素材或说明。 | 比较同语言、相近工作日与版本的前后趋势，注明节假日、外部推荐和更新影响。无明显重复需求时，先改善任务成功率再增加内容。 |
| 后续版本 | 接收社区提交的识别反例、翻译文案和可审查动作。公开测试结果与变更记录。 | 看新规则是否减少既有误判，是否造成额外权限、网络请求或更慢的普通复制。 |

商店[发现机制](https://developer.chrome.com/docs/webstore/discovery)说明搜索会考虑条目元数据等因素，排名还参考用户评分和安装、卸载等使用信号。[商店统计](https://developer.chrome.com/docs/webstore/metrics)可以查看曝光、安装、卸载和按版本划分的用户情况。不同报告的统计口径不等同，不能把简单相除的数值当成真实激活率或 D7 使用留存。GitHub Star 可以反映项目关注度，需与扩展使用情况分开记录。

### 对外发布的边界

- 用“处理用户明确选中的网页文字”描述共同用途。所有权限和后续动作都应服务于这条路径。参照 [Chrome 单一用途说明](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq)。
- 在商店、设置和隐私政策中逐一说明本地处理、明确联网的动作、提供方、发送字段、存储位置和删除方法。即使数据只保存在设备上，也应按实际处理情况披露。[用户数据说明](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)与[有限使用政策](https://developer.chrome.com/docs/webstore/program-policies/limited-use)可用于核对。
- 社区提案优先通过源码审查、测试、随包发布。远端配置不能成为下载执行逻辑的渠道。参照 [Manifest V3 附加要求](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)。
- 按用户任务写标题、截图和说明，避免堆品牌名、关键词、重复发布同质扩展或激励好评。见[商店条目建议](https://developer.chrome.com/docs/webstore/best-listing)、[条目要求](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements)与[反滥用政策](https://developer.chrome.com/docs/webstore/program-policies/spam-and-abuse)。

**继续投入的判断依据** — 如果用户愿意保留工具栏，第二周会主动把来自不同网站的两段原文带回自己的文档，说明这条路径有继续投入的价值。若他们只在首次体验时试了颜色和汇率、日常却因遮挡而关掉工具栏，下一版应优先减少打扰、修复推荐与出处处理。
