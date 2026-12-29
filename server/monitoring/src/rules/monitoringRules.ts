import crypto from 'node:crypto';
import type {
  ImportanceLevel,
  IntelligenceCategory,
} from '../../../../server/intelligence/dist/contracts/types.js';
import type {
  BusinessIntelligenceProfile,
  MonitoringPresetId,
  MonitoringRule,
  NotificationChannel,
  NotificationFrequency,
} from '../contracts/types.js';
import {
  MonitoringError,
  sanitizePlainText,
  sanitizeStringList,
} from '../security/monitoringSecurity.js';
import { sharedSectorCatalog } from '../sectors/sectorCatalog.js';

export const MONITORING_RULE_LIMITS = {
  maxRulesPerBusiness: 25,
  maxKeywordsPerRule: 20,
  maxExcludedKeywordsPerRule: 15,
  maxCountriesPerRule: 25,
  maxSectorsPerRule: 10,
  minCooldownMinutes: 15,
  maxCooldownMinutes: 10_080, // 7 days
} as const;

export interface MonitoringPresetDefinition {
  readonly presetId: MonitoringPresetId;
  readonly name: string;
  readonly description: string;
  readonly defaultCategories: readonly IntelligenceCategory[];
  readonly defaultKeywords: readonly string[];
  readonly defaultCountries: readonly string[];
  readonly defaultOfficialSourcesOnly: boolean;
  readonly defaultMinimumImportance: ImportanceLevel;
  readonly defaultMinimumRelevanceScore: number;
  readonly defaultCooldownMinutes: number;
}

export const MONITORING_PRESETS: readonly MonitoringPresetDefinition[] = [
  {
    presetId: 'my_business_sector',
    name: 'My Business Sector Updates',
    description: 'Tracks policy, economic, and industry developments matching your configured primary and secondary sectors.',
    defaultCategories: ['economy', 'government_and_policy', 'business_and_industry'],
    defaultKeywords: [],
    defaultCountries: [],
    defaultOfficialSourcesOnly: false,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 45,
    defaultCooldownMinutes: 180,
  },
  {
    presetId: 'government_and_msme',
    name: 'Government & MSME Announcements',
    description: 'Official PIB releases, Udyam/MSME programmes, subsidies, and government policy circulars.',
    defaultCategories: ['government_and_policy'],
    defaultKeywords: ['msme', 'udyam', 'ministry', 'scheme', 'subsidy', 'policy'],
    defaultCountries: ['IN'],
    defaultOfficialSourcesOnly: true,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 45,
    defaultCooldownMinutes: 120,
  },
  {
    presetId: 'funding_and_financial',
    name: 'Funding, Grants & Capital Support',
    description: 'Tracks government credit guarantees, SIDBI/startup funds, grants, and investment policy developments.',
    defaultCategories: ['government_and_policy', 'financial_and_regulatory', 'business_and_industry'],
    defaultKeywords: ['funding', 'grant', 'credit guarantee', 'cgtmse', 'seed fund', 'sidbi'],
    defaultCountries: ['IN', 'WLD'],
    defaultOfficialSourcesOnly: false,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 50,
    defaultCooldownMinutes: 240,
  },
  {
    presetId: 'tax_and_regulatory',
    name: 'Tax, GST & Statutory Compliance',
    description: 'Monitors taxation notifications, GST Council updates, filing deadlines, and statutory compliance announcements.',
    defaultCategories: ['financial_and_regulatory', 'government_and_policy'],
    defaultKeywords: ['gst', 'tax', 'cbdt', 'cbic', 'mca', 'compliance', 'filing'],
    defaultCountries: ['IN'],
    defaultOfficialSourcesOnly: true,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 45,
    defaultCooldownMinutes: 120,
  },
  {
    presetId: 'export_and_import',
    name: 'Export, Import & Trade Policy',
    description: 'Follows DGFT foreign trade updates, customs tariffs, WTO announcements, and export promotion incentives.',
    defaultCategories: ['global_developments', 'government_and_policy', 'economy'],
    defaultKeywords: ['export', 'import', 'tariff', 'customs', 'dgft', 'wto', 'trade'],
    defaultCountries: ['IN', 'WLD'],
    defaultOfficialSourcesOnly: false,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 45,
    defaultCooldownMinutes: 240,
  },
  {
    presetId: 'banking_and_credit',
    name: 'Banking, Interest Rates & Credit',
    description: 'Monitors central bank monetary policy announcements (RBI, Fed, ECB, BIS), repo rate changes, and MSME credit guidelines.',
    defaultCategories: ['financial_and_regulatory', 'economy'],
    defaultKeywords: ['interest rate', 'repo rate', 'monetary policy', 'credit', 'central bank', 'inflation'],
    defaultCountries: ['IN', 'WLD'],
    defaultOfficialSourcesOnly: true,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 45,
    defaultCooldownMinutes: 240,
  },
  {
    presetId: 'relevant_global',
    name: 'Relevant Global Developments',
    description: 'Multilateral economic outlook, cross-border payment regulation, and global trade shifts affecting businesses.',
    defaultCategories: ['global_developments', 'economy'],
    defaultKeywords: ['global', 'world bank', 'wto', 'supply chain', 'commodity'],
    defaultCountries: ['WLD'],
    defaultOfficialSourcesOnly: true,
    defaultMinimumImportance: 'high',
    defaultMinimumRelevanceScore: 55,
    defaultCooldownMinutes: 360,
  },
  {
    presetId: 'selected_countries_markets',
    name: 'Selected Target Countries & Markets',
    description: 'Monitors official policy and economic releases across your configured export/expansion target markets.',
    defaultCategories: ['economy', 'government_and_policy', 'global_developments'],
    defaultKeywords: ['trade', 'policy', 'inflation', 'gdp'],
    defaultCountries: [],
    defaultOfficialSourcesOnly: true,
    defaultMinimumImportance: 'medium',
    defaultMinimumRelevanceScore: 50,
    defaultCooldownMinutes: 360,
  },
] as const;

