import { getFirebaseAuth } from '../../lib/firebase/index.ts';

export type TaxonomyLevelDto = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type EnterpriseOperationModeDto =
  | 'home_based'
  | 'small_shop'
  | 'trader'
  | 'manufacturer'
  | 'service_provider'
  | 'artisan'
  | 'freelancer'
  | 'independent_professional'
  | 'family_enterprise'
  | 'digital_entrepreneur'
  | 'formal_enterprise';

export type BusinessActivityRoleDto =
  | 'manufacturing'
  | 'trading_wholesale'
  | 'trading_retail'
  | 'services'
  | 'digital_platform'
  | 'export_import'
  | 'artisan_home_based'
  | 'freelance_consulting'
  | 'research_development';

export type ExternalStandardIdDto =
  | 'ISIC_REV4'
  | 'NIC_2008'
  | 'NAICS_2022'
  | 'NACE_REV2'
  | 'UNSPSC'
  | 'CPC_2_1'
  | 'HS_2022'
  | 'NPCMS_SAC_IN'
  | 'GICS'
  | 'ICB';

export interface TaxonomyNodeDto {
  readonly id: string;
  readonly parentId: string | null;
  readonly code: string;
  readonly level: TaxonomyLevelDto;
  readonly levelName: string;
  readonly macroSectorTier: 'primary' | 'secondary' | 'tertiary' | 'quaternary' | 'cross_sector';
  readonly canonicalName: string;
  readonly alternativeNames: readonly string[];
  readonly description: string;
  readonly countryApplicability: 'global' | readonly string[];
  readonly enterpriseModes: readonly EnterpriseOperationModeDto[];
  readonly industryCharacteristics: readonly string[];
  readonly activityCharacteristics: readonly string[];
  readonly relatedProductServiceIds: readonly string[];
  readonly keywords: readonly string[];
  readonly searchSynonyms: readonly string[];
  readonly phase04SectorIds: readonly string[];
  readonly effectiveDate: string;
  readonly endDate: string | null;
  readonly version: string;
  readonly status: 'active' | 'deprecated' | 'retired';
  readonly replacedById: string | null;
  readonly deprecationNote: string | null;
  readonly provenance: string;
  readonly licensingStatus: string;
}

export interface LocalizedTaxonomyEntryDto {
  readonly languageCode: string;
  readonly label: string;
  readonly description?: string;
  readonly transliteration?: string;
  readonly status: 'verified_terminology' | 'common_transliteration' | 'english_fallback';
}

export interface HierarchyPathStepDto {
  readonly id: string;
  readonly code: string;
  readonly level: TaxonomyLevelDto;
  readonly canonicalName: string;
}

export interface CrossStandardMappingDto {
  readonly id: string;
  readonly sourceStandard: string;
  readonly sourceCode: string;
  readonly targetStandard: ExternalStandardIdDto;
  readonly targetCode: string;
  readonly targetTitle: string | null;
  readonly relationship: string;
  readonly confidence: string;
  readonly targetVersion: string;
  readonly provenance: string;
  readonly verificationStatus:
    | 'verified_structural_reference'
    | 'requires_full_dataset_import'
    | 'proprietary_license_required';
  readonly notes: string;
}

export interface CountryTaxonomyExtensionDto {
  readonly id: string;
  readonly countryCode: string;
  readonly countryName: string;
  readonly canonicalNodeId: string;
  readonly localTerminology: readonly string[];
  readonly localEnterpriseExamples: readonly string[];
  readonly nationalStandardReference: string;
  readonly nationalCodeNote: string;
  readonly officialPortalReference: string | null;
}

