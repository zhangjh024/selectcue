# SelectCue privacy notice

[简体中文](PRIVACY.zh-CN.md) · Effective December 12, 2026 · Version 0.1.0

**Choosing text alone sends nothing to an external service.** SelectCue works without an account. The project runs no query server, telemetry, tracking pixels, advertising or data brokerage. The extension has no automatic upload of saved clips.

## Your choice

On first install, Chrome opens a bundled page explaining site access. Choose **Agree and enable** to start. **Maybe later** leaves selection tools off. You can return from the extension icon. Change your mind at any time in **Settings → Privacy → Withdraw site consent**. That stops selection handling and clears pending session drafts. You can still manage your existing local data. A pause in the popup temporarily turns off the toolbar while keeping your choice.

## What the extension uses

- **Page access.** A script runs on ordinary HTTP and HTTPS pages and their matching frames so it can work where you read. It asks the extension worker locally whether you enabled selection handling. Chrome supplies tab and frame metadata with messages. The activation check uses only the local approval flag. Incognito windows are disabled. Chrome protects some pages from extension access.
- **Selections.** Once enabled, trusted pointer and keyboard events indicate when to show or dismiss actions. SelectCue checks the site and the top-level page against your rules. It uses the selected text, position, surrounding element type, page title and address to rank tools, place the toolbar and make source links. It recognizes patterns such as words, email addresses, identifiers, dates and measurements locally. It keeps no keystroke log, pointer trail, selection history or list of sites visited. It skips editable fields and suppresses automatic activation for some sensitive-looking strings. Detection is imperfect. Avoid selecting or sharing secrets.
- **Local tools.** Translation and explanations can use bundled terms and Chrome's built-in language features. Summaries may extract sentences. Pronunciation requires a voice the browser identifies as local. Chrome may download language packs or models with your approval. The optional availability check in Settings uses only your tool and language choices. Calculations, formatting, most conversions and image rendering run locally. The extension never reads your clipboard.
- **Site boundaries.** A site can already observe its own selection and some input events. The toolbar uses an isolated script and a closed shadow tree, which do not make the underlying page private. Search editing happens in an extension page. The extension does not request the Chrome history, cookies, microphone, camera or location APIs.

## Storage and removal

| Data                                                                                   | How it is used                                                                                                                                 | How long it stays                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approval version, language, toolbar, engine, site rules, target currency and time zone | Apply your choices across tabs                                                                                                                 | Until changed, reset or removed. Resetting preferences does not grant or withdraw consent.                                                                                                                                                           |
| Saved clips                                                                            | **Save** or a confirmed JSON import adds the chosen passages, cleaned source URLs, titles, local IDs and saving times to Clips                 | Until removed in Clips or the extension is uninstalled. Undo briefly keeps removed entries in memory.                                                                                                                                                |
| Search and card drafts                                                                 | Pass a query, site and search settings, or text, optional translation, source and title to an extension page through in-memory session storage | Consumed once. Search drafts expire for use after one minute, cards after five. An unopened record can remain until replacement, cleanup, withdrawal or the end of the browser session. Content already shown in an editor stays there until closed. |
| Public exchange-rate table                                                             | Reuse the downloaded reference rates and date                                                                                                  | Until replaced by an explicit refresh or the extension is removed.                                                                                                                                                                                   |

**Moving your clips.** Import reads only the JSON file you choose. It checks entries locally and shows a preview. Confirm to add missing clips with new local IDs. The file is never uploaded. Importing does not visit source links or change your settings. JSON exports are unencrypted. Only import files you trust and review links before opening them.

Preferences and clips are encrypted with AES-256-GCM in extension local storage. The non-extractable key lives in the extension's IndexedDB in the **same Chrome profile**. The approval version and public rate table are separate. The extension does not sync data between profiles. Encryption cannot protect an unlocked browser, someone controlling the profile or compromised software. Losing the key can make clips unreadable. Export anything you need before changing profiles or uninstalling.

**Remove local data** by deleting clips in the side panel, resetting preferences in Settings and withdrawing consent. Uninstalling clears extension storage. Chrome-managed components, browsing history, open web pages, your system clipboard and files you exported are separately controlled. Copying, exporting or downloading a card writes the output you chose outside the encrypted store. A source link removes many query parameters but can retain paths, identifiers and fragments. Check both the text and the source before sending or sharing.

## Online actions you choose

SelectCue shows the destination or service in the relevant controls. No online translation or definition is silently substituted after a local failure.

| Action                       | Recipient and data                                                                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submit a search              | Google, Bing, DuckDuckGo, Baidu, GitHub, YouTube, Wikipedia or Google Scholar receives the original, translated or edited query you submit. A site search includes the site hostname.  |
| Preview entries or papers    | The English or Chinese Wikipedia API, or Crossref, receives the query. Wikipedia also receives a product name, version and project link for API identification.                        |
| Request an online definition | DictionaryAPI.dev receives the requested English word.                                                                                                                                 |
| Open Google Translate        | Google receives the selected text, target language and any source language you manually chose.                                                                                         |
| Refresh rates                | Frankfurter receives a request for the same set of ECB reference rates for all users. The amount, selection and currency pair stay local.                                              |
| Open a link                  | The chosen destination receives a normal browser navigation. This includes selected web links, source URLs, recognized references such as DOI or RFC links, and help or project pages. |

The [background lookups](src/background/online.ts) use HTTPS, omit credentials and referrers, reject redirects and do not request browser caching. Network services see connection metadata such as an IP address. New web tabs use your normal browser cookies and history settings. URLs may contain the query. Links you select can lead to unsecured HTTP pages. Each provider controls its own handling and retention of requests. SelectCue has no access to those records.

## Limited Use and support

SelectCue's use and transfer of information received from Google APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use). The project uses information only for the selection actions and controls described here. It does not sell data, use it for advertising, use it to assess creditworthiness or provide it to lenders. The maintainers receive no copies of your selections through the extension.

Material changes to handling will be disclosed before they take effect. Ask general questions in [GitHub Issues](https://github.com/zhangjh024/selectcue/issues). Keep private text, URLs and identifying details out of public reports. For a sensitive defect, follow the [private reporting instructions](SECURITY.md).
