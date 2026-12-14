import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = resolve('docs')
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2'
}

export function serve(port) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const file = resolve(dir, '.' + path + (path.endsWith('/') ? 'index.html' : ''))
      if (!file.startsWith(dir + sep)) throw Error()
      const bytes = await readFile(file)
      res.writeHead(200, { 'content-type': types[extname(file)] || 'text/plain' })
      res.end(bytes)
    } catch {
      res.writeHead(404, { 'content-type': types['.html'] })
      res.end(await readFile(resolve(dir, '404.html')))
    }
  })
  return server.listen(port, '127.0.0.1')
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = serve(Number(process.env.PORT || 4173))
  server.on('listening', () => console.log('http://127.0.0.1:' + server.address().port))
}
