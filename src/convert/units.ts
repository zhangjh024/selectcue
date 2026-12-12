import { compact, decimal } from './numbers.ts'
import type { Conversion, ConversionOptions } from './types.ts'

// A table entry maps linearly into its family's base unit. Temperature has
// an extra offset. Suggestions are ordered by usefulness for that source.
interface Unit {
  family: string
  symbol: string
  scale: number
  offset: number
  zh: string
  en: string
  targets: string[]
}
const units = new Map<string, Unit>()
const aliases = new Map<string, Unit>()

type UnitSpec = [
  symbol: string,
  scale: number,
  zh: string,
  en: string,
  aliases: string,
  targets: string,
  offset?: number,
]
function family(name: string, specs: UnitSpec[]) {
  for (const [symbol, scale, zh, en, other, targets, offset = 0] of specs) {
    const unit = { family: name, symbol, scale, offset, zh, en, targets: targets.split(' ') }
    units.set(symbol, unit)
    for (const alias of [symbol, zh, en, ...other.split('|')]) {
      if (alias && !(name === 'bandwidth' && alias === symbol))
        aliases.set(alias.toLowerCase(), unit)
    }
  }
}

// No alias table is built while injecting the content script or reading
// ordinary prose. A unit-shaped candidate pays for this lookup once.
function prepareUnits() {
  if (units.size) return
  family('length', [
    ['mi', 1609.344, '英里', 'Miles', 'mile', 'km m'],
    ['km', 1000, '公里', 'Kilometers', '千米|kilometer|kilometre|kilometres', 'mi m'],
    ['m', 1, '米', 'Meters', '公尺|meter|metre|metres', 'ft yd'],
    ['dm', 0.1, '分米', 'Decimeters', 'decimeter|decimetre|decimetres', 'in cm'],
    ['cm', 0.01, '厘米', 'Centimeters', '公分|centimeter|centimetre|centimetres', 'in ft'],
    ['mm', 0.001, '毫米', 'Millimeters', 'millimeter|millimetre|millimetres', 'in cm'],
    ['ft', 0.3048, '英尺', 'Feet', "foot|'|′|’", 'm cm'],
    ['in', 0.0254, '英寸', 'Inches', 'inch|"|″|”', 'cm mm'],
    ['yd', 0.9144, '码', 'Yards', 'yard|yds', 'm ft'],
    ['nmi', 1852, '海里', 'Nautical miles', 'nautical mile', 'km mi'],
  ])

  family('mass', [
    ['g', 1, '克', 'Grams', 'gram', 'oz lb'],
    ['kg', 1000, '千克', 'Kilograms', '公斤|kilogram|kgs|kilo|kilos', 'lb g'],
    ['mg', 0.001, '毫克', 'Milligrams', 'milligram', 'g oz'],
    ['lb', 453.59237, '磅', 'Pounds', 'lbs|pound', 'kg g'],
    ['oz', 28.349523125, '盎司', 'Ounces', 'ounce', 'g lb'],
    ['t', 1e6, '公吨', 'Tonnes', '吨|tonne|metric ton|metric tons', 'kg lb'],
    ['斤', 500, '市斤', 'Jin (China)', '市斤', 'kg lb'],
  ])

  family('temperature', [
    ['°C', 1, '摄氏度', 'Celsius', '° c|℃|摄氏|degrees celsius|degree celsius', '°F K'],
    [
      '°F',
      5 / 9,
      '华氏度',
      'Fahrenheit',
      '° f|℉|华氏|degrees fahrenheit|degree fahrenheit',
      '°C K',
      (-32 * 5) / 9,
    ],
    ['K', 1, '开尔文', 'Kelvin', 'kelvins', '°C °F', -273.15],
  ])

  family('speed', [
    [
      'km/h',
      1,
      '公里每小时',
      'Kilometers per hour',
      'kph|kmh|公里/小时|千米/时|千米每小时',
      'mph m/s',
    ],
    ['mph', 1.609344, '英里每小时', 'Miles per hour', 'mi/h|英里/小时', 'km/h m/s'],
    ['m/s', 3.6, '米每秒', 'Meters per second', '米/秒', 'km/h mph'],
    ['kn', 1.852, '节', 'Knots', 'knot|kt|kts', 'km/h mph'],
  ])

  family('area', [
    [
      'm²',
      1,
      '平方米',
      'Square meters',
      'm2|m^2|sq m|sqm|square metres|square meter|平米',
      'ft² ha',
    ],
    ['ft²', 0.3048 ** 2, '平方英尺', 'Square feet', 'ft2|ft^2|sq ft|sqft|square foot', 'm² ac'],
    [
      'km²',
      1e6,
      '平方千米',
      'Square kilometers',
      'km2|km^2|sq km|square kilometres|平方公里',
      'mi² ha',
    ],
    ['mi²', 1609.344 ** 2, '平方英里', 'Square miles', 'mi2|mi^2|sq mi|square mile', 'km² ac'],
    ['ha', 1e4, '公顷', 'Hectares', 'hectare', 'ac m²'],
    ['ac', 4046.8564224, '英亩', 'Acres', 'acre', 'ha m²'],
  ])

  family('volume', [
    ['L', 1, '升', 'Liters', 'liter|litre|litres|公升', 'gal mL'],
    ['mL', 0.001, '毫升', 'Milliliters', 'milliliter|millilitre|millilitres|cc', 'fl-oz L'],
    [
      'gal',
      3.785411784,
      '美制加仑',
      'US gallons',
      'gallon|gallons|us gal|us gallon|加仑',
      'L imp-gal',
    ],
    [
      'imp-gal',
      4.54609,
      '英制加仑',
      'Imperial gallons',
      'imperial gallon|uk gal|uk gallon|imp gal',
      'L gal',
    ],
    [
      'fl-oz',
      0.0295735295625,
      '美制液体盎司',
      'US fluid ounces',
      'fl oz|fl. oz.|us fl oz|fluid ounce|fluid ounces|液体盎司',
      'mL L',
    ],
    ['m³', 1e3, '立方米', 'Cubic meters', 'm3|m^3|cubic metres', 'L gal'],
  ])

  family('time', [
    ['ms', 0.001, '毫秒', 'Milliseconds', 'millisecond', 's min'],
    ['s', 1, '秒', 'Seconds', '秒钟|second|sec|secs', 'min h'],
    ['min', 60, '分钟', 'Minutes', 'minute|mins', 'h s'],
    ['h', 3600, '小时', 'Hours', 'hour|hr|hrs', 'min s'],
    ['d', 86400, '天', 'Days', 'day', 'h min'],
    ['wk', 604800, '周', 'Weeks', 'week|星期', 'd h'],
  ])

  family('data', [
    ['B', 1, '字节', 'Bytes', 'byte', 'kB KiB'],
    ['kB', 1e3, '千字节', 'Kilobytes', 'kilobyte', 'KiB B'],
    ['MB', 1e6, '兆字节', 'Megabytes', 'megabyte', 'MiB kB'],
    ['GB', 1e9, '吉字节', 'Gigabytes', 'gigabyte', 'GiB MB'],
    ['TB', 1e12, '太字节', 'Terabytes', 'terabyte', 'TiB GB'],
    ['KiB', 1024, '二进制千字节', 'Kibibytes', 'kibibyte', 'kB B'],
    ['MiB', 1024 ** 2, '二进制兆字节', 'Mebibytes', 'mebibyte', 'MB KiB'],
    ['GiB', 1024 ** 3, '二进制吉字节', 'Gibibytes', 'gibibyte', 'GB MiB'],
    ['TiB', 1024 ** 4, '二进制太字节', 'Tebibytes', 'tebibyte', 'TB GiB'],
  ])

  family('bandwidth', [
    ['kb/s', 1e3, '千比特每秒', 'Kilobits per second', '', 'kB/s Mb/s'],
    ['kB/s', 8e3, '千字节每秒', 'Kilobytes per second', '', 'kb/s MB/s'],
    ['Mb/s', 1e6, '兆比特每秒', 'Megabits per second', '', 'MB/s Gb/s'],
    ['MB/s', 8e6, '兆字节每秒', 'Megabytes per second', '', 'Mb/s GB/s'],
    ['Gb/s', 1e9, '吉比特每秒', 'Gigabits per second', '', 'MB/s GB/s'],
    ['GB/s', 8e9, '吉字节每秒', 'Gigabytes per second', '', 'Gb/s MB/s'],
  ])
}

