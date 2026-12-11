/** A static server for a built dist/ that behaves like vercel.json: /assets/<file> from assets-br with
 *  Content-Encoding: br when the client accepts Brotli (after `bun run precompress`), the app's routes to index.html. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.png': 'image/png' }
export function serveDist(root = 'dist', port = 0) {
  return Bun.serve({
    port,
    fetch(request) {
      const url = new URL(request.url)
      let path = decodeURIComponent(url.pathname)
      const headers: Record<string, string> = {}
      const br = /\bbr\b/.test(request.headers.get('accept-encoding') ?? '')
      if (path.startsWith('/assets/')) {
        const name = path.slice(8)
        headers['Cache-Control'] = 'public, max-age=31536000, immutable'
        if (br && existsSync(join(root, 'assets-br', name))) { path = `/assets-br/${name}`; headers['Content-Encoding'] = 'br' }
        else if (existsSync(join(root, 'assets-identity', name))) path = `/assets-identity/${name}`
      }
      let file = join(root, path)
      if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html')
      const type = TYPES[extname(path.startsWith('/assets-br/') ? path : file)] ?? 'application/octet-stream'
      let body: Uint8Array = readFileSync(file)
      if (!headers['Content-Encoding'] && /text|json|svg|javascript/.test(type)) { body = gzipSync(body, { level: 9 }); headers['Content-Encoding'] = 'gzip' }
      return new Response(body as unknown as BodyInit, { headers: { 'Content-Type': type, ...headers } })
    },
  })
}
if (import.meta.main) { const s = serveDist(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 4180)); console.log(`http://localhost:${s.port}/`) }
