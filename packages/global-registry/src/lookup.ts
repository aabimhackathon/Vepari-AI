import {
  ALL_ISO_COUNTRIES,
  BASELINE_COUNTRIES,
  TERRITORIES_AND_SPECIAL_AREAS,
} from './data/countries.js';
import {
  ACTIVE_FIAT_CURRENCIES,
  ALL_ACTIVE_CURRENCY_CODES,
  FUND_CODES,
  HISTORICAL_CURRENCIES,
  PRECIOUS_METAL_CODES,
  SPECIAL_CURRENCY_CODES,
} from './data/currencies.js';
import {
  COUNTRY_JURISDICTIONS,
  INDIA_SUBDIVISIONS,
  SUBDIVISIONS_BY_COUNTRY,
} from './data/jurisdictions.js';
import {
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_COUNTRY,
  DEFAULT_REFERENCE_CURRENCY,
} from './defaults.js';
import { REGISTRY_DATASET_VERSION, REGISTRY_VERIFIED_DATE } from './provenance.js';
import type {
  CountryCurrencySet,
  CountryJurisdiction,
  CountryRecord,
  CurrencyLookupOptions,
  CurrencyRecord,
  RegistrySummary,
  SubdivisionRecord,
} from './types.js';

// Prebuilt O(1) lookup maps
const BY_ALPHA2 = new Map<string, CountryRecord>(
  ALL_ISO_COUNTRIES.map((country) => [country.alpha2, country]),
);
const BY_ALPHA3 = new Map<string, CountryRecord>(
  ALL_ISO_COUNTRIES.map((country) => [country.alpha3, country]),
);
const BY_NUMERIC = new Map<string, CountryRecord>(
  ALL_ISO_COUNTRIES.map((country) => [country.numericCode, country]),
);

const JURISDICTION_BY_ALPHA2 = new Map<string, CountryJurisdiction>(
  COUNTRY_JURISDICTIONS.map((jurisdiction) => [jurisdiction.countryAlpha2, jurisdiction]),
);

const SUBDIVISION_BY_CODE = new Map<string, SubdivisionRecord>();
const SUBDIVISION_BY_LEGACY_CODE = new Map<string, SubdivisionRecord>();
for (const list of Object.values(SUBDIVISIONS_BY_COUNTRY)) {
  for (const subdivision of list) {
    SUBDIVISION_BY_CODE.set(subdivision.code, subdivision);
    for (const legacy of subdivision.legacyCodes) {
      SUBDIVISION_BY_LEGACY_CODE.set(legacy, subdivision);
    }
  }
}

const ACTIVE_FIAT_BY_CODE = new Map<string, CurrencyRecord>(
  ACTIVE_FIAT_CURRENCIES.map((currency) => [currency.code, currency]),
);
const ACTIVE_ALL_BY_CODE = new Map<string, CurrencyRecord>(
  ALL_ACTIVE_CURRENCY_CODES.map((currency) => [currency.code, currency]),
);
const HISTORICAL_BY_CODE = new Map<string, CurrencyRecord>(
  HISTORICAL_CURRENCIES.map((currency) => [currency.code, currency]),
);

function normalizeAlpha(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toUpperCase();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNumericCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{3}$/.test(trimmed)) return null;
  return trimmed;
}

export function getCountryByAlpha2(code: string): CountryRecord | undefined {
  const normalized = normalizeAlpha(code);
  if (!normalized || !/^[A-Z]{2}$/.test(normalized)) return undefined;
  return BY_ALPHA2.get(normalized);
}

export function getCountryByAlpha3(code: string): CountryRecord | undefined {
  const normalized = normalizeAlpha(code);
  if (!normalized || !/^[A-Z]{3}$/.test(normalized)) return undefined;
  return BY_ALPHA3.get(normalized);
}

export function getCountryByNumericCode(code: string): CountryRecord | undefined {
  const normalized = normalizeNumericCode(code);
  if (!normalized) return undefined;
  return BY_NUMERIC.get(normalized);
}

/**
 * Look up an ISO 4217 currency record.
 *
 * By default searches active ISO 4217 List One codes (fiat + fund + precious metals + special)
 * and excludes historical List Three codes so withdrawn currencies are never silently treated
 * as active.
 */
export function getCurrencyByCode(
  code: string,
  options: CurrencyLookupOptions = {},
): CurrencyRecord | undefined {
  const normalized = normalizeAlpha(code);
  if (!normalized || !/^[A-Z]{3}$/.test(normalized)) return undefined;

  const includeNonFiat = options.includeNonFiat ?? true;
  const includeHistorical = options.includeHistorical ?? false;

  const activeRecord = includeNonFiat
    ? ACTIVE_ALL_BY_CODE.get(normalized)
    : ACTIVE_FIAT_BY_CODE.get(normalized);
  if (activeRecord) return activeRecord;

  if (includeHistorical) {
    return HISTORICAL_BY_CODE.get(normalized);
  }
  return undefined;
}

export function getHistoricalCurrencyByCode(code: string): CurrencyRecord | undefined {
  const normalized = normalizeAlpha(code);
  if (!normalized || !/^[A-Z]{3}$/.test(normalized)) return undefined;
  return HISTORICAL_BY_CODE.get(normalized);
}

