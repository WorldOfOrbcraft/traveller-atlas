# Traveller Atlas · 旅行者星图

An unofficial, non-commercial bilingual (中文 / English) atlas of the Traveller Third Imperium and its neighbours in
1105 Imperial: the hex sector grid (sector / subsector / hex), jump routes, UWP readings, and territories drawn as
polygons with [Orbcraft](https://github.com/WorldOfOrbcraft).

第三帝国及其邻邦（帝国历 1105 年）的非官方、非商业双语星图：六角星区网格、跃迁航线、UWP 解读与疆域多边形。

The Traveller game in all forms is owned by Mongoose Publishing. Copyright 1977 – 2024 Mongoose Publishing. Traveller
is a registered trademark of Mongoose Publishing. See [docs/licensing.md](docs/licensing.md) for the full notice, the
Traveller Map data terms and how the site follows them.

## Build

```sh
bun install
bun run fetch      # once: Traveller Map data into .cache/ (not in git)
bun run check      # data, typecheck, build, unit tests, first-screen size (printed), vercel.json
bun run smoke      # interaction checks in a local Chrome (after build)
bun run precompress && bun run perf   # phone load measurements on the precompressed build
```

- `scripts/fetch-travellermap.ts` — build-time fetch of the 43 official sectors in `scripts/sectors.ts` (M1105).
- `scripts/site-data.ts` — per-sector world chunks, search names, capitals, and the territory layers: hexes within
  2 parsecs of member worlds, merged by Orbcraft's `dissolveRegions` into allegiances and polities that share every
  border, encoded with `encodeRegionLayers`.
- `content/articles/*.json` — bilingual articles, checked as an Orbcraft content pack (`validateContentPack`, `auditContentPack`).
- `src/MapCanvas.tsx` — the plane-frame map (`drawPlaneRegions`, `placeMapLabels`, `regionAt`); `src/hex.ts` the grid;
  `src/uwp.ts` the UWP reader.
