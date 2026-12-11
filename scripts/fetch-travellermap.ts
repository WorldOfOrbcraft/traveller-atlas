/** Fetches the sector data this site is built from, once, into .cache/travellermap (not tracked by git).
 *
 *  Traveller Map (https://travellermap.com) serves the Second Survey data under Mongoose Publishing's Fair Use Policy;
 *  its pages say files contributed by authors "cannot be republished or distributed without the consent of the author"
 *  (docs/licensing.md). So the raw files stay out of the repository: the build reads this cache, the site shows only the
 *  fields it needs with per-sector credits, and nothing calls the API at run time.
 *
 *  Run `bun run fetch` (or `bun run fetch --force` to refresh). Requests are sequential with a pause between them. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { SECTOR_BOX, MILIEU } from './sectors.ts'

const root = '.cache/travellermap'
const force = process.argv.includes('--force')
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
mkdirSync(`${root}/sec`, { recursive: true })
mkdirSync(`${root}/meta`, { recursive: true })

async function get(url: string, file: string, accept: string): Promise<string> {
  if (!force && existsSync(file)) return readFileSync(file, 'utf8')
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'traveller-atlas build (non-commercial fan site)' } })
    if (response.ok) {
      const text = await response.text()
      writeFileSync(file, text)
      await pause(400)
      return text
    }
    if (attempt >= 3) throw new Error(`${url}: HTTP ${response.status}`)
    await pause(2000 * attempt)
  }
}

interface UniverseSector { X: number; Y: number; Milieu: string; Abbreviation?: string; Tags?: string; Names: { Text: string; Lang?: string }[] }
const universe = JSON.parse(await get(`https://travellermap.com/api/universe?milieu=${MILIEU}&requireData=1`, `${root}/universe.json`, 'application/json')) as { Sectors: UniverseSector[] }
const chosen = universe.Sectors.filter(s => s.X >= SECTOR_BOX.x0 && s.X <= SECTOR_BOX.x1 && s.Y >= SECTOR_BOX.y0 && s.Y <= SECTOR_BOX.y1 && /\bOfficial\b/.test(s.Tags ?? ''))
  .sort((a, b) => a.Y - b.Y || a.X - b.X)
const manifest: { fetched: string; milieu: string; sectors: { name: string; abbreviation: string; x: number; y: number; sec: string; metadata: string }[] } = { fetched: new Date().toISOString().slice(0, 10), milieu: MILIEU, sectors: [] }
const previous = existsSync(`${root}/manifest.json`) ? JSON.parse(readFileSync(`${root}/manifest.json`, 'utf8')) : null
for (const sector of chosen) {
  const name = sector.Names[0].Text
  const query = `sector=${encodeURIComponent(name)}&milieu=${MILIEU}`
  const sec = `https://travellermap.com/api/sec?${query}&type=TabDelimited`
  const metadata = `https://travellermap.com/api/metadata?${query}`
  const file = name.replace(/[^A-Za-z0-9]+/g, '-')
  await get(sec, `${root}/sec/${file}.tab`, 'text/plain')
  await get(metadata, `${root}/meta/${file}.json`, 'application/json')
  manifest.sectors.push({ name, abbreviation: sector.Abbreviation ?? '', x: sector.X, y: sector.Y, sec, metadata })
  console.log(`${name} (${sector.X}, ${sector.Y})`)
}
if (!force && previous?.fetched) manifest.fetched = previous.fetched
writeFileSync(`${root}/manifest.json`, JSON.stringify(manifest, null, 1))
console.log(`${manifest.sectors.length} sectors in ${root}`)
