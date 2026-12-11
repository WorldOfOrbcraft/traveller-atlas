/** Chinese renderings of the polity and allegiance names the data gives in English. Names without one stay in
 *  English. The renderings are this site's (editorial), not an official translation. */
import type { Lang } from './i18n'

const POLITIES: Record<string, string> = {
  Im: '第三帝国', Zh: '佐丹尼执政国', As: '阿斯兰统阶', So: '索罗曼尼联邦', Va: '瓦格尔诸国', Na: '无归属',
  SwCf: '剑之世界联邦', DaCf: '达里安联邦', Jp: '尤利安保护国', CoLg: '科雷拉联盟', GlFe: '微光漂流联邦', FlLe: '弗洛里安联盟',
}
const PARTS: [RegExp, string][] = [
  [/^Third Imperium/, '第三帝国'], [/^Zhodani Consulate/, '佐丹尼执政国'], [/^Aslan Hierate/, '阿斯兰统阶'],
  [/^Solomani Confederation/, '索罗曼尼联邦'], [/^Non-Aligned/, '无归属'], [/^Client state/, '附庸国'],
  [/Domain of /, '领域：'], [/Human-dominated/, '人类为主'], [/Vargr-dominated/, '瓦格尔为主'], [/Aslan-dominated/, '阿斯兰为主'],
  [/unclaimed/, '无主'], [/single multiple-world clan dominates/, '单一多世界氏族主导'], [/multiple clans/, '多氏族'],
  [/Julian Protectorate/, '尤利安保护国'], [/Sword Worlds Confederation/, '剑之世界联邦'], [/Darrian Confederation/, '达里安联邦'],
]

export function polityName(base: string, english: string, lang: Lang): string {
  return lang === 'zh' ? POLITIES[base] ?? english : english
}
export function allegianceName(english: string, lang: Lang): string {
  if (lang === 'en') return english
  let out = english
  for (const [pattern, zh] of PARTS) out = out.replace(pattern, zh)
  return out.replace(/, /g, '，')
}
