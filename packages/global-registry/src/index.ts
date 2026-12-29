/**
 * @vepari/global-registry
 *
 * Offline, zero-dependency global country, geographical jurisdiction, and
 * ISO 4217 fiat currency registry for VEPARI AI.
 *
 * Strictly Phase 01: contains no live exchange rates, crypto assets,
 * statutory filing logic, backend dependencies, or network calls.
 */

export type {
  CountryClassification,
  CountryCurrencySet,
  CountryJurisdiction,
  CountryRecord,
  CountryValidationOptions,
  CurrencyClassification,
  CurrencyLookupOptions,
  CurrencyRecord,
  CurrencyStatus,
  DatasetProvenance,
  JurisdictionLevel,
  MinorUnitValidationErrorCode,
  MinorUnitValidationResult,
  RegistrySummary,
  SovereigntyStatus,
  SubdivisionRecord,
  UnM49Geography,
} from './types.js';

export {
  DATASET_PROVENANCE,
  REGISTRY_DATASET_VERSION,
  REGISTRY_VERIFIED_DATE,
  getProvenanceById,
} from './provenance.js';

export {
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_COUNTRY,
  DEFAULT_REFERENCE_CURRENCY,
} from './defaults.js';

export {
  ALL_ISO_COUNTRIES,
  BASELINE_COUNTRIES,
  TERRITORIES_AND_SPECIAL_AREAS,
} from './data/countries.js';

export {
  COUNTRY_JURISDICTIONS,
  INDIA_SUBDIVISIONS,
  SUBDIVISIONS_BY_COUNTRY,
} from './data/jurisdictions.js';

export {
  ACTIVE_FIAT_CURRENCIES,
  ALL_ACTIVE_CURRENCY_CODES,
  ALL_CURRENCIES,
  FUND_CODES,
  HISTORICAL_CURRENCIES,
  PRECIOUS_METAL_CODES,
  SPECIAL_CURRENCY_CODES,
} from './data/currencies.js';

export {
  getCountryByAlpha2,
  getCountryByAlpha3,
  getCountryByNumericCode,
  getCountryJurisdiction,
  getCurrenciesForCountry,
  getCurrencyByCode,
  getDefaultBusinessCurrency,
  getDefaultBusinessCurrencyRecord,
  getDefaultCountry,
  getDefaultReferenceCurrency,
  getDefaultReferenceCurrencyRecord,
  getHistoricalCurrencyByCode,
  getRegistrySummary,
  getSubdivisionByCode,
  getSubdivisionsForCountry,
} from './lookup.js';

export { isValidCountryCode, isValidCurrencyCode, validateCurrencyMinorUnit } from './validation.js';
