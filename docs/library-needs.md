# Library needs · 库需求

What this site still writes itself because Orbcraft has no general capability for it, written as the general
capability (not as a patch for this site). Newest first.

## After adopting 0.17.0 (2026-12-11)

1. **Plane camera clipping margin.** `createPlaneProjection` (and so `planeCameras(frame).project`, the projection
   `mountCameraView` hands to `render`) clips at exactly `[[0, 0], [width, height]]`. A region filled and stroked with
   that projection (`drawPlaneRegions`, `drawRegions`) gets its cut stroked along the canvas edge: a 1 px border in the
   region's stroke round the whole map. The site clips 8 px outside the viewport itself
   (`projection.clipExtent(...)` in `render`). General need: a `clipMargin` (pixels beyond the viewport, default the
   widest pen, or a `RegionStyle` that does not stroke clip edges) on plane cameras and on `mapCameras`.
2. **A post-build first-screen budget in the site kit.** `orbcraft-site` has no `size` command (the sitekit notes list
   it as not done): the site keeps `scripts/perf-size.ts` (22 lines: the scripts and stylesheets `index.html` loads,
   Brotli 11, against a budget, plus the build's file count and size). General need: `orbcraft-site size [--budget]`
   reading `index.html` (entry, modulepreloads, CSS) or Vite's manifest, working on a precompressed build
   (`assets-identity`), with the budget in `site.config.mjs`, and a checker form so `orbcraft-site check` enforces it.
3. **Hex lattices as a frame helper.** `src/hex.ts` (74 lines) holds Traveller's odd-q hex lattice: a hex to its plane
   centre, the plane point to its hex, the integer lattice ring of a hex (for exact shared borders under
   `dissolveRegions`), neighbours, and sector/subsector arithmetic. Hex grids recur in wargame and setting maps.
   General need: a `hexLattice({orientation: 'flat' | 'pointy', offset: 'odd-q' | 'even-q' | ..., size})` module with
   `centre`, `at(point)`, `ring` (exact, integer-friendly for topology), `neighbours`, `distance`, and a
   `hexPartition(cells, group)` that goes straight to region layers.
4. **Range-limited nearest-seed partition on a lattice.** Territories are a breadth-first claim: each hex within N
   steps of a member world goes to the nearest one (ties by a fixed order), then `dissolveRegions`. `seedPartition` is
   continuous (Voronoi in a mask) and has no range limit or lattice. General need: `seedPartition` with
   `maxDistance` and a discrete cell set (any lattice, graph distance), returning the unclaimed cells too.
5. **Label layout with the old placements.** The map merges polity labels (largest region first, one point each) with
   world labels into one `placeMapLabels` call. Moving to `layoutLabels` is the intended route (region anchors with
   fallbacks, priority bands), but the site wants a step that keeps today's placements: a documented
   `placeMapLabels`-equivalent candidate generator (`mapLabelCandidates(x, y, w, h)` giving the four places and costs
   that `placeMapLabels` uses), so a site can switch engines first and change placements later in a separate,
   reviewable step.
6. **Smoke `act` that reports timings.** The smoke route's `act` can only throw; interaction timings (drag, wheel, tap to
   panel) are measured by a separate local script. General need: `SmokeCheck`/`act` results that can return measures
   (`{name, ms}`), collected in the report beside page load times, so budgets for interactions can live in the
   configuration.

## Orbcraft 0.20.0 (2026-12-12)
- Done by 0.20: scripts/perf.ts (serveVercel + measurePages) is now `orbcraft-phone-perf --site`.
- Still open: the hex lattice frame helper (sector/subsector/hex, need #3), which 0.20 left for a frames/geometry line.

## Orbcraft 0.23.0 (2026-12-15)
- Adopted: `localized` behind `pick` (and `Text` is the library's `LocalizedText`).
- Correction (2026-12-15): `hexLattice({offset: 'even-q', yUp: true})` (src/hex.ts) and `hexPartition` (scripts/site-data.ts, jump-2 claims) were already adopted; only the sector/subsector/CCRR conversions stay site code.

## Orbcraft 0.24.0 (2026-12-15)
- Resolved: the first-screen budget is `firstScreen: {from: 'html', budget: 160 KiB}` with `orbcraft-site size` (the `perf:size` script); scripts/perf-size.ts is gone (same 2 files, 88.0 KiB Brotli 11; the whole build, 100 files, is the size command's `upload` line).
- Still open, need 1: a clip margin for plane cameras (the site widens `clipExtent` by 8 px in `render`).
- Still open, need 5: a `placeMapLabels`-equivalent candidate generator for `./labels`, so the engine can change before the placements do; polity names from `drawPlaneRegions` have no painter, so `labelAnchors`/`labelCandidates` of 0.24 do not reach them.
- Not adopted this round: `createPointCloud` for the world dots (the hex-cell tap must stay the primary pick, and the cloud has to be rebuilt as sectors load), one `projection` path in place of `P()` (goes with the point cloud), and `VerificationMark`/`LocatorCite` with search facets for the articles (the 24 open checks need the `ClaimLink.locator` / `NameRecord.verification` shape in scripts/articles.ts first).