function findUnit(name: string) {
  // Capitalization distinguishes b (bit) from B (byte) in data rates.
  const rate = /^([kKmMgG])([bB])(?:ps|\/s)$/.exec(name)
  if (rate) {
    const prefix = rate[1].toLowerCase() === 'k' ? 'k' : rate[1].toUpperCase()
    return units.get(prefix + rate[2] + '/s')
  }
  // Never interpret bits as bytes. "K" and "M" attached to a number
  // are often social counters, and "12K" should not mean Kelvin.
  if (/^[kmgt]?i?b$/.test(name.toLowerCase()) && name.endsWith('b')) return
  if (name === 'C' || name === 'F') return units.get('°' + name)
  if (name === 'M' || name === 'k' || name === 'T' || name === 'G') return
  return aliases.get(name.toLowerCase())
}

interface UnitInput {
  kind: 'unit'
  unit: Unit
  amount: number
  target?: Unit
  title?: string
}

export function parseUnit(text: string): UnitInput | null {
  if (!/^[+-]?\.?\d/.test(text) || !/[\p{L}°℃℉'′’"″”]/u.test(text)) return null
  prepareUnits()
  // Explicit separators take precedence because "in" can also mean inches.
  let parts = text.split(/ to | ?(?:→|->|换算成|换成|转为|转) ?/i)
  if (parts.length === 1) parts = text.split(/ in /i)
  if (parts.length > 2) return null
  const target = parts.length === 2 ? findUnit(parts[1]) : undefined
  if (parts.length === 2 && !target) return null
  const compound = /^(\d{1,3}) ?(?:ft|feet|['′’]) ?(\d{1,2}(?:\.\d+)?) ?(?:in|inches|["″”])$/i.exec(
    parts[0],
  )
  if (compound) {
    if (Number(compound[2]) >= 12 || (target && target.family !== 'length')) return null
    return {
      kind: 'unit',
      amount: Number(compound[1]) + Number(compound[2]) / 12,
      unit: units.get('ft')!,
      title: parts[0],
      target,
    }
  }
  const match = /^([+-]?[\d.,]+) ?([^\d., +\-].*)$/.exec(parts[0])
  if (!match) return null
  const unit = findUnit(match[2])
  if (!unit || (match[2] === 'K' && !parts[0].endsWith(' K'))) return null
  const amount = decimal(match[1])
  if (amount === null) return null
  if (unit.family === 'temperature' && amount * unit.scale + unit.offset < -273.1500000001)
    return null
  if (target && (unit === target || target.family !== unit.family)) return null
  return { kind: 'unit', unit, amount, target }
}

function suffix(unit: Unit) {
  if (unit.symbol === 'gal') return 'US gal'
  if (unit.symbol === 'imp-gal') return 'imp gal'
  if (unit.symbol === 'fl-oz') return 'US fl oz'
  return unit.symbol
}

export function unitResult(
  { amount, unit, target, title }: UnitInput,
  { locale }: ConversionOptions,
): Conversion {
  const base = amount * unit.scale + unit.offset
  const targets = target ? [target] : unit.targets.map((symbol) => units.get(symbol)!)
  const rows = targets.map((t) => {
    const value = (base - t.offset) / t.scale
    const cleaned = unit.family === 'temperature' && Math.abs(value) < 1e-12 ? 0 : value
    return { label: locale === 'zh-CN' ? t.zh : t.en, value: compact(cleaned) + ' ' + suffix(t) }
  })
  return { kind: 'unit', title: title ?? amount + ' ' + suffix(unit), rows }
}
