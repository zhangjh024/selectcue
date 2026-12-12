# Testing SelectCue

## One local command

Run `npm ci` once in a clean checkout. Use `npm run verify` to check formatting, types, unit tests, the ZIP, desktop Chrome, the store worksheet, the bilingual site and a byte-identical rebuild. Each run uses a new extraction directory. The script removes that directory on exit. Review the generated screenshots under `artifacts/qa`. Choose a different root with `TEST_OUT` for extension and website screenshots.

Routine pushes do not consume a runner. The [checks workflow](../../.github/workflows/checks.yml) handles stable GitHub Releases and non-draft pull requests to `main` that touch code or release inputs. It uses the same command with the isolated clipboard tests enabled. Both workflows accept explicit dispatches. Keep the [archived browser check](../../.github/workflows/minimum.yml) for compatibility issues requiring Linux. The public site has a separate deployment only when a reviewed site build is published.

## Reproduce a release

Start in a clean checkout with Node 22.14+ and npm. Install a recent desktop Google Chrome. The default browser suites use Puppeteer Core with a pipe to a new isolated Chrome process. The extension loads from disk. They do not attach to your normal profile. Override the executable with `CHROME_PATH` if needed.

```sh
npm ci
npm run format:check
npm run zip
unzip -q artifacts/selectcue-0.1.0.zip -d artifacts/unpacked
export EXTENSION_DIR=artifacts/unpacked
node tests/e2e/chrome.mjs
node tests/e2e/navigation.mjs
node tests/e2e/resilience.mjs
node tests/e2e/vault.mjs
node scripts/store-kit.mjs
node tests/e2e/store.mjs
node scripts/site.mjs
node tests/e2e/site.mjs
```

Use an empty extraction directory each time. The manifest belongs at its root. Compare the companion checksum with `shasum -a 256 selectcue-0.1.0.zip` on macOS or `sha256sum -c selectcue-0.1.0.zip.sha256` on Linux, from the artifacts directory. Build again in another clean checkout and compare hashes.

## Test surfaces

| Command                   | Scope                                                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`           | Strict TypeScript, unit tests and a bundled MV3 build. No browser launched.                                                                                                                         |
| `npm run test:chrome`     | A new installation in Chrome. Real selections, native popup and panel, settings, isolated drafts, copies, downloaded clips, 12 card layouts, consent and accessibility.                             |
| `npm run test:navigation` | Real searches and new tabs. External DNS is blocked. Check the target URL in Chrome and use a local DevTools response to check headers and opener state where the first request can be intercepted. |
| `npm run test:resilience` | Controlled responses in the real MV3 worker. External DNS disabled. Exercises outages, rate limits, overhead limits, delayed replies, overlapping refreshes and recovery.                           |
| `npm run test:vault`      | Two simultaneous writers, actual Chrome restart, non-ASCII text, byte limits, corrupt data and a missing key. Only touches its own temporary profile.                                               |
| `npm run test:site`       | Build and check the project site on loopback, with external DNS blocked. Verify links, the screenshot gallery, reading samples and export from the native side panel.                               |
| `npm run test:sites`      | **Live** public pages in a signed-out profile. Makes network requests, selects public words and dismisses the toolbar. Never submits a search.                                                      |
| `npm run test:services`   | **Live** service actions. Sends fixed public samples to the English dictionary, Wikipedia and Crossref and downloads the ECB table through Frankfurter.                                             |
| `npm run screenshots`     | Rebuild the real extension and overwrite tracked store graphics using original articles and reserved example domains. Inspect the PNGs before committing.                                           |
| `npm run store:kit`       | Validate the ZIP, 13 PNGs, localized listing, permission explanations and short review instructions. Build a separate local-only publisher guide.                                                   |

The main runner accepts one or more suite names, for example `node tests/e2e/chrome.mjs clips cards`. First-run activation always runs. Local screenshots, reports and downloads live under `artifacts/qa` by default. `TEST_OUT` selects another directory. The desktop suites support `HEADED=1` for local inspection. The modern CDP extension management commands require a recent Chrome. For an older Chrome for Testing executable use `CHROME_PATH=/path/to/chrome node tests/e2e/minimum.mjs`. It uses Chrome's developer loading flags with isolated local data and blocked external DNS.

**Clipboard precautions.** Local runs exercise the denied clipboard path and manual fallback. Only set `CLIPBOARD_TEST=1` on an isolated test desktop where overwriting the clipboard is acceptable. The test grants a disposable browser context access and compares only the expected test output. This permission is absent from the extension. CI runs the additional round trips on its own runner.

## Acceptance record · December 12, 2026

### Offline and interaction tests

Google Chrome 159.0.8154.59 and Chrome for Testing 150.0.7871.24 on macOS were used with fresh profiles. Chrome DevTools inspected the extension's closed shadow tree. Pointer drags, clicks and key presses used Chrome input. The command test verifies Chrome registration and dispatches the same in-extension message for keyboard navigation. Actual OS shortcut conflicts need checking on the installation device.

- Tested dismissals, site rules, manual and modifier modes, keyboard focus, two simultaneous settings editors, a native modal, open shadow trees, frames from two origins, a narrow iframe, hostile page styles, strict CSP/Trusted Types, presentation inside a drawer, clipped selections, page replacement, CSS zoom and pinch zoom. A very short viewport uses a scrollable detail view.
- Exercised the in-browser activation page, delayed consent, popup recovery and withdrawal in an already open tab. Verified both directions of automatic light and dark mode. The five extension pages were scanned using axe-core WCAG A/AA rules in English and Chinese. Automated checks do not replace keyboard and assistive-technology user testing.
- Exercised all seven conversion families with no implicit currency fetch. An additional Chrome check compared six times in each of 418 IANA zones with the fallback. All 2,508 results agreed on this machine.
- Saved clips from two different hosts, filtered and changed export order. Read downloaded text, Markdown and JSON. Restored a local JSON export in the file picker, with malformed records, cancellation, duplicate detection, a concurrent save and undo. Tested grouped undo. A separate run closed Chrome, relaunched the same disposable profile and verified encrypted records. A missing key, a swapped value and malformed records did not silently overwrite the collection.
- Tested 4 templates by 3 aspect ratios. Compared actual PNG downloads with the latest canvas, including turning off source attribution just before export. Long text, combining characters and joined emoji have focused tests.
- Verified eight search destinations, a translated site search, a direct RFC and a side-panel search containing `#`, `+` and `&`. The offline cases verify generated requests and target tabs. They do not measure the relevance or availability of external search results.

