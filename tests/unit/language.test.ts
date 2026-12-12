import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  detectLanguage,
  dictionaryUrl,
  parseDictionary,
  extractSummary,
  runLanguage,
  suggestedTarget,
} from '../../src/language/index.ts'

test('script hints separate short words, Latin language clues and both Chinese scripts', () => {
  const cases: Record<string, string[]> = {
    en: ['Attention residue', 'open source', 'The article has a title.'],
    es: ['¿Cómo estás?', 'Hola mundo', 'El niño tiene una bicicleta.'],
    fr: ['Bonjour le monde', 'Merci beaucoup', 'Je voudrais un café.'],
    de: ['Guten Morgen', 'Straße', 'Wie geht es dir?'],
    pt: ['Olá mundo', 'Obrigado', 'Onde está você?'],
    it: ['Ciao mondo', 'La vita è bella'],
    nl: ['Goedemorgen wereld'],
    zh: ['你好', '欢迎使用浏览器扩展', '一段简体中文测试', 'Chrome 中的网页划词'],
    'zh-Hant': ['開發者', '歡迎使用繁體中文', '閱讀網頁', '臺灣的文字'],
    ja: ['こんにちは世界', '日本語', '本日は晴天なり', 'コンピューター'],
    ko: ['안녕하세요', '한국어'],
    ru: ['Привет, мир!'],
    uk: ['Доброго ранку, світе!'],
    ar: ['مرحبا بالعالم'],
    he: ['שלום עולם'],
    hi: ['यह एक उदाहरण है'],
    und: ['', '123.45', '🇳🇿', '\n\t🥣'],
  }
  for (const [expected, inputs] of Object.entries(cases)) {
    for (const input of inputs) assert.equal(detectLanguage(input), expected, input)
  }
})

test('target selection honors script, explicit preferences and language fallback order', () => {
  const en = { locale: 'en', preferredLanguages: ['en-US', 'en', 'es-MX', 'fr-CA'] } as const
  const zh = { locale: 'zh-CN', preferredLanguages: ['es'] } as const
  assert.equal(suggestedTarget('en-GB', en), 'es')
  assert.equal(suggestedTarget('de', en), 'en')
  assert.equal(
    suggestedTarget('de', { ...en, preferredLanguages: ['de-DE', 'de', 'fr-CA', 'en'] }),
    'fr',
  )
  assert.equal(suggestedTarget('en', { ...en, preferredLanguages: ['en', 'en-US'] }), 'es')
  assert.equal(suggestedTarget('en', { ...en, preferredLanguages: [] }), 'es')
  assert.equal(
    suggestedTarget('en', { ...en, preferredLanguages: ['', 'oops***', 'zh-TW'] }),
    'zh-Hant',
  )
  assert.equal(suggestedTarget('zh-TW', zh), 'en')
  assert.equal(suggestedTarget('es-MX', zh), 'zh')
  assert.equal(suggestedTarget('es-MX', { ...zh, target: 'fr-FR' }), 'fr')
  assert.equal(suggestedTarget('es-MX', { ...zh, target: 'zh_TW' }), 'zh-Hant')
  assert.equal(suggestedTarget('fr', { ...zh, target: 'bad#tag' }), 'und')
})

test('offline terms return an identified result without a model or network', async () => {
  const source = await runLanguage('translate', '  Hello! ', { locale: 'zh-CN' })
  assert.equal(source.provider, 'dictionary')
  assert.equal(source.text, '你好')
  assert.equal(source.source, 'en')
  assert.equal(source.target, 'zh')
  assert.match(source.note ?? '', /术语表/)
  const target = await runLanguage('translate', '机器学习', { locale: 'zh-CN' })
  assert.equal(target.text, 'machine learning')
  const definition = await runLanguage('define', 'Application Programming Interface', {
    locale: 'en',
  })
  assert.equal(definition.status, 'ok')
  assert.match(definition.text, /API/)
  assert.match(definition.text, /software/)
  assert.equal((await runLanguage('define', 'qzqxyz', { locale: 'en' })).status, 'unsupported')
  assert.equal(
    (await runLanguage('explain', 'attention residue', { locale: 'zh-CN' })).provider,
    'dictionary',
  )
})

