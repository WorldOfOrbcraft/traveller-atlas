import { usePath, useSearch } from '@dajiaohuang/orbcraft/react/shell'
export { navigate } from '@dajiaohuang/orbcraft/react/shell'
import type { Lang } from './i18n'

export type Route =
  | { page: 'map'; at?: string }
  | { page: 'world'; id: string }
  | { page: 'sector'; abbr: string }
  | { page: 'polity'; base: string }
  | { page: 'articles' }
  | { page: 'article'; id: string }
  | { page: 'about' }

export function parse(path: string, search = ''): { lang: Lang; route: Route } {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const lang: Lang = parts[0] === 'en' ? 'en' : 'zh'
  const [kind, id] = parts[0] === 'en' || parts[0] === 'zh' ? parts.slice(1) : parts
  const at = new URLSearchParams(search).get('at') ?? undefined
  switch (kind) {
    case 'world': return { lang, route: id ? { page: 'world', id } : { page: 'map' } }
    case 'sector': return { lang, route: id ? { page: 'sector', abbr: id } : { page: 'map' } }
    case 'polity': return { lang, route: id ? { page: 'polity', base: id } : { page: 'map' } }
    case 'articles': return { lang, route: { page: 'articles' } }
    case 'article': return { lang, route: id ? { page: 'article', id } : { page: 'articles' } }
    case 'about': return { lang, route: { page: 'about' } }
    default: return { lang, route: { page: 'map', at } }
  }
}

export function href(lang: Lang, route: Route): string {
  switch (route.page) {
    case 'map': return `/${lang}/${route.at ? `?at=${encodeURIComponent(route.at)}` : ''}`
    case 'world': return `/${lang}/world/${route.id}`
    case 'sector': return `/${lang}/sector/${route.abbr}`
    case 'polity': return `/${lang}/polity/${route.base}`
    case 'articles': return `/${lang}/articles`
    case 'article': return `/${lang}/article/${route.id}`
    case 'about': return `/${lang}/about`
  }
}

export function useLocation() {
  return parse(usePath(), useSearch())
}
