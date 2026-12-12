# Local conversions

Select a **complete value** such as `12.5 miles` or `3pm PST`. SelectCue considers a single conversion action for the toolbar. It parses the selection locally and formats results only when requested. A sentence that merely mentions a value stays on the reading path.

## Try it

| Selection                                                 | What to expect                                            |
| --------------------------------------------------------- | --------------------------------------------------------- |
| `12.5 miles`, `１２.５ 英里`, `5′10″`                     | 20.1168 km for the first two, 1.778 m for the third       |
| `5’10” in cm`, `10 kg in lbs`                             | 177.8 cm and about 22.05 lb                               |
| `68 °F`, `37 摄氏度转华氏度`                              | 20 °C or 98.6 °F                                          |
| `1 GiB to MiB`, `1 Gbps`                                  | 1024 MiB or 125 MB/s                                      |
| `$79.99`, `10 美元兑人民币`, `USD 20 to JPY`              | An estimate from a dated local table, or a refresh prompt |
| `USD $10`, `10 万元`, `2.5万美元`                         | 10 USD, 100000 CNY and 25000 USD as the source amounts    |
| `2026-12-24 09:00 America/New_York`                       | 14:00 UTC on the same day                                 |
| `2026年12月24日 09:00 北京时间`                           | 01:00 UTC on the same day                                 |
| `下午3点 北京时间`, `北京时间下午三点半`                  | 07:00 and 07:30 UTC on today's date in Beijing            |
| `24 December 2026, 9 am EST`, `Dec 24, 2026 at 9 AM EST`  | 14:00 UTC on that day                                     |
| `1700000000123`                                           | Local time, UTC ISO string and Unix seconds               |
| `#663399`, `rgb(0 128 255 / 50%)`, `hsl(.5turn 100% 50%)` | A swatch plus HEX, RGB and HSL                            |
| `5L2g5aW9`, `%E4%BD%A0%E5%A5%BD`                          | 你好                                                      |
| `0xFF`, `0b11111111`                                      | Decimal 255 and an alternate base                         |
| `(25 + 5) × 4`, `200 * 15%`, `2^3^2`                      | 120, 30 or 512                                            |

The [public entry point](../../src/convert/index.ts) exposes `classifyConversion`, `convert`, `currencyCodes`, `currencySourceOptions` and `getCurrencyPair`. Both classification and conversion use the same parser. A miss returns `null`. A recognized value with a missing quote or ambiguous clock time produces a result with empty `rows` and an explanatory `note`. Always render that note. Treat all labels and values as plain text, especially decoded content. A swatch contains only normalized hexadecimal color data.

A selection can include one trailing sentence mark after a measurement, price or time. For example, `12.5 miles,` still gives a distance. The plain copy and search query retain the comma. This shortcut leaves formulas and encodings alone.

## How decisions are made

