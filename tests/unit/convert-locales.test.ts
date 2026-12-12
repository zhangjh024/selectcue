import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyConversion,
  convert,
  getCurrencyPair,
  currencySourceOptions,
} from '../../src/convert/index.ts'

const options = { locale: 'en', timeZone: 'UTC', now: Date.UTC(2027, 0, 1, 2) } as const

test('currency labels and Chinese scale words agree before conversion', () => {
  for (const [text, title] of [
    ['USD $10', '10 USD → EUR'],
    ['USD $ 10.00', '10 USD → EUR'],
    ['US $10', '10 USD → EUR'],
    ['CAD $10', '10 CAD → USD'],
    ['HKD $200.50', '200.5 HKD → USD'],
    ['CNY ¥88', '88 CNY → USD'],
    ['JPY ￥88', '88 JPY → USD'],
    ['EUR €9,99', '9.99 EUR → USD'],
    ['10 万元', '100000 CNY → USD'],
    ['10 万 元人民币', '100000 CNY → USD'],
    ['人民币 10 万', '100000 CNY → USD'],
    ['2.5万美元', '25000 USD → EUR'],
    ['−2.5 万 美元兑人民币', '-25000 USD → CNY'],
    ['2.5 万美元换成欧元', '25000 USD → EUR'],
    ['＄１.９９万', '19900 USD → EUR'],
    ['3.25亿元', '325000000 CNY → USD'],
    ['3 萬港元', '30000 HKD → USD'],
    ['0.000001亿日元', '100 JPY → USD'],
  ]) {
    assert.equal(classifyConversion(text), 'currency', text)
    assert.equal(convert(text, options)?.title, title, text)
  }
})

test('stray scale words, conflicting labels, and unsafe amounts are not quotes', () => {
  for (const text of [
    '10 万',
    '10亿',
    '10万元/月',
    '10万人',
    '10万亿美元',
    '10万万元',
    '1.2万元到3万元',
    '1万2千元',
    '末尾 10 万元',
    '1 USD $',
    'USD €10',
    'CAD ¥88',
    '¥2.5万欧元',
    'CNY $10',
    'USD $10 CAD',
    'USD $10 HKD',
    'USD $-+10',
    'USD $1 to USD',
    'USD 1 to $',
    '1亿元美元',
    'USD USD 20',
    'USD 10万元',
    '999999999999999万元',
    '123456789.1亿美元',
    'CAD$20 USD',
    '￥500 EUR',
    'RMB 20 JPY',
    '$10 to USD',
  ]) {
    assert.equal(getCurrencyPair(text), null, text)
    assert.equal(classifyConversion(text), null, text)
  }
})

test('localized clocks keep the civil date in the source zone', () => {
  for (const [text, iso] of [
    ['2026年7月10日下午5点20分 America/New_York', '2026-07-10T21:20:00.000Z'],
    ['2026年7月10日上午9点 Europe/Amsterdam', '2026-07-10T07:00:00.000Z'],
    ['下午3点 北京时间', '2027-01-01T07:00:00.000Z'],
    ['北京时间 下午 3 点半', '2027-01-01T07:30:00.000Z'],
    ['北京时间下午三点半', '2027-01-01T07:30:00.000Z'],
    ['凌晨零点 北京时间', '2026-12-31T16:00:00.000Z'],
    ['上午9:05 北京时间', '2027-01-01T01:05:00.000Z'],
    ['中午12点 香港时间', '2027-01-01T04:00:00.000Z'],
    ['凌晨12点15分 东京时间', '2026-12-31T15:15:00.000Z'],
    ['早上8时05分 北京时间', '2027-01-01T00:05:00.000Z'],
    ['美西时间晚上11点', '2027-01-01T07:00:00.000Z'],
    ['下午３：４０ 美东时间', '2026-12-31T20:40:00.000Z'],
    ['9:30 p.m. ET', '2027-01-01T02:30:00.000Z'],
    ['UTC+8 09:30', '2027-01-01T01:30:00.000Z'],
    ['15:30 (UTC+08:00)', '2027-01-01T07:30:00.000Z'],
    ['2026年12月24日北京时间下午3点30分', '2026-12-24T07:30:00.000Z'],
    ['北京时间2026年12月24号 15时20分', '2026-12-24T07:20:00.000Z'],
    ['２０２６年１２月２４日 １５：３０ 台北时间', '2026-12-24T07:30:00.000Z'],
    ['2026年7月1日美东时间下午3点', '2026-07-01T19:00:00.000Z'],
    ['2026.12.24 09:00 UTC', '2026-12-24T09:00:00.000Z'],
    ['12/24/2026 9 AM EST', '2026-12-24T14:00:00.000Z'],
    ['24/12/2026 09:00 ET', '2026-12-24T14:00:00.000Z'],
    ['Dec 24, 2026 at 9 AM EST', '2026-12-24T14:00:00.000Z'],
    ['December 24, 2026, 9:00 AM PT', '2026-12-24T17:00:00.000Z'],
    ['24 December 2026, 9 am EST', '2026-12-24T14:00:00.000Z'],
    ['24 Dec 2026 9:00 America/New_York', '2026-12-24T14:00:00.000Z'],
    ['Feb 29, 2024 11:59 PM UTC', '2024-02-29T23:59:00.000Z'],
  ]) {
    const result = convert(text, options)
    assert.equal(result?.kind, 'timezone', text)
    assert.equal(result.rows[1]?.value, iso, text)
  }
  assert.equal(
    convert('北京时间下午3点转纽约时间', options)?.rows[0].value,
    '2027-01-01 02:00:00 UTC-05:00',
  )
})

