# Contributing to SelectCue

You can help with a confusing suggestion, a translation, a browser interaction or a new converter. Issues and pull requests in English or Chinese are welcome.

## Start small

- Search [existing issues](https://github.com/zhangjh024/selectcue/issues) first. Describe what you selected, what you wanted and what appeared. Use an invented example and a public or local page.
- For sensitive reports, use the [private process](SECURITY.md). Keep personal selections, URLs, tokens, account information, internal assets and browser profiles out of issues and commits.
- For an action or a permission change, explain why it belongs beside selected text, when it should stay hidden and what information would leave the browser. Discuss large changes before building them.

## Run locally

Use Node.js 22.14+ and a recent stable desktop Chrome. CI uses Node.js 24 on Ubuntu. The npm lockfile pins the development dependencies.

```sh
npm ci
npm run check
npm run demo
```

Load `dist/` as an unpacked extension. Enable it in the welcome page. Open one of the practice readings at the loopback URL printed by the demo. After a change, rebuild, reload the extension on `chrome://extensions` and reload the reading tab.

Run `npm run verify` for a complete local release check. It uses the extracted package in a new Chrome profile, tests the website and offline store materials, and compares two builds. Optional public page and live service checks are separate. Leave `CLIPBOARD_TEST` unset on a personal desktop.

Ordinary pushes and tags do not start CI. Group changes into complete reviewable updates. A non-draft pull request targeting `main` can run checks when it changes code, tests, build inputs, workflow configuration or distribution materials. A newer revision cancels an older run for that PR. Stable GitHub Releases run the same suite, including clipboard checks on an isolated runner. Use manual runs only for platform checks that cannot be reproduced locally.

## Prepare a patch

1. Keep a small, focused change. Include a test with a representative example and at least one confusing near match. See [architecture](docs/design/architecture.md) for the relevant modules.
2. Keep page content local by default. Make any outside request explicit and show the recipient before sending. Use the existing safe DOM and parsing helpers. Ship all executable code in the package.
3. Include both interface languages. Check light, dark, keyboard and short windows. Try a drag selection and an editable field. Include a synthetic screenshot if it helps reviewers.
4. Use original or properly licensed assets. Preserve relevant notices and document new dependencies. Never commit `dist/`, `artifacts/`, `.tmp/`, downloaded models or a browser profile.
5. Run the checks that cover your change. Explain any unavailable checks in the PR. The optional public page and service tests make external requests. See [testing](docs/testing/README.md).

```sh
npm run format:check
npm run zip
npm run test:chrome
npm run test:navigation
npm run test:resilience
npm run test:vault
```

Use `npm run format` to apply project formatting. For store or rights changes, rebuild the handoff with `npm run store:kit` and run `node tests/e2e/store.mjs`. The screenshot command overwrites tracked marketing images. Use it only when deliberately refreshing those assets.

## A good action suggestion

A useful report might say “When I select `3D` in a design article, I expect Copy before Convert. When I select `3 days`, Convert should come first.” An invented pair like this makes the boundary testable. No browsing log is needed.

By contributing, you agree to license your contribution under the project's [MIT license](LICENSE).
