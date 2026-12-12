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
- Confirmed translation, search scope, primary identifiers, blocked clipboard fallback, native popup and panel, two source origins, filtered downloads in three formats, restore and two-window settings. Tests exercise keyboard command delivery after dispatch, not OS key registration conflicts.
- Public document checks reached 11 passing cases across the initial sweep and retries. The BBC text used uppercase CSS. The test now compares the selected word case-insensitively, then checks the exact visible query. All four explicit service integrations passed in Chrome.
- Fixed a stale image export when hiding the source immediately before saving. Downloaded PNG bytes match the current canvas across all 12 template and size combinations. Covered joined emoji, long text and Unicode line breaks.
- Tested Chrome's native time-zone calculation and the fallback with 2,508 inputs. Added localized dates, explicit currency disambiguation and better handling of ordinary phrases that resemble commands.
- Keyboard users keep their place after loading or deleting clips. Independent review also covered interrupted speech and queued website speech. The toolbar exposes its controls through Chrome's accessibility tree. Automated axe scans found no A/AA violations on the four extension pages in English/light and Chinese/dark. Manual assistive technology coverage remains limited.
- Next gates cover a second Chrome version, bilingual listing assets, privacy and permission documentation and clean release verification. The distribution scope is GitHub plus a prepared Web Store package.
