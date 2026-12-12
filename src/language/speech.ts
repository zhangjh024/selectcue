import { modelLanguage } from './detect.ts'
import { message, type LanguageOptions, type LanguageResult } from './types.ts'

export const SPEECH_LIMIT = 1000

let owner: { stop: () => boolean } | null = null

/**
 * cancel() also clears the page's queue. Never use it for another owner or
 * while the page has queued more speech. Return false when stopping is unsafe.
 */
export function stopSpeaking(): boolean {
  return owner?.stop() ?? false
}

function localVoice(voices: SpeechSynthesisVoice[], source: string, options: LanguageOptions) {
  const local = voices.filter(
    (voice) => voice.localService === true && modelLanguage(voice.lang) === source,
  )
  if (!local.length) return
  const preferences = [
    options.source,
    ...(options.preferredLanguages ?? globalThis.navigator?.languages ?? []),
  ]
  const requested = preferences.find((tag) => tag?.match(/[-_]/) && modelLanguage(tag) === source)
  const region = new Intl.Locale((requested ?? source).replaceAll('_', '-')).maximize().region
  const score = (voice: SpeechSynthesisVoice) => {
    const sameRegion = new Intl.Locale(voice.lang.replaceAll('_', '-')).maximize().region === region
    const enhanced = /natural|premium|enhanced/iu.test(voice.name)
    return (voice.default ? 4 : 0) + (sameRegion ? (requested ? 8 : 2) : 0) + (enhanced ? 1 : 0)
  }
  let best = local[0],
    bestScore = score(best)
  for (const voice of local.slice(1)) {
    const rating = score(voice)
    if (rating > bestScore) {
      best = voice
      bestScore = rating
    }
  }
  return best
}

async function loadVoices(
  synth: SpeechSynthesis,
  source: string,
  signal: AbortSignal,
  options: LanguageOptions,
) {
  const pick = () => localVoice(synth.getVoices(), source, options)
  const immediate = pick()
  if (immediate) return immediate
  // Chrome may initially return no voices, or only the remote voices.
  return new Promise<SpeechSynthesisVoice | undefined>((resolve) => {
    const timer = setTimeout(finish, 1600)
    function finish() {
      clearTimeout(timer)
      synth.removeEventListener('voiceschanged', changed)
      signal.removeEventListener('abort', finish)
      try {
        resolve(signal.aborted ? undefined : pick())
      } catch {
        resolve(undefined)
      }
    }
    function changed() {
      try {
        if (pick()) finish()
      } catch {
        finish()
      }
    }
    signal.addEventListener('abort', finish, { once: true })
    synth.addEventListener('voiceschanged', changed)
    if (signal.aborted) finish()
  })
}

export async function speak(
  text: string,
  source: string,
  options: LanguageOptions,
): Promise<LanguageResult> {
  const reply = (status: LanguageResult['status'], note: string): LanguageResult => ({
    status,
    source,
    provider: 'speech',
    text: '',
    note,
  })
  const unavailable = () =>
    reply(
      'unsupported',
      message(
        options,
        'No matching local voice. Install a voice for this language in your system settings.',
        '未找到匹配的本地语音。可在系统设置中安装该语言的语音。',
      ),
    )
  const busy = () =>
    reply(
      'busy',
      message(
        options,
        'Speech is already active. Try again when it finishes.',
        '正在朗读，请等待当前语音结束。',
      ),
    )
  const failed = () =>
    reply('error', message(options, 'Could not start the local voice.', '无法启动本地语音。'))
  const aborted = () => reply('aborted', '')
  const synth = globalThis.speechSynthesis
  if (!synth || !globalThis.SpeechSynthesisUtterance || source === 'und') return unavailable()
  if (text.length > SPEECH_LIMIT)
    return reply(
      'unsupported',
      message(
        options,
        'Select a shorter passage to hear it (up to 1,000 characters).',
        '请选择较短的片段朗读，最多 1,000 个字符。',
      ),
    )
  const blocked = () => synth.speaking || synth.pending || synth.paused
  if (owner || blocked()) return busy()

  const controller = new AbortController()
  const signal = options.signal
    ? AbortSignal.any([controller.signal, options.signal])
    : controller.signal
  const current = {
    stop: () => {
      controller.abort()
      return true
    },
  }
  owner = current
  const release = () => {
    if (owner === current) owner = null
  }
  try {
    const voice = await loadVoices(synth, source, signal, options)
    if (signal.aborted) {
      release()
      return aborted()
    }
    if (!voice) {
      release()
      return unavailable()
    }
    if (blocked()) {
      release()
      return busy()
    }

    // Keep the utterance alive until its completion event, even when the caller
    // has already received the "started" status.
    const utterance = new SpeechSynthesisUtterance(text.replace(/[<>]/gu, ' '))
    utterance.voice = voice
    utterance.lang = voice.lang
    return await new Promise<LanguageResult>((resolve) => {
      let started = false
      let finished = false
      const timer = setTimeout(() => {
        if (!started) {
          finish(failed())
          controller.abort()
        }
      }, 5000)
      function finish(result: LanguageResult) {
        if (finished) return
        finished = true
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
        utterance.onend = utterance.onstart = utterance.onerror = null
        release()
        resolve(result)
      }
      function abort() {
        if (owner !== current || finished) return
        // Chrome can report speaking before our own start event. Settle the UI
        // now, but retain the bounded start listener to prove ownership first.
        if (!started) {
          resolve(aborted())
          return
        }
        if (synth.pending) return // cancel() would also discard somebody else's queued speech
        try {
          if (synth.speaking) synth.cancel()
        } finally {
          finish(aborted())
        }
      }
      current.stop = () => {
        if (signal.aborted || synth.pending) return false
        controller.abort()
        return true
      }
      const playing = reply(
        'ok',
        message(options, 'Playing with a local voice.', '正在使用本地语音朗读。'),
      )
      utterance.onstart = () => {
        started = true
        clearTimeout(timer)
        if (signal.aborted) {
          abort()
          return
        }
        resolve(playing)
      }
      utterance.onend = () => finish(signal.aborted ? aborted() : playing)
      utterance.onerror = () => finish(signal.aborted ? aborted() : failed())
      signal.addEventListener('abort', abort, { once: true })
      try {
        synth.speak(utterance)
      } catch {
        finish(failed())
      }
    })
  } catch {
    release()
    return signal.aborted ? aborted() : failed()
  }
}
