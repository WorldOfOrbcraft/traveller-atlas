import { localized, type LocalizedText } from '@dajiaohuang/orbcraft/content'

export type Lang = 'zh' | 'en'
export type Text = LocalizedText
/** Text in the language, else English: the library's `localized`. */
export const pick = (text: Text | undefined, lang: Lang): string => localized(text, lang)

const UI = {
  title: { en: 'Traveller Atlas', zh: '旅行者星图' },
  tagline: { en: 'An unofficial bilingual atlas of the Third Imperium and its neighbours, 1105 Imperial', zh: '第三帝国及其邻邦的非官方双语星图，帝国历 1105 年' },
  map: { en: 'Map', zh: '星图' },
  sectors: { en: 'Sectors', zh: '星区' },
  polities: { en: 'Polities', zh: '政体' },
  articles: { en: 'Articles', zh: '条目' },
  about: { en: 'About & licence', zh: '关于与许可' },
  search: { en: 'Search worlds, sectors, articles…', zh: '搜索世界、星区、条目……' },
  noResults: { en: 'Nothing found', zh: '没有找到' },
  loading: { en: 'Loading…', zh: '载入中……' },
  worlds: { en: 'worlds', zh: '个世界' },
  subsectors: { en: 'Subsectors', zh: '星分区' },
  routes: { en: 'Routes', zh: '航线' },
  uwp: { en: 'Universal World Profile', zh: '通用世界档案（UWP）' },
  starport: { en: 'Starport', zh: '星港' }, size: { en: 'Size', zh: '尺寸' }, atmosphere: { en: 'Atmosphere', zh: '大气' },
  hydrographics: { en: 'Hydrographics', zh: '水圈' }, population: { en: 'Population', zh: '人口' }, government: { en: 'Government', zh: '政府' },
  law: { en: 'Law level', zh: '法律等级' }, tech: { en: 'Tech level', zh: '科技等级' },
  trade: { en: 'Trade codes', zh: '贸易代码' }, remarks: { en: 'Other remarks', zh: '其他备注' }, bases: { en: 'Bases', zh: '基地' },
  zone: { en: 'Travel zone', zh: '旅行区' }, allegiance: { en: 'Allegiance', zh: '效忠' }, stars: { en: 'Stars', zh: '恒星' },
  pbg: { en: 'Belts and gas giants', zh: '小行星带与气态巨行星' }, estimate: { en: 'Population estimate', zh: '人口估算' },
  nearby: { en: 'Within jump-2', zh: '跃迁 2 以内' }, parsecs: { en: 'pc', zh: '秒差距' },
  location: { en: 'Location', zh: '位置' }, openMap: { en: 'Show on map', zh: '在星图上查看' },
  source: { en: 'Data source', zh: '数据来源' }, credits: { en: 'Credits', zh: '署名' },
  dataNote: { en: 'Survey data from Traveller Map (Second Survey, M1105); fetched at build time.', zh: '巡查数据取自 Traveller Map（第二次巡查，M1105），构建时获取。' },
  territoryNote: { en: 'Territories are drawn by this site from each world’s allegiance code: every hex within 2 parsecs of a member world, nearest world first. They are an illustration, not official borders.', zh: '疆域由本站根据各世界的效忠代码推算：成员世界 2 秒差距以内的六角格，按最近的世界归属。仅为示意，并非官方边界。' },
  disclaimer: {
    en: 'Unofficial, non-commercial fan site. The Traveller game in all forms is owned by Mongoose Publishing. Copyright 1977 – 2024 Mongoose Publishing. Traveller is a registered trademark of Mongoose Publishing.',
    zh: '非官方、非商业的粉丝站点。The Traveller game in all forms is owned by Mongoose Publishing. Copyright 1977 – 2024 Mongoose Publishing. Traveller 是 Mongoose Publishing 的注册商标。',
  },
  layers: { en: 'Layers', zh: '图层' }, territory: { en: 'Territories', zh: '疆域' }, grid: { en: 'Sector grid', zh: '星区网格' },
  back: { en: 'Back', zh: '返回' }, members: { en: 'Member allegiances', zh: '下属效忠代码' },
  related: { en: 'Related', zh: '相关' }, sourcesHeading: { en: 'Sources', zh: '出处' }, pending: { en: 'To be checked', zh: '待核' },
  capital: { en: 'Capital', zh: '首府' }, language: { en: '中文', zh: 'English' },
  zoomHint: { en: 'Drag to pan, wheel or pinch to zoom, click a hex for its world.', zh: '拖动平移，滚轮或双指缩放，点击六角格查看世界。' },
} satisfies Record<string, Text>
export type UiKey = keyof typeof UI
export const ui = (key: UiKey, lang: Lang) => pick(UI[key], lang)
