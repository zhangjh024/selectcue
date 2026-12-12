# Roadmap

## 0.1 · Initial release

1. **Get out of the way.** Prove the selection lifecycle and local classifier on real sites. Include a keyboard-only trigger, per-site controls and reliable dismissal.
2. **Finish a task in context.** Give words, quotes, technical identifiers, URLs and structured values different first actions. Allow editing before an external search. Confirm copy, preserve the source, and provide a meaningful fallback when a model is unavailable.
3. **Work across pages.** Support deliberate saving, returning to a source, batch copying, exporting, transferring a collection between installations and making an attributed bilingual card.
4. **Earn trust.** Ship a small auditable MV3 package with real screenshots, permission justifications, honest limitations, release notes and reproducible verification instructions.

## Next patch

- Collect opt-in reports about misplaced controls, incorrect suggestions and unsupported reading surfaces. Turn each reproducible case into a local test.
- Check how often a manual language-model retry succeeds after a lost connection. Keep device downloads and external search entirely user-initiated.
- Check keyboard and screen reader navigation with readers who use them daily. Add language pairs only with clear support and fallback behavior.
- Repeat the [small bilingual field study](docs/research/field-test.md) with the current version before changing the first row.

## Later, contingent on evidence

- Compare saved passages and highlight a passage again when revisiting the source. Measure how often text anchors can be recovered before persisting highlights.
- Add optional notes and folders only if people outgrow search and export. Keep local delete and data portability intact.
- Explore user-initiated on-device rewriting. Show the original alongside the suggestion and require explicit copy.
- Prototype declarative actions with typed inputs and destination previews. A catalog needs provenance, review, revocation, version pinning and clear permissions. Keep remote code and arbitrary scripts out.
- Evaluate additional locales via volunteer review, starting with the toolbar and store listing.

## Product signals

Use voluntary issue reports, usability sessions and aggregate store metrics. Track permission abandonment, first successful action, returning users after one week, false triggers per reading session and task completion on held-out examples. No selection logs or browsing telemetry. Review these signals before expanding the default toolbar.
