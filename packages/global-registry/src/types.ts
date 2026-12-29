/**
 * Core types for @vepari/global-registry.
 *
 * Phase 01 scope: authoritative offline country, geographical jurisdiction,
 * and ISO 4217 currency reference data. Contains no statutory filing logic,
 * live FX rates, or backend coupling.
 */

export type CountryClassification = 'country' | 'territory' | 'special_area';

export type SovereigntyStatus =
  | 'un_member_state'
  | 'un_observer_state'
  | 'dependent_territory'
  | 'special_administrative_region'
  | 'autonomous_area'
  | 'other_assigned_area';

export interface UnM49Geography {
  readonly regionCode: string;
  readonly regionName: string;
  readonly subregionCode: string | null;
  readonly subregionName: string | null;
}

export interface DatasetProvenance {
  readonly id: string;
  readonly sourceName: string;
  readonly maintainer: string;
  readonly referenceUrl: string;
  readonly datasetVersion: string;
  readonly verifiedDate: string;
  readonly scope: string;
  readonly limitations: readonly string[];
}

export interface CountryRecord {
  /** ISO 3166-1 alpha-2 code (uppercase, 2 ASCII letters). */
  readonly alpha2: string;
  /** ISO 3166-1 alpha-3 code (uppercase, 3 ASCII letters). */
  readonly alpha3: string;
  /** ISO 3166-1 numeric code (zero-padded 3-digit string). */
  readonly numericCode: string;
  /** Official / formal English name. */
  readonly officialName: string;
  /** Common English display name. */
  readonly commonName: string;
  /** Classification distinguishing baseline states from territories/special areas. */
  readonly classification: CountryClassification;
  /** UN membership / sovereignty classification. */
  readonly sovereigntyStatus: SovereigntyStatus;
  /** Parent ISO 3166-1 alpha-2 code for territories, if applicable. */
  readonly parentCountryCode: string | null;
  /** UN M49 geographical region and subregion classification. */
  readonly m49: UnM49Geography;
  /** Primary active ISO 4217 currency code, or null where no currency is designated. */
  readonly primaryCurrency: string | null;
  /** Additional applicable active ISO 4217 currency codes (excludes primary). */
  readonly otherCurrencies: readonly string[];
  /** Official/primary ISO 639-1 (or BCP 47) language codes where applicable. */
  readonly officialLanguages: readonly string[];
  /** Supported IANA time-zone identifiers (from IANA tzdata zone1970.tab). */
  readonly timeZones: readonly string[];
  /** ITU-T E.164 international calling code (e.g. "+91"), or null if unassigned. */
  readonly callingCode: string | null;
  /** Provenance reference IDs from DATASET_PROVENANCE. */
  readonly provenanceIds: readonly string[];
  /** ISO date (YYYY-MM-DD) when the record was last verified. */
  readonly verifiedDate: string;
  /** Effective date (YYYY-MM-DD) of the latest known standard change, if applicable. */
  readonly effectiveDate: string | null;
  /** Optional factual note for special territories or currency transitions. */
  readonly note?: string;
}

export type JurisdictionLevel = 'country' | 'state' | 'union_territory' | 'province' | 'region';

export interface CountryJurisdiction {
  /** Stable jurisdiction ID in the form "country:<ALPHA2>". */
  readonly id: string;
  readonly level: 'country';
  readonly countryAlpha2: string;
  readonly countryAlpha3: string;
  readonly name: string;
  readonly parentId: null;
  readonly subdivisionStandard: string | null;
  readonly hasLoadedSubdivisions: boolean;
  readonly subdivisionCount: number;
  readonly provenanceIds: readonly string[];
}

export interface SubdivisionRecord {
  /** Stable jurisdiction ID in the form "subdivision:<ISO3166-2>". */
  readonly id: string;
  /** Active ISO 3166-2 subdivision code (e.g. "IN-MH"). */
  readonly code: string;
  readonly countryAlpha2: string;
  /** Parent jurisdiction ID ("country:<ALPHA2>"). */
  readonly parentId: string;
  readonly name: string;
  readonly category: 'state' | 'union_territory' | 'province' | 'region';
  readonly level: JurisdictionLevel;
  /** Previously assigned ISO 3166-2 codes superseded by ISO updates. */
  readonly legacyCodes: readonly string[];
  readonly provenanceIds: readonly string[];
  readonly verifiedDate: string;
  readonly effectiveDate: string | null;
  readonly note?: string;
}

