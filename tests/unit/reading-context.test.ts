import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyConversion, convert, getCurrencyPair } from '../../src/convert/index.ts'
import { looksPrivate, rank } from '../../src/core/rank.ts'
import { defaultSettings, parseSettings } from '../../src/core/settings.ts'
import { formatClip } from '../../src/core/text.ts'
import {
  detectLanguage,
  dictionaryUrl,
  parseDictionary,
  runLanguage,
} from '../../src/language/index.ts'
import { glossaryEntry } from '../../src/language/glossary.ts'
import { primary, queryURL, selectedLink, translateURL } from '../../src/search/urls.ts'

const english = (text: string) => rank(text, defaultSettings, 'en')

test('decimal points, abbreviations and short lines keep Search visible', () => {
  for (const selection of [
    'We walked 12.5 miles before the water came into view.',
    'Prices rose 3.5% last year and recovered in the second quarter.',
    'Check out Node.js for guidance on asynchronous user interfaces.',
    'Visit www.example.com to download the most recent version of the documentation.',
    'The U.S. economy is growing faster than expected.',
    'The article was printed on one line\nbut the designer put these words on the next line.',
    'Today.\n\nTomorrow.',
  ]) {
    const cue = english(selection)
    assert.equal(cue.kind, 'phrase', selection)
    assert.ok(cue.first.includes('search'), selection)
    assert.notEqual(cue.first[0], 'summarize', selection)
  }
  for (const text of [
    'Caffeine helps you stay awake. Coffee is a reliable source of caffeine.',
    'Diese Strecke ist 12,5 Kilometer lang. Wir laufen jeden Sonntag dort.',
    'La rive est maintenant visible. Nous marchons tranquillement vers le lac.',
    'The other bank of the river is visible\n\nWe walk along the path every weekend',
    'هل زرت المكتبة هذا الأسبوع؟ توفر المكتبة مجموعة كبيرة من الكتب الجديدة.',
    'हम सुबह पुस्तकालय गए। वहाँ हमें शहर के इतिहास के बारे में एक पुरानी किताब मिली।',
    '把光标放在词语的开头，按住鼠标左键向右拖动。松开鼠标后，你就能看到翻译、搜索和复制等操作，还可以把喜欢的句子暂存下来供以后阅读。',
  ]) {
    assert.equal(english(text).kind, 'passage', text)
    assert.ok(english(text).first.includes('summarize'), text)
  }
  assert.equal(english('Read this passage. '.repeat(1000)).first[0], 'summarize')
  const boundary = 'We walked along the path. The water was exceptionally clear'
  assert.equal(english(boundary).kind, 'phrase')
  assert.equal(english(boundary + '.').kind, 'passage')
})

test('common optional plurals in prose retain Search unless marked as code', () => {
  for (const noun of ['file(s)', 'user(s)', 'item(s)', 'account(s)', 'question(s)']) {
    assert.equal(english(noun).kind, 'phrase', noun)
    assert.equal(rank(noun, defaultSettings, 'en', true).kind, 'code', noun)
  }
  for (const code of ['parse(s)', 'f(x)', 'users.map(s)']) {
    assert.equal(english(code).kind, 'code', code)
  }
})

test('quoted glossary entries work offline while original search and copy remain literal', async () => {
  for (const selection of [
    'attention residue,',
    '“attention residue”',
    '«attention residue»;',
    '“attention residue.”',
    'attention residue，',
    '‘attention residue’',
  ]) {
    assert.equal(english(selection).first[0], 'define', selection)
    const result = await runLanguage('translate', selection, { locale: 'zh-CN' })
    assert.equal(result.text, '注意力残留')
    assert.equal(result.provider, 'dictionary')
    assert.equal(new URL(queryURL('Google', selection, 'en')!).searchParams.get('q'), selection)
    assert.equal(formatClip({ text: selection, title: '', url: '' }, 'plain'), selection)
  }
  assert.equal(
    (await runLanguage('translate', '「机器学习」，', { locale: 'en', target: 'en' })).text,
    'machine learning',
  )
  assert.equal(glossaryEntry('«¡Hola!»')?.language, 'es')
  for (const text of [
    'attention residue, today',
    '“attention residue',
    '“attention residue’',
    'attention,residue',
    'my attention residue',
  ]) {
    assert.equal(glossaryEntry(text), undefined, text)
  }
})

