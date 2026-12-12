import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate as flush } from 'node:timers/promises'
import { modelDeadline } from '../../src/language/abort.ts'
import { runLanguage } from '../../src/language/index.ts'

const minute = 60_000

test('ordinary calls retain a 45 second limit, even if a progress event arrives', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const deadline = modelDeadline('request')
  t.mock.timers.tick(44_999)
  assert.equal(deadline.signal.aborted, false)
  deadline.progress(0.5)
  t.mock.timers.tick(1)
  assert.equal(deadline.signal.reason.name, 'TimeoutError')
  deadline.dispose()
})

test('a stalled model times out after twelve minutes without an increase', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const deadline = modelDeadline('translation')
  t.mock.timers.tick(11 * minute)
  deadline.progress(0.4)
  t.mock.timers.tick(12 * minute - 1)
  assert.equal(deadline.signal.aborted, false)
  for (const value of [0, 0.1, 0.4, 1.2, Number.NaN]) deadline.progress(value)
  t.mock.timers.tick(1)
  assert.equal(deadline.signal.reason.name, 'TimeoutError')
  deadline.dispose()
})

test('a language pack cannot exceed the one-hour ceiling', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const deadline = modelDeadline('translation')
  for (let i = 1; i < 60; i++) {
    t.mock.timers.tick(minute)
    deadline.progress(i / 60)
    assert.equal(deadline.signal.aborted, false)
  }
  t.mock.timers.tick(minute)
  assert.equal(deadline.signal.reason.name, 'TimeoutError')
  deadline.dispose()
})

test('a progressing generative model can run past an hour, with a three-hour ceiling', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const deadline = modelDeadline('generation')
  for (let i = 1; i < 18; i++) {
    t.mock.timers.tick(10 * minute)
    deadline.progress(i / 18)
    assert.equal(deadline.signal.aborted, false)
  }
  t.mock.timers.tick(10 * minute)
  assert.equal(deadline.signal.reason.name, 'TimeoutError')
  deadline.dispose()
})

test('disposal clears both timers and a late event cannot reactivate them', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const kind of ['request', 'translation', 'generation'] as const) {
    const deadline = modelDeadline(kind)
    deadline.progress(0.1)
    deadline.dispose()
    deadline.progress(0.2)
    t.mock.timers.tick(181 * minute)
    assert.equal(deadline.signal.aborted, false)
  }
})

test('confirmed model setup can take over twenty minutes, then clears all monitoring', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Translator')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Translator', original)
    else Reflect.deleteProperty(globalThis, 'Translator')
  })
  const events = new EventTarget()
  const progress = (loaded: number) =>
    events.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded, total: 100 }))
  let release!: () => void
  let signal!: AbortSignal
  let destroyed = 0
  let attempts = 0
  const seen: number[] = []
  Object.defineProperty(globalThis, 'Translator', {
    configurable: true,
    value: {
      availability: async () => 'downloadable',
      async create(settings: { monitor: (ev: EventTarget) => void; signal: AbortSignal }) {
        attempts++
        signal = settings.signal
        settings.monitor(events)
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return {
          translate: async () => '一条安静的小路。',
          destroy() {
            destroyed++
          },
        }
      },
    },
  })
  const start = (signal?: AbortSignal) =>
    runLanguage('translate', 'A quiet path.', {
      locale: 'en',
      source: 'en',
      target: 'zh',
      allowDownload: true,
      signal,
      onProgress: (value) => seen.push(value),
    })
  const task = start()
  await flush()
  for (const loaded of [20, 40, 80, 100]) {
    t.mock.timers.tick(7 * minute)
    progress(loaded)
  }
  release()
  const result = await task
  assert.equal(result.status, 'ok')
  assert.equal(result.retryDownload, undefined)
  assert.equal(destroyed, 1)
  progress(100)
  assert.deepEqual(seen, [0.2, 0.4, 0.8, 1])
  t.mock.timers.tick(61 * minute)
  assert.equal(signal.aborted, false)

  const ui = new AbortController()
  const cancelled = start(ui.signal)
  await flush()
  ui.abort()
  const closed = await cancelled
  assert.equal(closed.status, 'aborted')
  assert.equal(closed.retryDownload, undefined)
  progress(5)
  assert.equal(seen.length, 4)
  release()
  await flush()
  assert.equal(destroyed, 2)

  const stalled = start()
  await flush()
  t.mock.timers.tick(12 * minute)
  const failure = await stalled
  assert.equal(failure.status, 'error')
  assert.equal(failure.retryDownload, true)
  assert.deepEqual([failure.source, failure.target], ['en', 'zh'])
  assert.match(failure.note ?? '', /timed out/)
  assert.match(failure.note ?? '', /restart the download/)
  release()
  await flush()
  assert.equal(destroyed, 3)
  t.mock.timers.tick(61 * minute)
  await flush()
  assert.equal(attempts, 3, 'no automatic restart after a timeout')

  const retry = start()
  await flush()
  assert.equal(attempts, 4)
  release()
  const success = await retry
  assert.equal(success.text, '一条安静的小路。')
  assert.equal(success.retryDownload, undefined)
  assert.equal(destroyed, 4)
})

test('only confirmed timeouts offer a retry, including results with offline excerpts', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const name of ['Translator', 'Summarizer', 'LanguageModel']) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else Reflect.deleteProperty(globalThis, name)
    })
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: {
        availability: () => new Promise(() => {}),
        create: () => assert.fail('no session before availability resolves'),
      },
    })
  }
  const text = 'A tributary is a stream flowing into a river. The stream comes from the hills.'
  const settings = { locale: 'zh-CN', source: 'en' } as const
  const ordinary = runLanguage('translate', text, settings)
  t.mock.timers.tick(45_000)
  const first = await ordinary
  assert.equal(first.status, 'error')
  assert.match(first.note ?? '', /超时/)
  assert.equal(first.retryDownload, undefined)

  for (const action of ['summarize', 'explain'] as const) {
    const approved = runLanguage(action, text, { ...settings, allowDownload: true })
    t.mock.timers.tick(12 * minute)
    const fallback = await approved
    assert.equal(fallback.status, 'ok')
    assert.equal(fallback.retryDownload, true)
    assert.equal(fallback.provider, 'extractive')
    assert.ok(fallback.text && text.includes(fallback.text))
    assert.match(fallback.note ?? '', /原句。.*超时.*GB/)
  }
})
