import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyConversion, convert } from '../../src/convert/index.ts'

// UTC Jan 1 is still Dec 31 in California.
const options = { locale: 'en', timeZone: 'Asia/Shanghai', now: Date.UTC(2027, 0, 1, 2) } as const
function iso(text: string) {
  const r = convert(text, options)
  assert.ok(r?.kind === 'timezone' || r?.kind === 'timestamp', text)
  const value = r.rows.find((row) => row.label === 'ISO 8601')?.value
  assert.ok(value, text)
  return value
}

test('epoch seconds and milliseconds keep their precision and timezone', () => {
  for (const [text, expected] of [
    ['1700000000', '2023-11-14T22:13:20.000Z'],
    ['1700000000 s', '2023-11-14T22:13:20.000Z'],
    ['1700000000123 ms', '2023-11-14T22:13:20.123Z'],
    ['1700000000.56', '2023-11-14T22:13:20.560Z'],
    ['1700000000123', '2023-11-14T22:13:20.123Z'],
    ['Unix: 0', '1970-01-01T00:00:00.000Z'],
    ['unixms: 123', '1970-01-01T00:00:00.123Z'],
    ['timestamp: -0.001', '1969-12-31T23:59:59.999Z'],
    ['时间戳：1700000000', '2023-11-14T22:13:20.000Z'],
  ]) {
    assert.equal(classifyConversion(text), 'timestamp', text)
    assert.equal(iso(text), expected, text)
  }
  const ts = convert('1700000000123', options)!
  assert.equal(ts.rows[0].value, '2023-11-15 06:13:20.123 UTC+08:00')
  assert.equal(ts.rows[2].value, '1700000000.123')
  assert.equal(convert('1700000000.123', options)!.rows[2].value, '1700000000123')
})

test('omitted dates use today at the source with visible context', () => {
  assert.equal(iso('3pm PST'), '2026-12-31T23:00:00.000Z')
  assert.equal(iso('12:00 AM UTC'), '2027-01-01T00:00:00.000Z')
  assert.equal(iso('12 PM EST'), '2026-12-31T17:00:00.000Z')
  assert.equal(iso('00:15 PT'), '2026-12-31T08:15:00.000Z')
  assert.equal(iso('12:30 北京时间'), '2027-01-01T04:30:00.000Z')
  assert.equal(iso('11:00 Asia/Shanghai'), '2027-01-01T03:00:00.000Z')
  const result = convert('3pm PST', options)!
  assert.equal(result.rows[0].value, '2027-01-01 07:00:00 UTC+08:00')
  assert.match(result.note!, /today.*2026-12-31.*PST = UTC-08:00/)
})

test('IANA calendar zones resolve seasonal offsets, fixed zones stay fixed', () => {
  const samples = [
    ['2026年12月24日 09:00 北京时间', '2026-12-24T01:00:00.000Z'],
    ['北京时间2026年12月24日09:00', '2026-12-24T01:00:00.000Z'],
    ['2026-12-24 09:00 America/New_York', '2026-12-24T14:00:00.000Z'],
    ['2026-06-24 09:00 America/New_York', '2026-06-24T13:00:00.000Z'],
    ['2026-06-24 09:00 EST', '2026-06-24T14:00:00.000Z'],
    ['2026-06-24 09:00 EDT', '2026-06-24T13:00:00.000Z'],
    ['2026/7/1 09:00 PT', '2026-07-01T16:00:00.000Z'],
    ['2026-07-01 09:00 PST', '2026-07-01T17:00:00.000Z'],
    ['2026-06-24 09:00 Europe/London', '2026-06-24T08:00:00.000Z'],
    ['2026-12-24 09:00 Europe/London', '2026-12-24T09:00:00.000Z'],
    ['2026-12-24 09:00 Asia/Kathmandu', '2026-12-24T03:15:00.000Z'],
    ['2026-12-24 09:00 Australia/Lord_Howe', '2026-12-23T22:00:00.000Z'],
    ['2026-12-24 09:00 Australia/Adelaide', '2026-12-23T22:30:00.000Z'],
    ['2024-02-29T23:30:00.007Z', '2024-02-29T23:30:00.007Z'],
    ['2024-02-29T23:30:00.7+05:30', '2024-02-29T18:00:00.700Z'],
    ['2024-02-29T23:30:00-0330', '2024-03-01T03:00:00.000Z'],
    ['2024-02-29 23:30 UTC+8', '2024-02-29T15:30:00.000Z'],
    ['2024-02-29 23:30 GMT-7', '2024-03-01T06:30:00.000Z'],
  ]
  for (const [text, expected] of samples) assert.equal(iso(text), expected, text)
})

test('an explicit target supersedes local preferences and displays the offset', () => {
  const text = '2026-07-24 12:00 UTC to America/Los_Angeles'
  const result = convert(text, options)!
  assert.equal(result.rows[0].label, 'America/Los_Angeles')
  assert.equal(result.rows[0].value, '2026-07-24 05:00:00 UTC-07:00')
  assert.equal(
    convert('2026-12-24 12:00 UTC → JST', options)!.rows[0].value,
    '2026-12-24 21:00:00 UTC+09:00',
  )
  assert.equal(
    convert('2026-12-24 12:00 UTC转北京时间', options)!.rows[0].value,
    '2026-12-24 20:00:00 UTC+08:00',
  )
})

test('ambiguous and missing local times request a UTC offset instead of guessing', () => {
  for (const text of [
    '2026-03-08 02:30 America/New_York',
    '2026-11-01 01:30 America/New_York',
    '2026-03-29 01:30 Europe/London',
    '2026-10-25 01:30 Europe/London',
    '2026-10-04 02:15 Australia/Lord_Howe',
    '2026-04-05 01:45 Australia/Lord_Howe',
    '2011-12-30 12:00 Pacific/Apia',
  ]) {
    const result = convert(text, options)!
    assert.equal(result.kind, 'timezone')
    assert.equal(result.rows.length, 0, text)
    assert.match(result.note!, /skipped or repeated/, text)
  }
  assert.equal(iso('2026-11-01 01:30 EDT'), '2026-11-01T05:30:00.000Z')
  assert.equal(iso('2026-11-01 01:30 EST'), '2026-11-01T06:30:00.000Z')
})

test('malformed dates, unknown zones and low-confidence IDs are ignored', () => {
  for (const text of [
    '2026-02-29 09:30 UTC',
    '2026-04-31 09:30 UTC',
    '2026-01-00T10:00Z',
    '2026-00-10T11:00Z',
    '2026-13-10T11:00Z',
    '2026-06-10 19:00',
    '12:30',
    '15:00 PM ET',
    '0 AM UTC',
    '25:00Z',
    '12:60 ET',
    '12:54:60 ET',
    '13:00 UTC+15',
    '16:00 +14:01',
    '15:00 GMT+09:60',
    '12:50 UTC+',
    '13:00 IST',
    '14:00 CST',
    '14:00 Invalid/Mars',
    '04:23 PT to Unknown',
    '04:23 to UTC',
    '1234',
    '9876543210',
    '9781234567890',
    '0012345678',
    '0123456789012',
    '12345678912',
    '1234567891234567',
    '1700000000000.12',
    '1234567890.1234',
    'unix: NaN',
    'unix: 12345678901',
    '10:00am tomorrow',
  ])
    assert.equal(classifyConversion(text), null, text)
})
