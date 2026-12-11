import { useEffect, useState } from 'react'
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

export function navigate(to: string) {
  history.pushState(null, '', to)
  dispatchEvent(new PopStateEvent('popstate'))
  scrollTo(0, 0)
}

export function useLocation() {
  const [loc, setLoc] = useState(() => parse(location.pathname, location.search))
  useEffect(() => {
    const update = () => setLoc(parse(location.pathname, location.search))
    addEventListener('popstate', update)
    return () => removeEventListener('popstate', update)
  }, [])
  return loc
}

/** A click handler for internal links: plain clicks navigate in place, modified clicks open as usual. */
export function onLink(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const a = event.currentTarget
  if (a.origin !== location.origin) return
  event.preventDefault()
  navigate(a.pathname + a.search)
}