test('dictionary eligibility follows whole lexical tokens, while provider responses stay strict', () => {
  for (const [text, key] of [
    ['state-of-the-art', 'state-of-the-art'],
    ['mother-in-law', 'mother-in-law'],
    ['“well‑being”,', 'well-being'],
    ['‘reader’s’', "reader's"],
    ['reader,', 'reader'],
  ]) {
    assert.equal(english(text).first[0], 'define', text)
    assert.ok(dictionaryUrl(text)?.endsWith('/' + key), text)
  }
  for (const text of [
    '“two words”',
    '“word”suffix',
    'x--y',
    'co—operate',
    'not/a/word',
    'word\u202E',
    '“word?” trailing',
  ])
    assert.equal(dictionaryUrl(text), null, text)
  const entry = {
    word: 'reader',
    meanings: [{ definitions: [{ definition: 'A person who reads.' }] }],
    sourceUrls: ['https://en.wiktionary.org/wiki/reader'],
    license: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  }
  assert.equal(parseDictionary([entry], '“reader”,')?.word, 'reader')
  assert.equal(parseDictionary([{ ...entry, word: 'reader,' }], 'reader'), null)
  assert.equal(
    parseDictionary([{ ...entry, sourceUrls: [entry.sourceUrls[0] + '%2C'] }], 'reader'),
    null,
  )
})

test('isolated English homographs retain lookup without overruling language context', () => {
  for (const text of ['tag', 'comment', 'come', 'kitchen', 'met', 'per', 'van', 'die', 'den']) {
    assert.ok(english(text).first.includes('define'), text)
  }
  for (const [text, language] of [
    ['Guten Tag', 'de'],
    ['Die Welt ist schön', 'de'],
    ['Comment allez-vous ?', 'fr'],
    ['Come stai?', 'it'],
    ['het huis van de buren', 'nl'],
    ['München', 'de'],
    ['Bonjour', 'fr'],
    ['Obrigado', 'pt'],
    ['gracias', 'es'],
    ['آیا این متن فارسی است؟', 'fa'],
    ['این یک کتاب است.', 'fa'],
    ['میں یہاں اردو کی کتابیں پڑھنے آیا ہوں۔', 'ur'],
    ['یہ ایک کتاب ہے۔', 'ur'],
    ['هذه جملة باللغة العربية.', 'ar'],
    ['السلام عليكم', 'ar'],
  ])
    assert.equal(detectLanguage(text), language, text)
  assert.ok(!english('Bonjour').first.includes('define'))
})

test('equivalent compact notation has the same action order, including full-width punctuation', () => {
  for (const [raw, plain] of [
    ['２Ｄ', '2D'],
    ['3D.', '3D'],
    ['3D，', '3D'],
    ['＃１２３４', '#1234'],
    ['２４／７', '24/7'],
  ]) {
    assert.deepEqual(english(raw).first, english(plain).first, raw)
    assert.notEqual(english(raw).first[0], 'convert')
  }
  assert.equal(english('24 / 7').first[0], 'convert')
  assert.equal(rank('＃１２３４', defaultSettings, 'en', true).first[0], 'convert')
  const settings = parseSettings({ pinned: ['save'], hidden: ['copy'], actionCount: 3 })
  assert.deepEqual(rank('２Ｄ', settings, 'en').first, ['save', 'search'])
})

test('sensitive numeric runs include typographic separators without capturing surrounding text or timestamps', () => {
  for (const text of [
    '0000\u00a00000\u00a00000\u00a00000',
    '0000\u202f0000\u202f0000\u202f0000',
    '００００ ００００ ００００ ００００',
    '００００－００００－００００－００００',
    '0000-0000-0000-0000-',
    '0000‑0000‑0000‑0000',
    '٠٠٠٠ ٠٠٠٠ ٠٠٠٠ ٠٠٠٠',
  ])
    assert.ok(looksPrivate(text), text)
  for (const text of [
    '1700000000000',
    '１７０００００００００００',
    '100\u202f000 €',
    '0000 0000 0000',
    '2025-02-15',
    'Year 0000 0000 0000 0000',
    '0000 0000 0000 0000 kg',
    'a'.repeat(20000),
  ])
    assert.equal(looksPrivate(text), false, text.slice(0, 60))
})

