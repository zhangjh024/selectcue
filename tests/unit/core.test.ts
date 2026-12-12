import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeHost,
  defaultSettings,
  isEnabled,
  parseSettings,
  language,
  matchesSite,
} from '../../src/core/settings.ts'
import {
  cleanText,
  formatClip,
  sourceURL,
  sourceTitle,
  webURL,
  combine,
} from '../../src/core/text.ts'
import { primary, selectedLink, queryURL, translateURL } from '../../src/search/urls.ts'

test('site names are canonical and match at DNS boundaries only', () => {
  assert.equal(normalizeHost('*.Example.COM.'), 'example.com')
  assert.equal(normalizeHost('http://example.org:8383/post?id=2'), 'example.org')
  assert.equal(normalizeHost('例子.测试'), 'xn--fsqu00a.xn--0zwm56d')
  assert.equal(normalizeHost('bad@host.test'), null)
  assert.equal(normalizeHost('chrome://settings'), null)
  assert.equal(normalizeHost('*'), null)
  assert.equal(matchesSite('evilexample.com', ['example.com']), false)
  assert.equal(matchesSite('a.example.com', ['example.com']), true)
  const s = parseSettings({
    include: ['site.test'],
    exclude: ['private.site.test'],
    siteMode: 'include',
  })
  assert.equal(isEnabled(s, 'other.test'), false)
  assert.equal(isEnabled(s, 'public.site.test'), true)
  assert.equal(isEnabled(s, 'private.site.test'), false)
  assert.equal(isEnabled({ ...s, enabled: false }, 'site.test'), false)
})
test('settings recover from unexpected persisted types', () => {
  assert.deepEqual(parseSettings(null), defaultSettings)
  const s = parseSettings({
    theme: 'banana',
    actionCount: 24,
    engine: 'valueOf',
    hidden: ['search', 'open', false],
    pinned: ['search', 'search', 'open', 'save', 'copy'],
    timeZone: 'Unknown',
  })
  assert.equal(s.theme, 'auto')
  assert.equal(s.engine, 'Google')
  assert.equal(s.timeZone, '')
  assert.equal(s.actionCount, 5)
  assert.deepEqual(s.pinned, ['search', 'save'])
  assert.deepEqual(s.hidden, ['open'])
  assert.equal(language(s, 'zh-TW'), 'zh-CN')
  assert.equal(language(s, 'fr-CA'), 'en')
})
test('sources remove credentials, tracking and unsafe fragments', () => {
  assert.equal(
    sourceURL('https://site.test/a?utm_source=x&token=y&id=42#section'),
    'https://site.test/a?id=42#section',
  )
  assert.equal(sourceURL('https://site.test/a#access_token=xxx'), 'https://site.test/a')
  assert.equal(
    sourceURL('https://www.youtube.com/watch?v=abc-123&t=22'),
    'https://www.youtube.com/watch?v=abc-123',
  )
  for (const v of [
    'https://foo:pass@site.com',
    'javascript:alert(1)',
    'file:///tmp/x',
    'https://foo.com\n',
    'data:text/html,x',
    'https://a\\b',
  ])
    assert.equal(webURL(v), null)
  assert.equal(sourceTitle(' title\n\t title\u202e'), 'title title')
})
test('long tracking strings do not remove the page or leak partial parameter values', () => {
  const path = 'https://example.org/article'
  const tail = 'x'.repeat(7000)
  assert.equal(sourceURL(path + '?id=42&utm_source=' + tail), path + '?id=42')
  assert.equal(sourceURL(path + '?id=' + tail), path)
  assert.equal(sourceURL(path + '?page=9#' + tail), path + '?page=9')
  assert.equal(sourceURL(path + '?' + tail + '&id=42'), path)
  assert.equal(sourceURL(path + '#章节_1'), path + '#' + encodeURIComponent('章节_1'))
  assert.equal(sourceURL(path + '#foo%3Dprivate'), path)
  assert.equal(sourceURL(path + '#%zz'), path)
  assert.equal(sourceURL(path + '#%E2%80%AE'), path)
  assert.equal(sourceURL('https://a:b@example.org/path?' + tail), '')
  assert.equal(sourceURL(path + '/' + tail + '?q=abc'), '')
  assert.equal(sourceURL(path + '/' + '界'.repeat(1024)), '')
  assert.equal(webURL(path + '?id=' + tail), null)
  assert.equal(selectedLink(path + '?id=' + tail), null)
})
test('explicit plain copy preserves source text. Cleaning respects paragraphs and CJK', () => {
  const c = {
    text: 'discre-\ntion  and\u200b\u00a0care  \n\n\n你\n好👨‍💻',
    title: 'A [title]',
    url: 'https://site.test/news_(7)',
  }
  assert.equal(formatClip(c, 'plain'), c.text)
  assert.equal(cleanText(c.text), 'discretion and care\n\n你好👨‍💻')
  assert.match(
    formatClip(c, 'markdown'),
    /— \[A \\\[title\\\]\]\(https:\/\/site.test\/news_%287%29\)/,
  )
  assert.equal(
    combine([c, c], 'clean'),
    'discretion and care\n\n你好👨‍💻\n\ndiscretion and care\n\n你好👨‍💻',
  )
})
test('opener rules and search encoding preserve literal text', () => {
  assert.equal(selectedLink('www.example.com/a#b'), 'https://www.example.com/a#b')
  assert.equal(selectedLink('C:\\Program Files\\app.exe'), null)
  assert.equal(selectedLink('a/b.txt'), null)
  assert.equal(primary('RFC 9110'), 'https://www.rfc-editor.org/rfc/rfc9110.html')
  assert.equal(primary('arXiv:2501.12345'), 'https://arxiv.org/abs/2501.12345')
  assert.equal(primary('doi:10.5555/test'), 'https://doi.org/10.5555/test')
  const q = 'A & B + C# = 你好'
  assert.equal(
    new URL(queryURL('Google', q, 'en', 'example.org')!).searchParams.get('q'),
    'site:example.org ' + q,
  )
  assert.equal(queryURL('YouTube', q, 'en', 'example.org'), null)
  assert.equal(queryURL('Google', '  ', 'en'), null)
  assert.equal(new URL(translateURL(q, 'zh')!).searchParams.get('text'), q)
})
test('handle common citation punctuation without rewriting embedded URL parentheses', () => {
  assert.equal(primary('PMID 12345678'), 'https://pubmed.ncbi.nlm.nih.gov/12345678/')
  assert.equal(primary('DOI：10.5555/abc。'), 'https://doi.org/10.5555/abc')
  assert.equal(primary('arXiv:1706.03762 [cs.CL]'), 'https://arxiv.org/abs/1706.03762')
  assert.equal(primary('（RFC 9110）'), 'https://www.rfc-editor.org/rfc/rfc9110.html')
  assert.equal(
    selectedLink('(https://example.org/wiki/Term_(book))'),
    'https://example.org/wiki/Term_(book)',
  )
  assert.equal(selectedLink('https://example.org/path。'), 'https://example.org/path')
  assert.equal(selectedLink('(javascript:alert(1))'), null)
})

