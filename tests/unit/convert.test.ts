import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyConversion, convert, type ConversionKind } from '../../src/convert/index.ts'

function first(text: string, kind: ConversionKind): string {
  assert.equal(classifyConversion(text), kind, text)
  const result = convert(text, { locale: 'en' })
  assert.equal(result?.kind, kind, text)
  assert.ok(result.rows.length > 0, text)
  return result.rows[0].value
}

function reject(texts: string[]) {
  for (const text of texts) {
    assert.equal(classifyConversion(text), null, text.slice(0, 120))
    assert.equal(convert(text, { locale: 'en' }), null, text.slice(0, 120))
  }
}

test('calculator handles grouped operations, unary minus, powers, percent and rounding', () => {
  const cases = [
    ['2 + 3 * 4', '14'],
    ['2 + 3 × 4 =', '14'],
    ['(2 + 3) * 4', '20'],
    ['60 ÷ 5 / 3', '4'],
    ['2 ** 3', '8'],
    ['12 x 3', '36'],
    ['2 ^ 3 ^ 2', '512'],
    ['2^-2', '0.25'],
    ['-2^2', '-4'],
    ['(-2)^2', '4'],
    ['-(3-5) * .125', '0.25'],
    ['-3 * -4', '12'],
    ['.5+.25', '0.75'],
    ['0.1+0.2', '0.3'],
    ['1e3 * 2.5E-1', '250'],
    ['200 * 15%', '30'],
    ['80 × (1 - 25%)', '60'],
    ['１＋２＊（３－４）', '-1'],
    ['1 / 3', '0.33333333333333'],
    ['5 - 2 - 1', '2'],
  ]
  for (const [text, value] of cases) assert.equal(first(text, 'math'), value, text)
})

test('calculator rejects partial expressions, unsafe results and code instead of executing them', () => {
  reject([
    '43',
    '(3)',
    '42 =',
    '1..2+3',
    '1+',
    '1()',
    '2(3)',
    '1 2 + 3',
    '3 + ()',
    '(3+2',
    '1+2)',
    '1++2',
    '5%3',
    '2***3',
    '1**',
    '1e+',
    '2//2',
    '2 ^',
    '2+^0',
    '()^0',
    '1/0',
    '0/0',
    '0^0',
    '1e-400+5',
    '1e1000+1',
    '2^999',
    '2^53+2',
    '9007199254740993 + 1',
    '1==1',
    'Math.random()',
    'sqrt(9)',
    '2+2; alert(1)',
    '1+process.exit()',
    '{foo: 1}',
    'text 3 * 5',
    '12+2\n3',
    '('.repeat(60) + '1+2' + ')'.repeat(60),
    '9^'.repeat(60) + '3',
    '1+'.repeat(100) + '2',
    '2000-01-01',
    '12/31/2026',
    '2020-2025',
    '2025-06',
    '2025/06',
    '02/2026',
    '03-09',
    '800-555-1212',
    '+1 800-555-1234',
  ])
})

test('CSS hex, RGB, HSL and alpha channels round trip through a canonical swatch', () => {
  const cases = [
    ['#fff', '#FFFFFF'],
    ['#0000', '#00000000'],
    ['#1234', '#11223344'],
    ['#1a2B3c', '#1A2B3C'],
    ['#ff660080', '#FF660080'],
    ['rgb(0, 128, 255)', '#0080FF'],
    ['rgb(255 255 0 / 50%)', '#FFFF0080'],
    ['rgba(0,0,255,.4)', '#0000FF66'],
    ['rgb(50%,0%,100%)', '#8000FF'],
    ['hsl(120,100%,50%)', '#00FF00'],
    ['hsl(180deg 50% 50%)', '#40BFBF'],
    ['hsl(-120 100% 50%)', '#0000FF'],
    ['hsl(.5turn 100% 50% / .25)', '#00FFFF40'],
    ['hsla(400grad, 100%, 50%, 0)', '#FF000000'],
    ['hsl(3.141592653589793rad 100% 50%)', '#00FFFF'],
  ]
  for (const [text, swatch] of cases) {
    assert.equal(classifyConversion(text), 'color', text)
    const rows = convert(text, { locale: 'en' })!.rows
    assert.equal(rows[0].swatch, swatch, text)
    for (const { value } of rows) {
      assert.equal(convert(value, { locale: 'zh-CN' })?.rows[0].swatch, swatch, value)
      assert.doesNotMatch(value, /NaN|Infinity/)
    }
  }
  assert.equal(first('#fff', 'color'), 'rgb(255, 255, 255)')
  assert.equal(first('#0000', 'color'), 'rgba(0, 0, 0, 0)')
  assert.equal(first('rgb(255, 0, 0)', 'color'), '#FF0000')
})

test('color parser rejects malformed, out-of-range and executable CSS fragments', () => {
  reject([
    'abc',
    'blue',
    'red',
    '#12345',
    '#ab!',
    '#abcdefg',
    '#123456789',
    'rgb(255 0)',
    'rgb(0, 0, 50%)',
    'rgb(0,,0)',
    'rgb(0 0 0 0)',
    'rgb(0,0,0/1)',
    'rgb(256 0 0)',
    'rgb(1.2.3 0 0)',
    'rgba(0 0 0 / 1.1)',
    'rgb(10 20 30 / 120%)',
    'rgb(0 0 0 / .4 / 1)',
    'hsl(123 1 1)',
    'hsl(122,200%,0%)',
    'hsl(1turn 60% 50%) url(test)',
    'rgb(var(--red) 0 0)',
    '#fff; color: black',
    'rgb(1,2,3);background:url(x)',
    'url(data:image/svg+xml,...)',
  ])
})

