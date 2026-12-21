import { useEffect } from 'react';
import type { BreadcrumbItem, FaqEntry } from '../types/site.ts';
import { BRAND_SHEET_SRC } from '../data/navigation.ts';

interface SeoHeadProps {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly breadcrumbs?: readonly BreadcrumbItem[];
  readonly faqs?: readonly FaqEntry[];
  readonly noIndex?: boolean;
}

function upsertMeta(selector: string, attributeName: string, attributeValue: string, content: string): void {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attributeName, attributeValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function SeoHead({ title, description, path, breadcrumbs, faqs, noIndex = false }: SeoHeadProps) {
  useEffect(() => {
    const fullTitle = title.includes('VEPARI AI') ? title : `${title} — VEPARI AI`;
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
    const imageUrl = `${origin}${BRAND_SHEET_SRC}`;

    document.title = fullTitle;
    upsertMeta('meta[name="description"]', 'name', 'description', description);
    upsertMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex,nofollow' : 'index,follow');
    upsertCanonical(canonicalUrl);

    upsertMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', imageUrl);
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'website');

    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);

    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'Organization',
        name: 'VEPARI AI',
        alternateName: 'VEPARI AI — Your AI Co-Founder',
        url: origin,
        logo: `${origin}/assets/aistudio/App_Icon_67ec17c2.png`,
        description:
          'AI-powered Business Operating System and Business Growth Network for Indian entrepreneurs.',
      },
      {
        '@type': 'WebSite',
        name: 'VEPARI AI',
        url: origin,
        inLanguage: 'en-IN',
      },
      {
        '@type': 'WebPage',
        name: fullTitle,
        description,
        url: canonicalUrl,
        inLanguage: 'en-IN',
      },
    ];

    if (breadcrumbs && breadcrumbs.length > 0) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.label,
          item: item.path ? `${origin}${item.path}` : canonicalUrl,
        })),
      });
    }

    if (faqs && faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    }

    const scriptId = 'vepari-structured-data';
    let script = document.head.querySelector<HTMLScriptElement>(`#${scriptId}`);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }, [title, description, path, breadcrumbs, faqs, noIndex]);

  return null;
}
