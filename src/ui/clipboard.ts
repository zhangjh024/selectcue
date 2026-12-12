/** Never ask for clipboard read access, or report a write that did not succeed. */
export async function writeText(text: string) {
  if (!text) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
export function selectAll(textarea: HTMLTextAreaElement) {
  textarea.focus({ preventScroll: true })
  textarea.select()
}
