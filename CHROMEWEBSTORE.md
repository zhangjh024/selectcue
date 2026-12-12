# SelectCue on the Chrome Web Store

Release worksheet for **0.1.0** · Updated 2026-12-12 · **Draft**

The extension is distributed through GitHub. Before any Web Store submission, confirm the current release ZIP, links, account details and privacy declarations. No Web Store upload, submission or approval is recorded here.

## Offline handoff

Run `npm run store:kit` to rebuild the release from source. Verify the local guide with `node tests/e2e/store.mjs`. Open `artifacts/store/selectcue-0.1.0/index.html` or extract `artifacts/store/selectcue-0.1.0-store-kit.zip`. The guide groups both localizations, the 13 images and the permission and reviewer fields. Only `package/selectcue-0.1.0.zip` inside that kit is the extension package.

## Store listing

Use the [Developer Dashboard](https://chrome.google.com/webstore/devconsole/). The package supplies the localized name and summary. Compare the uploaded values with [English](public/_locales/en/messages.json) and [Simplified Chinese](public/_locales/zh_CN/messages.json). The [name](https://developer.chrome.com/docs/extensions/reference/manifest/name) limit is 75 characters and the [summary](https://developer.chrome.com/docs/extensions/reference/manifest/description) limit is 132.

| Field                | English · `en`                                                                                                       | Simplified Chinese · `zh_CN`                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Name                 | SelectCue – Smart Text Selection                                                                                     | SelectCue 划词助手                                                       |
| Summary              | Select text to translate, search, copy with sources, convert values or save excerpts across tabs. No account or ads. | 选中文字，直接翻译、搜索、带出处复制、换算或跨页暂存。无需账号，无广告。 |
| Detailed description | [Copy the entire English text](docs/release/listing.en.md)                                                           | [复制完整中文介绍](docs/release/listing.zh-CN.md)                        |
| Screenshots          | [English set](docs/store/en)                                                                                         | [简体中文截图](docs/store/zh_CN)                                         |

Select **Workflow & Planning** as the primary [category](https://developer.chrome.com/docs/webstore/best-practices). The central workflow is reading a passage, acting on it and keeping it with its source. Set English as the default and add the Simplified Chinese description and screenshots in the [locale selector](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

Choose **Free**, **Public** and **All regions** for the planned [distribution](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution). The package targets desktop Chrome 120 and later. Local language features depend on Chrome, device, language and page support.

## Privacy fields

Use the text below for the [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy). Check it against the uploaded [manifest](public/manifest.json) before submitting.

### Single purpose

```text
SelectCue gives readers context-specific actions for text they select on a web page, so they can understand and reuse that passage with its source.
```

Every action starts with a selection or a clip the user saved from one. Readers can edit a selected query before submitting it. Chrome's search defaults remain unchanged. See the [single purpose guidance](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq).

### Storage

```text
Remember the user's opt-in, preferences, site rules and chosen excerpts, including ones restored from a local JSON export, with their source titles, cleaned URLs and save times in the current browser profile. Cache the public exchange-rate table after a manual refresh. Use session storage to pass a temporary card or search draft to the extension page the user opened.
```

### Side panel

```text
Open Clips beside the page so readers can review excerpts from multiple tabs, check their sources and combine, export, import or delete the clips. Readers can also edit a search query in the extension panel without typing it into the host page.
```

### Site access for HTTP and HTTPS pages

```text
Readers can select text on different sites and inside embedded articles. The content script needs to detect a selection where it happens and show actions beside it, without requiring a click on the extension icon for each page. It uses the page title and URL for attribution and site controls. Users can pause a site or restrict activation to an allowlist. Editable fields and incognito windows are excluded.
```

The site access comes from `content_scripts.matches` for `https://*/*` and `http://*/*` with `all_frames` enabled. Use this explanation if the dashboard groups those patterns under host access. [Minimum access](https://developer.chrome.com/docs/webstore/program-policies/permissions) matters here. The manifest requests only `storage` and `sidePanel`. It has no separate `host_permissions`, `tabs`, `history` or clipboard permissions. The connection policy lists API destinations separately.

### Remote code

Choose **No** for remote code. The [build](scripts/build.mjs) bundles the extension logic. Online lookups return data for local parsing, and external pages open as normal web destinations. Chrome manages its own optional model and language-pack downloads. Recheck the package against the [Manifest V3 policy](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) whenever a provider or dependency changes.

## Data usage decisions

Proposed selections for the publisher's review. Include local handling when reviewing the [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq). Match the dashboard to the public policy, first-run disclosure and actual package. Do not choose a blanket “no data” response.

| Dashboard category                  | Proposed    | Reason                                                                                                                                                                                                     |
| ----------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website content                     | Check       | Selected text, titles, edited queries and optional translations support the requested actions. Explicitly saved or imported excerpts and generated cards can contain that content.                         |
| Web history                         | Check       | The active page or frame URL is used for site rules and attribution. Saved clips keep a cleaned URL, title and save time. Site search sends the hostname with the query. There is no general browsing log. |
| User activity                       | Check       | Local pointer and keyboard events distinguish a deliberate selection from a click and support shortcuts. SelectCue keeps no activity log or analytics.                                                     |
| Personally identifiable information | Check       | The [classifier](src/core/rank.ts) recognizes an email address in a selection to order actions. A user can save an address or submit it as a search. No account profile is requested.                      |
| Health information                  | Leave clear | No health records or medical fields are requested or extracted.                                                                                                                                            |
| Financial and payment information   | Leave clear | Currency conversion handles a supplied numeric value locally. No payment instrument, account or transaction feed is requested.                                                                             |
| Authentication information          | Leave clear | No sign-in or credential fields are requested. Local pattern checks suppress the automatic toolbar for some sensitive-looking text.                                                                        |
| Personal communications             | Leave clear | No inbox, contacts or messaging integration is accessed.                                                                                                                                                   |
| Location                            | Leave clear | No position or IP lookup is performed. Time conversion uses a device time zone or a chosen zone. Network providers can see the connection IP.                                                              |

These recommendations reflect the implemented purposes. A passage or URL can still contain private details, including a message or sensitive record. Warn readers to check selections, titles, links and output before sending or sharing. Review the live definitions with the publisher, especially the treatment of transient gestures, selected addresses and ordinary network metadata. Revisit the relevant categories if an action begins extracting another kind of information.

### What stays in Chrome

- [Selection handling](src/content/selection.ts) and action ranking run locally. A selection by itself makes no external request. The [first-run choice](src/core/consent.ts) is stored separately as an approval version. **Maybe later** keeps the toolbar inactive. Readers can choose **Review and set up** from the extension icon and then **Agree and enable**.
- [Saved clips and settings](src/core/storage.ts) use [AES-GCM](src/core/vault.ts) with a non-extractable key in the extension's local IndexedDB. The key resides in the same browser profile. The separate rate cache contains public data. Exported files and clipboard contents are outside this protection.
- Card and search drafts pass through session storage. The receiving page consumes a draft once. Card drafts become unusable after five minutes and search drafts after one minute. A draft that was never opened can remain in session storage beyond its validity window. See the [card reader](src/core/storage.ts) and [search editor](src/panel/query.ts).
- Users can choose **Withdraw site consent** under **Settings → Privacy** to stop selection handling and clear pending session drafts. Saved clips and preferences remain available. Local JSON import needs an explicit file choice and confirmation. It never uploads a file or follows a link. Users can remove clips in the side panel and reset preferences separately. Uninstalling does not delete files the user exported.

### When a request leaves the device

| User action              | Recipient and information                                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submit a web search      | The [chosen engine](src/search/urls.ts) receives the submitted query, which may be original, translated or edited text. A supported site search includes the hostname. |
| Request a preview        | [Wikipedia or Crossref](src/search/providers.ts) receives the query. Wikipedia uses the English or Chinese endpoint.                                                   |
| Choose online definition | [DictionaryAPI.dev](src/language/dictionary.ts) receives the selected English word.                                                                                    |
| Open a web translation   | [Google Translate](src/content/language.ts) receives the text, target language and any manually chosen source language.                                                |
| Refresh reference rates  | Frankfurter receives a request for a fixed ECB rate table. The amount and chosen currency pair stay local.                                                             |
| Open a link or reference | The chosen site receives a normal navigation. Recognized references can open DOI, arXiv, RFC Editor or PubMed pages.                                                   |

The [JSON requests](src/background/online.ts) use HTTPS, omit credentials and suppress referrers. A new tab uses normal browser behavior, so the destination may receive cookies and its URL may appear in browser history. A [local language action](src/language/index.ts) may ask Chrome to download resources. The extension has no advertising, analytics or developer-operated query service.

### Limited Use certification

Review the [Limited Use policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use) and [disclosure requirements](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements). The project homepage links to the [Limited Use statement](PRIVACY.md#limited-use-and-support). Confirm each certification in the dashboard only after reviewing the final build and actual operations.

- [ ] No sale of user data. Transfers are limited to permitted purposes, including delivery of the online actions the user requests.
- [ ] Data is used and transferred only for the disclosed selection workflow.
- [ ] Data is never used or transferred to determine creditworthiness or inform lending.

## Store graphics

Upload the following [shared assets](https://developer.chrome.com/docs/webstore/images) once. The two promotional images apply to both languages. Use the five localized screenshots in order. The current sets use full-size PNGs.

| Asset                  | Pixels     | File                                    |
| ---------------------- | ---------- | --------------------------------------- |
| Store icon             | 128 × 128  | [icon-128.png](docs/store/icon-128.png) |
| Small promotional tile | 440 × 280  | [small.png](docs/store/small.png)       |
| Marquee image          | 1400 × 560 | [marquee.png](docs/store/marquee.png)   |

| Screenshot · 1280 × 800 | English                                            | 简体中文                                              |
| ----------------------- | -------------------------------------------------- | ----------------------------------------------------- |
| Translate a term        | [01-translate.png](docs/store/en/01-translate.png) | [01-translate.png](docs/store/zh_CN/01-translate.png) |
| Convert a distance      | [02-convert.png](docs/store/en/02-convert.png)     | [02-convert.png](docs/store/zh_CN/02-convert.png)     |
| Follow a source         | [03-source.png](docs/store/en/03-source.png)       | [03-source.png](docs/store/zh_CN/03-source.png)       |
| Combine clips           | [04-clips.png](docs/store/en/04-clips.png)         | [04-clips.png](docs/store/zh_CN/04-clips.png)         |
| Make a bilingual card   | [05-card.png](docs/store/en/05-card.png)           | [05-card.png](docs/store/zh_CN/05-card.png)           |

The [capture script](scripts/screenshots.mjs) uses original practice articles and reserved example domains. Recreate the images after visible UI changes with `npm run screenshots`. Verify localized previews and [listing consistency](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements) before submission. Leave the video field empty.

## Public links and reviewer access

Use these destinations after verifying the deployment. The site is built from [reviewable source](site/README.md). Its privacy pages use the same text as the extension links and add a note on GitHub Pages hosting. Check every link in a signed-out browser, including the links in Settings. Do not enter GitHub as a verified publisher domain. The [official URL selector](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) is for verified sites.

| Field           | Destination                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Homepage        | [SelectCue](https://zhangjh024.github.io/selectcue/) · [简体中文](https://zhangjh024.github.io/selectcue/zh/)               |
| Support         | [GitHub Issues](https://github.com/zhangjh024/selectcue/issues)                                                             |
| Privacy policy  | [Privacy](https://zhangjh024.github.io/selectcue/privacy/) · [隐私说明](https://zhangjh024.github.io/selectcue/zh/privacy/) |
| Reviewer sample | [Public reading sample](https://github.com/zhangjh024/selectcue/blob/main/docs/release/reviewer.md#sample)                  |

The [welcome screen](src/welcome/index.ts) links to [Try it](https://github.com/zhangjh024/selectcue#try-it). Confirm the README contains that section and its sample text.

Credentials are unnecessary. Leave username and password blank. [Reviewer instructions](docs/release/reviewer.md) include a short paste-ready message and a reproducible local glossary check. No paid service is needed.

## Final publisher checks

- [ ] Confirm [developer registration](https://developer.chrome.com/docs/webstore/register), public publisher name, [verified contact email](https://developer.chrome.com/docs/webstore/set-up-account) and [two-step verification](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification). Complete any account or region-specific declarations using the publisher's actual details.
- [ ] Make the repository, license, privacy policy, reader sample and support page public. Enable Issues. Include a private contact route for sensitive reports and discourage posting private text in a public issue.
- [ ] Run `npm ci`, `npm run test:chrome`, `npm run test:sites`, `npm run test:services` and `npm run zip` on the release revision. Record skipped or unavailable checks separately. The [packager](scripts/pack.mjs) writes `artifacts/selectcue-0.1.0.zip` and its `.sha256` file.
- [ ] Verify the [ZIP layout](https://developer.chrome.com/docs/webstore/prepare), checksum, version, icons, locales and bundled licenses. Load a fresh extraction in an isolated Chrome profile. Repeat the first-run, consent withdrawal, re-enabling, offline, online, storage, export and deletion checks in [reviewer.md](docs/release/reviewer.md).
- [ ] Compare all data fields against the actual network requests, on-device processing, consent and privacy policy. Review the site-access explanation and every external destination. Resolve discrepancies before certifying.
- [ ] Confirm the public release decision. Upload the exact tested ZIP, preview both locales, confirm visibility and submit for review. Use [deferred publishing](https://developer.chrome.com/docs/webstore/publish) for a manual release after approval. Record the item ID, package checksum and review outcome. Once live, test the store installation and add its URL to the README.

## Version history

| Version | Date       | Scope                                                                                 | Status                     |
| ------- | ---------- | ------------------------------------------------------------------------------------- | -------------------------- |
| 0.1.0   | 2026-12-12 | Selection toolbar, language and search actions, copying, conversions, clips and cards | Draft for first submission |
