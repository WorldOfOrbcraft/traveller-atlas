/** Where in a source an article's statement is found, as an Orbcraft citation locator: a web source's locator names
 *  a page of it, a publication's names a section. Shared by the content pack (scripts/articles.ts) and the article
 *  page, so the two read a source the same way. */
import type { CitationLocator } from '@dajiaohuang/orbcraft/content'

export interface SourceLike { publisher?: string; url?: string; locator?: string }
export function sourceLocator(s: SourceLike): CitationLocator | undefined {
  if (!s.locator) return undefined
  return /^https?:/.test(s.publisher ?? '') || s.url ? { kind: 'page', title: s.locator } : { kind: 'book', section: s.locator }
}