test('reject empty text, oversized input and invalid or identical languages', async () => {
  for (const text of ['', '\t  ', 'a'.repeat(20001), '12:45']) {
    assert.equal((await runLanguage('translate', text, { locale: 'en' })).status, 'unsupported')
  }
  assert.equal(
    (await runLanguage('translate', 'hello', { locale: 'en', source: 'en', target: 'en-US' }))
      .status,
    'unsupported',
  )
  assert.equal(
    (await runLanguage('translate', 'hello', { locale: 'en', source: '%20' })).status,
    'unsupported',
  )
  assert.equal(
    (await runLanguage('translate', 'hello', { locale: 'en', signal: AbortSignal.abort() })).status,
    'aborted',
  )
})

test('offline extractive summary is ordered, nonrepeating and explicitly attributed', async () => {
  const text =
    'Preface. Reading on paper helps maintain focus. Sustained focus helps retain new words. Reading on paper helps maintain focus. We plan to study retention next year. New words are easier to retain in context.'
  const summary = extractSummary(text)
  const lines = summary.split('\n')
  assert.ok(lines.length > 0 && lines.length <= 3)
  assert.equal(new Set(lines).size, lines.length)
  for (const line of lines) assert.ok(line.length > 0 && text.includes(line))
  assert.equal(extractSummary('A single claim without supporting context.'), '')
  assert.equal(extractSummary(''), '')
  const chinese = '月亮绕着地球转动。地球绕着太阳公转。月亮反射太阳的光。'
  const result = await runLanguage('summarize', chinese, { locale: 'zh-CN' })
  assert.equal(result.provider, 'extractive')
  assert.equal(result.status, 'ok')
  assert.ok(result.text.length && chinese.includes(result.text))
  assert.match(result.note ?? '', /原句/u)
  const definition = await runLanguage('explain', '举个例子。延迟是指操作与反馈之间的时间。', {
    locale: 'zh-CN',
  })
  assert.equal(definition.provider, 'extractive')
  assert.equal(definition.text, '延迟是指操作与反馈之间的时间。')
  assert.equal(
    (await runLanguage('explain', '不含定义的短语', { locale: 'zh-CN' })).status,
    'unsupported',
  )
})

test('dictionary URLs only accept one short word with fixed origin and path', () => {
  for (const bad of [
    '',
    '..',
    '?x=y',
    'a/../b',
    'hello/world',
    'user@example.com',
    '127.0.0.1',
    'full sentence',
    'a--b',
    '中文',
    'x'.repeat(65),
    'test\nword',
    '%2fadmin',
    'ab\u202Ecd',
  ]) {
    assert.equal(dictionaryUrl(bad), null, bad)
  }
  assert.equal(
    dictionaryUrl('  Attention '),
    'https://api.dictionaryapi.dev/api/v2/entries/en/attention',
  )
  assert.equal(dictionaryUrl('Café'), 'https://api.dictionaryapi.dev/api/v2/entries/en/caf%C3%A9')
  assert.equal(
    dictionaryUrl('co-operate'),
    'https://api.dictionaryapi.dev/api/v2/entries/en/co-operate',
  )
  assert.ok(dictionaryUrl('don’t')?.endsWith("don't"))
})

