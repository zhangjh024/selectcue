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
