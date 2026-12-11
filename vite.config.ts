import { defineConfig } from 'vite'
import { copySharedChunks, firstScreenGuard, splitModules } from '@dajiaohuang/orbcraft/bundler'

/** splitModules() splits d3-geo into modules so only what the map uses is bundled; copySharedChunks() copies the
 *  small chunks the on-demand pages share into each of them; firstScreenGuard() fails the build when a module that
 *  only import() reaches (the pages, the search, the sector data) lands in a chunk the entry loads. */
export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard()],
  build: { assetsInlineLimit: 0 },
})