const ALLOWED_CATEGORIES = new Set<IntelligenceCategory>([
  'economy',
  'government_and_policy',
  'business_and_industry',
  'financial_and_regulatory',
  'global_developments',
]);

const ALLOWED_CHANNELS = new Set<NotificationChannel>(['in_app', 'web_push', 'email', 'mobile_push']);
const ALLOWED_FREQUENCIES = new Set<NotificationFrequency>([
  'immediate',
  'daily_digest',
  'weekly_digest',
]);
const ALLOWED_IMPORTANCE = new Set<ImportanceLevel>(['high', 'medium', 'low']);

export interface CreateOrUpdateRuleInput {
  readonly name: string;
  readonly presetId?: MonitoringPresetId | null;
  readonly isPaused?: boolean;
  readonly countries?: readonly string[];
  readonly sectors?: readonly string[];
  readonly categories?: readonly IntelligenceCategory[];
  readonly keywords?: readonly string[];
  readonly excludedKeywords?: readonly string[];
  readonly minimumImportance?: ImportanceLevel;
  readonly minimumRelevanceScore?: number;
  readonly officialSourcesOnly?: boolean;
  readonly deliveryChannels?: readonly NotificationChannel[];
  readonly frequency?: NotificationFrequency;
  readonly cooldownMinutes?: number;
}

export function buildPresetRuleInput(
  presetId: MonitoringPresetId,
  profile: BusinessIntelligenceProfile,
): CreateOrUpdateRuleInput {
  const preset = MONITORING_PRESETS.find((p) => p.presetId === presetId);
  if (!preset) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: `Unknown monitoring preset "${presetId}".` },
      400,
    );
  }

  let countries: readonly string[] = preset.defaultCountries;
  let sectors: readonly string[] = [profile.primarySector];
  let keywords: readonly string[] = preset.defaultKeywords;

  if (presetId === 'my_business_sector') {
    const sectorDef = sharedSectorCatalog.resolveFlexibleSector(profile.primarySector);
    countries = [profile.countryCode, ...profile.targetMarkets.slice(0, 4)];
    sectors = [profile.primarySector, ...profile.secondarySectors.slice(0, 3)];
    keywords = sectorDef.keywords.slice(0, 6);
  } else if (presetId === 'selected_countries_markets') {
    countries =
      profile.targetMarkets.length > 0
        ? profile.targetMarkets
        : [profile.countryCode, 'WLD'];
  } else if (countries.length === 0) {
    countries = [profile.countryCode];
  }

  return {
    name: preset.name,
    presetId: preset.presetId,
    isPaused: false,
    countries,
    sectors,
    categories: preset.defaultCategories,
    keywords,
    excludedKeywords: [],
    minimumImportance: preset.defaultMinimumImportance,
    minimumRelevanceScore: preset.defaultMinimumRelevanceScore,
    officialSourcesOnly: preset.defaultOfficialSourcesOnly,
    deliveryChannels: ['in_app'],
    frequency: 'immediate',
    cooldownMinutes: preset.defaultCooldownMinutes,
  };
}