export interface ProductOrServiceCategoryDto {
  readonly id: string;
  readonly code: string;
  readonly kind: 'product' | 'service';
  readonly family: string;
  readonly name: string;
  readonly description: string;
  readonly relatedIndustryIds: readonly string[];
  readonly relatedActivityIds: readonly string[];
  readonly keywords: readonly string[];
  readonly aliases: readonly string[];
  readonly externalStandardRefs: readonly {
    readonly standard: string;
    readonly referenceNote: string;
    readonly sectionOrChapterCode: string | null;
    readonly verificationStatus: string;
  }[];
  readonly version: string;
  readonly status: string;
}

export interface ClassificationStandardDto {
  readonly id: ExternalStandardIdDto;
  readonly shortName: string;
  readonly fullName: string;
  readonly issuingInstitution: string;
  readonly version: string;
  readonly publicationYear: number;
  readonly geographicalScope: string;
  readonly hierarchyLevels: readonly string[];
  readonly codeStructure: string;
  readonly codePatternDescription: string;
  readonly intendedUse: string;
  readonly licensingConditions: string;
  readonly commercialUseRestrictions: string;
  readonly officialSourceUrl: string;
  readonly updateFrequency: string;
  readonly datasetStatus: string;
  readonly fullDatasetBundled: boolean;
  readonly limitations: string;
}

export interface TaxonomyNodeListItemDto {
  readonly node: TaxonomyNodeDto;
  readonly localizedLabel: LocalizedTaxonomyEntryDto;
  readonly childCount: number;
}

export interface TaxonomyNodeDetailsDto {
  readonly node: TaxonomyNodeDto;
  readonly localizedLabel: LocalizedTaxonomyEntryDto;
  readonly hierarchyPath: readonly HierarchyPathStepDto[];
  readonly children: readonly {
    readonly node: TaxonomyNodeDto;
    readonly localizedLabel: LocalizedTaxonomyEntryDto;
  }[];
  readonly relatedActivities: readonly TaxonomyNodeDto[];
  readonly relatedProductsServices: readonly ProductOrServiceCategoryDto[];
  readonly externalMappings: readonly CrossStandardMappingDto[];
  readonly countryExtensions: readonly CountryTaxonomyExtensionDto[];
  readonly lifecycle: {
    readonly isDeprecatedOrRetired: boolean;
    readonly activeReplacement: TaxonomyNodeDto | null;
  };
}

export interface TaxonomySearchHitDto {
  readonly node: TaxonomyNodeDto;
  readonly localizedLabel: LocalizedTaxonomyEntryDto;
  readonly hierarchyPath: readonly HierarchyPathStepDto[];
  readonly relatedActivities: readonly {
    readonly id: string;
    readonly code: string;
    readonly canonicalName: string;
  }[];
  readonly relatedProductsServices: readonly ProductOrServiceCategoryDto[];
  readonly externalMappings: readonly CrossStandardMappingDto[];
  readonly countryExtensions: readonly CountryTaxonomyExtensionDto[];
  readonly score: number;
  readonly matchExplanation: readonly string[];
  readonly searchMode: 'deterministic_keyword_and_alias';
  readonly semanticSearchNote: string;
  readonly requiresUserConfirmation: boolean;
  readonly classificationOrigin?: string;
}

export interface BusinessActivityAssociationDto {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly classificationNodeId: string;
  readonly classificationOrigin: string;
  readonly isPrimary: boolean;
  readonly activityRole: BusinessActivityRoleDto;
  readonly productServiceIds: readonly string[];
  readonly countryCode: string;
  readonly locationLabel: string | null;
  readonly enterpriseMode: EnterpriseOperationModeDto;
  readonly externalCountryCodes: readonly {
    readonly standard: ExternalStandardIdDto;
    readonly code: string;
    readonly source: 'user_provided' | 'officially_verified';
  }[];
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly status: 'active' | 'inactive';
  readonly verificationStatus: 'user_provided' | 'officially_verified';
  readonly userConfirmedAt: string;
  readonly updatedAt: string;
  readonly node: TaxonomyNodeDto | null;
  readonly hierarchyPath: readonly HierarchyPathStepDto[];
}