test('parse only text and known attribution, exclude untrusted media and URLs', () => {
  const entry = {
    word: 'example',
    phonetics: [{ text: '/local-test/', audio: 'https://other.invalid/remote.mp3' }],
    meanings: [
      {
        partOfSpeech: 'noun',
        definitions: [{ definition: 'A short, original illustration for a unit test.' }],
      },
    ],
    sourceUrls: ['https://en.wiktionary.org/wiki/example'],
    license: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0' },
  }
  const parsed = parseDictionary([entry], 'Example')
  assert.equal(parsed?.text, 'noun · A short, original illustration for a unit test.')
  assert.equal(parsed?.sourceUrl, entry.sourceUrls[0])
  assert.equal(parsed?.license, 'CC BY-SA 3.0')
  assert.equal(parsed?.licenseUrl, entry.license.url + '/')
  assert.equal(parsed?.phonetic, '/local-test/')
  assert.doesNotMatch(JSON.stringify(parsed), /remote\.mp3/)
  assert.equal(parseDictionary([entry], 'other'), null)
  for (const malformed of [
    null,
    {},
    [],
    [null],
    [{ ...entry, meanings: [null] }],
    [{ ...entry, license: { ...entry.license, url: 'javascript:alert(1)' } }],
    [{ ...entry, license: null }],
    [{ ...entry, word: 'ex\u202Eample' }],
  ]) {
    assert.equal(parseDictionary(malformed, 'example'), null)
  }
  for (const source of [
    'https://en.wiktionary.org.evil.invalid/wiki/example',
    'https://en.wiktionary.org/wiki/example#fake',
    'javascript:alert(1)',
    'https://en.wiktionary.org/wiki/%XX',
    'https://en.wiktionary.org/wiki/%2Fexample',
    'https://en.wiktionary.org/wiki/unrelated',
  ]) {
    assert.equal(parseDictionary([{ ...entry, sourceUrls: [source] }], 'example'), null)
  }
})

test('offline glossary follows the English UI secondary language and respects source overrides', async () => {
  const en = { locale: 'en', preferredLanguages: ['en-US', 'en'] } as const
  const spanish = await runLanguage('translate', 'open source', en)
  assert.equal(spanish.text, 'código abierto')
  assert.equal(spanish.target, 'es')
  const english = await runLanguage('translate', '¡Hola!', en)
  assert.equal(english.text, 'hello')
  assert.equal(english.source, 'es')
  const englishDefinition = await runLanguage('define', 'API', en)
  assert.match(englishDefinition.text, /application programming interface/)
  assert.doesNotMatch(englishDefinition.text, /\p{Script=Han}/u)
  const wrongSource = await runLanguage('translate', 'hello', { ...en, source: 'zh', target: 'en' })
  assert.equal(wrongSource.status, 'unsupported')
  assert.equal(wrongSource.text, '')
})

test('isolated foreign letters do not change the dominant script of a passage', () => {
  assert.equal(detectLanguage('A formula with α and a very long explanation in English.'), 'en')
  assert.equal(detectLanguage('The word Straße is a common example of German spelling.'), 'en')
  assert.equal(detectLanguage('臺灣的圖書館提供閱讀空間。'), 'zh-Hant')
  assert.equal(detectLanguage('図書館'), 'ja')
})

test('on-device explanation can identify exact terms in context without a generative model', async () => {
  const result = await runLanguage('explain', 'const reply = JSON.parse(cache.get(key));', {
    locale: 'en',
  })
  assert.equal(result.provider, 'dictionary')
  assert.match(result.text, /JavaScript Object Notation/)
  assert.match(result.text, /nearby copy/)
  assert.match(result.note ?? '', /glossary/)
  const chinese = await runLanguage('explain', '自动整理元数据、时间戳和数据集。', {
    locale: 'zh-CN',
  })
  assert.equal(chinese.provider, 'dictionary')
  assert.match(chinese.text, /元数据/)
  assert.match(chinese.text, /时间戳/)
  assert.doesNotMatch(chinese.text, /数据集/)
  for (const phrase of [
    'capitalize',
    'recached',
    'extensionless',
    'arbitrarily',
    'rapidly',
    'privacy123',
  ]) {
    const unmatched = await runLanguage('explain', phrase, { locale: 'en' })
    assert.equal(unmatched.status, 'unsupported', phrase)
  }
})
