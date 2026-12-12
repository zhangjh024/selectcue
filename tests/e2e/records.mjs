// Install the actual storage module into the disposable test page using
// DevTools. Only tests can seed/read records this way. No hook ships in dist.
import { build } from 'esbuild'

let compiled
export async function records(page) {
  compiled ??= build({
    stdin: {
      contents: [
        "export * from './src/core/vault.ts'",
        "export * from './src/core/storage.ts'",
        "export { defaultSettings } from './src/core/settings.ts'",
      ].join('\n'),
      loader: 'ts',
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'browser',
    target: 'chrome120',
    format: 'iife',
    globalName: 'testRecords',
    write: false,
  })
  await page.evaluate((await compiled).outputFiles[0].text + '\nvoid 0')
  const read = (key, area = 'local') =>
    page.evaluate(
      async (key, area) => {
        if (area === 'local' && key === 'clips') return testRecords.loadClips()
        if (area === 'local' && key === 'settings') return testRecords.loadSettings()
        return (await chrome.storage[area].get(key))[key]
      },
      key,
      area,
    )
  const seed = (payload) =>
    page.evaluate(async (payload) => {
      const changes = {}
      for (const [k, v] of Object.entries(payload)) changes[k] = await testRecords.seal(k, v)
      await chrome.storage.local.set(changes)
    }, payload)
  return { read, seed }
}