- **Selection limits.** The engine caps input at 2,048 UTF-16 code units before parsing. Numeric candidates are single-line selections up to 192 units. The toolbar can impose tighter limits. The calculator also limits formulas to 160 units and recursion to 24 levels.
- **Numbers.** Full-width digits, math operators and the Unicode minus sign are accepted. English and Chinese grouping makes `1,234` equal to 1234. Unambiguous comma fractions such as `12,5` and `1.234,56` also work. Prefer explicit symbols when locale conventions differ.
- **Units.** Distance, mass, temperature, speed, area, volume, duration, storage and bandwidth each use a separate scale. Enter an explicit destination with `to`, `in`, `→` or `转`. `3 in to cm` reads the first `in` as inches. Feet and miles are international measures. Plain gallons and fluid ounces are US liquid units. Use `UK gallon` for an imperial gallon. A day means 24 hours. `斤` means 500 grams. `Mb/s` and `MB/s` differ by a factor of eight. See the NIST guides for [unit conversions](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8) and [binary prefixes](https://physics.nist.gov/cuu/Units/binary.html).
- **Calculation.** A restricted parser accepts numbers, grouping, unary minus, addition, subtraction, multiplication, division, powers and postfix percent. A percentage always divides its operand by 100. Use `80 × (1 - 25%)` for a discount. Exponents associate to the right. The parser cannot run code or resolve names. Calculator operands accept comma groups of three digits and use a decimal point. `1,500.25 × 2` gives 3000.5. Calculations use JavaScript floating-point arithmetic and round noninteger results to 14 significant digits. Unit results use 10 significant digits.
- **Color.** The supported subset of [CSS Color 4](https://www.w3.org/TR/css-color-4/) includes hex with 3, 4, 6 or 8 digits, RGB, HSL and optional alpha. The parser rejects out-of-range channels and arbitrary CSS. Hex swatches round to eight bits per channel.
- **Encoding.** The decoder accepts printable UTF-8 in Base64 or Base64URL, URI components, Unicode escapes and common HTML character references. It rejects malformed UTF-8, control characters other than tabs and line breaks, and bidirectional control codes. The `Base64:` prefix helps identify short strings. Integer literals in binary, octal or hexadecimal preserve up to 64 bits. Use **More → Encode** for a selected phrase.

## Clocks and timestamps

An explicit zone binds a wall time to the selected place. Use an IANA zone such as `America/Los_Angeles` or the regional abbreviation `PT` to follow summer time. `PST` means fixed UTC−08:00 throughout the year. Ambiguous abbreviations such as `CST` and `IST` are ignored. Prefer `Asia/Shanghai`, `America/Chicago`, `Asia/Kolkata` or a numeric offset as appropriate. A missing date uses today **in the source zone**. An explicit destination overrides the configured zone, which otherwise defaults to the device zone.

A supplied calendar date must have a four-digit year. The parser accepts year-first dates, English month names, Chinese dates and unambiguous numeric dates. `24/12/2026` and `12/24/2026` agree. `03/04/2026` is skipped because two readings are possible. A clock must include a source zone. Localized region names such as `美东时间` and `纽约时间` use New York's calendar rules. Use `00:00` and the intended date for a midnight meeting.

[Temporal.ZonedDateTime](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/from) rejects skipped and repeated wall times. Older Chrome versions use [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat) to sample candidate offsets on both sides of a transition, then require exactly one instant that round-trips. Both paths use installed time-zone rules. No library is downloaded.

Automatic epoch recognition accepts 10-digit seconds and 13-digit milliseconds before 2100. A bare ID can resemble a timestamp. Enter `unix: 0` or `unixms: 123` to identify older or short values explicitly. Precision is limited to milliseconds.

## Currency, provenance and privacy

SelectCue uses [European Central Bank euro reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html), delivered by the [ECB provider route at Frankfurter](https://frankfurter.dev/#rates-by-provider). The extension fetches the same EUR-based table on explicit refresh. This request contains no selected amount, currency pair or page URL. The converter itself has no network or storage access.

Each manual refresh requests the same public table. Overlapping refreshes share one request. An older publication date or fewer quotes for the same date cannot overwrite a valid cache. The offline browser suite exercises these boundaries with controlled responses and no external DNS.

The displayed estimate is calculated locally as `amount × target rate ÷ source rate`, with EUR equal to 1. The result identifies the ECB and publication date. Data older than seven days carries a warning. Missing, invalid or future-dated quotes produce a refresh prompt. The ECB publishes reference data for information only. Exchange transactions can use different prices or fees. See [ECB reuse conditions](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) and [Frankfurter terms](https://frankfurter.dev/license/).

Check the source currency code shown in the panel for ambiguous symbols. Bare `$`, `¥` and `￥` default to USD, JPY and CNY respectively. `currencySourceOptions(text)` returns eligible ISO codes for a bare symbol and an empty list for an explicit or unambiguous source. The optional `sourceCurrency` in `convert(text, options)` and the third argument in `getCurrencyPair(text, targetCurrency, sourceCurrency)` apply only to that list. `CAD $10`, `$10 CAD`, `¥10元` and `CN¥10` keep their stated source. Inconsistent labels such as `USD €10` are ignored. Chinese amounts may use `万` (10,000) or `亿` (100,000,000) with a currency. A scale alone cannot establish a currency. A destination written in the selection takes priority over a preference. If the preferred currency matches the source, the engine suggests USD, or EUR for a USD source.

## Regression checks

Run `npm test` from the repository root. The [conversion](../../tests/unit/convert.test.ts), [unit and currency](../../tests/unit/convert-values.test.ts), [time](../../tests/unit/convert-time.test.ts) and [localized input](../../tests/unit/convert-locales.test.ts) tests cover positive and negative recognition, malformed input, color round trips, a dated ECB fixture, half-hour transitions and skipped days. For browser checks, compare `2026-03-08 02:30 America/New_York` and `2026-11-01 01:30 America/New_York` with explicit offsets. Both local times should prompt for clarification. `2026-11-01 01:30 EDT` and `2026-11-01 01:30 EST` should differ by one hour.
