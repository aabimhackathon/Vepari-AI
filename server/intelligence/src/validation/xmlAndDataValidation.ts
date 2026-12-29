import { getCountryByAlpha2, getCountryByAlpha3 } from '../../../../packages/global-registry/dist/index.js';
import type { PolicyLifecycleStatus } from '../contracts/types.js';
import { IntelligenceError, sanitizeExternalReferenceUrl } from '../security/authAndLimits.js';

export interface ParsedFeedItem {
  readonly title: string;
  readonly link: string;
  readonly description: string | null;
  readonly publishedAt: string | null;
  readonly categories: readonly string[];
  readonly guid: string | null;
}

const MAX_XML_BYTES = 524_288; // 512 KB hard safety ceiling
const MAX_FEED_ITEMS = 40;

/**
 * Decode standard XML and numeric HTML entities safely and strip all HTML markup.
 */
export function stripHtmlAndControlChars(raw: string | null | undefined, maxLen: number = 600): string {
  if (!raw || typeof raw !== 'string') return '';

  // Remove CDATA wrappers cleanly before stripping tags
  let text = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');

  // Decode named & numeric entities (bounded single-pass)
  text = text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d{1,6});/g, (_, dec: string) => {
      const code = Number(dec);
      return Number.isSafeInteger(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isSafeInteger(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    });

  // Drop scripts/styles completely, then any remaining HTML tags
  text = text
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > maxLen) {
    return `${text.slice(0, maxLen - 1).trimEnd()}…`;
  }
  return text;
}

/**
 * Normalize RSS 2.0 / RSS 1.0 RDF / Atom feed XML without external entity expansion (XXE-safe).
 */
export function parseSafeRssOrAtomXml(
  xmlText: string,
  options?: { readonly upgradeHttpForHosts?: readonly string[] },
): readonly ParsedFeedItem[] {
  if (typeof xmlText !== 'string' || Buffer.byteLength(xmlText, 'utf8') > MAX_XML_BYTES) {
    throw new IntelligenceError(
      { code: 'INVALID_PROVIDER_RESPONSE', message: 'Upstream RSS/XML payload exceeded safe size limit.' },
      502,
    );
  }
  if (/<!ENTITY\b/i.test(xmlText)) {
    throw new IntelligenceError(
      { code: 'INVALID_PROVIDER_RESPONSE', message: 'Disallowed XML entity declaration rejected.' },
      502,
    );
  }

  const items: ParsedFeedItem[] = [];
  const itemMatches = xmlText.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)>/gi) ?? [];

  for (const block of itemMatches.slice(0, MAX_FEED_ITEMS)) {
    const titleRaw = extractTag(block, 'title') ?? extractTag(block, 'dc:title');
    const title = stripHtmlAndControlChars(titleRaw, 280);
    if (!title) continue;

    // RSS <link>text</link> or Atom <link href="..." />
    const linkText = extractTag(block, 'link');
    const atomHref = block.match(/<link\b[^>]*\bhref=["']([^"']+)["']/i)?.[1] ?? null;
    const rawLink = stripHtmlAndControlChars(linkText || atomHref || '', 1500);
    const link = sanitizeExternalReferenceUrl(rawLink, options);
    if (!link) continue;

    const descRaw =
      extractTag(block, 'description') ??
      extractTag(block, 'summary') ??
      extractTag(block, 'dc:description');
    const desc = stripHtmlAndControlChars(descRaw, 420);

    const dateRaw =
      extractTag(block, 'pubDate') ??
      extractTag(block, 'dc:date') ??
      extractTag(block, 'published') ??
      extractTag(block, 'updated');
    const publishedAt = parseFeedTimestampToIso(stripHtmlAndControlChars(dateRaw, 80));

    const categoryMatches = [...block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)];
    const categories = categoryMatches
      .map((m) => stripHtmlAndControlChars(m[1], 80))
      .filter(Boolean);

    const guidRaw = extractTag(block, 'guid') ?? extractTag(block, 'id');
    const guid = stripHtmlAndControlChars(guidRaw, 500) || null;

    items.push({
      title,
      link,
      description: desc || null,
      publishedAt,
      categories,
      guid,
    });
  }

  return items;
}

