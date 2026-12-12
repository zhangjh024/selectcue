import assert from 'node:assert/strict'
import { setImmediate as flush } from 'node:timers/promises'
import { test, type TestContext } from 'node:test'
import { runLanguage, SPEECH_LIMIT, stopSpeaking } from '../../src/language/index.ts'

type Voice = { lang: string; localService: boolean; default?: boolean }
class Utterance {
  text: string
  lang = ''
  voice: Voice | null = null
  onstart: (() => void) | null = null
  onerror: (() => void) | null = null
  onend: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}
class Synth extends EventTarget {
  speaking = false
  pending = false
  paused = false
  cancels = 0
  calls = 0
  voices: Voice[] = [
    { lang: 'en-US', localService: false, default: true },
    { lang: 'en-GB', localService: true },
    { lang: 'zh-CN', localService: true },
    { lang: 'zh-TW', localService: true },
  ]
  current: Utterance | null = null
  getVoices() {
    return this.voices
  }
  speak(utterance: Utterance) {
    this.calls++
    this.current = utterance
    this.speaking = true
    utterance.onstart?.()
  }
  finish() {
    this.speaking = false
    this.current?.onend?.()
  }
  cancel() {
    this.cancels++
    this.finish()
  }
}

function browser(t: TestContext) {
  const synth = new Synth()
  for (const [key, value] of Object.entries({
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: synth,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      synth.finish()
      if (original) Object.defineProperty(globalThis, key, original)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return synth
}

test('speech chooses a compatible local voice even when a remote voice is the default', async (t) => {
  const synth = browser(t)
  const result = await runLanguage('speak', '<hello>', { locale: 'en', source: 'en' })
  assert.equal(result.status, 'ok')
  assert.equal(synth.current?.voice?.localService, true)
  assert.equal(synth.current?.lang, 'en-GB')
  assert.doesNotMatch(synth.current?.text ?? '', /</u)
  assert.equal(stopSpeaking(), true)
  assert.equal(synth.cancels, 1)
  assert.equal(stopSpeaking(), false)
})

test('never enqueue or cancel if a site is speaking, paused or waiting', async (t) => {
  const synth = browser(t)
  for (const state of ['paused', 'pending', 'speaking'] as const) {
    synth[state] = true
    const result = await runLanguage('speak', 'hello', { locale: 'en' })
    assert.equal(result.status, 'busy')
    assert.equal(stopSpeaking(), false)
    synth[state] = false
  }
  assert.equal(synth.cancels, 0)
  assert.equal(synth.calls, 0)
})

test('a queued web page utterance prevents global cancellation after start', async (t) => {
  const synth = browser(t)
  const controller = new AbortController()
  await runLanguage('speak', '測試', { locale: 'zh-CN', signal: controller.signal })
  assert.equal(synth.current?.voice?.lang, 'zh-TW')
  synth.pending = true
  assert.equal(stopSpeaking(), false)
  controller.abort()
  assert.equal(synth.cancels, 0)
  synth.finish()
  assert.equal(stopSpeaking(), false)
})

test('the owner can stop speech and releasing an old signal cannot cancel a later utterance', async (t) => {
  const synth = browser(t)
  const controller = new AbortController()
  await runLanguage('speak', 'hi', { locale: 'en', signal: controller.signal })
  synth.finish()
  const current = new AbortController()
  await runLanguage('speak', '好', { locale: 'zh-CN', signal: current.signal })
  assert.equal(synth.current?.voice?.lang, 'zh-CN')
  controller.abort()
  assert.equal(synth.cancels, 0)
  current.abort()
  assert.equal(synth.cancels, 1)
})

test('waits for voiceschanged without falling through to an online voice', async (t) => {
  const synth = browser(t)
  synth.voices = [{ lang: 'en-US', localService: false }]
  const task = runLanguage('speak', 'hello', { locale: 'en' })
  await flush()
  assert.equal(synth.calls, 0)
  synth.voices.push({ lang: 'en-US', localService: true })
  synth.dispatchEvent(new Event('voiceschanged'))
  assert.equal((await task).status, 'ok')
  assert.equal(synth.current?.voice?.localService, true)
  synth.finish()
  assert.equal(stopSpeaking(), false)
})

test('aborting a late voice lookup releases the owner and leaves the page alone', async (t) => {
  const synth = browser(t)
  synth.voices = []
  const task = runLanguage('speak', 'hello', { locale: 'en' })
  await flush()
  assert.equal(stopSpeaking(), true)
  assert.equal((await task).status, 'aborted')
  synth.voices.push({ lang: 'en-GB', localService: true })
  synth.dispatchEvent(new Event('voiceschanged'))
  assert.equal(synth.calls, 0)
  assert.equal(synth.cancels, 0)
  assert.equal(stopSpeaking(), false)
})

test('does not play oversized passages or pretend a failed voice started', async (t) => {
  const synth = browser(t)
  assert.equal(
    (await runLanguage('speak', 'a'.repeat(SPEECH_LIMIT + 1), { locale: 'en' })).status,
    'unsupported',
  )
  assert.equal(synth.calls, 0)
  synth.speak = (utterance) => {
    utterance.onerror?.()
  }
  assert.equal((await runLanguage('speak', 'hello', { locale: 'en' })).status, 'error')
  assert.equal(stopSpeaking(), false)
})

test('a requested regional voice outranks the default language variant and never uses an online alternative', async (t) => {
  const synth = browser(t)
  synth.voices = [
    { lang: 'en-US', localService: true, default: true },
    { lang: 'en-AU', localService: false },
    { lang: 'en-AU', localService: true },
  ]
  await runLanguage('speak', 'Hello', { locale: 'en', source: 'en-AU' })
  assert.equal(synth.current?.voice?.localService, true)
  assert.equal(synth.current?.voice?.lang, 'en-AU')
  synth.finish()
})
