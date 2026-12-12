// Only the worker and extension pages import this module. Keep the non-extractable
// Web Crypto key in the extension origin's IndexedDB and ciphertext in local
// extension storage. A compromised browser/profile is outside this boundary.
type RecordName = 'clips' | 'settings'
interface Envelope {
  v: 1
  iv: string
  body: string
}

export class LockedRecord extends Error {
  constructor() {
    super('Local encrypted record could not be opened')
  }
}
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

// Chrome 120 predates typed array base64 methods. Keep the fallback bounded
// so long collections cannot overflow the stack.
function encode(bytes: Uint8Array): string {
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64()
  let raw = ''
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(raw)
}
function decode(raw: string) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(raw)
  const text = atob(raw)
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return bytes
}

function openKeys() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('selectcue-keys', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('keys')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}

async function keyForProfile(create: boolean) {
  // Generate before the transaction starts. IDB may close a transaction
  // during an await. The read and optional insert must be serialized across
  // independent contexts, including two concurrent first writes.
  const candidate = create
    ? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ])
    : null
  const db = await openKeys()
  try {
    return await new Promise<CryptoKey>((resolve, reject) => {
      const tx = db.transaction('keys', candidate ? 'readwrite' : 'readonly')
      const store = tx.objectStore('keys')
      const request = store.get('profile')
      let key: CryptoKey | undefined
      request.onsuccess = () => {
        key = request.result
        if (key === undefined && candidate) {
          key = candidate
          store.add(key, 'profile')
        }
      }
      tx.oncomplete = () => {
        if (!(key instanceof CryptoKey) || key.extractable || key.algorithm.name !== 'AES-GCM')
          reject(new LockedRecord())
        else resolve(key)
      }
      tx.onabort = () => reject(tx.error || new LockedRecord())
    })
  } finally {
    db.close()
  }
}

function params(name: RecordName, iv: Uint8Array<ArrayBuffer>): AesGcmParams {
  return {
    name: 'AES-GCM',
    iv,
    additionalData: encoder.encode('SelectCue/v1/' + name),
    tagLength: 128,
  }
}
export async function seal(name: RecordName, data: unknown): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const bytes = encoder.encode(JSON.stringify(data))
  const body = await crypto.subtle.encrypt(params(name, iv), await keyForProfile(true), bytes)
  return { v: 1, iv: encode(iv), body: encode(new Uint8Array(body)) }
}
export async function unseal(name: RecordName, raw: unknown): Promise<unknown> {
  if (raw === undefined) return undefined
  try {
    const envelope = raw as Partial<Envelope>
    if (envelope.v !== 1 || typeof envelope.iv !== 'string' || typeof envelope.body !== 'string')
      throw new LockedRecord()
    const iv = decode(envelope.iv)
    if (iv.byteLength !== 12) throw new LockedRecord()
    const bytes = await crypto.subtle.decrypt(
      params(name, iv),
      await keyForProfile(false),
      decode(envelope.body),
    )
    return JSON.parse(decoder.decode(bytes))
  } catch {
    // Never interpret corruption, a missing key or an unknown record version
    // as a fresh installation. Subsequent writes must preserve the original.
    throw new LockedRecord()
  }
}
