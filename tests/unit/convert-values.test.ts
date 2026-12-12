import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyConversion,
  convert,
  currencyCodes,
  currencySourceOptions,
  getCurrencyPair,
  type RateTable,
} from '../../src/convert/index.ts'

test('currency supports ECB symbols, prefixes, suffixes and explicit targets', () => {
  assert.equal(currencyCodes.length, 30)
  assert.equal(new Set(currencyCodes).size, 30)
  assert.ok(Object.isFrozen(currencyCodes))
  const inputs = [
    ['79 USD', 'USD', 'EUR'],
    ['€9,99', 'EUR', 'USD'],
    ['$ 20 CAD', 'CAD', 'USD'],
    ['€-7.80', 'EUR', 'USD'],
    ['USD 79', 'USD', 'EUR'],
    ['$79.99', 'USD', 'EUR'],
    ['€40', 'EUR', 'USD'],
    ['10 美元兑人民币', 'USD', 'CNY'],
    ['USD 20 to JPY', 'USD', 'JPY'],
    ['USD 20 in JPY', 'USD', 'JPY'],
    ['79.99 US$', 'USD', 'EUR'],
    ['＄７９.９９', 'USD', 'EUR'],
    ['￥100', 'CNY', 'USD'],
    ['1000日元换成人民币', 'JPY', 'CNY'],
    ['CN¥100', 'CNY', 'USD'],
    ['¥ 500', 'JPY', 'USD'],
    ['¥ 500 CNY', 'CNY', 'USD'],
    ['500 円', 'JPY', 'USD'],
    ['人民币 2,000.50', 'CNY', 'USD'],
    ['-$5', 'USD', 'EUR'],
    ['-2.5 EUR → CAD', 'EUR', 'CAD'],
    ['₹ 80', 'INR', 'USD'],
    ['HK$ 10', 'HKD', 'USD'],
    ['£20.25', 'GBP', 'USD'],
    ['100 eur', 'EUR', 'USD'],
    ['₩1000', 'KRW', 'USD'],
  ]
  for (const [text, from, to] of inputs) {
    assert.equal(classifyConversion(text), 'currency', text)
    assert.deepEqual(getCurrencyPair(text), { from, to }, text)
    assert.match(convert(text, { locale: 'en' })!.title, new RegExp(from + ' → ' + to), text)
  }
  for (const code of currencyCodes) assert.equal(getCurrencyPair('10 ' + code)?.from, code)
  assert.deepEqual(getCurrencyPair('USD 100', 'CNY'), { from: 'USD', to: 'CNY' })
  assert.deepEqual(getCurrencyPair('USD 100 to JPY', 'CNY'), { from: 'USD', to: 'JPY' })
  assert.deepEqual(getCurrencyPair('USD 100', 'USD'), { from: 'USD', to: 'EUR' })
})

// Published ECB reference rates on 2026-12-11, units per EUR.
// https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html
const table: RateTable = {
  base: 'EUR',
  date: '2026-12-11',
  rates: { USD: 1.082, CNY: 7.2284, JPY: 174.42, GBP: 0.83505 },
}
const options = { locale: 'en', now: Date.UTC(2026, 11, 12), rates: table } as const

test('currency calculations use one dated snapshot and show attribution', () => {
  const value = (text: string) => convert(text, options)!.rows[0].value
  assert.equal(value('1.000,00 EUR to USD'), 'USD 1,082.00')
  assert.equal(value('1000 EUR to USD'), 'USD 1,082.00')
  assert.equal(value('1082 USD to EUR'), 'EUR 1,000.00')
  assert.equal(value('1082 USD to CNY'), 'CNY 7,228.40')
  assert.equal(value('7,228.4 CNY to USD'), 'USD 1,082.00')
  assert.equal(value('€1 to JPY'), 'JPY 174.42')
  assert.equal(value('0 USD to EUR'), 'EUR 0.00')
  assert.notEqual(value('¥0.00001 to USD'), 'USD 0.00')
  const result = convert('$79.99', { ...options, targetCurrency: 'CNY' })!
  assert.equal(result.rows.length, 2)
  assert.equal(result.rows[1].label, '1 USD')
  assert.match(result.note!, /Calculated from ECB rates.*2026-12-11.*reference only/)
  const old = convert('10 美元兑人民币', {
    ...options,
    locale: 'zh-CN',
    now: Date.UTC(2026, 11, 21),
  })!
  assert.match(old.note!, /欧洲央行.*换算.*2026-12-11.*超过 7 天.*仅供参考/)
})

