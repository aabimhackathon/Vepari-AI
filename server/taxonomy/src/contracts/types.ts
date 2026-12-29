/**
 * Phase 05 — Complete Industry and Business Activity Taxonomy Contracts
 * Canonical 7-level taxonomy, separate Products & Services registry,
 * cross-standard mapping engine, multilingual fallback, and multi-activity
 * business classification associations.
 */

export type TaxonomyLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type TaxonomyLevelName =
  | 'economic_sector'
  | 'industry_group'
  | 'industry'
  | 'sub_industry'
  | 'business_activity'
  | 'product_or_service_category'
  | 'specific_product_or_service';

export type MacroSectorTier =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'quaternary'
  | 'cross_sector';

export type TaxonomyNodeStatus = 'active' | 'deprecated' | 'retired';

export type ClassificationOrigin =
  | 'vepari_native'
  | 'official_standard_derived'
  | 'user_defined'
  | 'unverified_suggestion';

export type EnterpriseOperationMode =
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

export type ExternalStandardId =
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

export type StandardOperationalStatus =
  | 'ACTIVE'
  | 'ACTIVE_WITH_LIMITATIONS'
  | 'REQUIRES_LICENSE'
  | 'REQUIRES_CREDENTIALS'
  | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
  | 'METADATA_ONLY'
  | 'NOT_IMPLEMENTED';

export interface ClassificationStandardDefinition {
  readonly id: ExternalStandardId;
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
  readonly datasetStatus: StandardOperationalStatus;
  readonly fullDatasetBundled: false;
  readonly limitations: string;
}

export type MappingRelationshipType =
  | 'exact_match'
  | 'close_match'
  | 'broader_than'
  | 'narrower_than'
  | 'related_to'
  | 'partial_match'
  | 'no_reliable_mapping';

export type MappingConfidence = 'high' | 'medium' | 'low' | 'structural_only' | 'unavailable';

export interface CrossStandardMappingRecord {
  readonly id: string;
  readonly sourceStandard: 'VEPARI' | ExternalStandardId;
  readonly sourceCode: string;
  readonly targetStandard: 'VEPARI' | ExternalStandardId;
  readonly targetCode: string;
  readonly targetTitle: string | null;
  readonly relationship: MappingRelationshipType;
  readonly confidence: MappingConfidence;
  readonly targetVersion: string;
  readonly effectiveFrom: string;
  readonly provenance: string;
  readonly verificationStatus:
    | 'verified_structural_reference'
    | 'requires_full_dataset_import'
    | 'proprietary_license_required';
  readonly notes: string;
}

export interface TaxonomyNode {
  readonly id: string;
  readonly parentId: string | null;
  readonly code: string;
  readonly level: TaxonomyLevel;
  readonly levelName: TaxonomyLevelName;
  readonly macroSectorTier: MacroSectorTier;
  readonly canonicalName: string;
  readonly alternativeNames: readonly string[];
  readonly description: string;
  readonly countryApplicability: 'global' | readonly string[];
  readonly enterpriseModes: readonly EnterpriseOperationMode[];
  readonly industryCharacteristics: readonly string[];
  readonly activityCharacteristics: readonly string[];
  readonly relatedProductServiceIds: readonly string[];
  readonly keywords: readonly string[];
  readonly searchSynonyms: readonly string[];
  readonly phase04SectorIds: readonly string[];
  readonly effectiveDate: string;
  readonly endDate: string | null;
  readonly version: string;
  readonly status: TaxonomyNodeStatus;
  readonly replacedById: string | null;
  readonly deprecationNote: string | null;
  readonly provenance: ClassificationOrigin;
  readonly licensingStatus: 'vepari_open_canonical';
}

export type ProductOrServiceKind = 'product' | 'service';

export type ProductOrServiceFamily =
  | 'physical_goods'
  | 'manufactured_goods'
  | 'raw_materials'
  | 'agricultural_products'
  | 'consumer_products'
  | 'industrial_goods'
  | 'equipment'
  | 'components'
  | 'digital_products'
  | 'professional_services'
  | 'financial_services'
  | 'education_services'
  | 'healthcare_services'
  | 'technical_services'
  | 'maintenance_services'
  | 'logistics_services'
  | 'hospitality_services'
  | 'consulting_services'
  | 'creative_services'
  | 'digital_services';