test('open references in prose while preserving literal URLs and wrapped DOI endings', () => {
  for (const [selection, target] of [
    ['[RFC 9110].', 'https://www.rfc-editor.org/rfc/rfc9110.html'],
    ['RFC 9110,', 'https://www.rfc-editor.org/rfc/rfc9110.html'],
    ['“PMID: 12345678”,', 'https://pubmed.ncbi.nlm.nih.gov/12345678/'],
    ['arXiv:0704.0001v2.', 'https://arxiv.org/abs/0704.0001v2'],
    ['arXiv:1412.0123', 'https://arxiv.org/abs/1412.0123'],
    ['arXiv:1501.00001', 'https://arxiv.org/abs/1501.00001'],
    ['https://arxiv.org/pdf/1706.03762v7.pdf', 'https://arxiv.org/abs/1706.03762v7'],
    ['doi:10.5555/test(2003).', 'https://doi.org/10.5555/test(2003)'],
    ['doi:10.5555/test.;', 'https://doi.org/10.5555/test.'],
    ['<10.5555/test.>', 'https://doi.org/10.5555/test.'],
    ['https://doi.org/10.5555/test.', 'https://doi.org/10.5555/test.'],
  ])
    assert.equal(primary(selection), target, selection)
  assert.equal(selectedLink('https://example.org/item.'), 'https://example.org/item.')
  for (const selection of [
    '2024.1234',
    '1706.03762',
    'arXiv:1234.0012',
    'arXiv:0703.0001',
    'arXiv:1412.12345',
    'arXiv:1501.1234',
    'arXiv:2600.12345',
    'arXiv:2613.12345',
    'arXiv:2304.00000',
    'arXiv:2201.00345v0',
    'arXiv:2201.00345v01',
    'See RFC 9110.',
    'PMID: 0',
  ])
    assert.equal(primary(selection), null, selection)
})
