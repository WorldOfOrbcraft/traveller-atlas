/** Vercel's build runs this after `bun run build`: Brotli quality 11 copies of the scripts, stylesheets, JSON and the
 *  region file, served by the rewrites in vercel.json (written from vercelBrotliRoutes, extensions kept in step). */
import { precompressAssets } from '@dajiaohuang/orbcraft/bundler'
import { PRECOMPRESSED } from './routes.ts'

const result = await precompressAssets({ dir: process.argv[2] ?? 'dist/assets', include: PRECOMPRESSED })
console.log(`Precompressed ${result.files.length} files · ${result.bytes} → ${result.brotli} bytes`)