export interface ProductOrServiceCategory {
  readonly id: string;
  readonly code: string;
  readonly kind: ProductOrServiceKind;
  readonly family: ProductOrServiceFamily;
  readonly name: string;
  readonly description: string;
  readonly parentCategoryId: string | null;
  readonly relatedIndustryIds: readonly string[];
  readonly relatedActivityIds: readonly string[];
  readonly countryApplicability: 'global' | readonly string[];
  readonly keywords: readonly string[];
  readonly aliases: readonly string[];
  readonly externalStandardRefs: readonly {
    readonly standard: 'UNSPSC' | 'CPC_2_1' | 'HS_2022' | 'NPCMS_SAC_IN';
    readonly referenceNote: string;
    readonly sectionOrChapterCode: string | null;
    readonly verificationStatus: 'verified_structural_reference' | 'requires_full_dataset_import';
  }[];
  readonly version: string;
  readonly status: TaxonomyNodeStatus;
}

export interface CountryTaxonomyExtension {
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

export interface LocalizedTaxonomyEntry {
  readonly languageCode: string;
  readonly label: string;
  readonly description?: string;
  readonly transliteration?: string;
  readonly status: 'verified_terminology' | 'common_transliteration' | 'english_fallback';
}

export interface TaxonomySearchHit {
  readonly node: TaxonomyNode;
  readonly localizedLabel: LocalizedTaxonomyEntry;
  readonly hierarchyPath: readonly {
    readonly id: string;
    readonly code: string;
    readonly level: TaxonomyLevel;
    readonly canonicalName: string;
  }[];
  readonly relatedActivities: readonly {
    readonly id: string;
    readonly code: string;
    readonly canonicalName: string;
  }[];
  readonly relatedProductsServices: readonly ProductOrServiceCategory[];
  readonly externalMappings: readonly CrossStandardMappingRecord[];
  readonly countryExtensions: readonly CountryTaxonomyExtension[];
  readonly score: number;
  readonly matchExplanation: readonly string[];
  readonly searchMode: 'deterministic_keyword_and_alias';
  readonly semanticSearchNote: string;
  readonly requiresUserConfirmation: true;
}

export type BusinessActivityRole =
  | 'manufacturing'
  | 'trading_wholesale'
  | 'trading_retail'
  | 'services'
  | 'digital_platform'
  | 'export_import'
  | 'artisan_home_based'
  | 'freelance_consulting'
  | 'research_development';

export interface BusinessActivityAssociation {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly classificationNodeId: string;
  readonly classificationOrigin: ClassificationOrigin;
  readonly isPrimary: boolean;
  readonly activityRole: BusinessActivityRole;
  readonly productServiceIds: readonly string[];
  readonly countryCode: string;
  readonly locationLabel: string | null;
  readonly enterpriseMode: EnterpriseOperationMode;
  readonly externalCountryCodes: readonly {
    readonly standard: ExternalStandardId;
    readonly code: string;
    readonly source: 'user_provided' | 'officially_verified';
  }[];
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly status: 'active' | 'inactive';
  readonly verificationStatus: 'user_provided' | 'officially_verified';
  readonly userConfirmedAt: string;
  readonly updatedAt: string;
}

export interface Phase04CompatibilityResolution {
  readonly legacyInput: string;
  readonly matchedPhase04SectorId: string;
  readonly matchedPhase04Label: string;
  readonly legacyPreserved: true;
  readonly primaryCanonicalNodeId: string;
  readonly candidateCanonicalNodes: readonly {
    readonly id: string;
    readonly code: string;
    readonly canonicalName: string;
    readonly level: TaxonomyLevel;
  }[];
  readonly isAmbiguous: boolean;
  readonly requiresUserConfirmation: boolean;
  readonly migrationNote: string;
}

export interface TaxonomyChangelogEntry {
  readonly version: string;
  readonly date: string;
  readonly summary: string;
  readonly deprecatedCodes: readonly string[];
  readonly addedNodeCount: number;
}
