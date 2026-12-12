import { CueError } from '../core/bridge.ts'
import { dictionaryUrl, parseDictionary } from '../language/dictionary.ts'
import { previewUrl, readPreview, readRates, ratesUrl, type Provider } from '../search/providers.ts'
import type { Locale } from '../core/settings.ts'
import type { RateTable } from '../convert/types.ts'

async function json(url: string, headers?: HeadersInit): Promise<unknown> {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    cache: 'no-store',
    headers,
  })
  if (res.status === 429) throw new CueError('limit')
  if (res.status === 404) return null
  if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('application/json'))
    throw new CueError('network')
  const reader = res.body.getReader(),
    decoder = new TextDecoder()
  let total = 0,
    s = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > 512 * 1024) {
      await reader.cancel()
      throw new CueError('network')
    }
    s += decoder.decode(value, { stream: true })
  }
  return JSON.parse(s + decoder.decode())
}
export async function lookup(q: string) {
  const url = dictionaryUrl(q)
  if (!url) throw new CueError('invalid')
  return parseDictionary(await json(url), q)
}
export async function preview(provider: Provider, query: string, locale: Locale) {
  const url = previewUrl(provider, query, locale)
  if (!url) throw new CueError('invalid')
  const header =
    provider === 'wiki'
      ? {
          'Api-User-Agent':
            'SelectCue/' +
            chrome.runtime.getManifest().version +
            ' (https://github.com/zhangjh024/selectcue)',
        }
      : undefined
  const data = await json(url, header)
  if (data && typeof data === 'object' && 'error' in data) throw new CueError('network')
  return readPreview(data, provider, locale)
}
export async function rates(mode: 'read' | 'refresh'): Promise<RateTable | null> {
  if (mode === 'read') {
    const stored = (await chrome.storage.local.get('rates')).rates as RateTable | undefined
    return stored ?? null
  }
  if (mode !== 'refresh') throw new CueError('invalid')
  // Fetch a fixed daily table. Neither the selected currency nor the amount
  // leaves the user's device, including on the first use.
  const value = readRates(await json(ratesUrl))
  if (!value) throw new CueError('network')
  await chrome.storage.local.set({ rates: value })
  return value
}
