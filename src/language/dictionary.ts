export interface DictionaryEntry {
  word: string
  phonetic?: string
  /** Plain text excerpt. Display with the source and license links. */
  text: string
  sourceUrl: string
  license: string
  licenseUrl: string
}

const quotes: Record<string, string> = {
  '“': '”',
  '‘': '’',
  '"': '"',
  "'": "'",
  '«': '»',
  '‹': '›',
  '「': '」',
  '『': '』',
}

/** A lexical lookup key only. The excerpt remains literal for copy and search. */
export function lookupText(selection: string) {
  const trailing = /[.,;!?。，；！？、]+$/u
  let text = selection.trim().normalize('NFC').replace(trailing, '')
  const end = quotes[text[0]]
  if (end && text.endsWith(end)) text = text.slice(1, -1).trim().replace(trailing, '')
  return text.replace(/^[¡¿]+/u, '').replace(/[‐‑]/gu, '-')
}

function dictionaryWord(input: string) {
  if (input.length > 80) return null
  const word = input.trim().normalize('NFC').replaceAll('’', "'").toLowerCase()
  return word.length <= 64 && /^\p{Script=Latin}+(?:['-]\p{Script=Latin}+)*$/u.test(word)
    ? word
    : null
}

// Allow surrounding prose on selections only. Provider names and Wiktionary
// paths must still match a single word without any extra punctuation.
function selectedWord(input: string) {
  return input.length > 80 ? null : dictionaryWord(lookupText(input))
}

/** No network access. The background script must obtain a separate explicit user action. */
export function dictionaryUrl(input: string): string | null {
  const word = selectedWord(input)
  if (!word) return null
  return 'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word)
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function plain(value: unknown, limit: number): string {
  if (
    typeof value !== 'string' ||
    value.length > limit ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    return ''
  return value.trim()
}

function parseMeanings(meanings: unknown[]): string {
  const senses = new Set<string>()
  for (const meaning of meanings.slice(0, 6)) {
    if (!object(meaning) || !Array.isArray(meaning.definitions)) continue
    const part = plain(meaning.partOfSpeech, 32)
    for (const sense of meaning.definitions.slice(0, 2)) {
      if (!object(sense)) continue
      const definition = plain(sense.definition, 450)
      if (!definition) continue
      senses.add(part ? part + ' · ' + definition : definition)
      if (senses.size === 4) return Array.from(senses).join('\n')
    }
  }
  return Array.from(senses).join('\n')
}

/**
 * Consume only Wiktionary entries with explicit attribution. Construct the links
 * from the requested word and an allowlisted license. Ignore media and HTML.
 */
export function parseDictionary(data: unknown, word: string): DictionaryEntry | null {
  const key = selectedWord(word)
  if (!key || !Array.isArray(data)) return null
  for (const entry of data.slice(0, 5)) {
    if (
      !object(entry) ||
      !object(entry.license) ||
      !Array.isArray(entry.meanings) ||
      !Array.isArray(entry.sourceUrls)
    )
      continue
    const name = plain(entry.word, 80)
    if (dictionaryWord(name) !== key) continue
    const license = plain(entry.license.name, 16)
    if (!/^CC BY-SA [34]\.0$/.test(license)) continue
    const licenseUrl = 'https://creativecommons.org/licenses/by-sa/' + license.slice(-3) + '/'
    if (entry.license.url !== licenseUrl && entry.license.url !== licenseUrl.slice(0, -1)) continue
    const base = 'https://en.wiktionary.org/wiki/'
    const source = entry.sourceUrls.slice(0, 6).find((value: unknown) => {
      if (typeof value !== 'string' || value.length > 512 || !value.startsWith(base)) return false
      try {
        return dictionaryWord(decodeURIComponent(value.slice(base.length))) === key
      } catch {
        return false
      }
    })
    if (!source) continue
    const sourceUrl = base + encodeURIComponent(decodeURIComponent(source.slice(base.length)))
    const text = parseMeanings(entry.meanings)
    if (!text) continue
    let phonetic = plain(entry.phonetic, 128)
    if (!phonetic && Array.isArray(entry.phonetics)) {
      for (const item of entry.phonetics.slice(0, 8)) {
        phonetic = object(item) ? plain(item.text, 128) : ''
        if (phonetic) break
      }
    }
    return { word: name, phonetic: phonetic || undefined, text, sourceUrl, license, licenseUrl }
  }
  return null
}
