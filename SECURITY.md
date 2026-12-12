# Security

## Report a sensitive issue privately

Use [GitHub's private reporting form for SelectCue](https://github.com/zhangjh024/selectcue/security/advisories/new). See [GitHub's instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately). If private reporting is unavailable, open a public issue requesting a private contact route **without including any details of the problem**.

Share the SelectCue version, desktop Chrome version, platform, expected outcome and the smallest safe example. Reproduce with made-up text on a local page. Leave out browser profiles, keys, account data, raw storage, private URLs and unredacted screenshots. Test only on your own devices and data. Do not interact with other people's accounts or a third-party service to demonstrate an issue.

## Scope

Maintenance focuses on the current release and the main branch. Fixes ship in new versions. Unpacked extensions require manual updates. Check [Releases](https://github.com/zhangjh024/selectcue/releases) and verify the SHA-256 before replacing your installation. Preserve the same unpacked directory and export anything important first.

The [privacy notice](PRIVACY.md) covers data use, third-party lookups and deletion. A closed shadow tree helps isolate styles. The page still owns its text and can observe user interaction. Local encryption does not defend against control of your browser profile, software running as you or a compromised operating system. Treat clipboard contents and exported files as ordinary unencrypted data. Avoid selecting sensitive text.

For public feature requests or compatibility reports, use [GitHub Issues](https://github.com/zhangjh024/selectcue/issues) with synthetic examples.
