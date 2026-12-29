import type { IntelligenceRecord } from '../../../../server/intelligence/dist/contracts/types.js';
import type {
  BusinessIntelligenceProfile,
  MonitoringRule,
  RelevanceAssessment,
  RelevanceBand,
  RelevanceFactorBreakdown,
} from '../contracts/types.js';
import { SectorCatalogRegistry, sharedSectorCatalog } from '../sectors/sectorCatalog.js';

/**
 * Explicit, transparent Phase 04 relevance factor budget (sums to 100 max):
 * - Geographic applicability (country, region, state/city, or multilateral WLD)  max 18
 * - Broad Sector match (direct record sectors OR sector keyword signal)           max 18
 * - Business Activity & Product/Service fit                                      max 12
 * - Topic & Rule Keyword match                                                   max 14
 * - Policy / MSME / Grant / Scheme fit                                           max 10
 * - Financial / Tax / Banking / Regulatory fit                                   max  8
 * - Business Size & Trade Mode (MSME, startup, exporter/importer)                max  6
 * - Source Reliability Tier                                                      max  6
 * - Recency Decay (based on publishedAt when present, or explicit note)          max  4
 * - Headline Importance Level                                                    max  4
 * Total capped in [0, 100].
 */
export const RELEVANCE_FACTOR_CAPS = {
  geographic: 18,
  sector: 18,
  activity: 12,
  keyword: 14,
  policy: 10,
  financialRegulatory: 8,
  businessSize: 6,
  sourceReliability: 6,
  recency: 4,
  importance: 4,
} as const;

export function classifyRelevanceBand(overallScore: number): RelevanceBand {
  if (overallScore >= 70) return 'highly_relevant';
  if (overallScore >= 45) return 'relevant';
  if (overallScore >= 25) return 'potentially_relevant';
  return 'not_relevant';
}

function buildSearchableText(record: IntelligenceRecord): string {
  return [
    record.headline,
    record.summary ?? '',
    record.sourceName,
    record.institution ?? '',
    record.region,
    record.category,
    record.subcategory,
    record.sectors.join(' '),
    record.relatedEntities.join(' '),
    record.relatedIndicators.join(' '),
  ]
    .join(' ')
    .toLowerCase();
}

function containsWholeOrPrefixToken(searchable: string, token: string): boolean {
  const clean = token.trim().toLowerCase();
  if (clean.length < 2) return false;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(searchable);
}

