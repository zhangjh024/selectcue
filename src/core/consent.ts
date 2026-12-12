// Independent of preferences so resetting the toolbar cannot grant permission.
const revision = 1
export function approved(value: unknown) {
  return value === revision
}
export async function hasConsent() {
  return approved((await chrome.storage.local.get('approval')).approval)
}
export async function consent(grant: boolean) {
  if (grant) await chrome.storage.local.set({ approval: revision })
  else await chrome.storage.local.remove('approval')
}
export async function openWelcome() {
  return chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })
}
export const project = 'https://github.com/zhangjh024/selectcue'
export const practice = project + '#try-it'
export function isPractice(url: string | undefined) {
  return url === chrome.runtime.getURL('welcome.html')
}
export const privacyURL = project + '/blob/main/PRIVACY.md'
