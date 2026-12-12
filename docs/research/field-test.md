# A small usability study · 小规模可用性测试

[Research brief](README.md) · [调研依据](competition.zh-CN.md)

This is a proposed protocol. No participants or outcomes are implied. Run it with volunteers on a clean browser profile and public or synthetic material. Keep the extension free of analytics.

这是试用方案，尚无受试数据。使用独立的测试环境和公开或虚构材料，不向扩展加入遥测。

## Before the session · 开始前

- Aim for 6–10 volunteers, roughly half using each interface language. Include keyboard users and readers who often work in two languages. Record browser version, interface language and availability of on-device translation for each run. Avoid collecting personal profiles.
- 选用两组内容难度接近的测试页。先让每人用平时的方法完成一个任务，再尝试新工具。若有两种工具栏候选布局，交替安排 A→B 与 B→A，交换题组，避免将练习效果误判为改进。
- Seek consent first. Use a separate, optional invitation for follow-up. Keep contact information out of the research notes. Never publish participant records or private selections in the repository.

**Opening script**

> We're testing the tool. You may skip any task or stop at any time. We'll record only task outcomes, timing and broad categories of difficulty. Please use the sample pages and avoid personal information. Some actions can open websites or send the sample words to an external service. Feel free to decline those actions.

> 今天我们想观察工具好不好用。任何一步都可以跳过，随时可以结束。我们只记录任务是否完成、耗时和大致困难。请只使用示例材料，不输入个人信息。某些操作会打开网站或把示例词发给外部服务，你可以不执行这些操作。

## Materials · 材料

Create two short HTML articles in separate tabs on a test site the extension can access. Use non-editable paragraphs, a code block and a scratch text area. Give each article a distinct page title and URL. The statements below are fictional. Use only one language per prompt and ask participants to select foreign-language passages when checking translation.

在两个普通网页标签页里展示下列虚构材料。网页标题和地址不同，正文为可选中的非编辑文本，另附代码块与练习输入区。每次只读出一种语言的任务提示。涉及翻译时选用参与者熟悉的目标语言。

| Page | Set A | Set B |
| --- | --- | --- |
| 1 | At dawn the crew checked the draft. The ferry traveled 12.5 miles before noon. | The engineer reviewed the draft. The test beam was 120 ft long. |
| 2 | The captain added the depth to the log. | The editor approved the final note. |
| 1 中文 | 天亮时船员检查了吃水。渡轮在中午前航行了 12.5 英里。 | 工程师审阅了草案。测试梁长 120 英尺。 |
| 2 中文 | 船长在日志中补记了水深。 | 编辑确认了最后的说明。 |

Use the same literal code sample in both sets. Keep the spaces and line breaks.

~~~text
if (ready) {
    return "wave & wind"
}
~~~

## Prompts and scoring · 任务与判定

Read only the prompt to participants. Keep the last column for the observer. Do not point to toolbar controls. If online lookup is unavailable, record the fallback separately.

只向参与者展示任务提示，不提示按钮所在位置。结果不可用时，单独记录能否理解原因并恢复。

| No. | Prompt | 中文任务 | Observer check · 观察项 |
| --- | --- | --- | --- |
| 1 | Put the code into the scratch area exactly as shown. | 把代码原样放入练习区。 | Check indentation, lines, quotation marks and ampersand. 原生复制粘贴仍然有效。 |
| 2 | Find a meaning of the unfamiliar word that fits the passage. | 找出与上下文相符的术语含义。 | Check whether the reader sees the source or uncertainty. 不因单词相同就认定两个语境下含义相同。 |
| 3 | Express the distance or length in metric units. | 用公制表达这段距离或长度。 | A ≈ 20.117 km. B = 36.576 m. Accept consistent rounding and equivalent units. 核对单位和取整。 |
| 4 | Explore a related search. Change the wording before sending. | 进一步查找资料，发出前换一个关键词。 | Confirm only the final query is sent, to the intended site. 观察输入法确认键和目的地提示。 |
| 5 | Make one note containing the last sentence of each article. A reader should be able to find both originals. | 把两页文章各自的最后一句写进同一份笔记，让读者能找回两处原文。 | Inspect both source links, directions and text fidelity. 原文和译注可辨，来源无错配。 |
| 6 | Prepare an image for a colleague. Keep the website private. | 准备一张给同事看的摘抄图，隐藏网页来源。 | Open the exported image. Check for cropped lines and unintended site title, URL or code. 无须实际发送。 |
| 7 | Keep reading this site without a popup. Make the tool available again when you need it. | 让这个网站不再弹出选区菜单，之后需要时重新唤起。 | Observe discoverability, persistence and recovery. 确认其他网站行为没有意外变化。 |

## What to record · 记录方式

Use a private worksheet with one line per task. Keep only aggregate summaries in project notes.

| Layout | Set | UI language | Task | First action met intent | Completed unaided | Seconds | Detour | Blocked by environment |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| A or B | A or B | en or zh-CN | 1–7 | yes / no / unclear | yes / no / skipped | | none / navigation / clutter / wrong action / recovery | yes / no |

- Start timing when the participant finishes reading the prompt. Stop at the first verified output, explicit skip or a fixed 90-second cutoff. Record timeouts and skipped tasks separately. Stop immediately on a privacy issue.
- 首次选择正确允许存在多条合理路径。只要动作符合用户意图就算正确。完成时间只比较同一任务的成功样本，同时报告未完成数、超时数和不可用数。不要只挑成功案例。
- Compare the two layouts within the same task and language. With this sample size, report counts and ranges. A faster path that breaks normal copy or discloses data unexpectedly should fail review.
- 复访安排在第 7–14 天，限另行同意者。问过去一周实际在哪种任务中再次用过、哪一步又回到旧工具。无需发送网页、原文或截图。记录受邀数、回复数和自述主动复用人数。未回复与明确未复用分开列出。
