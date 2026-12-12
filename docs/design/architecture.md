# How SelectCue works

SelectCue is a Manifest V3 extension built from TypeScript and CSS. The packaged runtime is self-contained. Chrome runs an isolated script on ordinary HTTP and HTTPS documents and their matching frames. A module service worker and five extension pages own settings, persistent data and user-initiated lookups.

## From selection to action

1. [Bootstrap](../../src/content/index.ts) asks the worker for a local approval bit. Without approval, the selection handlers are absent. The worker reads that flag without inspecting Chrome's sender URL. A change in approval activates or tears down existing listeners. Restoring a page from the back-forward cache repeats the check.
2. [Selection](../../src/content/selection.ts) accepts real pointer drags, double clicks, keyboard extension and a shortcut. It ignores touch, editing regions, control-click, synthetic events and excluded subtrees. The current selection must still belong to a visible, focused document after a short debounce. The worker checks the current site and, inside a frame, the top site. It returns preferences with the domain lists removed.
3. A bounded snapshot holds the selected text, source title, cleaned URL and range. Automatic selection uses a heuristic filter for sensitive-looking content. User-triggered keyboard activation still respects site, length and editing boundaries. The extension can read at most 20,000 UTF-16 units per accepted passage. The browser may first materialize a longer selection to check its length.
4. [Ranking](../../src/core/rank.ts) tests for an original reference, web address, convertible value, email address, code context, word, phrase or passage. The first row starts with applicable pins followed by relevant actions. Unavailable actions are removed. The final slot is always More. Moving actions to More preserves two broadly applicable actions. An address suggests Copy or Save. An RFC can jump directly to the original. Ambiguous compact values leave conversion accessible without making it the default.
5. [Surface](../../src/content/surface.ts) mounts a closed shadow tree and a manual popover. It measures the visible range against scroll ancestors and the visual viewport, compensates for CSS zoom, and uses a compact layout when vertical space is scarce. A selection change, navigation, detached source or outside press dismisses it. Escape backs up a level. An abort signal and request generations keep late work from replacing newer results.
6. [Action handlers](../../src/content/actions.ts) use the in-memory selection. A named network control, a save, an edit or the card editor sends only its own payload to the [worker](../../src/background/index.ts) using a [typed protocol](../../src/core/bridge.ts). Pointer handlers alone never send text to an outside service.

### Recognizing sources

A complete identifier can put Open first. For modern [arXiv identifiers](https://info.arxiv.org/help/arxiv_identifier.html) we require an arXiv prefix or URL, a valid month, a positive sequence of the right length and an optional positive version. Plain decimal numbers stay on the ordinary selection path. This is a format check. The user decides whether to visit the destination.

A selection in prose can include the final comma or period. [Crossref notes the ambiguity of trailing DOI punctuation](https://www.crossref.org/blog/dois-and-matching-regular-expressions/). We strip a single terminal ASCII sentence mark from a bare citation, preserving marks inside a wrapper or an explicit URL. The raw text remains available for search and plain copying.

## State boundaries

| Context                 | Responsibility                                                                                                     | Persistence                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Page content script     | Selection, ranking, local language work, toolbar and conversion results                                            | Active selection only                             |
| Service worker          | Sender and site validation, opt-in state, extension navigation, settings updates, clip operations, named JSON APIs | Chrome extension storage and an origin-scoped key |
| Welcome and popup       | Consent, practice examples, trigger and site controls                                                              | Approval version and preferences                  |
| Options                 | Localization, appearance, language, zone, currency, site lists and ordering                                        | Preferences                                       |
| Side panel or Clips tab | Filtering, multi-select, copying, undo, local import and downloads                                                 | Clips. Edits and pending undo are in memory.      |
| Card editor             | Text edits, translation, template layout, attribution and PNG output                                               | An in-memory draft until the tab closes           |

- [Storage](../../src/core/storage.ts) uses Web Locks for read-modify-write operations across extension pages and service worker lifetimes. Preferences are patched against the latest value. An edited site list applies additions and removals relative to the original draft.
- [Encryption](../../src/core/vault.ts) uses a non-extractable AES-256-GCM key in extension IndexedDB, a fresh random 96-bit nonce per write and a 128-bit tag. The schema and logical record name are authenticated. The first concurrent writer creates the key in a serialized transaction. Unknown formats, missing keys and failed authentication stop the update. The key and local records share a Chrome profile. This is not a defense against a compromised profile.
- Clips are deduplicated by text and cleaned source. The cap is 1,000 entries or 9 MiB of encoded ciphertext, whichever comes first. Room is reserved for settings and the public rate table. Deleting remains possible when near capacity. A local copy or export leaves that boundary.
- Card and query drafts use in-memory `chrome.storage.session`. A one-use random fragment or a window-scoped key transfers data. The receiving editor removes the entry and clears any fragment. Five-minute and one-minute validity checks respectively reject stale drafts. They are validity checks, so records never claimed can remain in session memory until cleanup. Revoking consent clears pending drafts.
- [Clip transfer](../../src/core/clip-file.ts) accepts one UTF-8 JSON array up to 8 MiB and 1,000 entries. Every row must be valid. The [preview](../../src/panel/import.ts) shows duplicate counts and sample site names. Only the reviewed missing rows are eligible. Inside the same lock used for normal saves, the extension rechecks for duplicates and the storage limit before a single write with fresh local IDs. Undo removes just those IDs.
- Open the native panel during the click task. An asynchronous check before `chrome.sidePanel.open` can lose user activation. Check consent and site eligibility before passing a query. If opening the panel fails, a dedicated tab receives its own single-use draft.

## Extending a workflow

| Change                      | Start here                                                                                                                 | Verify                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| New selection type          | [Rank](../../src/core/rank.ts), [eligibility](../../src/core/tools.ts)                                                     | Positive examples, ambiguous near misses, hidden items and action count                      |
| New unit or local converter | [Conversion guide](conversions.md), [entry point](../../src/convert/index.ts)                                              | Locale, bounds, invalid input and an ordinary sentence containing a value                    |
| Language change             | [Local language guide](language.md)                                                                                        | Download approval, missing models, slow responses and cancellation                           |
| Search source               | [URLs](../../src/search/urls.ts), [data parsers](../../src/search/providers.ts), [lookups](../../src/background/online.ts) | Encode data, limit the response, show the destination and update privacy disclosures and CSP |
| New card style              | [Layout](../../src/share/layout.ts), [painting](../../src/share/paint.ts)                                                  | Long bilingual text, Unicode segmentation, image size and last-frame privacy controls        |

Keep new actions typed and packaged. A proposed community catalog would require a constrained schema, review and explicit permission handling. This version has no remote action interpreter.

## Release boundary

[Build](../../scripts/build.mjs) bundles the isolated script, worker and extension pages. It generates the original icons and adds the project and Lucide licenses. [Package checks](../../scripts/release-check.mjs) verify the exact files, manifests, allowed connections, locales, images and size budgets. [Packaging](../../scripts/pack.mjs) sorts entries, fixes timestamps, round-trips every byte and writes a SHA-256 companion. The store kit is generated separately. See the [testing guide](../testing/README.md) for browser and clean build checks.
