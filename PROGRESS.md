# Progress

## 2026-12-12 · Foundation

Started an independent repository using a local-first architecture and MIT licensing. Scope and gates are in [TODO](TODO.md). The first deliverable is a real desktop Chrome extension. Only tested capabilities belong in release notes.

### Recovery

Use the current branch, check Git status and recent commits, read the open gates, then install the locked dependencies with npm ci. Keep local site-test captures and distribution ZIP files out of source control. Never copy private web data into examples.

## 2026-12-12 · Implementation and first field checks

- Built a Manifest V3 worker, a closed-shadow selection toolbar, an action popup, settings, a native side panel and a share editor. Daily use needs no account or API key.
- Recorded evidence from [nine products and a linked sample of 124 reviews](docs/research/README.md). Kept repeated tasks close to the selection and guarded editing surfaces.
- Checked the first build in desktop Google Chrome 159 using a temporary profile. Verified ten public documents on first pass or retry. The BBC test detected capitalization applied by a web page. Stack Overflow responded with HTTP 403. No attempt to bypass access controls.
- Independent checks caught cross-editor selections, stale site lists, cross-frame keyboard routing and an inert popover over modal dialogs. Search edits now stay in an extension-owned panel. Browser checks cover the handoff and dialog hit targets.
- The live Frankfurter response included the EUR/EUR identity. Accept one such row only at 1, reject duplicates and dates in the future, and preserve cached data on failure. Verified the corrected output against an actual response.
- Recovery checkpoint at 65 passing tests. Next gates include the full offline browser suite, fresh package checks, accessibility review and bilingual distribution materials.

## 2026-12-12 · Browser acceptance

- All 81 unit checks passed. Google Chrome 159 passed the 27 in-browser checkpoints using a fresh extension install, real pointer drags, isolated local documents and Chrome DevTools. The optional clipboard round trip is tracked separately.
- Confirmed translation, search scope, primary identifiers, blocked clipboard fallback, native popup and panel, two source origins, filtered downloads in three formats, restore and two-window settings. Tests exercise keyboard command delivery after dispatch. OS key registration conflicts depend on the device.
- Public document checks reached 11 passing cases across the initial sweep and retries. The BBC text used uppercase CSS. The test now compares the selected word case-insensitively, then checks the exact visible query. All four explicit service integrations passed in Chrome.
- Fixed a stale image export when hiding the source immediately before saving. Downloaded PNG bytes match the current canvas across all 12 template and size combinations. Covered joined emoji, long text and Unicode line breaks.
- Tested Chrome's native time-zone calculation and the fallback with 2,508 inputs. Added localized dates, explicit currency disambiguation and better handling of ordinary phrases that resemble commands.
- Keyboard users keep their place after loading or deleting clips. Independent review also covered interrupted speech and queued website speech. The toolbar exposes its controls through Chrome's accessibility tree. Automated axe scans found no A/AA violations on the four extension pages in English/light and Chinese/dark. Manual assistive technology coverage remains limited.
- Next gates cover a second Chrome version, bilingual listing assets, privacy and permission documentation and clean release verification. The distribution scope is GitHub plus a prepared Web Store package.

## 2026-12-12 · Release candidate

- Added a built-in consent screen, a live practice page in both interface languages, and revocation without uninstalling. Read the [privacy notice](PRIVACY.md). Independently checked whether a page could see search editing. The editor lives in the side panel.
- Added AES-GCM for settings and clips, authenticated per logical record with a profile-local key. Tested simultaneous first writes, capacity refusal, deletion, a full browser restart and preservation of unreadable records.
- Fixed double scaling on pages using CSS zoom and view clipping during pinch zoom. Nested scroll containers and open shadow trees now re-anchor or close the toolbar. Real checks include host-page drawers and very short windows.
- Completed the first full-sentence English and Chinese translation run in Chrome after a browser-managed download. A separate interrupted run exposed a fixed timeout. The new code uses actual progress and offers manual retry after a stall.
- Checked the extension extracted from a candidate ZIP in Google Chrome 159 and Chrome for Testing 150. All 89 unit tests passed. Followed 11 new-tab search and reference cases. Two UI languages, 10 screenshots, 2 promotional graphics and the store icon were reviewed. The separate guide has 14 copy fields.
- The Chrome 120 binary could not start even an empty page on the test Mac. A separate workflow exercises the target browser on isolated local fixtures. Keep this result distinct from the two newer versions.
- Next checks are a clean checkout, deterministic hashing, an independent history review and public distribution. No Web Store upload is part of these checks.

## 2026-12-12 · Public beta checks

