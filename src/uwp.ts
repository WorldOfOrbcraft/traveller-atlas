/** The Universal World Profile and the codes that come with it, read into plain bilingual descriptions. The
 *  meanings follow the published Traveller rules; the wording is this site's own. */
import type { Lang, Text } from './i18n'

export interface Digit { code: string; value: number; label: Text }
export interface Profile {
  starport: Digit; size: Digit; atmosphere: Digit; hydrographics: Digit
  population: Digit; government: Digit; law: Digit; tech: Digit
}

/** eHex: 0–9 then A–Z without I and O. */
export function ehex(c: string): number {
  if (/^[0-9]$/.test(c)) return Number(c)
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const i = letters.indexOf(c.toUpperCase())
  return i < 0 ? NaN : 10 + i
}

const T = (en: string, zh: string): Text => ({ en, zh })
const STARPORT: Record<string, Text> = {
  A: T('Excellent: refined fuel, shipyard for starships, overhaul', '优良：精炼燃料，可建造星舰，可大修'),
  B: T('Good: refined fuel, shipyard for non-starships, overhaul', '良好：精炼燃料，可建造非跃迁船，可大修'),
  C: T('Routine: unrefined fuel, some repair', '一般：未精炼燃料，可做部分维修'),
  D: T('Poor: unrefined fuel, no repair', '简陋：未精炼燃料，无维修'),
  E: T('Frontier: a marked landing site, no fuel', '边境：只有标记的着陆点，无燃料'),
  X: T('No starport', '无星港'),
  F: T('Spaceport, good', '航天港，良好'), G: T('Spaceport, poor', '航天港，简陋'), H: T('Spaceport, primitive', '航天港，原始'), Y: T('No spaceport', '无航天港'),
}
const SIZE = [
  T('Asteroid belt or very small body', '小行星带或极小天体'), T('About 1,600 km', '约 1,600 千米'), T('About 3,200 km', '约 3,200 千米'),
  T('About 4,800 km', '约 4,800 千米'), T('About 6,400 km', '约 6,400 千米'), T('About 8,000 km', '约 8,000 千米'),
  T('About 9,600 km', '约 9,600 千米'), T('About 11,200 km', '约 11,200 千米'), T('About 12,800 km (Terra-sized)', '约 12,800 千米（与地球相当）'),
  T('About 14,400 km', '约 14,400 千米'), T('About 16,000 km', '约 16,000 千米'),
]
const ATMOSPHERE = [
  T('None', '无大气'), T('Trace', '痕量'), T('Very thin, tainted', '极稀薄，受污染'), T('Very thin', '极稀薄'),
  T('Thin, tainted', '稀薄，受污染'), T('Thin', '稀薄'), T('Standard', '标准'), T('Standard, tainted', '标准，受污染'),
  T('Dense', '稠密'), T('Dense, tainted', '稠密，受污染'), T('Exotic', '奇异'), T('Corrosive', '腐蚀性'),
  T('Insidious', '侵蚀性'), T('Very dense', '极稠密'), T('Low (breathable only at depth)', '低压（只在低处可呼吸）'), T('Unusual', '异常'),
]
const GOVERNMENT = [
  T('No government structure', '无政府结构'), T('Company or corporation', '公司或企业'), T('Participating democracy', '参与式民主'),
  T('Self-perpetuating oligarchy', '自我延续的寡头'), T('Representative democracy', '代议制民主'), T('Feudal technocracy', '封建技术官僚'),
  T('Captive government', '受控政府'), T('Balkanised', '分裂割据'), T('Civil service bureaucracy', '文官官僚'),
  T('Impersonal bureaucracy', '非人格化官僚'), T('Charismatic dictator', '魅力型独裁'), T('Non-charismatic leader', '非魅力型领袖'),
  T('Charismatic oligarchy', '魅力型寡头'), T('Religious dictatorship', '宗教独裁'), T('Religious autocracy', '宗教专制'),
  T('Totalitarian oligarchy', '极权寡头'),
]
export const TRADE: Record<string, Text> = {
  Ab: T('Data repository', '数据库'), Ag: T('Agricultural', '农业'), An: T('Ancient site', '远古遗迹'), As: T('Asteroid belt', '小行星带'),
  Ba: T('Barren', '荒芜'), Co: T('Cold', '寒冷'), Cp: T('Subsector capital', '星分区首府'), Cs: T('Sector capital', '星区首府'),
  Cx: T('Imperial capital', '帝国首都'), Cy: T('Colony', '殖民地'), Da: T('Danger', '危险'), De: T('Desert', '沙漠'),
  Di: T('Dieback', '人口灭绝'), Fa: T('Farming', '农场'), Fl: T('Fluid oceans', '非水海洋'), Fo: T('Forbidden', '禁区'),
  Fr: T('Frozen', '冰冻'), Ga: T('Garden world', '花园世界'), He: T('Hellworld', '地狱世界'), Hi: T('High population', '高人口'),
  Ho: T('Hot', '炎热'), Ht: T('High technology', '高科技'), Ic: T('Ice-capped', '冰盖'), In: T('Industrial', '工业'),
  Lk: T('Locked (moon)', '潮汐锁定的卫星'), Lo: T('Low population', '低人口'), Lt: T('Low technology', '低科技'),
  Mi: T('Mining', '采矿'), Mr: T('Military rule', '军事管制'), Na: T('Non-agricultural', '非农业'), Ni: T('Non-industrial', '非工业'),
  Oc: T('Ocean world', '海洋世界'), Pa: T('Pre-agricultural', '前农业'), Ph: T('Pre-high population', '准高人口'),
  Pi: T('Pre-industrial', '前工业'), Po: T('Poor', '贫困'), Pr: T('Pre-rich', '准富裕'), Pe: T('Penal colony', '流放地'),
  Px: T('Prison or exile camp', '监狱或流放营'), Pz: T('Puzzle (amber)', '谜团（琥珀）'), Re: T('Reserve', '保护区'),
  Ri: T('Rich', '富裕'), Sa: T('Satellite', '卫星'), Tr: T('Tropic', '热带'), Tu: T('Tundra', '冻原'), Tz: T('Twilight zone', '晨昏带'),
  Va: T('Vacuum', '真空'), Wa: T('Water world', '水世界'),
}
export const BASES: Record<string, Text> = {
  C: T('Corsair base', '海盗基地'), D: T('Naval depot', '海军补给站'), E: T('Embassy', '使馆'), K: T('Naval base (non-Imperial)', '海军基地（非帝国）'),
  M: T('Military base', '军事基地'), N: T('Naval base', '海军基地'), R: T('Aslan clan base', '阿斯兰氏族基地'), S: T('Scout base', '侦察局基地'),
  T: T('Aslan Tlaukhu base', '阿斯兰议会基地'), V: T('Exploration base', '勘探基地'), W: T('Scout way station', '侦察局中继站'),
}
export const ZONES: Record<string, Text> = {
  A: T('Amber zone: travellers are advised to take care', '琥珀区：建议旅行者谨慎'),
  R: T('Red zone: travel is forbidden', '红区：禁止前往'),
}