test('missing, corrupted, future or partial FX tables never imply a quote', () => {
  const cases = [
    undefined,
    { ...table, rates: {} },
    { ...table, rates: { ...table.rates, CNY: 0 } },
    { ...table, rates: { ...table.rates, CNY: -10 } },
    { ...table, rates: { ...table.rates, USD: NaN } },
    { ...table, rates: { ...table.rates, CNY: Infinity } },
    { ...table, date: '2026-02-31' },
    { ...table, date: 'tomorrow' },
    { ...table, date: '2027-02-01' },
    { ...table, base: '???' },
  ]
  for (const rates of cases) {
    const result = convert('USD 12 to CNY', { ...options, rates })!
    assert.equal(result.kind, 'currency')
    assert.deepEqual(result.rows, [])
    assert.match(result.note!, /Refresh ECB/)
  }
  assert.deepEqual(convert('USD 100 to CAD', options)!.rows, [])
})

test('invalid or conflicting currencies are rejected as a whole', () => {
  const invalid = [
    'USD',
    '10',
    '12 ABC',
    'USD 22 CNY',
    'USD 12 to USD',
    '$1.99 to FAKE',
    'RUB 100',
    'BTC 2',
    '￥ABC',
    '123,45,678 USD',
    'USD .',
    '1,2,3 EUR',
    'USD 1 to JPY to CNY',
    '💰100',
    'try 2',
    'Payment is $5.99',
    'USD 1.2.3',
    'USD 12\nCNY',
    'USD 1\n2',
    '1e309 USD',
    '0xA USD',
    '100\nUSD',
    '1'.repeat(193) + ' EUR',
  ]
  for (const text of invalid) {
    assert.equal(getCurrencyPair(text), null, text)
    assert.equal(classifyConversion(text), null, text)
  }
})

test('unit conversion spans distance, mass, area, time, volume, speed and data', () => {
  const cases = [
    ['12.5 miles', '20.1168 km'],
    ['-.5 km to m', '-500 m'],
    ['12,5 miles', '20.1168 km'],
    ['1 Gbps', '125 MB/s'],
    ['20 MB/s', '160 Mb/s'],
    ['50 megabytes per second to Gbps', '0.4 Gb/s'],
    ['12.5 英里', '20.1168 km'],
    ['１２.５　英里', '20.1168 km'],
    ['1 inch', '2.54 cm'],
    ['2 ft', '0.6096 m'],
    ['5′10″', '1.778 m'],
    ['6 ft 2 in', '1.8796 m'],
    ['10 yards', '9.144 m'],
    ['1 nmi', '1.852 km'],
    ['1 m to mm', '1000 mm'],
    ['500米转公里', '0.5 km'],
    ['1,000 mm to m', '1 m'],
    ['1 pound', '0.45359237 kg'],
    ['80 斤', '40 kg'],
    ['10 公斤换成克', '10000 g'],
    ['1000 mg', '1 g'],
    ['1 oz', '28.34952313 g'],
    ['1 kg → mg', '1000000 mg'],
    ['1 acre', '0.4046856422 ha'],
    ['1 sq ft', '0.09290304 m²'],
    ['1 km² to m²', '1000000 m²'],
    ['1 US gallon', '3.785411784 L'],
    ['1 UK gallon', '4.54609 L'],
    ['1 m³', '1000 L'],
    ['1 fl oz', '29.57352956 mL'],
    ['60 mph', '96.56064 km/h'],
    ['1 knot', '1.852 km/h'],
    ['36 km/h to m/s', '10 m/s'],
    ['3600 秒转小时', '1 h'],
    ['90 mins', '1.5 h'],
    ['1 week', '7 d'],
    ['500 ms', '0.5 s'],
    ['1 GB to MB', '1000 MB'],
    ['1 GiB to MiB', '1024 MiB'],
    ['1 KiB to B', '1024 B'],
    ['1 MB to kB', '1000 kB'],
    ['1 GB', '0.9313225746 GiB'],
  ]
  for (const [text, expected] of cases) {
    const r = convert(text, { locale: 'zh-CN' })
    assert.equal(r?.kind, 'unit', text)
    assert.equal(r.rows[0].value, expected, text)
  }
  assert.equal(convert('12 miles', { locale: 'zh-CN' })!.rows[0].label, '公里')
  assert.equal(convert('12 miles', { locale: 'en' })!.rows[0].label, 'Kilometers')
})