function extractTag(block: string, tagName: string): string | null {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i').exec(block);
  return match?.[1] ?? null;
}

/**
 * Parse RFC-822, RFC-3339, or ISO-8601 timestamps into strict UTC ISO strings.
 * Returns null rather than fabricating a timestamp when absent or unparseable.
 */
export function parseFeedTimestampToIso(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const ms = Date.parse(cleaned);
  if (!Number.isFinite(ms)) return null;
  // Sanity bounds: 1990-01-01 to 2035-12-31
  if (ms < Date.UTC(1990, 0, 1) || ms > Date.UTC(2035, 11, 31)) return null;
  return new Date(ms).toISOString();
}

/**
 * Strip tracking parameters and standardize safe canonical URLs for deduplication.
 */
export function normalizeCanonicalUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];
  for (const param of dropParams) {
    parsed.searchParams.delete(param);
  }
  parsed.hash = '';
  parsed.pathname = parsed.pathname.replace(/\/{2,}/g, '/');
  return parsed.toString();
}

/**
 * Validate ISO country code (alpha-2 like IN, US, GB or alpha-3 like IND, USA, GBR, or WLD)
 * against @vepari/global-registry.
 */
export function normalizeCountryFilter(code: string | null | undefined): {
  readonly alpha2: string;
  readonly alpha3: string;
  readonly name: string;
} | null {
  if (!code || typeof code !== 'string') return null;
  const upper = code.trim().toUpperCase();
  if (upper === 'WLD' || upper === 'WORLD' || upper === 'GLOBAL') {
    return { alpha2: 'WLD', alpha3: 'WLD', name: 'World / Global' };
  }
  if (/^[A-Z]{2}$/.test(upper)) {
    const rec = getCountryByAlpha2(upper);
    if (!rec) return null;
    return { alpha2: rec.alpha2, alpha3: rec.alpha3, name: rec.commonName };
  }
  if (/^[A-Z]{3}$/.test(upper)) {
    const rec = getCountryByAlpha3(upper);
    if (!rec) return null;
    return { alpha2: rec.alpha2, alpha3: rec.alpha3, name: rec.commonName };
  }
  return null;
}

export function validateIsoDateParam(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return trimmed;
}

export function validateBoundedInteger(
  raw: string | null | undefined,
  defaultValue: number,
  min: number,
  max: number,
): number {
  if (raw === null || raw === undefined || raw.trim() === '') return defaultValue;
  if (!/^\d+$/.test(raw.trim())) {
    throw new IntelligenceError(
      { code: 'INVALID_PARAMETER', message: `Expected positive integer between ${min} and ${max}.` },
      400,
    );
  }
  const n = Number(raw.trim());
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new IntelligenceError(
      { code: 'INVALID_PARAMETER', message: `Parameter must be between ${min} and ${max}.` },
      400,
    );
  }
  return n;
}

export function validateSearchQuery(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = stripHtmlAndControlChars(raw, 100);
  if (cleaned.length > 100) return cleaned.slice(0, 100);
  return cleaned;
}

export function formatFixedDecimal(raw: unknown, maxDecimals: number = 4): string | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const fixed = Number(raw.toFixed(maxDecimals));
    return String(fixed);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return null;
    return String(Number(num.toFixed(maxDecimals)));
  }
  return null;
}

const VALID_POLICY_STATUSES = new Set<PolicyLifecycleStatus>([
  'draft',
  'proposed',
  'announced',
  'notified',
  'open_for_applications',
  'active',
  'temporarily_suspended',
  'closed',
  'expired',
  'withdrawn',
  'superseded',
  'unknown',
]);

export function validatePolicyStatus(status: string): PolicyLifecycleStatus {
  const lower = status.trim().toLowerCase() as PolicyLifecycleStatus;
  return VALID_POLICY_STATUSES.has(lower) ? lower : 'unknown';
}

export function monthNameToNumber(monthName: string): number | null {
  const months: Record<string, number> = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
  };
  return months[monthName.trim().toLowerCase()] ?? null;
}
