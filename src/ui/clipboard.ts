/** Never ask for clipboard read access, or report a write that did not succeed. */
export async function writeText(text: string) {
  if (!text) return false
  try {
    // Respect a page that explicitly disables the Clipboard API. Avoid a
    // permissions-policy violation and offer the manual path immediately.
    const policy = (
      document as Document & {
        featurePolicy?: { allowsFeature(name: string): boolean }
      }
    ).featurePolicy
    if (policy && !policy.allowsFeature('clipboard-write')) return false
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