export function validateAndBuildMonitoringRule(options: {
  readonly input: CreateOrUpdateRuleInput;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly existingRuleCount: number;
  readonly existingRule?: MonitoringRule;
  readonly nowIso?: string;
}): MonitoringRule {
  const { input, businessId, ownerUid, existingRule } = options;
  const nowIso = options.nowIso ?? new Date().toISOString();

  if (!existingRule && options.existingRuleCount >= MONITORING_RULE_LIMITS.maxRulesPerBusiness) {
    throw new MonitoringError(
      {
        code: 'INVALID_PARAMETER',
        message: `Maximum limit of ${MONITORING_RULE_LIMITS.maxRulesPerBusiness} monitoring rules per business reached.`,
      },
      400,
    );
  }

  const name = sanitizePlainText(input.name, 90);
  if (name.length < 3) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: 'Rule name must be between 3 and 90 characters.' },
      400,
    );
  }

  const countries = sanitizeStringList(
    input.countries ?? existingRule?.countries ?? [],
    MONITORING_RULE_LIMITS.maxCountriesPerRule,
    6,
  )
    .map((c) => c.toUpperCase())
    .filter((c) => /^[A-Z]{2,3}$/.test(c));

  const sectors = sanitizeStringList(
    input.sectors ?? existingRule?.sectors ?? [],
    MONITORING_RULE_LIMITS.maxSectorsPerRule,
    64,
  ).map((s) => sharedSectorCatalog.resolveFlexibleSector(s).id);

  const rawCategories = input.categories ?? existingRule?.categories ?? [];
  const categories = [...new Set(rawCategories.filter((c) => ALLOWED_CATEGORIES.has(c)))];

  const keywords = sanitizeStringList(
    input.keywords ?? existingRule?.keywords ?? [],
    MONITORING_RULE_LIMITS.maxKeywordsPerRule,
    40,
  );
  const excludedKeywords = sanitizeStringList(
    input.excludedKeywords ?? existingRule?.excludedKeywords ?? [],
    MONITORING_RULE_LIMITS.maxExcludedKeywordsPerRule,
    40,
  );

  // Reject unrestricted wildcard catch-all rules without at least one concrete filter
  if (
    countries.length === 0 &&
    sectors.length === 0 &&
    categories.length === 0 &&
    keywords.length === 0
  ) {
    throw new MonitoringError(
      {
        code: 'INVALID_PARAMETER',
        message:
          'Overly broad catch-all rule rejected. Specify at least one country, sector, category, or keyword filter.',
      },
      400,
    );
  }

  const minimumImportance = input.minimumImportance ?? existingRule?.minimumImportance ?? 'medium';
  if (!ALLOWED_IMPORTANCE.has(minimumImportance)) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: 'Invalid minimum importance threshold.' },
      400,
    );
  }

  const minimumRelevanceScore = Number(
    input.minimumRelevanceScore ?? existingRule?.minimumRelevanceScore ?? 45,
  );
  if (
    !Number.isFinite(minimumRelevanceScore) ||
    minimumRelevanceScore < 20 ||
    minimumRelevanceScore > 95
  ) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: 'Minimum relevance score must be between 20 and 95.' },
      400,
    );
  }

  const rawChannels = input.deliveryChannels ?? existingRule?.deliveryChannels ?? ['in_app'];
  const deliveryChannels = [...new Set(rawChannels.filter((c) => ALLOWED_CHANNELS.has(c)))];
  if (deliveryChannels.length === 0) deliveryChannels.push('in_app');

  const frequency = input.frequency ?? existingRule?.frequency ?? 'immediate';
  if (!ALLOWED_FREQUENCIES.has(frequency)) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: 'Unsupported monitoring notification cadence.' },
      400,
    );
  }

  const cooldownMinutes = Math.round(
    Number(input.cooldownMinutes ?? existingRule?.cooldownMinutes ?? 120),
  );
  if (
    !Number.isFinite(cooldownMinutes) ||
    cooldownMinutes < MONITORING_RULE_LIMITS.minCooldownMinutes ||
    cooldownMinutes > MONITORING_RULE_LIMITS.maxCooldownMinutes
  ) {
    throw new MonitoringError(
      {
        code: 'INVALID_PARAMETER',
        message: `Rule cooldown must be between ${MONITORING_RULE_LIMITS.minCooldownMinutes} and ${MONITORING_RULE_LIMITS.maxCooldownMinutes} minutes.`,
      },
      400,
    );
  }

  return {
    id: existingRule?.id ?? `rule-${crypto.randomUUID().slice(0, 12)}`,
    businessId,
    ownerUid,
    name,
    presetId: input.presetId ?? existingRule?.presetId ?? null,
    isPaused: input.isPaused ?? existingRule?.isPaused ?? false,
    countries,
    sectors,
    categories,
    keywords,
    excludedKeywords,
    minimumImportance,
    minimumRelevanceScore,
    officialSourcesOnly: input.officialSourcesOnly ?? existingRule?.officialSourcesOnly ?? false,
    deliveryChannels,
    frequency,
    cooldownMinutes,
    lastTriggeredAt: existingRule?.lastTriggeredAt ?? null,
    triggerCount: existingRule?.triggerCount ?? 0,
    createdAt: existingRule?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
}