export function evaluateRecordRelevance(options: {
  readonly record: IntelligenceRecord;
  readonly profile: BusinessIntelligenceProfile;
  readonly activeRules?: readonly MonitoringRule[];
  readonly sectorCatalog?: SectorCatalogRegistry;
  readonly nowMs?: number;
}): RelevanceAssessment {
  const { record, profile } = options;
  const catalog = options.sectorCatalog ?? sharedSectorCatalog;
  const nowMs = options.nowMs ?? Date.now();
  const text = buildSearchableText(record);

  const reasons: string[] = [];
  const limitations: string[] = [];
  const matchedRuleIds: string[] = [];
  const matchedSectors = new Set<string>();
  const matchedCountries = new Set<string>();
  const matchedKeywords = new Set<string>();

  // 1. Geographic Match (0..18)
  let geographicScore = 0;
  const targetCountries = new Set<string>([profile.countryCode.toUpperCase()]);
  for (const mkt of profile.targetMarkets) {
    if (/^[A-Za-z]{2,3}$/.test(mkt)) targetCountries.add(mkt.toUpperCase());
  }
  const activeRules = (options.activeRules ?? []).filter((r) => !r.isPaused);
  for (const r of activeRules) {
    for (const c of r.countries) targetCountries.add(c.toUpperCase());
  }

  for (const cc of record.countryCodes) {
    const upper = cc.toUpperCase();
    if (upper === profile.countryCode.toUpperCase()) {
      matchedCountries.add(upper);
      geographicScore = RELEVANCE_FACTOR_CAPS.geographic;
    } else if (upper !== 'WLD' && targetCountries.has(upper)) {
      matchedCountries.add(upper);
      geographicScore = Math.max(geographicScore, 14);
    }
  }
  if (
    profile.jurisdictionOrState &&
    containsWholeOrPrefixToken(text, profile.jurisdictionOrState)
  ) {
    geographicScore = RELEVANCE_FACTOR_CAPS.geographic;
    reasons.push(`Mentions your jurisdiction/state (${profile.jurisdictionOrState}).`);
  } else if (matchedCountries.size > 0) {
    reasons.push(`Covers ${[...matchedCountries].join(', ')} matching your business & target markets.`);
  } else if (record.countryCodes.includes('WLD')) {
    matchedCountries.add('WLD');
    geographicScore = profile.exportImportInvolvement !== 'none' ? 11 : 7;
    reasons.push(
      profile.exportImportInvolvement !== 'none'
        ? 'Global multilateral release relevant to your cross-border trade exposure.'
        : 'Global macroeconomic release providing wider market context.',
    );
  } else {
    limitations.push(
      `Geographic scope (${record.countryCodes.join(', ') || record.region}) does not directly target ${profile.countryCode}.`,
    );
  }

  // 2. Sector Match (0..18)
  let sectorScore = 0;
  const businessSectorIds = new Set<string>([
    profile.primarySector,
    ...profile.secondarySectors,
  ]);
  for (const rule of activeRules) {
    for (const s of rule.sectors) businessSectorIds.add(s);
  }

  const recordSectorsLower = new Set(record.sectors.map((s) => s.toLowerCase()));
  for (const secId of businessSectorIds) {
    const def = catalog.resolveFlexibleSector(secId);
    const directRecordMatch =
      recordSectorsLower.has(def.id) ||
      recordSectorsLower.has(def.label.toLowerCase()) ||
      record.sectors.some((rs) => def.keywords.some((kw) => rs.toLowerCase().includes(kw)));

    const keywordHits = def.keywords.filter((kw) => containsWholeOrPrefixToken(text, kw));
    if (directRecordMatch) {
      matchedSectors.add(def.id);
      sectorScore = Math.max(sectorScore, secId === profile.primarySector ? 18 : 14);
    } else if (keywordHits.length >= 2) {
      matchedSectors.add(def.id);
      sectorScore = Math.max(sectorScore, secId === profile.primarySector ? 15 : 11);
    } else if (keywordHits.length === 1) {
      matchedSectors.add(def.id);
      sectorScore = Math.max(sectorScore, secId === profile.primarySector ? 10 : 8);
    }
  }
  if (matchedSectors.size > 0) {
    reasons.push(`Aligns with monitored sector signals (${[...matchedSectors].join(', ')}).`);
  } else if (
    record.sectors.some((s) => s.toLowerCase() === 'all' || s.toLowerCase() === 'cross_sector')
  ) {
    sectorScore = 7;
    reasons.push('Broad cross-sector official development applicable across businesses.');
  } else {
    limitations.push(
      'Matched at broad Phase 04 sector level only; granular industry activity taxonomy arrives in Phase 05.',
    );
  }

  // 3. Business Activity & Products/Services Match (0..12)
  let activityScore = 0;
  const activityTokens = [...profile.businessActivities, ...profile.productsAndServices];
  const matchedActivities: string[] = [];
  for (const token of activityTokens) {
    if (containsWholeOrPrefixToken(text, token)) {
      matchedActivities.push(token);
      matchedKeywords.add(token);
    }
  }
  if (matchedActivities.length >= 2) {
    activityScore = RELEVANCE_FACTOR_CAPS.activity;
  } else if (matchedActivities.length === 1) {
    activityScore = 8;
  }
  if (matchedActivities.length > 0) {
    reasons.push(`References your stated business activities/offerings (${matchedActivities.slice(0, 3).join(', ')}).`);
  }

  // 4. Topic & Custom Rule Keyword Match (0..14)
  let keywordScore = 0;
  const ruleMatchedKeywords: string[] = [];
  for (const rule of activeRules) {
    const excludedHit = rule.excludedKeywords.some((ex) => containsWholeOrPrefixToken(text, ex));
    if (excludedHit) continue;
    const countryOk =
      rule.countries.length === 0 ||
      rule.countries.some((c) => record.countryCodes.includes(c.toUpperCase()));
    const catOk = rule.categories.length === 0 || rule.categories.includes(record.category);
    const officialOk =
      !rule.officialSourcesOnly ||
      record.verificationStatus === 'officially_confirmed' ||
      record.reliabilityTier === 'official_government_or_central_bank' ||
      record.reliabilityTier === 'multilateral_institution';

    if (!countryOk || !catOk || !officialOk) continue;

    const ruleKwHits = rule.keywords.filter((kw) => containsWholeOrPrefixToken(text, kw));
    const sectorOk =
      rule.sectors.length === 0 ||
      rule.sectors.some((s) => matchedSectors.has(s) || containsWholeOrPrefixToken(text, s));

    if (
      (rule.keywords.length === 0 && (sectorOk || countryOk)) ||
      ruleKwHits.length > 0
    ) {
      matchedRuleIds.push(rule.id);
      for (const kw of ruleKwHits) {
        matchedKeywords.add(kw);
        ruleMatchedKeywords.push(kw);
      }
    }
  }
  for (const interest of profile.regulatoryAndPolicyInterests) {
    if (containsWholeOrPrefixToken(text, interest)) {
      matchedKeywords.add(interest);
      ruleMatchedKeywords.push(interest);
    }
  }
  if (ruleMatchedKeywords.length >= 3) {
    keywordScore = RELEVANCE_FACTOR_CAPS.keyword;
  } else if (ruleMatchedKeywords.length === 2) {
    keywordScore = 11;
  } else if (ruleMatchedKeywords.length === 1) {
    keywordScore = 7;
  } else if (matchedRuleIds.length > 0) {
    keywordScore = 5;
  }
  if (ruleMatchedKeywords.length > 0) {
    reasons.push(`Matched monitored keywords/topics (${[...new Set(ruleMatchedKeywords)].slice(0, 4).join(', ')}).`);
  }

  // 5. Policy / Scheme / Funding Applicability (0..10)
  let policyScore = 0;
  if (
    record.category === 'government_and_policy' ||
    ['scheme_programme', 'msme_policy', 'startup_policy', 'eligibility_and_subsidy', 'funding_investment'].includes(
      record.subcategory,
    )
  ) {
    policyScore = 8;
    if (
      containsWholeOrPrefixToken(text, 'msme') ||
      containsWholeOrPrefixToken(text, 'udyam') ||
      containsWholeOrPrefixToken(text, 'scheme') ||
      containsWholeOrPrefixToken(text, 'grant') ||
      containsWholeOrPrefixToken(text, 'subsidy')
    ) {
      policyScore = RELEVANCE_FACTOR_CAPS.policy;
      reasons.push('Covers government policy, MSME programme, or funding eligibility updates.');
    } else if (profile.monitoredCategories.includes('government_and_policy')) {
      reasons.push('Matches your monitored Government & Policy category.');
    }
  } else if (profile.monitoredCategories.includes(record.category)) {
    policyScore = 4;
  }

  // 6. Financial / Tax / Regulatory Applicability (0..8)
  let financialRegulatoryScore = 0;
  if (
    record.category === 'financial_and_regulatory' ||
    [
      'taxation_statutory',
      'central_bank',
      'banking_credit',
      'financial_regulation',
      'interest_rates',
      'monetary_policy',
      'inflation_prices',
    ].includes(record.subcategory)
  ) {
    financialRegulatoryScore = 6;
    if (
      containsWholeOrPrefixToken(text, 'gst') ||
      containsWholeOrPrefixToken(text, 'tax') ||
      containsWholeOrPrefixToken(text, 'credit') ||
      containsWholeOrPrefixToken(text, 'repo rate') ||
      containsWholeOrPrefixToken(text, 'compliance')
    ) {
      financialRegulatoryScore = RELEVANCE_FACTOR_CAPS.financialRegulatory;
      reasons.push('Addresses tax, credit, banking rate, or statutory compliance parameters.');
    }
  }

  // 7. Business Size & Trade Mode Match (0..6)
  let businessSizeScore = 0;
  if (
    (profile.businessSize === 'micro' ||
      profile.businessSize === 'small' ||
      profile.businessSize === 'medium') &&
    (containsWholeOrPrefixToken(text, 'msme') ||
      containsWholeOrPrefixToken(text, 'small business') ||
      containsWholeOrPrefixToken(text, 'udyam'))
  ) {
    businessSizeScore = 5;
    reasons.push(`Directly references MSME / ${profile.businessSize}-enterprise considerations.`);
  } else if (
    profile.businessSize === 'aspiring_or_idea' &&
    (containsWholeOrPrefixToken(text, 'startup') ||
      containsWholeOrPrefixToken(text, 'registration') ||
      containsWholeOrPrefixToken(text, 'entrepreneur'))
  ) {
    businessSizeScore = 5;
    reasons.push('Addresses early-stage founder / business registration topics.');
  }
  if (
    profile.exportImportInvolvement !== 'none' &&
    (containsWholeOrPrefixToken(text, 'export') ||
      containsWholeOrPrefixToken(text, 'import') ||
      containsWholeOrPrefixToken(text, 'tariff') ||
      containsWholeOrPrefixToken(text, 'customs') ||
      record.subcategory === 'trade_exports_imports' ||
      record.subcategory === 'trade_policy')
  ) {
    businessSizeScore = Math.min(RELEVANCE_FACTOR_CAPS.businessSize, businessSizeScore + 4);
    reasons.push(`Relevant to your cross-border trade profile (${profile.exportImportInvolvement}).`);
  }

  // 8. Source Reliability Tier (0..6)
  let sourceReliabilityScore = 2;
  if (record.reliabilityTier === 'official_government_or_central_bank') {
    sourceReliabilityScore = 6;
  } else if (record.reliabilityTier === 'multilateral_institution') {
    sourceReliabilityScore = 5;
  } else if (record.reliabilityTier === 'authorised_statistical_agency') {
    sourceReliabilityScore = 5;
  } else if (record.reliabilityTier === 'reputable_news_publisher') {
    sourceReliabilityScore = 3;
    limitations.push('Secondary news report; verify final notification on the official authority portal.');
  }

  // 9. Recency Decay (0..4) — never uses stale cache retrieval timestamp as fresh publication
  let recencyScore = 1;
  if (!record.publishedAt) {
    limitations.push('Source did not supply an explicit publication timestamp; scored conservatively on recency.');
  } else {
    const pubMs = Date.parse(record.publishedAt);
    if (Number.isFinite(pubMs)) {
      const ageHours = Math.max(0, (nowMs - pubMs) / (1000 * 60 * 60));
      if (ageHours <= 48) recencyScore = 4;
      else if (ageHours <= 168) recencyScore = 3;
      else if (ageHours <= 720) recencyScore = 2;
      else recencyScore = 1;
    }
  }
  if (record.freshness === 'stale' || record.freshness === 'cached') {
    limitations.push(`Record freshness state is "${record.freshness}"; verify latest official amendments.`);
  }

  // 10. Importance Weight (0..4)
  const importanceScore =
    record.importance === 'high' ? 4 : record.importance === 'medium' ? 2 : 1;

  if (
    record.verificationStatus === 'proposed_or_consultation' ||
    record.verificationStatus === 'forecast_or_projection'
  ) {
    limitations.push(
      `Record status is "${record.verificationStatus}" — this is not yet a confirmed statutory change.`,
    );
  }

  const factorBreakdown: RelevanceFactorBreakdown = {
    geographicScore,
    sectorScore,
    activityScore,
    keywordScore,
    policyScore,
    financialRegulatoryScore,
    businessSizeScore,
    sourceReliabilityScore,
    recencyScore,
    importanceScore,
  };

  const rawTotal =
    geographicScore +
    sectorScore +
    activityScore +
    keywordScore +
    policyScore +
    financialRegulatoryScore +
    businessSizeScore +
    sourceReliabilityScore +
    recencyScore +
    importanceScore;

  const overallScore = Math.max(0, Math.min(100, Math.round(rawTotal)));
  const band = classifyRelevanceBand(overallScore);

  if (reasons.length === 0) {
    reasons.push('General monitoring match based on source reliability and monitored macro categories.');
  }

  return {
    recordId: record.id,
    overallScore,
    band,
    matchedRuleIds,
    matchedSectors: [...matchedSectors],
    matchedCountries: [...matchedCountries],
    matchedKeywords: [...matchedKeywords],
    factorBreakdown,
    explanationReasons: reasons,
    confidenceLimitations: limitations,
    evaluatedAt: new Date(nowMs).toISOString(),
  };
}