### International text layout

A separate 55-case Chrome 159 pass used synthetic pages with vertical writing, mixed LTR and RTL text, combining marks, joined emoji and long selections. All 55 search views matched what Chrome selected. In three cases the browser selection did not exactly match the intended pointer endpoints. The initial bar avoided the selected text in all 55 cases. The bar and expanded search view remained inside the viewport. In one 390 × 800 window, a tall Japanese selection left no room alongside it. The expanded view overlapped about 12% of its area. Escape returns to the smaller toolbar.

### Additional desktop versions

In isolated GitHub runners, [Chrome for Testing 120.0.6099.109](https://github.com/zhangjh024/selectcue/actions/runs/48986683537) passed the targeted minimum-version suite on Ubuntu. The older binary could not start on the test Mac. [Google Chrome 158.0.8127.88](https://github.com/zhangjh024/selectcue/actions/runs/48986680257) on Ubuntu also verified actual clipboard writes. The test clicks first and grants the test page read access afterwards. It checks the selected string, combined clips in list order, and all pixels of the copied image against the current canvas. The extension asks for no clipboard permission.

### Public pages

A signed-out Chrome 159 run of the [site script](../../tests/e2e/web.mjs) checked the selected text, toolbar size and placement, search view, dismissal and extension errors. The sample included English Wikipedia, GitHub, MDN in English and Chinese, Hacker News, arXiv, W3C, the Vue Chinese guide, Chrome documentation, BBC News and React. These 11 passed, including a repeat after a GitHub page returned to the top during loading. Stack Overflow returned **HTTP 403** before selection testing. No access controls were bypassed.

For the international set, run `node tests/e2e/web.mjs --languages`. It uses local-script selections on 11 additional public documents from Wikipedia, MDN and React, including Arabic, Hebrew, Persian, Hindi, Thai, Japanese, Korean and four Latin-script languages. This tests selection fidelity and placement. It does not grade translation quality or claim that every Chrome profile has a suitable voice.

On the release candidate all 22 accessible public pages passed. Their checks took 93–108 ms from confirming the page selection to obtaining a DevTools handle for the toolbar, including the intentional 80 ms delay. Page load, frame rate and network latency vary. This small sample does not predict performance on another device. Public pages can change. Review failures individually and keep captures out of Git.

### Online features and device capabilities

- Explicit requests to Frankfurter, DictionaryAPI.dev, English Wikipedia and Crossref returned usable results in signed-out Chrome 159. A separate local response test checked that passive selection, opening search controls and toggling site scope did not issue those lookups.
- In a clean Chrome profile, the first English-to-Chinese sentence went through approval and a browser-managed download. A different sentence translated after setting the article target offline. Chinese-to-English translation also worked. Only the article target was offline. Chrome's component updater is a separate process.
- Tried disabled language APIs, an interrupted download, a busy speech queue and repeated early dismissals. Summary fallback used the original sentences. The test checked voice start and stop with muted audio, without evaluating speech quality. Browser timeouts and the manual retry condition have simulated-clock coverage. See the [language test notes](../design/language.md).

- In a separate disposable profile, a real, approved Chrome model download completed. The release build produced generated answers for eight of ten English requests and quoted the original for two. This counts display outcomes, not accuracy. We verified switching back to the source, keeping Copy in view, local translation and the model status fields in both interface languages. A separate test checks keyboard focus and copy behavior with a controlled response.

### Before publishing a change

Run the [contributor checks](../../CONTRIBUTING.md), review the [store worksheet](../../CHROMEWEBSTORE.md) and repeat the [reviewer flow](../release/reviewer.md) on the extracted ZIP. Keep package hashes in release assets. Avoid checking browser profiles, real site screenshots or private material into Git.
