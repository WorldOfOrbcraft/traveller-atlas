# Status (first version, 2026-12-11)

## Measured
- First screen (entry JS + CSS, Brotli 11): 83.9 KB of the 160 KB budget (`bun run perf:size`).
- Phone, local Chrome with Lighthouse-mobile-like throttling (4× CPU, 150 ms RTT, 1.6 Mbit/s), median of 3, precompressed build
  (`bun run precompress && bun run perf`): `/zh/` LCP 1,088 ms · `/en/world/Spin-1910` 1,104 ms · `/zh/sector/Spin` 1,140 ms ·
  `/zh/article/third-imperium` 1,688 ms. TBT estimate 47–140 ms.
- Build: 100 files, 2.84 MB before compression (43 sector chunks 10–20 KB gzip each, search names 111 KB br on first search,
  territory 73 KB br after the first paint).

## Coverage
- 43 official sectors (M1105), 688 subsectors, 17,383 worlds, 115 allegiance codes, routes from the sector metadata.
- Territories: 43,296 hexes → 102 allegiance regions and 52 polity regions sharing every border (Orbcraft dissolveRegions).
- 45 bilingual articles (≈11,000 English words), 24 open "to be checked" points shown on their pages.

## Remaining
- Article depth: most bodies are 200–320 words; expand each with checked detail (sourcebook pass), and add articles for
  every sector (40 left), the major subsector capitals, Imperial history after year 0 (Civil War, Arbellatra, Strephon),
  more megacorporations, minor races, and the Zhodani/Aslan/Vargr polities' internal regions.
- Chinese names for sectors, subsectors and minor polities (only the major polities have Chinese names; the rest stay English).
- Resolve the open "to be checked" points against the sourcebooks.
- Map: hex-edge sector borders at high zoom, route types (Xboat vs trade) once the metadata types are mapped, a legend.
- Coverage beyond the 43 sectors (Hiver and K'kree space, the rest of the Vargr Extents and Zhodani Consulate).
- Notifications before deploying (docs/licensing.md): Mongoose Publishing and the Traveller Map maintainer.
