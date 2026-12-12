import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const types = {
  'index.html': 'text/html',
  'reading.css': 'text/css',
  'reading.js': 'text/javascript',
  'landscape.js': 'text/javascript',
}
const demo = createServer(async (req, res) => {
  try {
    const name = new URL(req.url, 'http://localhost/').pathname.slice(1) || 'index.html'
    if (!Object.hasOwn(types, name)) throw Error()
    const data = await readFile(new URL('../docs/demo/' + name, import.meta.url))
    res.writeHead(200, {
      'Content-Type': types[name] + '; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:",
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
demo.listen(0, '127.0.0.1', () =>
  console.log('Practice page at http://127.0.0.1:' + demo.address().port + '/'),
)
