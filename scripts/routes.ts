/** The files precompress.ts compresses and vercel.json rewrites: the two must agree (scripts/vercel-json.ts checks). */
export const PRECOMPRESSED = /\.(?:js|css|json|bin)$/
export const EXTENSIONS = ['js', 'css', 'json', 'bin'] as const