/**
 * Resolve primary and secondary active currencies associated with a country/territory.
 */
export function getCurrenciesForCountry(alpha2: string): CountryCurrencySet | undefined {
  const country = getCountryByAlpha2(alpha2);
  if (!country) return undefined;

  const primary = country.primaryCurrency
    ? ACTIVE_FIAT_BY_CODE.get(country.primaryCurrency) ?? null
    : null;
  const other: CurrencyRecord[] = [];
  for (const code of country.otherCurrencies) {
    const record = ACTIVE_FIAT_BY_CODE.get(code);
    if (record) other.push(record);
  }
  const all = primary ? [primary, ...other] : [...other];
  return Object.freeze({
    countryAlpha2: country.alpha2,
    primary,
    other: Object.freeze(other),
    all: Object.freeze(all),
  });
}

export function getCountryJurisdiction(alpha2: string): CountryJurisdiction | undefined {
  const normalized = normalizeAlpha(alpha2);
  if (!normalized || !/^[A-Z]{2}$/.test(normalized)) return undefined;
  return JURISDICTION_BY_ALPHA2.get(normalized);
}

/**
 * Returns verified ISO 3166-2 subdivisions for a country.
 * Phase 01 loads India (28 states + 8 union territories) only; other countries return [].
 */
export function getSubdivisionsForCountry(alpha2: string): readonly SubdivisionRecord[] {
  const normalized = normalizeAlpha(alpha2);
  if (!normalized || !/^[A-Z]{2}$/.test(normalized)) return Object.freeze([]);
  return SUBDIVISIONS_BY_COUNTRY[normalized] ?? Object.freeze([]);
}

export function getSubdivisionByCode(
  code: string,
  options: { readonly includeLegacy?: boolean } = {},
): SubdivisionRecord | undefined {
  const normalized = normalizeAlpha(code);
  if (!normalized) return undefined;
  const active = SUBDIVISION_BY_CODE.get(normalized);
  if (active) return active;
  if (options.includeLegacy) {
    return SUBDIVISION_BY_LEGACY_CODE.get(normalized);
  }
  return undefined;
}

export function getDefaultBusinessCurrency(): typeof DEFAULT_BUSINESS_CURRENCY {
  return DEFAULT_BUSINESS_CURRENCY;
}

export function getDefaultBusinessCurrencyRecord(): CurrencyRecord {
  const record = ACTIVE_FIAT_BY_CODE.get(DEFAULT_BUSINESS_CURRENCY);
  if (!record) {
    throw new Error(`Invariant failure: default business currency ${DEFAULT_BUSINESS_CURRENCY} missing.`);
  }
  return record;
}

export function getDefaultReferenceCurrency(): typeof DEFAULT_REFERENCE_CURRENCY {
  return DEFAULT_REFERENCE_CURRENCY;
}

export function getDefaultReferenceCurrencyRecord(): CurrencyRecord {
  const record = ACTIVE_FIAT_BY_CODE.get(DEFAULT_REFERENCE_CURRENCY);
  if (!record) {
    throw new Error(`Invariant failure: default reference currency ${DEFAULT_REFERENCE_CURRENCY} missing.`);
  }
  return record;
}

export function getDefaultCountry(): typeof DEFAULT_COUNTRY {
  return DEFAULT_COUNTRY;
}

export function getRegistrySummary(): RegistrySummary {
  const unMemberCount = BASELINE_COUNTRIES.filter(
    (c) => c.sovereigntyStatus === 'un_member_state',
  ).length;
  const unObserverCount = BASELINE_COUNTRIES.filter(
    (c) => c.sovereigntyStatus === 'un_observer_state',
  ).length;
  const indiaStateCount = INDIA_SUBDIVISIONS.filter((s) => s.category === 'state').length;
  const indiaUnionTerritoryCount = INDIA_SUBDIVISIONS.filter(
    (s) => s.category === 'union_territory',
  ).length;

  return Object.freeze({
    datasetVersion: REGISTRY_DATASET_VERSION,
    verifiedDate: REGISTRY_VERIFIED_DATE,
    baselineStateCount: BASELINE_COUNTRIES.length,
    unMemberCount,
    unObserverCount,
    territoryAndSpecialAreaCount: TERRITORIES_AND_SPECIAL_AREAS.length,
    totalIsoCountryEntries: ALL_ISO_COUNTRIES.length,
    activeFiatCurrencyCount: ACTIVE_FIAT_CURRENCIES.length,
    fundCodeCount: FUND_CODES.length,
    preciousMetalCodeCount: PRECIOUS_METAL_CODES.length,
    specialCodeCount: SPECIAL_CURRENCY_CODES.length,
    historicalCurrencyCount: HISTORICAL_CURRENCIES.length,
    loadedSubdivisionCountryCodes: Object.freeze(Object.keys(SUBDIVISIONS_BY_COUNTRY)),
    indiaStateCount,
    indiaUnionTerritoryCount,
    defaultBusinessCurrency: DEFAULT_BUSINESS_CURRENCY,
    defaultReferenceCurrency: DEFAULT_REFERENCE_CURRENCY,
    defaultCountry: DEFAULT_COUNTRY,
  });
}
