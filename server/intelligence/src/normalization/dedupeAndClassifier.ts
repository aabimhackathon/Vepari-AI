import crypto from 'node:crypto';
import { getCountryByAlpha2 } from '../../../../packages/global-registry/dist/index.js';
import type {
  BusinessImpactExplanation,
  ImportanceLevel,
  IntelligenceCategory,
  IntelligenceContentType,
  IntelligenceRecord,
  IntelligenceSubcategory,
  RecordNature,
  VerificationStatus,
} from '../contracts/types.js';

/**
 * Derive cautious, grounded business-impact guidance strictly from explicit fields.
 * Never claims every business is affected, never offers legal/tax/investment advice,
 * and never impersonates any regulator or statutory authority.
 */
export function buildCautiousBusinessImpact(input: {
  readonly category: IntelligenceCategory;
  readonly subcategory: IntelligenceSubcategory;
  readonly headline: string;
  readonly institution: string | null;
  readonly verificationStatus: VerificationStatus;
  readonly officialUrl: string;
  readonly countryNames: readonly string[];
}): BusinessImpactExplanation {
  const scopeLabel = input.countryNames.length > 0 ? input.countryNames.join(', ') : 'Global / Cross-border';
  const confirmedFacts: string[] = [
    `${input.institution ?? 'Publishing source'} issued: "${input.headline}" (Scope: ${scopeLabel}).`,
    `Current classification: ${input.verificationStatus.replace(/_/g, ' ')}.`,
  ];

  const implications: string[] = [];
  const unknowns: string[] = [
    'Applicability depends on your business constitution, turnover threshold, sector, and jurisdiction.',
  ];

  switch (input.subcategory) {
    case 'monetary_policy':
    case 'interest_rates':
    case 'central_bank':
    case 'banking_credit':
      implications.push(
        'Monetary policy or banking-capital updates may influence benchmark lending rates, working-capital borrowing costs, or credit underwriting.',
      );
      unknowns.push('Commercial bank transmission and effective date on specific credit facilities may vary.');
      break;
    case 'inflation_prices':
      implications.push(
        'Changes in consumer or wholesale price indices may affect input procurement costs, pricing strategy, and margin planning.',
      );
      break;
    case 'trade_policy':
    case 'trade_exports_imports':
    case 'supply_chain':
      implications.push(
        'Trade and tariff announcements may affect exporters, importers, customs documentation, or cross-border supplier pricing.',
      );
      unknowns.push('Exact HS-code coverage, effective dates, and bilateral exceptions must be confirmed from official notifications.');
      break;
    case 'msme_policy':
    case 'scheme_programme':
    case 'taxation_statutory':
    case 'government_notification':
      implications.push(
        'Official government or policy updates may require businesses in the covered jurisdiction to review compliance or programme eligibility.',
      );
      unknowns.push('Detailed eligibility criteria, portal open/close dates, and required filings must be verified in the official gazette or portal.');
      break;
    default:
      implications.push(
        'Macroeconomic or institutional updates provide demand, investment, and regional context for business planning.',
      );
      break;
  }

  return Object.freeze({
    confirmedFacts,
    reasonableImplications: implications,
    unknownsAndConditions: unknowns,
    recommendedOfficialSource: input.officialUrl,
    disclaimer:
      'Informational market and policy intelligence only — not legal, tax, credit-approval, or investment advice.',
  });
}

export function classifyHeadlineTopic(
  headline: string,
  summary: string | null,
  fallbackCategory: IntelligenceCategory,
  fallbackSubcategory: IntelligenceSubcategory,
): {
  readonly category: IntelligenceCategory;
  readonly subcategory: IntelligenceSubcategory;
  readonly importance: ImportanceLevel;
  readonly verificationStatus: VerificationStatus;
  readonly recordNature: RecordNature;
  readonly sectors: readonly string[];
} {
  const haystack = `${headline} ${summary ?? ''}`.toLowerCase();

  let category = fallbackCategory;
  let subcategory = fallbackSubcategory;
  let importance: ImportanceLevel = 'medium';
  let verificationStatus: VerificationStatus = 'officially_confirmed';
  let recordNature: RecordNature = 'announcement';
  const sectors: string[] = [];

  if (/\b(forecast|outlook|projection|projected|expected to)\b/.test(haystack)) {
    verificationStatus = 'forecast_or_projection';
    recordNature = 'forecast';
    subcategory = 'economic_forecast';
  } else if (/\b(consultation|draft|proposed|proposal|comment)\b/.test(haystack)) {
    verificationStatus = 'proposed_or_consultation';
    recordNature = 'proposal';
  }

  if (/\b(fomc|monetary policy|interest rate|policy rate|repo rate|inflation|cpi|wpi|central bank|macroprudential|basel)\b/.test(haystack)) {
    category = 'financial_and_regulatory';
    subcategory = /\b(monetary|fomc|rate)\b/.test(haystack) ? 'monetary_policy' : 'financial_regulation';
    importance = 'high';
    sectors.push('Banking & Credit');
  } else if (/\b(wto|tariff|export|import|trade|customs|supply chain)\b/.test(haystack)) {
    category = 'global_developments';
    subcategory = 'trade_policy';
    importance = 'high';
    sectors.push('Trade & Logistics');
  } else if (/\b(msme|udyam|startup|entrepreneur|credit guarantee|subsidy|scheme|tax|gst)\b/.test(haystack)) {
    category = 'government_and_policy';
    subcategory = /\b(msme|udyam)\b/.test(haystack)
      ? 'msme_policy'
      : /\b(gst|tax)\b/.test(haystack)
        ? 'taxation_statutory'
        : 'scheme_programme';
    importance = 'high';
    sectors.push('MSMEs & Startups');
  } else if (/\b(gdp|growth|unemployment|jobs|employment|industrial production|manufacturing)\b/.test(haystack)) {
    category = 'economy';
    subcategory = /\b(jobs|employment|unemployment)\b/.test(haystack)
      ? 'employment'
      : 'gdp_growth';
    sectors.push('Macroeconomy');
  }

  if (/\b(payment|upi|fintech|digital|ai)\b/.test(haystack)) {
    sectors.push('Digital & Payments');
  }
  if (sectors.length === 0) sectors.push('General Economy & Policy');

  return {
    category,
    subcategory,
    importance,
    verificationStatus,
    recordNature,
    sectors: [...new Set(sectors)],
  };
}

