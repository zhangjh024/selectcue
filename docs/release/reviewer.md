# Reviewing SelectCue

## Sample

We walked 12.5 miles along a ridge and wrote down one thing we noticed at each turn. A small notebook cost 20 USD.

When we change tasks, attention residue can linger. One sentence about where to resume can make it easier to return to a thought.

Our reading list includes RFC 9110, a reference on how HTTP works.

## Test instructions for the dashboard

Leave username and password blank. If the dashboard accepts additional instructions, paste the text below after confirming this page opens without signing in. The [test instructions tab](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions) is optional for this account-free extension.

```text
No login, payment or API key. In desktop Chrome choose “Agree and enable”. If you chose “Maybe later”, click the extension icon and “Review and set up”. Open https://github.com/zhangjh024/selectcue/blob/main/docs/release/reviewer.md#sample in a new tab. Select 12.5 miles and choose Convert. Select attention residue and Translate to Spanish. Save two quotes, then choose Open clips from the extension icon. Combine them or create a PNG card. Look under More actions for other tools.
```

## Quick checks on desktop Chrome

Use a normal browser window. Open a fresh tab after installing, or reload tabs that were open before installation. Use the rendered [sample above](#sample) on GitHub, outside any editor. If this page is unavailable, text on [Example Domain](https://example.org/) also works for basic selection, copying and saving.

1. Choose **Maybe later** on the first-run screen. A selection should leave the toolbar hidden. Open the extension icon, choose **Review and set up**, then **Agree and enable**. The Simplified Chinese buttons read **稍后再说**, **查看并设置** and **同意并启用**.
2. Select **12.5 miles** by dragging across the text. **Convert** should include **20.1168 km**. Press Escape to close a layer. Use **More actions** for commands outside the first row.
3. Select **attention residue**, choose **Translate** and set the target to Spanish. The built-in glossary returns **residuo de atención** without a model download. **Search translation** opens the query controls. Close them to avoid sending a search. Selecting **RFC 9110** and choosing **Sources** should offer the original at rfc-editor.org.
4. Choose **Save** on a sentence here and on a second public page. Use **Open clips** from the extension icon. Check both page titles and links, select both clips and copy a Markdown quote or export the selection. Choose **Create card** on one clip, turn on **Bilingual**, add a translation, turn off **Include source** and save a PNG. The exported card should omit the title and site. Export as JSON, remove the test clips and choose **Import → Choose JSON file**. Check the preview and choose **Add clips**. Verify their sources, undo the import and remove the test export afterwards.
5. Pause the current site using the extension icon, then try another selection. Re-enable the site to continue. Site rules, interface language, theme and trigger mode are available in Settings. Chrome may already use a suggested shortcut. Check the actual assignments in `chrome://extensions/shortcuts`.
6. In **Settings → Privacy**, choose **Withdraw site consent** and confirm. New page selections should no longer open a toolbar. Return through the extension icon to enable it again before testing online actions.

## Optional network checks

A selection alone should cause no external SelectCue request. Inspect the extension worker and any new tab separately from the host page's own traffic. Use only the public sample.

- Search for **notebook** by submitting the query to the selected engine. A site search also includes the site name. Preview buttons contact Wikipedia or Crossref only when chosen.
- Select **notebook**, choose **Define**, then explicitly request the DictionaryAPI.dev lookup. An English word is sent for this action.
- Select **20 USD**, choose **Convert** and refresh via Frankfurter. The request is for a fixed reference table. The text, amount and chosen currency pair stay local.
- Chrome can offer to download language packs or models. Local voice and model support vary by device, language and page. Where offered, opening Google Translate sends the text, target language and any source language you chose to Google.

No subscription, test account, special hardware or model download is needed to reproduce the glossary, conversion, clips and card checks.