export interface Phase04BridgeDto {
  readonly legacyInput: string;
  readonly matchedPhase04SectorId: string;
  readonly matchedPhase04Label: string;
  readonly legacyPreserved: boolean;
  readonly primaryCanonicalNodeId: string;
  readonly candidateCanonicalNodes: readonly {
    readonly id: string;
    readonly code: string;
    readonly canonicalName: string;
    readonly level: TaxonomyLevelDto;
  }[];
  readonly isAmbiguous: boolean;
  readonly requiresUserConfirmation: boolean;
  readonly migrationNote: string;
}

export interface TaxonomyChangelogEntryDto {
  readonly version: string;
  readonly date: string;
  readonly summary: string;
  readonly deprecatedCodes: readonly string[];
  readonly addedNodeCount: number;
}

export interface TaxonomyOverviewDto {
  readonly stats: {
    readonly datasetVersion: string;
    readonly totalNodes: number;
    readonly activeNodes: number;
    readonly deprecatedOrRetiredNodes: number;
    readonly byLevel: Record<string, number>;
    readonly byMacroTier: Record<string, number>;
  };
  readonly standards: readonly ClassificationStandardDto[];
  readonly supportedLanguages: readonly { readonly code: string; readonly englishName: string; readonly nativeName: string }[];
  readonly supportedExtensionCountries: readonly {
    readonly alpha2Code: string;
    readonly shortName: string;
    readonly currencyCode: string | null;
    readonly region: string;
  }[];
  readonly topSectors: readonly {
    readonly node: TaxonomyNodeDto;
    readonly localizedLabel: LocalizedTaxonomyEntryDto;
    readonly childCount: number;
    readonly externalMappings: readonly CrossStandardMappingDto[];
  }[];
  readonly changelog: readonly TaxonomyChangelogEntryDto[];
}

export interface TaxonomyEnvelope<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly error: {
    readonly code: string;
    readonly message: string;
  } | null;
}

async function callTaxonomyApi<T>(
  path: string,
  options?: {
    readonly method?: 'GET' | 'POST' | 'PUT';
    readonly params?: Record<string, string | undefined>;
    readonly body?: unknown;
    readonly requireAuth?: boolean;
  },
): Promise<TaxonomyEnvelope<T>> {
  const qs = new URLSearchParams();
  if (options?.params) {
    for (const [k, v] of Object.entries(options.params)) {
      if (v !== undefined && v.trim() !== '') qs.set(k, v.trim());
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options?.requireAuth) {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      return {
        ok: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Sign in required to save or manage business classifications.' },
      };
    }
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(`/api/taxonomy/${path}${suffix}`, {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    try {
      return JSON.parse(text) as TaxonomyEnvelope<T>;
    } catch {
      return {
        ok: false,
        data: null,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Taxonomy API gateway is unavailable in this local Vite preview without serverless routing.',
        },
      };
    }
  } catch {
    return {
      ok: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Unable to reach /api/taxonomy gateway endpoint.',
      },
    };
  }
}

export async function fetchTaxonomyOverview(lang?: string) {
  return callTaxonomyApi<TaxonomyOverviewDto>('overview', { params: { lang } });
}

export async function fetchTaxonomyNodes(params?: {
  readonly parentId?: string;
  readonly level?: TaxonomyLevelDto;
  readonly country?: string;
  readonly mode?: EnterpriseOperationModeDto;
  readonly includeDeprecated?: boolean;
  readonly lang?: string;
}) {
  return callTaxonomyApi<{ readonly nodes: readonly TaxonomyNodeListItemDto[] }>('nodes', {
    params: {
      parentId: params?.parentId,
      level: params?.level ? String(params.level) : undefined,
      country: params?.country,
      mode: params?.mode,
      includeDeprecated: params?.includeDeprecated ? 'true' : undefined,
      lang: params?.lang,
    },
  });
}

