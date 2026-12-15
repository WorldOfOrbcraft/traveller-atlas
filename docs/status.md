# Status (first version, 2026-12-11)

## Measured
- First screen (entry JS + CSS, Brotli 11): 83.9 KB (`bun run perf:size`, printed; no budget since the 0.25.0 upgrade).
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

# Orbcraft 0.17.0 adoption (2026-12-11)

From 0.15.9 to 0.17.0 (vendor tarball sha256 3259a8fb…3351). Not deployed.

## Inventory: every new capability since 0.15.9 · 逐项盘点

| Capability | Decision |
|---|---|
| 0.16 `featurePaths` winding on sphere projections (`asWound`) | not applicable: plane frame, drawn with `drawPlaneRegions` |
| 0.16 `drawRegions` seams, painter `labelBoxes` | not applicable: no antimeridian on a plane; labels go through one `placeMapLabels` call |
| 0.16 audit `verbatim`, `nonEntityRefs`, `orphans`, `regionLayerRef` | not needed: no verbatim quotations in articles; the region layers are not in the article pack |
| 0.16 `FrameLink`, `/content/frames` conversions | not applicable: one frame (charted space, parsecs) |
| 0.16 `/content/seeds` `seedPartition`; 0.17 masks | not applicable: territories are a range-limited breadth-first claim on the hex lattice (library need 4) |
| 0.16 `/content/days`, `outlineContentPack({datings})` | not applicable: articles carry no dated events yet |
| 0.16 `/content/antimeridian`, `nearest`, `transform`, `union` | not applicable (plane frame; `dissolveRegions` already makes both layers from shared arcs) |
| 0.16 `/content/repair`; 0.17 `verify` + `roundingGuard` | **adopted**: `encodeRegionLayers(..., {digits: 3, verify: roundingGuard})`; territory.bin byte-identical |
| 0.16 `/data/shapefile`, `/data/contours`, `/geodesy/locate` | not applicable: no GIS input, no terrain, positions are given |
| 0.16 `/raster` Worker painting | not adopted: TBT on the map page is 0–140 ms; the main thread is not the bottleneck |
| 0.16 plane camera, `fitPlaneCamera`, `planeScaleBar`, `afterFirstPaint` | **adopted** via 0.17 `planeCameras` (below); scale bar not yet (a parsec bar would fit; listed in Remaining) |
| 0.16 `/perf`, `orbcraft-phone-perf` | **adopted**: `bun run perf` is `orbcraft-phone-perf --site` (0.20; scripts/perf.ts removed); the map sets `performance.mark('map-drawn')` |
| 0.17 `ringWinding`/`rewindForD3`/`windForSphere`/`caps: 'd3'`/`sphereSurface` | not applicable: no sphere |
| 0.17 `/content/levels` | not adopted: hex territories at 3 digits, 72.8 KB br, loaded after first paint; one level suffices at every zoom |
| 0.17 `./content/model` | **adopted**: `ClaimLink.locator` replaces the free-text `pages` pointer, checked with `modelProfile`; placements, names-only, realms, relative eras not applicable (positions come from the data; full-text site; one realm; Imperial dates are plain years) |
| 0.17 `./labels` `layoutLabels` | not adopted this round: the site has no hand-written merge (one `placeMapLabels` call); switching changes placements — library need 5 |
| 0.17 `./view/interact` | **adopted**: `mountCameraView` + `planeCameras` + `defaultGestures` + `tapPick` replace 85 lines of pointer, wheel and key handling (adds inertia) |
| 0.17 `./overlays/pick` | not needed: a tap resolves to a hex arithmetically and to territories with `regionAt` |
| 0.17 `borderClasses` | not adopted: polity outlines over allegiance fills already show the two levels |
| 0.17 `./site`, `orbcraft-site`, bundler `extensions` | **adopted**: site.config.mjs; vercel.json, precompression, serving, smoke test and checks from the kit |

## Code removed

scripts/vercel-json.ts (34), precompress.ts (7), routes.ts (3), serve.ts (31), smoke.ts (68) — 143 lines; perf.ts 41 → 15;
src/MapCanvas.tsx 369 → 308 (gestures, resize handling, own projection, unused onView); the vercel.json test (6 lines).
Added: site.config.mjs (54 lines, of which the map-interaction smoke step is 18).

## Checks

- Pixels: 8 fixed map views (fit zh/en, Regina k 42, k 94, 18, 8, 3.6, Capital k 42) against the 0.15.9 build: identical
  to noise (≤ 8 px of 784,000; the 0.15.9 build against itself differs by 2–3 px). The fitted first view differs by ~600
  px between two runs of the same build (sub-pixel centre from the first layout), before and after.
- Generated data (territory.bin, sector chunks, articles) byte-identical.
- `orbcraft-site check`: vercel-json, vercelignore, licensing ok (after anchoring .vercelignore patterns and recording
  robots.txt results; Traveller Map's robots.txt disallows `/api/` for all crawlers — open item in docs/licensing.md).
- Smoke (`orbcraft-site smoke`): 10 routes × desktop and phone, 0 problems.

## Measured (before → after, alternating, same machine)

- First screen (entry JS + CSS, Brotli 11, `bun run perf:size`): 83.9 → 86.9 KB of 160 KB (+3.2 KB: the camera
  controller and gestures of `./view/interact`). The site kit has no size command yet (library need 2), so the
  site's script stays the measure.
- Build: 100 files, 2.84 MB before precompression (unchanged); 98 assets 2.99 MB → 0.87 MB Brotli.
- Phone (`./perf` mobile preset through `serveVercel` and the committed vercel.json, 3 rounds alternating, medians):
  `/zh/` LCP 1224 → 1252 ms (map-drawn 2101 ms, new mark), TBT 260 → 303 ms; `/en/world/Spin-1910` 1140 → 1144 ms;
  `/zh/article/third-imperium` 1784 → 1800 ms. One earlier attempt lost its browser to an outside close and was rerun.
- Interactions (desktop, CPU 4×, medians of 5, two runs with the order swapped): drag 30 steps 1702–1736 → 1723–1790
  ms, wheel 10 notches 878–893 → 876–893 ms, zoom button to frame 84–90 → 85–88 ms, tap to panel 64–72 → 64–66 ms:
  the same within noise. (Budgets then: first screen 160 KB br, phone LCP ≤ 2.5 s; none are enforced since 0.25.0.)