function digit(code: string, labels: readonly Text[], unknown = T('Unusual value', '非常规数值')): Digit {
  const value = ehex(code)
  return { code, value, label: labels[value] ?? unknown }
}
const scale = (value: number, en: (v: number) => string, zh: (v: number) => string) => T(en(value), zh(value))

/** Reads a UWP such as `A788899-C`. Returns null when the string is not one. */
export function parseUwp(uwp: string): Profile | null {
  const m = /^([A-HXY?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])-([0-9A-Z?])$/i.exec(uwp.trim())
  if (!m) return null
  const [, port, size, atmo, hydro, pop, gov, law, tech] = m
  const p = ehex(pop), l = ehex(law), h = ehex(hydro), t = ehex(tech)
  return {
    starport: { code: port, value: 0, label: STARPORT[port.toUpperCase()] ?? T('Unknown', '未知') },
    size: digit(size, SIZE),
    atmosphere: digit(atmo, ATMOSPHERE),
    hydrographics: { code: hydro, value: h, label: Number.isNaN(h) ? T('Unknown', '未知') : scale(h, v => `About ${Math.min(v, 10) * 10}% surface liquid`, v => `约 ${Math.min(v, 10) * 10}% 表面为液体`) },
    population: { code: pop, value: p, label: Number.isNaN(p) ? T('Unknown', '未知') : p === 0 ? T('Uninhabited or a handful', '无人或零星') : scale(p, v => `Order of 10^${v} people`, v => `人口量级 10^${v}`) },
    government: digit(gov, GOVERNMENT),
    law: { code: law, value: l, label: Number.isNaN(l) ? T('Unknown', '未知') : l === 0 ? T('No legal restrictions', '几乎无法律限制') : l >= 9 ? T('Extreme law: most weapons and much else banned', '极严法律：大部分武器等均被禁止') : scale(l, v => `Law level ${v} of 9+`, v => `法律等级 ${v}（满档 9+）`) },
    tech: { code: tech, value: t, label: Number.isNaN(t) ? T('Unknown', '未知') : T(techEra(t, 'en'), techEra(t, 'zh')) },
  }
}

function techEra(t: number, lang: Lang): string {
  const eras: [number, string, string][] = [
    [0, 'Stone age', '石器时代'], [1, 'Bronze or iron age', '青铜或铁器时代'], [3, 'Renaissance', '文艺复兴'], [4, 'Industrial revolution', '工业革命'],
    [6, 'Atomic age, early computers', '原子时代，早期计算机'], [7, 'Space age, orbital flight', '太空时代，轨道飞行'], [9, 'Jump drive and gravitics', '跃迁引擎与重力技术'],
    [12, 'Average Imperial', '帝国平均'], [15, 'Highest common Imperial', '帝国常见最高'], [16, 'Beyond the Imperial norm', '超出帝国常规'],
  ]
  let label = eras[0]
  for (const era of eras) if (t >= era[0]) label = era
  return `${lang === 'en' ? 'TL' : '科技等级 '}${t}: ${lang === 'en' ? label[1] : label[2]}`
}

/** Splits the remarks into trade codes and everything else (sophont populations, ownership, notes). */
export function readRemarks(remarks: string): { trade: string[]; other: string[] } {
  const trade: string[] = [], other: string[] = []
  for (const word of remarks.split(/\s+/).filter(Boolean)) (TRADE[word] ? trade : other).push(word)
  return { trade, other }
}

/** PBG: population multiplier, planetoid belts, gas giants. */
export function readPbg(pbg: string): { multiplier: number; belts: number; giants: number } | null {
  if (!/^[0-9A-F]{3}$/i.test(pbg)) return null
  return { multiplier: ehex(pbg[0]), belts: ehex(pbg[1]), giants: ehex(pbg[2]) }
}

/** Population estimate from the population digit and the PBG multiplier. */
export function population(profile: Profile | null, pbg: string): number | null {
  const read = readPbg(pbg)
  if (!profile || !read || Number.isNaN(profile.population.value)) return null
  return Math.max(read.multiplier, profile.population.value ? 1 : 0) * 10 ** profile.population.value
}