test('encoding preserves multilingual UTF-8 and decodes data without interpreting HTML', () => {
  const cases = [
    ['SGVsbG8=', 'Hello'],
    ['SGVsbG8', 'Hello'],
    ['SGk=', 'Hi'],
    ['YQ==', 'a'],
    ['Zm9v', 'foo'],
    ['5L2g5aW9', '你好'],
    ['Base64: YWJj', 'abc'],
    ['encode base64: 你好', '5L2g5aW9'],
    ['decode base64: 8J+Zgg==', '🙂'],
    ['Base64URL: 8J-Zgg', '🙂'],
    ['%E4%BD%A0%E5%A5%BD', '你好'],
    ['hello%20world', 'hello world'],
    ['a+b%2Bc', 'a+b+c'],
    ['to URL: a+b c', 'a%2Bb%20c'],
    ['encode URL: 🚀', '%F0%9F%9A%80'],
    ['\\u4f60\\u597D', '你好'],
    ['\\ud83d\\ude42', '🙂'],
    ['&#x4F60;&#22909;', '你好'],
    ['%3Cem%3EText%3C%2Fem%3E', '<em>Text</em>'],
    ['&lt;em&gt;Text&lt;/em&gt;', '<em>Text</em>'],
    ['A &amp; B', 'A & B'],
    ['&lt;&#x4F60;&#22909;&gt;', '<你好>'],
    ['to URL: &amp;', '%26amp%3B'],
  ]
  for (const [text, value] of cases) assert.equal(first(text, 'encoding'), value, text)
})

test('encoding requires valid UTF-8, safe controls, proper escapes and canonical padding', () => {
  reject([
    'a',
    'abc',
    'ThisIsAWord',
    'Sivapithecus',
    'Semitization',
    'line of text',
    'hello world',
    'a=b+c',
    'base64: /w==',
    'base64: AAAAAA==',
    'base64: XX',
    'base64: YQ=',
    'base64: YQ===',
    'base64: YR==',
    'base64: Zm==9v',
    'base64: *',
    'base64: AAECAwQ=',
    '%E4%BD',
    '%ZZ',
    '%E0%A4%A',
    '100%20',
    '50% off',
    'https://example.org/q%20x',
    '%00hidden',
    '\\uD83D',
    '\\u0000',
    '\\u202E',
    '&#x202E;',
    '&#x110000;',
    '&#1114112;',
  ])
})

test('recognition is bounded before any conversion work, including on extreme selections', () => {
  const invalid = [
    '',
    ' ',
    '\t\n',
    'https://www.example.com',
    'name@example.com',
    'example.com',
    'TypeScript',
    '中国',
    '新闻正文 12.5 英里',
    'v1.2.3',
    '2026-01-01T12:00:00',
    '1.2.3.4',
    'The result is 42.',
    '123-456-7890',
    '123456789',
    '9876543210',
    '2²',
    '2-12-2026',
    '1'.repeat(1024 * 1024) + 'km',
    'a'.repeat(2048) + '%20',
    '('.repeat(2048),
    'A1'.repeat(1024),
    '1,'.repeat(90) + '9 KG',
    '1'.repeat(158) + '++',
    '-'.repeat(191) + '7',
    '\\u0000'.repeat(300),
    ' '.repeat(193) + '20 mi',
  ]
  reject(invalid)
})

test('developer integer literals retain up to 64 bits without unsafe rounding', () => {
  assert.equal(first('0xFF', 'encoding'), '255')
  assert.equal(first('0xffffffffffffffff', 'encoding'), '18446744073709551615')
  assert.equal(first('0o755', 'encoding'), '493')
  assert.equal(first('0b101011', 'encoding'), '43')
  assert.equal(convert('0b11111111', { locale: 'en' })!.rows[1].value, '0xFF')
  reject(['0x10000000000000000', '0xGG', '0b9', '0b' + '1'.repeat(65), '0o7777777777777777777777'])
})

test('seeded samples keep classification and displayed values consistent', () => {
  let seed = 100
  function next() {
    seed = (seed * 16807) % 2147483647
    return seed
  }
  for (let i = 0; i < 128; i++) {
    const value = '#' + (next() % 0x1000000).toString(16).padStart(6, '0')
    const result = convert(value, { locale: 'en' })!
    for (const row of result.rows)
      assert.equal(
        convert(row.value, { locale: 'zh-CN' })?.rows[0].swatch,
        value.toUpperCase(),
        value,
      )
  }
  const alphabets = [
    '0123456789 /-.+*^%()eE=',
    'agMET0017.9-,:+($#₩€£¥₹₱',
    'AaBbCcDdEeFf0123456789%/',
    '234:#(-dfł$𠮷',
    '；３５８９；、！？%+#*<>{}[a-z]@@',
  ]
  for (let i = 0; i < 1000; i++) {
    const alphabet = alphabets[next() % alphabets.length]
    const text = Array.from(
      { length: 1 + (next() % 48) },
      () => alphabet[next() % alphabet.length],
    ).join('')
    const result = convert(text, { locale: 'en', timeZone: 'UTC' })
    assert.equal(classifyConversion(text), result?.kind ?? null, text)
    assert.doesNotMatch(JSON.stringify(result), /NaN|Infinity|undefined/, text)
  }
})