test('localized clock parsing rejects unclear dates and invalid times', () => {
  for (const text of [
    '03/04/2026 09:00 UTC',
    '11/12/2026 9 am EST',
    '24/15/2026 09:00 UTC',
    '2026-12/24 9:00 UTC',
    'Feb 29, 2026 11 AM EST',
    'December 32, 2026 11 AM EST',
    '24 Demb 2026 9 am EST',
    'December 24, 9 am EST',
    '12月24日下午3点 北京时间',
    '下午3点',
    '上午9:30',
    '明天下午3点 北京时间',
    '12点30分',
    '下午15点 北京时间',
    '下午0点 北京时间',
    '下午3:00 PM 北京时间',
    '15点60分 北京时间',
    '25时 北京时间',
    '晚上12点 北京时间',
    '晚上1点 北京时间',
    '早上12点 北京时间',
    '凌晨9点 北京时间',
    '下午十三点 北京时间',
    '会议下午3点 北京时间',
    '下午3点 CST',
    '下午3点 北京时间开会',
    '北京时间 北京时间 15:30',
    '9:00 ET PST',
    '北京时间3点钟表',
    '下午3点 北京时间转CST',
    '下午3点 北京时间转UTC转PT',
  ])
    assert.equal(classifyConversion(text), null, text)
  for (const text of ['2026年3月8日 美东时间凌晨2点30分', 'November 1, 2026 at 1:30 AM ET']) {
    const result = convert(text, options)
    assert.equal(result?.kind, 'timezone', text)
    assert.deepEqual(result.rows, [], text)
    assert.match(result.note!, /skipped or repeated/)
  }
})

test('published unit spellings and grouped formulas use the complete selection', () => {
  for (const [text, value] of [
    ['5’10”', '1.778 m'],
    ['12”', '30.48 cm'],
    ['6’', '1.8288 m'],
    ['5ft 10in to cm', '177.8 cm'],
    ['5′10″ in cm', '177.8 cm'],
    ['6 ft 2 in to cm', '187.96 cm'],
    ['10 kg in lbs', '22.04622622 lb'],
    ['3 in to cm', '7.62 cm'],
    ['32 °F in °C', '0 °C'],
    ['1,000 + 200', '1200'],
    ['1,500.25 × 2', '3000.5'],
    ['(1,100 - 50) × 20%', '210'],
  ])
    assert.equal(convert(text, options)?.rows[0].value, value, text)
  for (const text of [
    '5’13”',
    '5 ft 12 in to cm',
    '5’10” to kg',
    '2 ft in 1',
    '3 in 1',
    '3 in to in',
    '12,00 + 1',
    '1234,567 + 2',
    '1,000,00.05 * 2',
    '4,2,1+10',
    '100,000,000,000,000,000 × 0',
  ])
    assert.equal(classifyConversion(text), null, text)
})

test('date and monetary variants stay explicit about place and currency', () => {
  for (const [text, expected] of [
    ['2026 年 12 月 24 日 下午两点 北京时间', '2026-12-24T06:00:00.000Z'],
    ['2026年12月24日 凌晨0点30分 上海时间', '2026-12-23T16:30:00.000Z'],
    ['September 1, 2026 9 AM UTC +08:00', '2026-09-01T01:00:00.000Z'],
    ['Sept 1, 2026 9 AM GMT +8', '2026-09-01T01:00:00.000Z'],
    ['12/12/2026 9 AM GMT', '2026-12-12T09:00:00.000Z'],
  ])
    assert.equal(convert(text, options)?.rows[1].value, expected, text)
  for (const text of ['10 里拉', '₺10', 'TRY 10'])
    assert.equal(getCurrencyPair(text)?.from, 'TRY', text)
  assert.equal(classifyConversion('Try 10'), null)
  assert.equal(getCurrencyPair('10萬人民幣')?.from, 'CNY')
  assert.equal(getCurrencyPair('10萬日圓')?.from, 'JPY')
  assert.equal(getCurrencyPair('10萬港幣')?.from, 'HKD')
})

test('read a single value at a sentence boundary without guessing partial input', () => {
  const examples = [
    ['12.5 miles,', '12.5 miles'],
    ['1 GiB to MiB.', '1 GiB to MiB'],
    ['２０ ℃！', '20 ℃'],
    ['150 美元。', '150 美元'],
    ['€1.234,56;', '€1.234,56'],
    ['¥120，', '¥120'],
    ['3pm PST.', '3pm PST'],
    ['1700000000、', '1700000000'],
  ] as const
  assert.deepEqual(currencySourceOptions('¥120，'), currencySourceOptions('¥120'))
  assert.deepEqual(getCurrencyPair('€1.234,56;'), getCurrencyPair('€1.234,56'))
  for (const [phrase, value] of examples) {
    const result = convert(value, options)
    assert.ok(result, value)
    assert.equal(classifyConversion(phrase), result.kind, phrase)
    assert.deepEqual(convert(phrase, options), result, phrase)
  }
  for (const phrase of [
    '12.5 miles, so far',
    '12.5 miles...',
    '$1,,2',
    '20 美元。价格',
    '12/25,',
    '5 + 2,',
    'SGVsbG8=,',
    '12,34,5 EUR.',
  ])
    assert.equal(classifyConversion(phrase), null, phrase)
})