test('citation recognition tolerates copied typography without rewriting literal links or DOI syntax', () => {
  const rfc = 'https://www.rfc-editor.org/rfc/rfc9110.html'
  for (const value of [
    'RFC  9110',
    'RFC‑9110',
    'RFC–9110',
    'ＲＦＣ ９１１０',
    'RFC： ９１１０',
    '[RFC 9110].',
  ])
    assert.equal(primary(value), rfc, value)
  assert.equal(primary('PMID：１２３４５６７８'), 'https://pubmed.ncbi.nlm.nih.gov/12345678/')
  assert.equal(primary('10.1000/xyz123).'), 'https://doi.org/10.1000/xyz123')
  assert.equal(primary('doi:10.5555/test(2003)).'), 'https://doi.org/10.5555/test(2003)')
  assert.equal(primary('doi:10.5555/test(2003).'), 'https://doi.org/10.5555/test(2003)')
  assert.equal(primary('<10.5555/test.>'), 'https://doi.org/10.5555/test.')
  assert.equal(primary('https://doi.org/10.5555/literal)'), 'https://doi.org/10.5555/literal)')
  for (const text of [
    'See RFC 9110',
    'RFC 9 110',
    'RFC ０',
    'PMID：０',
    'PMID：123abc',
    'arXiv:1706.0376',
    '10.1000/)',
  ])
    assert.equal(primary(text), null, text)
  for (const text of [
    '(https://example.org/foo).',
    '<https://example.org/foo>.',
    '“https://example.org/foo”,',
  ])
    assert.equal(selectedLink(text), 'https://example.org/foo')
  assert.equal(selectedLink('https://example.org/foo.'), 'https://example.org/foo.')
  assert.equal(selectedLink('https://example.org/foo。！？'), 'https://example.org/foo')
  assert.equal(selectedLink('。'.repeat(4099) + 'x'), null)
  assert.equal(
    selectedLink('(https://example.org/Term_(book)).'),
    'https://example.org/Term_(book)',
  )
  assert.equal(selectedLink('(javascript:alert(1)).'), null)
})

test('translation links respect selected languages and keep the original input as one parameter', () => {
  const input = 'Hello? &sl=other'
  for (const [source, target, sl, tl] of [
    ['en', 'zh', 'en', 'zh-CN'],
    ['fa', 'zh', 'fa', 'zh-CN'],
    ['zh', 'en', 'zh-CN', 'en'],
    ['zh-Hant', 'en', 'zh-TW', 'en'],
    ['en-US', 'zh-Hant', 'en-US', 'zh-TW'],
    ['fil', 'en', 'fil', 'en'],
    ['auto', 'en', 'auto', 'en'],
    ['en&x=1', 'en', 'auto', 'en'],
    ['xyz-too-long', 'en', 'auto', 'en'],
    ['', 'en', 'auto', 'en'],
  ]) {
    const u = new URL(translateURL(input, target, source)!)
    assert.deepEqual(u.searchParams.getAll('sl'), [sl])
    assert.equal(u.searchParams.get('tl'), tl)
    assert.equal(u.searchParams.get('text'), input)
  }
  assert.equal(new URL(translateURL(input, 'en')!).searchParams.get('sl'), 'auto')
  assert.equal(new URL(translateURL(input, 'en', 'und')!).searchParams.get('sl'), 'auto')
  assert.equal(translateURL(input, 'not-valid!', 'en'), null)
})

test('only well-grouped nonbreaking thousands are folded in prices and measurements', () => {
  for (const [text, plain] of [
    ['1\u202f234,56 €', '1234,56 €'],
    ['€1\u00a0234,56', '€1234,56'],
    ['2\u202f500 kg', '2500 kg'],
    ['２\u202f５００ kg', '2500 kg'],
    ['1\u2009234\u2009567.89 USD', '1234567.89 USD'],
  ]) {
    assert.deepEqual(convert(text, { locale: 'en' }), convert(plain, { locale: 'en' }))
    assert.ok(classifyConversion(text), text)
    assert.deepEqual(getCurrencyPair(text), getCurrencyPair(plain))
  }
  for (const text of [
    '12\u202f34 kg',
    '1234\u202f567 €',
    '12,3\u202f456 kg',
    '1\u202f234\u202f56 €',
    '1\u202f234\u202f567\u202f890',
    '1\u202f234 + 2',
    '1 2 3 kg',
    '2 500 kg',
    '1\n234 €',
  ])
    assert.equal(classifyConversion(text), null, text)
})
