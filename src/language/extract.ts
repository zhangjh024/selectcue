// All excerpts consist of sentences users can find verbatim in their selection.
// Bound the work irrespective of the page size.
const stop = new Set(
  (
    'a an the as at with where when and or of in by on over from to for is are was were be this that it we our their has have will can not its they but ' +
    'le la les du des et un une en de qui il à pour sur der die das und ein eine ist zu im den es que por el los las con y ' +
    '和 或 而 在 中 从 个 我们 的 了 也 有 是 为 以 与 把 这 这个 他们 可以 它 一个 通过 对 及 来 这些 当 會 於 的话 する いる です ます から には は が の を に と で'
  ).split(' '),
)

function sentences(text: string) {
  const input = text.slice(0, 20000).trim()
  if (!input) return []
  const output: string[] = []
  for (const { segment } of new Intl.Segmenter('und', { granularity: 'sentence' }).segment(input)) {
    const s = segment.trim()
    if (s && /[\p{Letter}\p{Number}]/u.test(s)) output.push(s)
    if (output.length >= 240) break
  }
  return output
}

function terms(sentence: string, segmenter: Intl.Segmenter) {
  const words = new Set<string>()
  for (const { segment, isWordLike } of segmenter.segment(sentence)) {
    if (!isWordLike) continue
    const word = segment.toLowerCase()
    if (word.length <= 48 && !stop.has(word)) words.add(word)
  }
  return words
}

/** Rank informative recurring terms, then restore reading order and skip duplicates. */
export function extractSummary(text: string): string {
  const pieces = sentences(text)
  if (pieces.length < 2) return ''
  const segmenter = new Intl.Segmenter('und', { granularity: 'word' })
  const count = new Map<string, number>()
  const rows = pieces.map((sentence, i) => {
    const words = terms(sentence, segmenter)
    for (const word of words) count.set(word, 1 + (count.get(word) ?? 0))
    return { sentence, i, words, score: 0 }
  })

  for (const row of rows) {
    let score = 0
    for (const word of row.words) score += Math.log(count.get(word) ?? 1)
    // Normalization gives concise sentences a chance against long ones.
    const size = row.words.size
    row.score = (score + Math.min(5, size) * 0.25) / Math.sqrt(size || 1)
    if (row.i === 0 && size >= 3) row.score += 0.35
  }
  const keep: typeof rows = []
  const limit = Math.min(3, Math.ceil(pieces.length / 4))
  let length = 0
  for (const row of rows.toSorted((a, b) => b.score - a.score)) {
    if (!row.words.size || length + row.sentence.length > 720) continue
    const overlaps = keep.some((picked) => {
      let shared = 0
      for (const word of row.words) if (picked.words.has(word)) shared++
      return shared / Math.max(row.words.size, picked.words.size) >= 0.8
    })
    if (overlaps) continue
    keep.push(row)
    length += row.sentence.length
    if (keep.length >= limit) break
  }
  return keep
    .toSorted((a, b) => a.i - b.i)
    .map((s) => s.sentence)
    .join('\n')
}

/** Definition-like wording quoted from the selection, never generated as fact. */
export function extractDefinition(text: string): string {
  return (
    sentences(text).find(
      (s) =>
        s.length <= 380 &&
        s.length >= 8 &&
        /\b(?:is (?:an?|the) |means |refers to |is defined as |stands for |is short for |describes |est un[e]? |signifie |bezeichnet |bedeutet |significa )|(?:指的是|指[一在的]|是指|是一[项种个类]|定义为|定義為|意为|意指|也称为|又称|とは、?)/iu.test(
          s,
        ),
    ) ?? ''
  )
}
