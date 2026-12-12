// Match numeric literals only. A match does not establish that a claim is true.
// Prefer the original sentence to a generated figure we cannot find in the text.
function quantities(text: string) {
  return (
    text
      .normalize('NFKC')
      .replaceAll('−', '-')
      .match(/[+-]?\p{Nd}+(?:[.,:٫٬/-]\p{Nd}+)*(?:[ \t]*[%٪])?/gu)
      ?.map((x) => x.replace(/[ \t]/g, '')) ?? []
  )
}

export function checkAnswer(action: 'summarize' | 'explain', source: string, output: string) {
  const figures = quantities(output)
  if (figures.length) {
    const allowed = new Set(quantities(source))
    if (figures.some((n) => !allowed.has(n))) return 'number'
  }
  // Saving a handful of letters on a paragraph still leaves the reader
  // with almost the same amount of text to read.
  if (
    action === 'summarize' &&
    output.replace(/\s+/gu, ' ').length > source.replace(/\s+/gu, ' ').length * 0.9
  )
    return 'length'
  return null
}
