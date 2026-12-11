# Licensing · 许可

Checked 2026-12-11 (访问日期). This file records what the rights holders allow, the clauses this site relies on, and
how the site follows them.

## 1. Mongoose Publishing — Traveller Fair Use Policy

- Source: *Fair Use* (FAQ dated 3 September 2024), linked from Traveller Map's About page:
  <https://cdn.shopify.com/s/files/1/0609/6139/0839/files/Traveller_Fair_Use_Policy_2024.pdf?v=1725357857>
  (the older URLs `mongoosepublishing.com/pages/fair-use-policy` and `farfuture.net/FFEFairUsePolicy2008.pdf` answered 404 on the access date).
- Key clauses (short quotes):
  - "If your activity is non-commercial, … You can make web pages in support of Traveller."
  - "The key word is non-commercial. If you are selling what you copy or reproduce, then you violate Fair Use."
  - Q1 "May I create my own, original works and put them on a web or ftp site …? Yes", provided that "a) You don't charge
    for it", "b) You include the following site-wide disclaimer …" and "c) You notify Mongoose Publishing (it is sufficient
    to e-mail sales@mongoosepublishing.com) …".
  - Q3 "May I rewrite the game in my own words …? No." — "You can write about the Traveller universe, and put it on your
    web site... but you can't reproduce the rules (or reproduce re-writes of the rules, etc.) except for about a page".
  - Q4: republication of texts is limited to "short passages (essentially a page or less of text)".
  - Q5: maps and art: "Atmosphere pieces, other illustrations and cover art, you need permission from the artists."
  - Indemnity: "you agree that you will hold harmless and indemnify Mongoose Publishing …".
- Nothing in the policy addresses AI-assisted writing; it neither permits nor forbids it.

### How this site complies

- Free, non-commercial: no ads, no donations, no sales, no affiliate links.
- The required disclaimer is on the About page in full; every page's footer carries the abbreviated statement the policy
  allows ("The Traveller game in all forms is owned by Mongoose Publishing. Copyright 1977 – 2024 Mongoose Publishing.")
  plus the trademark line and "unofficial, non-commercial".
- Articles describe the setting in the site's own words with sources; no rules text, tables or stat blocks are
  reproduced, and the UWP readings are short descriptions of what each code means.
- No official art, maps, logos, cover images or fonts are hosted or hotlinked. The map is drawn by the site's own code
  from data (positions and codes), in the site's own colours and style.
- **Open item for the owner:** condition (c) asks the site owner to notify Mongoose Publishing by e-mail. This has
  not been done (it has to come from the owner's address). Do it before the first public deployment.

## 2. Traveller Map (travellermap.com) — data and API

- Sources: <https://travellermap.com/doc/about>, <https://travellermap.com/doc/api>, <https://travellermap.com/doc/fileformats>,
  <https://travellermap.com/doc/credits>.
- Key statements:
  - API: "All of these APIs may be called by other applications." and "If you start developing against these APIs in any
    form, please let me know!" (the maintainer's request to be told; no key or rate limit is stated).
  - "The site is free to use, but consider donating to support the site."
  - The About page repeats the Mongoose notice, including "any program/articles/file on this site cannot be republished
    or distributed without the consent of the author who contributed it."
  - The site's code is "released under the Apache open source license" (code only; the data stays with its authors).
  - Sector data is credited per sector (authors, sources, publishers); DGP material is "copyright Roger Sanger".

### How this site complies

- The data is fetched once at build time (`bun run fetch`, sequential requests with a pause) into `.cache/`, which git
  ignores: the raw `.sec`/metadata files are **not** committed or republished as files. Nothing calls the API while a
  visitor browses.
- The built site carries only the fields it displays (hex, name, UWP, bases, remarks, zone, PBG, allegiance, stars,
  extensions, routes), with the source, milieu, fetch date and each sector's authors and publications on the About,
  sector and world pages.
- Territories are not Traveller Map's border paths: the site derives its own illustrative territories from the
  allegiance codes (hexes within 2 parsecs of member worlds) and says so on the map.
- **Open items for the owner:** (a) tell the Traveller Map maintainer about the site, as the API page asks; (b) the
  per-author clause above covers files contributed to Traveller Map; the site displays the published data as a
  reference index with credits rather than redistributing the files, but if a data author objects the sector is
  removed (one line in `scripts/sectors.ts`'s box or a filter in `fetch-travellermap.ts`).

## robots.txt · robots 核对

Checked 2026-12-11 (核对日期), robots.txt only; no page was fetched for this check.

| Source | robots.txt | Result | Use |
|---|---|---|---|
| Traveller Map | <https://travellermap.com/robots.txt> | disallowed: `User-agent: *` with `Disallow: /api/`, `/data`, `/data/`, `/admin/`; no rule names AI agents (no ClaudeBot, GPTBot or ai-train lines) | sector data fetched once at build time from `/api/universe`, `/api/sec` and `/api/metadata` (`scripts/fetch-travellermap.ts`) |
| Mongoose Publishing | <https://www.mongoosepublishing.com/robots.txt> | allowed: `User-agent: *` `Allow: /`; disallows only cart, checkout, account and admin paths; no AI-agent rule | the Fair Use Policy text, read by hand |
| Shopify CDN (the policy PDF) | <https://cdn.shopify.com/robots.txt> | allowed: disallows two script patterns only | the policy PDF, read by hand |

**Open item for the owner (robots):** Traveller Map's robots.txt disallows `/api/` for every crawler, while its API page
says "All of these APIs may be called by other applications." and asks to be told. robots.txt addresses crawlers; this
site is not one (a fixed list of 43 sectors, sequential requests with a pause, once, into a git-ignored cache), and the
rule is not a refusal of AI agents, so the common rule of these sites (do not fetch from sources that refuse AI agents)
does not exclude it. Still, the two statements pull different ways: the cache was not refreshed for this check, and
before deploying the owner should either confirm the use with the maintainer (the notification above) or move the
fetch off the deploy build (Vercel's `buildCommand` runs `bun run fetch` on an empty cache).

## 3. Conclusion · 结论

Category 2 (official fan policy). The policy explicitly allows non-commercial fan web pages with the notice, so the
repository is **public**. It does not forbid AI-assisted fan writing. Not deployed in this round; before deploying,
the owner sends the two notifications above.

属第二类（官方有粉丝政策）。政策明文允许带声明的非商业粉丝网站，未禁止 AI 辅助写作，仓库设为 public。本轮不部署；部署前由所有者向
Mongoose Publishing（sales@mongoosepublishing.com）和 Traveller Map 维护者发通知。

## Content kinds · 内容分类

- **Setting data** (`nature: scientific` is not used — it is fiction): world lists, UWPs and routes from Traveller Map, unchanged.
- **Editorial**: articles (`content/articles`, Orbcraft claims with `nature: 'editorial'`) and UWP readings written for the site.
- **Illustrative**: the derived territories (`claims: ['territory-derived']` on both region layers) and the colours.