test('affine temperature conversions handle freezing, absolute zero and Unicode', () => {
  const cases = [
    ['68 °F', '20 °C'],
    ['68F', '20 °C'],
    ['37 C to F', '98.6 °F'],
    ['−40°F', '-40 °C'],
    ['212℉', '100 °C'],
    ['0 ℃', '32 °F'],
    ['0 K', '-273.15 °C'],
    ['-459.67 °F to K', '0 K'],
    ['-273.15 °C to K', '0 K'],
    ['273.15 K', '0 °C'],
    ['100 摄氏度', '212 °F'],
    ['32 ° F', '0 °C'],
  ]
  for (const [text, value] of cases)
    assert.equal(convert(text, options)?.rows[0].value, value, text)
})

test('unit recognizer rejects mixed dimensions, impossible temperatures and misleading abbreviations', () => {
  const invalid = [
    '1 cm to kg',
    '3m to m',
    '-1 K',
    '-500°F',
    '-274°C',
    '20K',
    '2M',
    '2 Mb',
    '1 Gb',
    '2b',
    '16 kb',
    '10% off',
    '5ft 12in',
    '3 in 1',
    '30 km per day',
    '72 px',
    '1a',
    '@25',
    '1.23.4kg',
    '10 m to cm to ft',
    '0012x',
    '2019年',
    '10:30',
  ]
  for (const text of invalid) assert.equal(classifyConversion(text), null, text)
})

test('source overrides are restricted to ambiguous symbols and agree with actual quotes', () => {
  const dollars = ['USD', 'CAD', 'AUD', 'NZD', 'HKD', 'SGD', 'MXN']
  assert.deepEqual(currencySourceOptions('$20'), dollars)
  assert.deepEqual(currencySourceOptions('20 $'), dollars)
  assert.deepEqual(currencySourceOptions('¥20'), ['JPY', 'CNY'])
  assert.deepEqual(currencySourceOptions('￥20'), ['CNY', 'JPY'])
  for (const code of dollars) {
    assert.equal(getCurrencyPair('$1', 'EUR', code)?.from, code)
    assert.equal(getCurrencyPair('1$', 'EUR', code)?.from, code)
  }
  assert.deepEqual(getCurrencyPair('$10', 'USD', 'JPY'), { from: 'USD', to: 'EUR' })
  assert.deepEqual(getCurrencyPair('$10', 'CAD', 'cad'), { from: 'CAD', to: 'USD' })
  assert.deepEqual(getCurrencyPair('$10 to CAD', 'EUR', 'CAD'), { from: 'USD', to: 'CAD' })
  assert.ok(!currencySourceOptions('$10 to CAD').includes('CAD'))
  assert.equal(getCurrencyPair('¥10 to JPY')?.from, 'CNY')
  assert.deepEqual(currencySourceOptions('¥10 to JPY'), [])
  assert.deepEqual(getCurrencyPair('￥10兑人民币'), { from: 'JPY', to: 'CNY' })
  for (const [text, expected] of [
    ['USD $10', 'USD'],
    ['US$10', 'USD'],
    ['HK$10', 'HKD'],
    ['CAD $20', 'CAD'],
    ['$20 AUD', 'AUD'],
    ['20 dollars', 'USD'],
    ['CNY ¥20', 'CNY'],
    ['¥20元', 'CNY'],
    ['￥20日元', 'JPY'],
    ['20人民币', 'CNY'],
    ['2.5万美元', 'USD'],
    ['€10', 'EUR'],
  ]) {
    assert.deepEqual(currencySourceOptions(text), [], text)
    assert.equal(getCurrencyPair(text, 'GBP', 'NZD')?.from, expected, text)
    assert.equal(getCurrencyPair(text, 'GBP', 'JPY')?.from, expected, text)
  }
  for (const invalid of ['$', 'USD €12', '¥2 EUR', 'bad', '$1\nUSD', '1'.repeat(193) + '$'])
    assert.deepEqual(currencySourceOptions(invalid), [], invalid)
  const fromYuan = convert('¥722.84', { ...options, sourceCurrency: 'CNY', targetCurrency: 'EUR' })!
  assert.equal(fromYuan.title, '722.84 CNY → EUR')
  assert.equal(fromYuan.rows[0].value, 'EUR 100.00')
  const fromYen = convert('￥174.42', { ...options, sourceCurrency: 'JPY', targetCurrency: 'EUR' })!
  assert.equal(fromYen.rows[0].value, 'EUR 1.00')
  const fromCanadian = convert('$10', { ...options, sourceCurrency: 'CAD', targetCurrency: 'EUR' })!
  assert.equal(fromCanadian.title, '10 CAD → EUR')
  assert.deepEqual(fromCanadian.rows, [])
  assert.equal(convert('2.5万美元兑欧元', options)?.rows[0].value, 'EUR 23,105.36')
})
