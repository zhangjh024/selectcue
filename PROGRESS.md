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

