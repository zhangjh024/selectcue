# SelectCue

**Select anything, do anything.** A free, open-source text selection assistant for desktop Chrome.

[简体中文](README.zh-CN.md) · [Website](https://zhangjh024.github.io/selectcue/) · [Download the extension](https://github.com/zhangjh024/selectcue/releases/latest) · [Try it](#try-it) · [Privacy](PRIVACY.md) · [Roadmap](ROADMAP.md)

Select a word, a measurement or a paragraph. A small toolbar offers three to five actions based on the selection. Translate a term, follow a citation or keep a quote with its source, then continue reading.

![SelectCue translates attention residue into Spanish on a practice article](docs/store/en/01-translate.png)

## Install

The initial distribution is on GitHub. The Chrome Web Store listing has not been submitted.

1. Download **selectcue-0.1.0.zip** from [Releases](https://github.com/zhangjh024/selectcue/releases/tag/v0.1.0) and extract it into a folder you plan to keep. GitHub's source archives require a build.
2. In `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the folder containing `manifest.json`.
3. Review the local welcome page. Choose **Agree and enable** to activate the toolbar. **Maybe later** leaves it off. The extension icon opens setup again.
4. Try the examples on the welcome page. Reload any websites that were already open when you installed the extension.

Unpacked builds require manual updates. Export important clips first. Replace the files **in the same folder** and use **Reload** on the extensions page. Uninstalling clears local data.

**Move clips between installations.** In Clips, clear the filter and any selection. Choose JSON, check that **Export all** shows the full count and click it. In the other installation choose **Import → Choose JSON file**, check the source sites and counts, then choose **Add clips**. Existing clips are kept. Check the new collection before uninstalling the old version. Keep exports private. JSON files contain readable text and source links.

## Try it

Select just the bold text in any line below. The first three examples are also on the welcome page. You can select each example there or use its button with Enter or Space.

- When you switch tasks, **attention residue** can make the next one harder to start. Choose **Translate**, then Spanish or Chinese. This phrase works offline from the built-in glossary.
- We walked **12.5 miles** along the ridge. **Convert** shows 20.1168 km.
- Read **RFC 9110** to check the original HTTP semantics specification. Choose **Sources** to see the destination.
- **A single line about where to begin tomorrow gives an unfinished thought a place to rest.** Save this quote. Save another from a different page, open **Clips**, choose **Oldest first**, select both and export them together. Check the count on **Export selected**.

Try the [interactive reading guide](https://zhangjh024.github.io/selectcue/guide/) or the [conversion guide](docs/design/conversions.md). Some actions appear under **More**. Click the arrow beside **Copy** to change format.

## What you can do

| Task                  | Controls                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Read across languages | Translate, define, listen with a local voice, explain or summarize a passage. [Language availability and fallbacks](docs/design/language.md)                                                                       |
| Check a source        | Search the original or a translation with eight engines. Narrow supported searches to the current site. Edit in the side panel, preview Wikipedia or Crossref, or follow a DOI, arXiv reference, PubMed ID or RFC. |
| Copy with context     | Plain text, clean text, Markdown quote, Markdown link or text with a source. Combine clips in reading order.                                                                                                       |
| Inspect a value       | Convert units, currencies, time zones, Unix timestamps, colors and encodings. Calculate arithmetic expressions locally.                                                                                            |
| Collect across tabs   | Save the text, page title and cleaned link. Filter, reorder by time, select, remove, undo, export as Markdown, text or JSON and restore from a JSON export.                                                        |
| Make a card           | Choose one of four templates and three image sizes. Edit both languages, toggle source credit and save a PNG. Longer passages can span several cards.                                                              |

| [Conversion](docs/store/en/02-convert.png)                             | [Original source](docs/store/en/03-source.png)                                   |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![A distance converted to kilometers](docs/store/en/02-convert.png)    | ![A direct reference to RFC Editor](docs/store/en/03-source.png)                 |
| [Clips across pages](docs/store/en/04-clips.png)                       | [Bilingual card](docs/store/en/05-card.png)                                      |
| ![A selection of excerpts ready to export](docs/store/en/04-clips.png) | ![Quote card editor with preview and source controls](docs/store/en/05-card.png) |

## Make it yours

- Switch between automatic, hold **Alt** (**Option** on macOS) and shortcut-only activation. Pause a site or use an allowlist. Exclusions take precedence and include subdomains.
- Pin up to two actions, move others to **More**, and choose three, four or five actions including **More**. Themes follow the system or stay light or dark. The interface supports English and Simplified Chinese.
- Suggested shortcuts are **Alt + Shift + S** for the current selection and **Alt + Shift + C** for Clips. Check the actual bindings at `chrome://extensions/shortcuts`. Arrow keys move through the toolbar, Enter activates and Escape backs out.

**Prepare languages ahead of time.** Open Settings → Languages & units → Check availability. Choose a translation pair or the passage language for a summary or explanation. The check alone does not start a download. If you choose **Load in Chrome**, leave Settings open and keep reading in another tab. A language model can take several GB. Individual sites can still require approval or block Chrome's language tools.

## Local first

No account, API key, ads or analytics. A selection alone makes no external request. Site access lets the extension show actions beside text on ordinary web pages. The only named extension permissions are `storage` and `sidePanel`.

- Clips and settings use AES-GCM encryption. The key is held in the same Chrome profile. Check source links before sharing. Exported files and clipboard contents are outside this protection.
- Choosing an online search, preview, dictionary lookup or web translation sends that query to the named service. Exchange-rate refresh downloads a fixed table without your selection. [Read the full privacy notice and Limited Use statement](PRIVACY.md).
- Chrome 120+ is the target. Browser models and voices depend on device, language and page. Chrome can download components with permission. Without the relevant language pack, only supported glossary terms translate locally. Explanations and summaries can be limited to excerpts. Check important results against the source.
- Incognito, browser-internal pages, the Web Store and normal editing fields are excluded. Chrome's built-in PDF viewer, canvas text and closed page shadow roots are outside the supported selection model.

## Build from source

Use Node.js 22.14+ and npm. For browser tests, install desktop Google Chrome or point `CHROME_PATH` at a compatible recent Chrome for Testing executable.

```sh
npm ci
npm run check
npm run demo
```

Load `dist/` unpacked in Chrome and open the loopback address printed by the demo. The three practice articles and their artwork are included in this repository.

```sh
npm run test:chrome
npm run test:navigation
npm run test:resilience
npm run test:vault
npm run zip
```

The release ZIP and SHA-256 file appear in `artifacts/`. [Testing notes](docs/testing/README.md) explain browser profiles, optional live checks, clipboard handling and known limitations.

## Project

[Contribute](CONTRIBUTING.md) · [Architecture](docs/design/architecture.md) · [Research](docs/research/README.md) · [Security](SECURITY.md) · [Release checklist](CHROMEWEBSTORE.md) · [Progress](PROGRESS.md)

[MIT](LICENSE) · The package includes [Lucide](https://lucide.dev/license) icon license notices. The examples and illustrations are original.