- Published the source under MIT, enabled Issues and private security reports, and verified the public reading samples in a signed-out browser. On the GitHub pages the installed extension converted `12.5 miles`, translated `attention residue` and offered the correct RFC 9110 source.
- [Chrome 120 on Linux](https://github.com/zhangjh024/selectcue/actions/runs/48986683537) verified consent, live themes, local translation, measurement conversion, encrypted saving, clip viewing, card rendering and withdrawal on an extracted candidate. [Chrome 158 on Linux](https://github.com/zhangjh024/selectcue/actions/runs/48986680257) also exercised default-policy clipboard writes, merged text and a pixel comparison of a real image copy.
- Fixed narrow settings controls when a label left too little room for the next button group. Checked 126 widths with two font configurations and both languages on macOS, then added regression widths to the browser suite.
- Added sentence-boundary recognition for values and citations. Kept original punctuation in copy and search. Validated the month, sequence and version for modern arXiv identifiers.
- Added local JSON transfer between installations. Chrome tests covered a real downloaded file, invalid rows, cancellation, a simultaneous save, duplicate suppression, new encrypted records and undo. A separate test verifies all-or-nothing refusal of an import near the byte limit.
- Distribution still needs a final clean build, a tag and public download verification. The Web Store handoff remains local.

## 2026-12-12 · Real-world boundaries

- On the same article, 4,137 characters in the page URL prevented all selection tools from appearing. Separated the page identity check from link handling. Retested through 6,541 characters, including an attribution link that keeps the article ID and drops tracking. Unicode section labels are covered.
- A first-time Chrome model download was still at 25% after 16 minutes. Kept the 45-second ordinary request and 12-minute stall limits. A progressing, approved generative model can now take up to three hours. The language pack cap remains one hour. A Chrome check with a simulated component verified a copyable excerpt during setup, cancellation and a late response after dismissal. Native model validation is separate.
- Fixed a two-stage placement of primary links. An RFC link shifted by 62 px in a reading fixture. It now takes its final place at first render across ten viewport heights. Five complete navigation runs passed in Chrome.
- Added a Settings dialog to prepare optional language components away from a selection. Verified real browser availability checks, English and Chinese layout, keyboard dismissal and axe. With controlled test factories, confirmed that checks never create sessions, late results are discarded, and withdrawing consent from another window stops waiting.

## 2026-12-12 · International reading and exports

- Moved expanded actions beside tall vertical text when space permits. Search uses the browser's selected text, preserves the start of RTL phrases in previews and truncates at grapheme boundaries. Persian and Urdu can be selected directly. All 55 search previews matched the actual browser selection. The initial toolbar overlapped none of those selections. One narrow window with a nearly full-height Japanese selection had about 12% overlap in the expanded panel.
- Checked the ranking of words, brief definitions, complete sentences, international number formats and ambiguous references. Made welcome examples usable with a keyboard. Changing a dropdown with a letter key keeps focus in the toolbar. Web translation uses a manually selected source language when present.
- Tested worker recovery with offline and malformed responses and two concurrent currency refreshes. A stale response can no longer displace a newer usable table. Currency refreshes for two waiting tabs share the request.
- Tested the clips view with 1,000 entries in nine viewport sizes per language. Export scope and counts are now visible. Changing the collection during confirmation blocks a stale export. After a filter or removal clears a selection, increasing the export scope needs another review.
- Ran [the full desktop checks](https://github.com/zhangjh024/selectcue/actions/runs/48990880923) and [minimum-version checks](https://github.com/zhangjh024/selectcue/actions/runs/48990890235) for the candidate. Both macOS browser builds passed the 50 main checkpoints on the extracted ZIP, plus navigation, service recovery and storage restart tests. The four opt-in service lookups returned results.

## 2026-12-12 · Bilingual website

- Added a static bilingual homepage, reading guide, privacy pages and a three-article practice reader. The site reuses the extension screenshots and builds privacy text from the same Markdown as the extension links. No tracking or external fonts. The website files are separate from the extension.
- [Verified the site in CI](https://github.com/zhangjh024/selectcue/actions/runs/48992362368) and in desktop Chrome 150 and 159 on macOS. Checked 13 widths, link targets, localized metadata and the keyboard gallery. Used the native Chrome popup and side panel to export two real selections from the guide and reader, then read the downloaded Markdown to check order and both URLs.
- The local store packet uses the project website for home and privacy links. Publication checks still need to confirm all public links, the release checksum and the final tagged installation.

## 2026-12-12 · Local verification

- Consolidated the existing release checks in `npm run verify`. It checks formatting and TypeScript, runs unit tests, opens the extracted ZIP in desktop Chrome, checks service recovery, storage, navigation, local publisher materials and the website, and compares two builds byte for byte. Public page tests and service queries remain explicit. The local default leaves the system clipboard alone.
- Removed the push and tag triggers. Kept manual dispatch, a stable GitHub Release and relevant non-draft pull requests to `main`. Only a superseded PR run is canceled automatically. Kept the minimum Chrome test manual. Local actionlint checked both workflow files.

## 2026-12-12 · Check a generated answer against the source

- Completed the optional Chrome model download in a temporary profile in just under an hour. The first request after restarting Chrome took about 28 seconds. Summarize now keeps a copyable excerpt available during startup and requests a shorter format for short passages.
- A real model supplied an invented closing time in a library example. The extension now withholds answers with unmatched numeric tokens and summaries longer than 90% of the original. In ten follow-up requests, eight displayed a generated answer and two used an excerpt. One generated summary still confused a planned trial with a completed one. Added **Show original** to compare the answer without a second request. See [the language checks](docs/design/language.md).
- Kept comparison and copy controls visible during long answers. Rechecked source and result switching in Chrome 159, including keyboard and copy behavior with a controlled response. Tested real English–Chinese translation in both directions, an offline article, local speech start and stop, and all six model status combinations across both interface languages.
- Chrome for Testing 150 passed 52 main checkpoints, navigation, worker outage recovery and restart tests on macOS. The four opt-in online services returned results. Chrome 159 passed the international set of 55 layouts and 22 accessible public pages. A Stack Overflow request returned HTTP 403. The one narrow-window overlap remains documented in [the test notes](docs/testing/README.md).
