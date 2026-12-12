# Local language actions

SelectCue handles the highlighted text in the extension's isolated world. The language module reads no surrounding DOM, cookies, history, clipboard or stored selections. It makes no HTTP requests. All of its results are plain text.

## What the reader sees

| Action    | Preferred path                                                                                                      | When unavailable                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Translate | Exact built-in glossary match or [Chrome Translator](https://developer.chrome.com/docs/ai/translator-api)           | Change the language pair or explicitly open the named translation website.                                             |
| Define    | Built-in reading and technology glossary                                                                            | A separate button requests a single English word from [Free Dictionary API](https://dictionaryapi.dev/).               |
| Listen    | A matching [local system voice](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService) | Show the missing voice or busy state. No remote pronunciation fallback.                                                |
| Explain   | A known glossary term or [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)                       | Quote a definition-like sentence or identify one or two exact glossary terms in the passage. Otherwise offer a lookup. |
| Summarize | [Chrome Summarizer](https://developer.chrome.com/docs/ai/summarizer-api)                                            | Pick up to three representative sentences from the selected passage in their original order.                           |

The bundled glossary contains 35 original entries with English, Spanish and Simplified Chinese equivalents and English and Simplified Chinese definitions. Its definitions favor technical and academic meanings and are explicitly labeled. It does not provide general machine translation. Local excerpts quote the selection verbatim and are labeled separately from generated answers. A single sentence may be too short for an extractive summary.

## Language choice

`detectLanguage(text)` samples up to 2,048 UTF-16 units. It looks for writing systems, common words and spelling clues. It returns `und` for non-language selections and defaults ambiguous Latin text to English. Chinese script tags use `zh` and `zh-Hant`. Mixed writing systems, short words, proper nouns, Chinese characters shared with Japanese and language variants are inherently ambiguous.

For longer text containing Latin characters, an explicitly triggered action can refine the guess with [LanguageDetector](https://developer.chrome.com/docs/ai/language-detection). The detector must already be available. An unavailable model, confidence below 0.72, margin below 0.20, or a 900 ms deadline leaves the initial guess in place. Manual source selection overrides detection.

`suggestedTarget(source, options)` honors the target control first. The Simplified Chinese UI defaults to English for Chinese selections and Simplified Chinese for other selections. The English UI uses the first different language in the supplied preferences or browser preferences. With no alternate language, English text defaults to Spanish and other input defaults to English. The translation view lets readers correct both languages.

## Prepare a language in Settings

After first-run consent, open **Languages & units → Check availability**. This checks Chrome's reported status for a translation pair or a reading language. Only a separate click on **Load in Chrome** may create a session. This uses the same factory settings and progress handling as a selection. It never receives a selection, runs inference, changes translation preferences or asks for a new extension permission. Chrome can report a different status on another origin.

The dialog stays in Settings while the reader switches tabs. Stop waiting, Escape or withdrawing consent aborts the setup request. A delayed session is still released. Chrome controls shared downloads independently.

## User activation and lifetime

Use `runLanguage(action, text, options)` from an explicit action on a secure page. The Translator, LanguageDetector and Summarizer APIs need a document context. Browser version, permissions policy, frame origin, free space, hardware, installed voices and language support can all affect availability. Chrome's built-in models are optional enhancements to the Chrome 120 baseline.

1. Supply `locale` and an `AbortSignal` for the current result panel. Abort on dismissal, navigation or replacement.
2. Render `text` and `note` using text nodes. A result with `status: 'download'` may already include an extractive result. Offer the model action separately.
3. Only after the reader confirms, invoke the same action from that click with `allowDownload: true`, the same source and target, and an optional progress callback. Chrome can report a pair as downloadable on each new origin even when the pack is installed. The prompt therefore says a download **may** be needed. Downloads are managed by the browser. No selection is sent to a translation provider during model setup.
4. A result of `aborted` is obsolete. A `busy`, `error` or `unsupported` result contains a localized explanation. Do not automatically retry through an online provider.
5. If a confirmed load times out, `retryDownload` offers a manual retry for the same action and language pair. A local excerpt can remain visible beside this option. Retrying may restart the download. A dismissed panel, ordinary request timeout or unsupported pair does not offer this action.

Inputs are bounded to 20,000 UTF-16 units per action and 1,000 for speech. Ordinary model requests have a 45-second deadline. On explicit approval, progressing language pack requests have a one-hour limit. A larger explanation or summary component can take up to three hours. If a local excerpt or glossary entry is available, it stays visible and copyable during setup. Twelve minutes without an increase in the reported fraction ends the request. Repeated or lower progress values leave the timer unchanged. Both timers are cleared on completion or cancellation.

Cancellation discards obsolete output even if a browser operation ignores its signal. Each created model is destroyed after use, including sessions created after cancellation. An aborted UI request cannot guarantee cancellation of Chrome's shared component download.

Translation respects reported input quotas. If a call exceeds a quota, bounded subdivision favors punctuation or spaces and never splits a surrogate pair. A failed chunk invalidates the entire result. Excerpt generation considers at most 240 sentences and ranks recurring content words, reducing near-duplicate sentences and limiting the result to about 720 characters. Model-based explanation and summary request the source language and currently target English, Spanish, French, German and Japanese. The selected text is quoted separately from the explanation instruction. Generated answers can still be wrong and are displayed as text, never executed.

## Checking generated answers

While the model starts, Summarize shows a labeled, copyable sentence extract when available. Selections of up to 720 UTF-16 units request a short overview. Longer selections request key points. A summary longer than 90% of the input after folding whitespace is set aside. An explanation can be longer than the original.

For both actions, the [answer check](../../src/language/answer.ts) looks for digit sequences in the output, including adjacent signs, percentages and separators. A token absent from the selected text hides the generated answer. The panel states why and gives a verbatim extract if one is available. This conservative filter can reject a valid reformatting. It does not understand quantities written in words, reversed meanings, changed units or other factual errors.

Choose **Show original** on a generated answer to read the actual selection, then **Show result** to return. Only the visible version is copied. Neither switch calls the model. Verify claims before using them.

## Speech ownership

Speech begins only when the page is neither speaking, paused nor waiting, and only with a matching voice reporting `localService === true`. The module waits briefly for `voiceschanged` on systems that populate the voice list asynchronously. A successful result indicates that the voice started. The caller can abort the action or call `stopSpeaking()`.

Chrome can report active speech before delivering the utterance's start event. If the panel closes in that interval, the UI request settles immediately. The module waits for its own start event before attempting cancellation, with a five-second deadline measured from the speech request.

[SpeechSynthesis.cancel()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/cancel) clears the entire queue. If another utterance is [pending](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/pending), SelectCue leaves the queue untouched. In this case its current utterance may finish after the panel closes.

## Optional online dictionary

The background code owns the request. `dictionaryUrl(word)` accepts one short Latin-script word, possibly hyphenated or containing an apostrophe. The URL always points to the English endpoint on `api.dictionaryapi.dev`. No full paragraph, browsing context, or audio request is included. The service can see the requested word and connection metadata, including an IP address.

`parseDictionary(data, word)` returns only bounded text and attribution fields. It requires a matching English Wiktionary entry, the expected source host and a supported CC BY-SA license. It discards third-party media URLs. Render the word, the Wiktionary source link and the supplied license link next to any definitions. Preserve attribution when copying. The queried entries are provided by Wiktionary contributors under their respective licenses, separate from the extension's source license. See [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Reproducing checks

Run `npm run typecheck` and `npm test`. The language tests exercise short and mixed selections, language choice, extraction, malformed dictionary data, approval before model installation, token limits, cancellation and voice ownership. Tests use synthetic responses and do not require browser models or an internet connection.

For a manual check, use a disposable Chrome profile and a secure article page.

- Select a sentence outside the glossary. Verify that no provider is contacted on selection. Request translation, check the language controls, and explicitly confirm any component download. Test once more with the article offline after installation.
- Choose an English word. Check the labeled local result or missing entry. Trigger the separate dictionary button and verify attribution, including the license, in the copied result.
- Start page speech before using Listen. The extension should report that speech is busy. When the page is quiet, verify a local voice starts and the result panel can stop it.
- On a machine without generative models, choose a paragraph containing multiple sentences. Verify the excerpt is present in the original and that the UI labels it as such. Try an unrelated selection while a result is pending and check that late output never replaces it.

### Browser evidence

On December 12, 2026, Chrome 159.0.8154.59 on macOS arm64 was exercised using a temporary profile and a synthetic HTTPS page. The browser ran a bundled copy of this module. These observations concern the module, separate from end-to-end tests of the unpacked extension.

- Both page and isolated-world probes exposed the Translator API. English to Chinese, English to Traditional Chinese and German to French initially reported `downloadable`.
- The fresh profile reported LanguageDetector, Summarizer and LanguageModel unavailable. English and Chinese passages returned labeled, source-verifiable extracts. An English definition was picked from the selected paragraph. The installed-extension checks below used another profile with a usable model.
- In muted Chrome, an English local voice produced the start event, the browser reported speech in progress with an empty queue, and the owner stop function succeeded. The check covers the speech lifecycle. Audio quality was not assessed.
- Independent HTTPS requests to the public English endpoint for `example`, `attention` and `hello` returned entries that passed source and license checks. All three attributed English Wiktionary and CC BY-SA 3.0.
- The browser produced the glossary equivalents of `open source` in Spanish and Simplified Chinese. A separate isolated-world invocation translated `注意力残留` into English via the local glossary. An unfamiliar passage returned the confirmation state before any model setup.
- A 25-iteration local timing check on one repeated English paragraph totaling 18,460 UTF-16 units measured medians of 0.1 ms for the bounded language guess and 0.8 ms for extraction. These are observations on one machine and one synthetic input.

#### Installed extension speech check

With the unpacked extension installed in muted Chrome, an existing page utterance continued when Listen was clicked. A separate test queued page speech during extension playback. The page utterance started successfully after panel dismissal. An immediate click outside the toolbar right after Listen reproduced a race in two out of five attempts. After the start-event fix, all 25 repeats showed an idle speech queue 330 ms after dismissal. This final check used no competing page speech.

#### Installed extension on a restricted page

The synthetic page also ran with a response header of `Permissions-Policy: translator=(), language-detector=(), summarizer=(), language-model=()`. Before first-run consent, selecting a sentence displayed no toolbar. After consent and a page reload, all four APIs reported `unavailable`. With the page offline, Translate offered a clearly labeled Google Translate link and no download button. Summarize extracted a source sentence. Explain quoted the definition of “tributary” in the selected passage. Looking up “heron” offered a separate DictionaryAPI.dev button. No link was followed. The only URL in the page request log was the original article.

#### Native translation check

A clean profile on this test connection took about 19 minutes from confirmation to the first result. Installation time depends on the browser's component cache and the network. A first automation run hit the test harness's 180-second protocol timeout. A second run with a longer timeout completed. Keep the browser's component updater enabled and allow enough time for [download and initialization](https://developer.chrome.com/docs/ai/inform-users-of-model-download) when repeating this check.

The test used two button clicks on a synthetic HTTPS origin, one to check the pair and one to confirm installation. Chrome reported download progress and all four examples below returned `provider: 'translator'`. Each input was outside the glossary.

| Execution context                                        | Selected text                             | Observed output            |
| -------------------------------------------------------- | ----------------------------------------- | -------------------------- |
| Initial English-to-Chinese request                       | We read books to learn new things.        | 我们读书是为了学习新事物。 |
| Page network emulated offline after setup                | My friend walks to school in the morning. | 我的朋友早上步行去学校。   |
| Same offline page, reverse pair confirmed separately     | 春天的花开了。                            | Spring flowers bloom.      |
| Isolated world on the same origin after returning online | The red apple is on the table.            | 红苹果在桌子上。           |

Offline emulation applied to the page. It did not disable network access for the entire machine. The disposable profile was closed after verification. No model files are bundled with SelectCue. Read Chrome's [built-in AI availability and activation requirements](https://developer.chrome.com/docs/ai/get-started) before interpreting results on another device.

#### Download timing in the installed extension

A clean installation with the original fixed 20-minute limit timed out during an active Chrome component download. Its last recorded 10% milestone was 70%. A second attempt with the revised deadline in the same test profile triggered the 12-minute idle limit. Chrome's Components page then showed TranslateKit at version `2025.11.24.0` and its English–Chinese component at `0.0.0.0`. A runtime alone does not establish that a pair is ready. A retry may require a fresh download.

Tests with a simulated clock check that a 28-minute transfer with increasing progress can finish and that the deadline still interrupts stalled and hour-long language pack attempts. The larger model can progress past an hour and still times out at three hours. They also check cancellation, delayed model creation, timer cleanup, manual retry and the ordinary 45-second path.

#### Installed extension from first use to offline results

Another clean profile completed a full run on Chrome 159.0.8154.59 with the revised deadline. The test switched the welcome page to Simplified Chinese, clicked Agree and enable and selected a sentence by dragging the mouse on a synthetic HTTPS article. The first translation appeared about 156 seconds after approving the language pack.

| Stage                                                       | Selected text                                  | Observed output                                  |
| ----------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| Initial translation                                         | Every morning, we cross a small wooden bridge. | 每天早上，我们都会穿过一座小木桥。               |
| New selection with page networking emulated offline         | A red canoe floats across the quiet lake.      | 一条红色的独木舟漂浮在宁静的湖面上。             |
| Reverse pair on the same offline page, confirmed separately | 春天来了，湖边开满了鲜花。                     | Spring is here, and the lake is full of flowers. |

The browser switched the search query between the translation and original text twice and changed engines without submitting a search. On the offline page, Summarize returned a labeled extract without loading a generative model. A local voice started and stopped on dismissal. Switching the extension UI back to English preserved the reverse translation.

The article target recorded one request for the synthetic page and no page errors. Chrome's component downloads happen outside the article target. The output examples show the browser's behavior on this test machine. Translation wording and install times can vary.

#### On-device summary and explanation

A separate, explicitly approved Chrome model setup on the same Mac took about 59 minutes 35 seconds from request to first answer. The browser's model directory occupied about 4 GB. These are observations from one profile. They are separate from the extension size. The same profile then showed a ready translation pair and English summary and explanation in both interface languages.

The release build was loaded in that test profile. Ten English requests on an intercepted HTTPS article exercised Chrome's actual Summarizer and LanguageModel. The first response after restart took about 28 seconds. The other nine took roughly 2–5 seconds each. A copyable extract appeared during startup. Eight requests displayed generated text. One response included an unmatched number and one summary was too long. Both fell back to original sentences. The last three requests also worked with the article target offline.

In one example the generated text reported a planned experiment as completed. Matching numbers alone cannot make an answer reliable. The check switched all eight generated results to the complete source and back and measured the position of both footer controls. The article target recorded only the synthetic document request. A separate pass retried forward and reverse translation, switched between the translated and original search query, started and dismissed local speech, and ran a summary with the Chinese interface. No sound quality or language accuracy score is implied.
