const MINUTE = 60_000

/** Keep an active download alive while bounding stalled and slow requests. */
export function modelDeadline(kind: 'request' | 'translation' | 'generation') {
  const download = kind !== 'request'
  // Summarizer and LanguageModel share a multi-GB component in Chrome.
  const minutes = kind === 'generation' ? 180 : 60
  const controller = new AbortController()
  const expire = () => controller.abort(new DOMException('Local model timed out', 'TimeoutError'))
  const absolute = setTimeout(expire, download ? minutes * MINUTE : 45_000)
  let idle = download ? setTimeout(expire, 12 * MINUTE) : undefined
  let greatest = 0
  return {
    signal: controller.signal,
    progress(fraction: number) {
      if (
        idle === undefined ||
        controller.signal.aborted ||
        !(fraction > greatest && fraction <= 1)
      )
        return
      greatest = fraction
      clearTimeout(idle)
      idle = setTimeout(expire, 12 * MINUTE)
    },
    dispose() {
      clearTimeout(absolute)
      clearTimeout(idle)
      idle = undefined
    },
  }
}

/**
 * availability() has no signal parameter. Older implementations can also
 * ignore a signal passed to inference. Settle the UI and detach listeners
 * when the selection goes away, regardless of the implementation.
 */
export async function untilAbort<T>(signal: AbortSignal, start: () => Promise<T>): Promise<T> {
  signal.throwIfAborted()
  let rejectAbort: (reason: unknown) => void
  const cancelled = new Promise<never>((_, reject) => {
    rejectAbort = reject
  })
  const stop = () => rejectAbort(signal.reason)
  signal.addEventListener('abort', stop, { once: true })
  async function invoke() {
    return start()
  }
  try {
    return await Promise.race([cancelled, invoke()])
  } finally {
    signal.removeEventListener('abort', stop)
  }
}

/** A create() call can finish late. Release the session even if the selection went away. */
export function withSession<T extends { destroy(): void }, U>(
  signal: AbortSignal,
  create: () => Promise<T>,
  run: (model: T) => Promise<U>,
): Promise<U> {
  return untilAbort(signal, async () => {
    const model = await create()
    try {
      return await untilAbort(signal, () => run(model))
    } finally {
      model.destroy()
    }
  })
}