export async function fetchTaxonomyNodeDetails(idOrCode: string, params?: { readonly country?: string; readonly lang?: string }) {
  return callTaxonomyApi<TaxonomyNodeDetailsDto>('node', {
    params: { id: idOrCode, country: params?.country, lang: params?.lang },
  });
}

export async function searchTaxonomyNodes(params: {
  readonly q: string;
  readonly country?: string;
  readonly lang?: string;
  readonly level?: TaxonomyLevelDto;
  readonly mode?: EnterpriseOperationModeDto;
  readonly includeDeprecated?: boolean;
}) {
  return callTaxonomyApi<{
    readonly hits: readonly TaxonomySearchHitDto[];
    readonly query: string;
    readonly searchMode: 'deterministic_keyword_and_alias';
    readonly semanticSearchNote: string;
  }>('search', {
    params: {
      q: params.q,
      country: params.country,
      lang: params.lang,
      level: params.level ? String(params.level) : undefined,
      mode: params.mode,
      includeDeprecated: params.includeDeprecated ? 'true' : undefined,
    },
  });
}

export async function fetchProductsAndServices(params?: {
  readonly kind?: 'product' | 'service';
  readonly family?: string;
  readonly q?: string;
}) {
  return callTaxonomyApi<{
    readonly items: readonly ProductOrServiceCategoryDto[];
    readonly separationPolicyNote: string;
  }>('products-services', {
    params: {
      kind: params?.kind,
      family: params?.family,
      q: params?.q,
    },
  });
}

export async function fetchTaxonomyStandardsAndGovernance() {
  return callTaxonomyApi<{
    readonly standards: readonly ClassificationStandardDto[];
    readonly countryExtensions: readonly CountryTaxonomyExtensionDto[];
    readonly changelog: readonly TaxonomyChangelogEntryDto[];
    readonly datasetVersion: string;
  }>('standards');
}

export async function fetchPhase04CompatibilityBridge(legacy?: string) {
  return callTaxonomyApi<{
    readonly resolved: Phase04BridgeDto | null;
    readonly allPhase04Sectors: readonly Phase04BridgeDto[];
  }>('phase04-bridge', { params: { legacy } });
}

export async function fetchBusinessClassifications(businessId: string) {
  return callTaxonomyApi<{ readonly associations: readonly BusinessActivityAssociationDto[] }>(
    'business-activities',
    { params: { businessId }, requireAuth: true },
  );
}

export async function saveBusinessClassifications(params: {
  readonly businessId: string;
  readonly associations: readonly {
    readonly id?: string;
    readonly classificationNodeId: string;
    readonly isPrimary: boolean;
    readonly activityRole: BusinessActivityRoleDto;
    readonly productServiceIds: readonly string[];
    readonly countryCode: string;
    readonly locationLabel: string | null;
    readonly enterpriseMode: EnterpriseOperationModeDto;
    readonly externalCountryCodes: readonly {
      readonly standard: ExternalStandardIdDto;
      readonly code: string;
    }[];
    readonly startDate: string | null;
    readonly endDate: string | null;
    readonly status: 'active' | 'inactive';
  }[];
  readonly userConfirmed: boolean;
}) {
  return callTaxonomyApi<{ readonly associations: readonly BusinessActivityAssociationDto[] }>(
    'business-activities',
    {
      method: 'PUT',
      params: { businessId: params.businessId },
      body: params,
      requireAuth: true,
    },
  );
}

export async function suggestBusinessClassifications(params: {
  readonly businessId: string;
  readonly description: string;
  readonly countryCode?: string;
  readonly languageCode?: string;
}) {
  return callTaxonomyApi<{
    readonly suggestions: readonly TaxonomySearchHitDto[];
    readonly requiresUserConfirmation: boolean;
    readonly disclaimer: string;
  }>('business-activities/suggest', {
    method: 'POST',
    params: { businessId: params.businessId },
    body: params,
    requireAuth: true,
  });
}