export type CurrencyClassification =
  | 'fiat'
  | 'fund'
  | 'precious_metal'
  | 'special'
  | 'historical';

export type CurrencyStatus = 'active' | 'historical';

export interface CurrencyRecord {
  /** ISO 4217 3-letter alphabetic code. */
  readonly code: string;
  /** ISO 4217 3-digit numeric code (zero-padded string), or null if historically unassigned. */
  readonly numericCode: string | null;
  /** Official ISO 4217 currency/entity name. */
  readonly name: string;
  /** Display symbol where reliably sourced, otherwise null. */
  readonly symbol: string | null;
  /** ISO 4217 minor-unit decimal places (0, 2, 3, 4), or null when N.A. */
  readonly minorUnit: number | null;
  /** Functional classification keeping active fiat separate from funds/metals/special/historical. */
  readonly classification: CurrencyClassification;
  /** Lifecycle status: strictly active vs historical. */
  readonly status: CurrencyStatus;
  /** ISO 3166-1 alpha-2 codes associated with this currency. */
  readonly countryCodes: readonly string[];
  /** Effective-from ISO date (YYYY-MM-DD) when individually verified, otherwise null. */
  readonly effectiveFrom: string | null;
  /** Effective-end / withdrawal ISO date (YYYY-MM-DD) for historical currencies, otherwise null. */
  readonly withdrawnDate: string | null;
  /** Replacement ISO 4217 alphabetic code if superseded. */
  readonly replacedBy: string | null;
  /** Provenance reference IDs from DATASET_PROVENANCE. */
  readonly provenanceIds: readonly string[];
  /** Registry dataset version tag. */
  readonly datasetVersion: string;
  /** Optional factual note. */
  readonly note?: string;
}

export interface CountryCurrencySet {
  readonly countryAlpha2: string;
  readonly primary: CurrencyRecord | null;
  readonly other: readonly CurrencyRecord[];
  readonly all: readonly CurrencyRecord[];
}

export interface CurrencyLookupOptions {
  /** Include ISO 4217 historical/withdrawn codes (List Three). Default: false. */
  readonly includeHistorical?: boolean;
  /** Include fund, precious-metal, and special non-fiat codes. Default: true. */
  readonly includeNonFiat?: boolean;
}

export interface CountryValidationOptions {
  /** Allow territories and special areas in addition to the 195 baseline states. Default: true. */
  readonly includeTerritories?: boolean;
  /** Format to validate: alpha2 (default), alpha3, numeric, or any. */
  readonly format?: 'alpha2' | 'alpha3' | 'numeric' | 'any';
}

export type MinorUnitValidationErrorCode =
  | 'INVALID_CURRENCY_CODE'
  | 'UNKNOWN_CURRENCY'
  | 'HISTORICAL_CURRENCY'
  | 'NON_MONETARY_CURRENCY'
  | 'INVALID_AMOUNT'
  | 'PRECISION_EXCEEDED'
  | 'UNSAFE_INTEGER';

export interface MinorUnitValidationResult {
  readonly valid: boolean;
  readonly currencyCode: string | null;
  readonly minorUnit: number | null;
  readonly errorCode: MinorUnitValidationErrorCode | null;
  readonly message: string | null;
  /** Normalized exact integer count of minor units (only set when valid). */
  readonly normalizedMinorUnits: number | null;
}

export interface RegistrySummary {
  readonly datasetVersion: string;
  readonly verifiedDate: string;
  readonly baselineStateCount: number;
  readonly unMemberCount: number;
  readonly unObserverCount: number;
  readonly territoryAndSpecialAreaCount: number;
  readonly totalIsoCountryEntries: number;
  readonly activeFiatCurrencyCount: number;
  readonly fundCodeCount: number;
  readonly preciousMetalCodeCount: number;
  readonly specialCodeCount: number;
  readonly historicalCurrencyCount: number;
  readonly loadedSubdivisionCountryCodes: readonly string[];
  readonly indiaStateCount: number;
  readonly indiaUnionTerritoryCount: number;
  readonly defaultBusinessCurrency: string;
  readonly defaultReferenceCurrency: string;
  readonly defaultCountry: string;
}