/**
 * Deterministic token fingerprint for multi-publisher event grouping.
 * Preserves separate publisher records rather than deleting one report!
 */
export function computeEventGroupId(headline: string, publishedAt: string | null): string {
  const tokens = headline
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
    .slice(0, 8)
    .sort()
    .join('|');
  const dayBucket = publishedAt ? publishedAt.slice(0, 10) : 'undated';
  const digest = crypto
    .createHash('sha256')
    .update(`${dayBucket}::${tokens || headline.toLowerCase()}`)
    .digest('hex')
    .slice(0, 16);
  return `evt-${digest}`;
}

const STOP_WORDS = new Set([
  'that', 'with', 'from', 'this', 'will', 'have', 'been', 'for', 'the', 'and',
  'into', 'about', 'under', 'over', 'after', 'amid', 'amidst', 'press', 'release',
]);

/**
 * Deduplicate identical canonical URLs from the same provider, while preserving distinct publishers
 * reporting the same event and linking them via shared duplicateGroupId and canonicalSourceId.
 */
export function dedupeAndGroupIntelligenceRecords(
  records: readonly IntelligenceRecord[],
): readonly IntelligenceRecord[] {
  const seenCanonical = new Map<string, IntelligenceRecord>();
  const deduped: IntelligenceRecord[] = [];

  for (const rec of records) {
    const key = `${rec.attribution.providerId}::${rec.canonicalUrl}`;
    if (seenCanonical.has(key)) continue;
    seenCanonical.set(key, rec);
    deduped.push(rec);
  }

  // Group events sharing duplicateGroupId; prefer official announcements as canonicalSourceId
  const groups = new Map<string, IntelligenceRecord[]>();
  for (const rec of deduped) {
    const list = groups.get(rec.duplicateGroupId) ?? [];
    list.push(rec);
    groups.set(rec.duplicateGroupId, list);
  }

  return deduped.map((rec) => {
    const peers = groups.get(rec.duplicateGroupId) ?? [rec];
    const officialPeer = peers.find(
      (p) =>
        p.contentType === 'official_announcement' ||
        p.contentType === 'policy_notification' ||
        p.reliabilityTier === 'official_government_or_central_bank',
    );
    const canonicalSourceId = officialPeer && officialPeer.id !== rec.id ? officialPeer.id : rec.canonicalSourceId;
    if (canonicalSourceId === rec.canonicalSourceId) return rec;
    return { ...rec, canonicalSourceId };
  });
}

export function resolveCountryDisplayNames(countryCodes: readonly string[]): readonly string[] {
  return countryCodes.map((code) => {
    if (code === 'WLD') return 'Global';
    if (code === 'EU') return 'Euro Area';
    const c = getCountryByAlpha2(code);
    return c?.commonName ?? code;
  });
}

export function inferCountryCodesFromText(
  text: string,
  fallbackCodes: readonly string[],
): readonly string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>(fallbackCodes);
  if (/\b(india|indian|delhi|mumbai|rbi|sebi|mospi|udyam|rupee|inr)\b/.test(lower)) matched.add('IN');
  if (/\b(united states|u\.s\.|fomc|federal reserve|dollar)\b/.test(lower)) matched.add('US');
  if (/\b(euro area|eurozone|ecb|european central bank)\b/.test(lower)) matched.add('EU');
  if (/\b(united kingdom|u\.k\.|bank of england)\b/.test(lower)) matched.add('GB');
  if (/\b(global|world|multilateral|international)\b/.test(lower)) matched.add('WLD');
  return [...matched];
}

export function classifyContentType(
  rawType: string | null | undefined,
  fallback: IntelligenceContentType,
): IntelligenceContentType {
  if (!rawType) return fallback;
  const lower = rawType.toLowerCase();
  if (lower.includes('press') || lower.includes('release')) return 'official_announcement';
  if (lower.includes('notification') || lower.includes('circular')) return 'policy_notification';
  if (lower.includes('publication') || lower.includes('report')) return 'institutional_report';
  if (lower.includes('speech') || lower.includes('interview')) return 'speech_or_interview';
  return fallback;
}
