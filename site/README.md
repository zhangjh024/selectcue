# SelectCue website

`npm run site` builds the ZIP, then writes the static site to `artifacts/site/`. The build uses the package version, the measured ZIP size, the [store captures](../docs/store/), the [practice articles](../docs/demo/) and the two privacy documents. Only the home page needs the screenshot gallery script. The reading exercise remains a separate example of a small JavaScript-rendered article.

## Local checks

Run `npm run test:site` with a recent desktop Chrome. It serves the files at the project's subpath on loopback in a fresh browser with outside DNS blocked. For a release, point `EXTENSION_DIR` at the extracted ZIP. The checks include 13 viewport widths, keyboard navigation in the gallery, WCAG A/AA scans and live selection actions. A two-tab exercise saves Chinese and English passages, opens Clips from the browser action and reads the resulting Markdown file. Generated outputs stay in `artifacts/`.

## Publishing a reviewed build

Publish only the contents of `artifacts/site/`, including `.nojekyll`, at the root of the project's `gh-pages` branch. The repository Pages source is that branch. The build makes no changes to account-level pages or domains. Publishing is a separate manual step from testing. Avoid publishing development builds with missing release assets.

Check the [published site](https://zhangjh024.github.io/selectcue/) with `node tests/e2e/site.mjs --public` using the same release and generated files. This opt-in test reads public pages in a fresh browser. It keeps the example excerpts and download local. Verify that the release ZIP linked from both home pages matches the published SHA-256 file.

The website has no analytics, advertising, external fonts or hosted application backend. The generated privacy pages describe [GitHub Pages hosting](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) separately from extension behavior.
