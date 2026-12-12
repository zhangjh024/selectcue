import type { Conversion, ConversionOptions } from './types.ts'

type WallTime = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
}
type CalendarDay = Pick<WallTime, 'year' | 'month' | 'day'>
type Zone = { name: string; offset?: number }
type Clock = Omit<WallTime, keyof CalendarDay>
type TimeInput =
  | { kind: 'timestamp'; epoch: number; milliseconds: boolean }
  | { kind: 'timezone'; date?: CalendarDay; clock: Clock; source: Zone; target?: Zone }

const minuteMs = 60_000
const dayMs = 86_400_000

// Calendar zones follow changes in local law. Explicit offset abbreviations
// name one fixed offset for the entire year. Avoid ambiguous CST and IST.
const regionNames: Record<string, string> = {
  ET: 'America/New_York',
  CT: 'America/Chicago',
  MT: 'America/Denver',
  PT: 'America/Los_Angeles',
  北京时间: 'Asia/Shanghai',
  上海时间: 'Asia/Shanghai',
  香港时间: 'Asia/Hong_Kong',
  日本时间: 'Asia/Tokyo',
}
const fixedOffsets: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  Z: 0,
  PST: -480,
  PDT: -420,
  MST: -420,
  MDT: -360,
  CDT: -300,
  EST: -300,
  EDT: -240,
  CET: 60,
  CEST: 120,
  EET: 120,
  EEST: 180,
  JST: 540,
  KST: 540,
  HKT: 480,
  SGT: 480,
  AEST: 600,
  AEDT: 660,
  NZST: 720,
  NZDT: 780,
}

function formatOffset(offset: number) {
  const n = Math.abs(offset)
  return (
    'UTC' +
    (offset < 0 ? '-' : '+') +
    String(Math.floor(n / 60)).padStart(2, '0') +
    ':' +
    String(n % 60).padStart(2, '0')
  )
}

function zoneOf(label: string): Zone | undefined {
  const name = label.toUpperCase()
  const region = regionNames[name]
  if (region) return { name: region }
  const fixed = fixedOffsets[name]
  if (fixed !== undefined) return { name: name === 'Z' ? 'UTC' : name, offset: fixed }
  const match = /^(?:UTC|GMT)?([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(name)
  if (match) {
    const hours = Number(match[2]),
      minutes = Number(match[3] ?? 0)
    const offset = (hours * 60 + minutes) * (match[1] === '-' ? -1 : 1)
    if (minutes >= 60 || Math.abs(offset) > 840) return
    return { name: formatOffset(offset), offset }
  }
  if (!/^[a-z_]+(?:\/[a-z0-9_+-]+){1,2}$/i.test(label)) return
  try {
    return { name: new Intl.DateTimeFormat('en', { timeZone: label }).resolvedOptions().timeZone }
  } catch {
    return
  }
}

// Only contemporary 10/13 digit epochs are suggested automatically.
// An explicit prefix can disambiguate earlier dates and zero.
function timestamp(text: string): TimeInput | null {
  text = text.replace(/^(\d{10}) ?s$|^(\d{13}) ?ms$/, '$1$2')
  const match = /^(?:(unix(?:ms)?|timestamp|时间戳)[: ] ?)?(-?\d{1,13})(?:\.(\d{1,3}))?$/i.exec(
    text,
  )
  if (!match) return null
  const [, prefix, whole, fraction] = match
  const length = whole.replace('-', '').length
  const milliseconds = prefix?.toLowerCase() === 'unixms' || length === 13
  if (
    !prefix &&
    (whole.startsWith('-') || whole.startsWith('0') || (length !== 10 && length !== 13))
  )
    return null
  if (milliseconds && fraction) return null
  if (!milliseconds && length > 10) return null
  const epoch = milliseconds
    ? Number(whole)
    : Number(whole) * 1000 +
      (whole.startsWith('-') ? -1 : 1) * Number(fraction?.padEnd(3, '0') ?? 0)
  if (!prefix && epoch >= Date.UTC(2100, 0, 1)) return null
  return { kind: 'timestamp', epoch, milliseconds }
}

function wallAsUTC(t: WallTime): number {
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second, t.millisecond)
}

export function parseTime(text: string): TimeInput | null {
  if (!text.includes(':') && !/[ap]m/i.test(text)) return timestamp(text)
  if (/^(?:unix(?:ms)?|timestamp|时间戳):/i.test(text)) return timestamp(text)
  const parts = text.split(/ to | ?(?:→|->|转为|转) ?/i)
  if (parts.length > 2) return null
  const origin = parts[0]
    .replace(/(\d{4})年(\d{1,2})月(\d{1,2})日 ?/, '$1-$2-$3 ')
    .replace(/^(北京时间|上海时间|香港时间|日本时间) ?(.+)$/, '$2 $1')
    .replace(/^(\d{4}-\d{1,2}-\d{1,2}) (北京时间|上海时间|香港时间|日本时间) ?(.+)$/, '$1 $3 $2')
  const match =
    /^(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T ])?(\d{1,2})(?::(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?(?: ?(AM|PM)(?![a-z]))? ?(\S+)$/i.exec(
      origin,
    )
  if (!match) return null
  const [, y, mo, d, h, m, s, ms, period, zone] = match
  const hour = Number(h),
    minute = Number(m ?? 0),
    second = Number(s ?? 0)
  if (
    (!m && !period) ||
    minute > 59 ||
    second > 59 ||
    hour > 23 ||
    (period && (hour < 1 || hour > 12))
  )
    return null
  const clock = {
    hour: period ? (hour % 12) + (period.toUpperCase() === 'PM' ? 12 : 0) : hour,
    minute,
    second,
    millisecond: Number(ms?.padEnd(3, '0') ?? 0),
  }
  const date = y ? { year: Number(y), month: Number(mo), day: Number(d) } : undefined
  if (date) {
    const check = new Date(wallAsUTC({ ...date, ...clock }))
    if (
      date.year < 1900 ||
      date.year > 9998 ||
      !date.month ||
      !date.day ||
      date.month > 12 ||
      check.getUTCDate() !== date.day
    )
      return null
  }
  const source = zoneOf(zone)
  const target = parts[1] ? zoneOf(parts[1]) : undefined
  if (!source || (parts.length === 2 && !target)) return null
  return { kind: 'timezone', date, clock, source, target }
}

// Temporal is native in newer Chrome versions. The extension also supports
// Chrome 120, which has Intl and a device-provided IANA time zone database.
interface NativeTemporal {
  Instant: { fromEpochMilliseconds(ms: number): { toZonedDateTimeISO(zone: string): WallTime } }
  ZonedDateTime: {
    from(
      fields: WallTime & { timeZone: string },
      opts: { disambiguation: 'reject'; overflow: 'reject' },
    ): { epochMilliseconds: number }
  }
}

function temporal() {
  return (globalThis as { Temporal?: NativeTemporal }).Temporal
}

function calendarAt(epoch: number, zone: Zone): WallTime {
  if (zone.offset !== undefined) {
    const d = new Date(epoch + zone.offset * minuteMs)
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      millisecond: d.getUTCMilliseconds(),
    }
  }
  const native = temporal()
  if (native) return native.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone.name)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone.name,
    calendar: 'iso8601',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(epoch)
  const values: Record<string, number> = {}
  for (const part of parts) if (part.type !== 'literal') values[part.type] = Number(part.value)
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
    millisecond: new Date(epoch).getUTCMilliseconds(),
  }
}

