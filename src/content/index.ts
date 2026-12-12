import { approved, isPractice } from '../core/consent.ts'
import { init } from './selection.ts'
import { request } from '../core/bridge.ts'

// While inactive, no selection gestures, page text or titles are read. Chrome supplies
// sender metadata to the worker, which answers this probe without inspecting it.
function bootstrap() {
  if (document.contentType !== 'text/html' || chrome.extension.inIncognitoContext) return
  let stop: (() => void) | undefined
  let revision = 0
  function switchState(active: boolean) {
    if (active) stop ??= init()
    else {
      stop?.()
      stop = undefined
    }
  }
  async function check() {
    const token = ++revision
    const active = await request('approved', null).catch(() => false)
    if (token === revision) switchState(active)
  }
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== chrome.runtime.id || message?.cue !== 'approval') return
    revision++
    switchState(message.active === true)
  })
  // A bundled extension page receives storage events directly. The page is
  // outside chrome.tabs.sendMessage's content script recipients.
  if (location.protocol === 'chrome-extension:' && isPractice(location.href)) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return
      if (changes.approval) {
        revision++
        switchState(approved(changes.approval.newValue))
      }
    })
  }
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && chrome.runtime?.id) void check()
  })
  void check()
}
bootstrap()
