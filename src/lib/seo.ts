import {
  CANONICAL_HOME_URL,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  SeoViewMode,
  VIEW_SEO_META,
} from '../data/seoData';

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Synchronizes document title, meta description, robots directive, Open Graph,
 * Twitter Card metadata, and canonical URL for the active client view.
 * Always keeps the public homepage indexable on https://www.sarbodaya.com.np/
 * and marks private/interactive/verification workspaces as noindex, nofollow.
 */
export function syncDocumentSeo(viewMode: SeoViewMode): void {
  if (typeof document === 'undefined') return;

  const meta = VIEW_SEO_META[viewMode] ?? {
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    robots: 'index, follow' as const,
  };

  document.title = meta.title;
  upsertMetaTag('meta[name="description"]', 'name', 'description', meta.description);
  upsertMetaTag('meta[name="robots"]', 'name', 'robots', meta.robots);
  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', meta.description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', CANONICAL_HOME_URL);
  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
  upsertCanonicalLink(CANONICAL_HOME_URL);
}