function instantAt(t: WallTime, zone: Zone): number | null {
  const wall = wallAsUTC(t)
  if (zone.offset !== undefined) return wall - zone.offset * minuteMs
  const native = temporal()
  if (native) {
    try {
      return native.ZonedDateTime.from(
        { ...t, timeZone: zone.name },
        { disambiguation: 'reject', overflow: 'reject' },
      ).epochMilliseconds
    } catch {
      return null
    }
  }
  // A civil time can map to zero, one, or two instants. Probe both sides of
  // the transition and require *one* exact round trip, even for half-hour DST.
  const candidates = new Set<number>()
  for (const sample of [wall - dayMs * 1.5, wall, wall + dayMs * 1.5]) {
    const offset = wallAsUTC(calendarAt(sample, zone)) - sample
    candidates.add(wall - offset)
  }
  const matches = [...candidates].filter((ms) => wallAsUTC(calendarAt(ms, zone)) === wall)
  return matches.length === 1 ? matches[0] : null
}

function formatIn(epoch: number, zone: Zone): string {
  const wall = wallAsUTC(calendarAt(epoch, zone))
  const offset = Math.round((wall - epoch) / minuteMs)
  const clock = new Date(wall)
    .toISOString()
    .replace('T', ' ')
    .replace(/(?:\.000)?Z$/, '')
  return clock + ' ' + formatOffset(offset)
}

export function timeResult(
  input: TimeInput,
  { locale, timeZone, now = Date.now() }: ConversionOptions,
): Conversion {
  const zh = locale === 'zh-CN'
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone
  const local = (timeZone && zoneOf(timeZone)) || zoneOf(device) || { name: 'UTC', offset: 0 }
  let target = local,
    epoch: number,
    title: string,
    note: string | undefined
  if (input.kind === 'timestamp') {
    epoch = input.epoch
    title = input.milliseconds
      ? zh
        ? '时间戳（毫秒）'
        : 'Unix milliseconds'
      : zh
        ? '时间戳（秒）'
        : 'Unix seconds'
  } else {
    target = input.target ?? local
    const source = input.source
    const { year, month, day } = input.date ?? calendarAt(now, source)
    const zoned = instantAt({ year, month, day, ...input.clock }, source)
    title = source.name + ' → ' + target.name
    if (zoned === null) {
      return {
        kind: 'timezone',
        title,
        rows: [],
        note: zh
          ? '这段当地时间被跳过或出现了两次，请指定 UTC 偏移量。'
          : 'This local time was skipped or repeated. Specify a UTC offset.',
      }
    }
    epoch = zoned
    if (!input.date)
      note =
        (zh ? '按来源时区的今天换算 · ' : 'Using today in the source zone · ') +
        new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
    if (
      source.offset !== undefined &&
      source.name !== 'UTC' &&
      source.name !== 'GMT' &&
      !source.name.startsWith('UTC')
    ) {
      note = (note ? note + ' · ' : '') + source.name + ' = ' + formatOffset(source.offset)
    }
  }
  const ms = input.kind === 'timestamp' && !input.milliseconds
  return {
    kind: input.kind,
    title,
    rows: [
      { label: target.name, value: formatIn(epoch, target) },
      { label: 'ISO 8601', value: new Date(epoch).toISOString() },
      { label: ms ? 'Unix (ms)' : 'Unix (s)', value: String(ms ? epoch : epoch / 1000) },
    ],
    ...(note ? { note } : {}),
  }
}
