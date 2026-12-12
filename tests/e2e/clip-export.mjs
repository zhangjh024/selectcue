import assert from 'node:assert/strict'
import path from 'node:path'
import { waitFor } from './harness.mjs'

// A file can be visible in the download directory before Chrome writes its
// contents. Wait for the matching transfer to finish before reading it back.
export async function exportClipFile(page, directory, type, review = false) {
  const session = await page.browser().target().createCDPSession()
  let transfer
  let file
  try {
    await session.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: directory,
      eventsEnabled: true,
    })
    session.on('Browser.downloadWillBegin', (event) => {
      transfer = event
    })
    session.on('Browser.downloadProgress', (event) => {
      if (event.guid === transfer?.guid && event.state === 'completed')
        file = event.filePath || path.join(directory, transfer.suggestedFilename)
    })
    await page.select('.export select', type)
    await page.click('.export button')
    if (review) await page.click('.export-dialog .primary')
    await waitFor(() => file, Boolean)
    assert.equal(path.extname(transfer.suggestedFilename), '.' + type)
    return file
  } finally {
    await session.detach()
  }
}
