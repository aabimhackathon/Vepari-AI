import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ACTIVE_FIAT_CURRENCIES,
  ALL_ACTIVE_CURRENCY_CODES,
  ALL_CURRENCIES,
  ALL_ISO_COUNTRIES,
  BASELINE_COUNTRIES,
  COUNTRY_JURISDICTIONS,
  DATASET_PROVENANCE,
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_COUNTRY,
  DEFAULT_REFERENCE_CURRENCY,
  FUND_CODES,
  HISTORICAL_CURRENCIES,
  INDIA_SUBDIVISIONS,
  PRECIOUS_METAL_CODES,
  SPECIAL_CURRENCY_CODES,
  TERRITORIES_AND_SPECIAL_AREAS,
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
  getProvenanceById,
  getRegistrySummary,
  getSubdivisionByCode,
  getSubdivisionsForCountry,
  isValidCountryCode,
  isValidCurrencyCode,
  validateCurrencyMinorUnit,
} from '../packages/global-registry/dist/index.js';

const REPO_ROOT = process.cwd();
const PKG_DIR = path.join(REPO_ROOT, 'packages', 'global-registry');

test('country registry contains exact 195 baseline states and 54 territories/special areas', () => {
  const unMembers = BASELINE_COUNTRIES.filter((c) => c.sovereigntyStatus === 'un_member_state');
  const unObservers = BASELINE_COUNTRIES.filter((c) => c.sovereigntyStatus === 'un_observer_state');

  assert.equal(unMembers.length, 193, 'Expected 193 UN Member States');
  assert.equal(unObservers.length, 2, 'Expected 2 UN Observer States (VA, PS)');
  assert.deepEqual(
    unObservers.map((c) => c.alpha2).sort(),
    ['PS', 'VA'],
  );
  assert.equal(BASELINE_COUNTRIES.length, 195);
  assert.equal(TERRITORIES_AND_SPECIAL_AREAS.length, 54);
  assert.equal(ALL_ISO_COUNTRIES.length, 249);
});

test('country codes have zero duplicates and strict alpha-2 / alpha-3 / numeric consistency', () => {
  const alpha2Set = new Set();
  const alpha3Set = new Set();
  const numericSet = new Set();

  for (const country of ALL_ISO_COUNTRIES) {
    assert.match(country.alpha2, /^[A-Z]{2}$/);
    assert.match(country.alpha3, /^[A-Z]{3}$/);
    assert.match(country.numericCode, /^\d{3}$/);

    assert.equal(alpha2Set.has(country.alpha2), false, `Duplicate alpha-2: ${country.alpha2}`);
    assert.equal(alpha3Set.has(country.alpha3), false, `Duplicate alpha-3: ${country.alpha3}`);
    assert.equal(numericSet.has(country.numericCode), false, `Duplicate numeric: ${country.numericCode}`);

    alpha2Set.add(country.alpha2);
    alpha3Set.add(country.alpha3);
    numericSet.add(country.numericCode);

    // Cross-lookup round-trip consistency
    const by2 = getCountryByAlpha2(country.alpha2);
    const by3 = getCountryByAlpha3(country.alpha3);
    const byNum = getCountryByNumericCode(country.numericCode);
    assert.equal(by2, country);
    assert.equal(by3, country);
    assert.equal(byNum, country);

    // Case/whitespace normalization
    assert.equal(getCountryByAlpha2(` ${country.alpha2.toLowerCase()} `), country);
    assert.equal(getCountryByAlpha3(` ${country.alpha3.toLowerCase()} `), country);

    // Parent references for territories must exist
    if (country.parentCountryCode !== null) {
      assert.ok(
        getCountryByAlpha2(country.parentCountryCode),
        `Invalid parentCountryCode ${country.parentCountryCode} on ${country.alpha2}`,
      );
    }

    // Calling code format when present
    if (country.callingCode !== null) {
      assert.match(country.callingCode, /^\+\d{1,3}$/);
    }

    // Geography metadata presence
    assert.match(country.m49.regionCode, /^\d{3}$/);
    assert.ok(country.m49.regionName.length > 0);
    if (country.alpha2 !== 'AQ') {
      assert.match(country.m49.subregionCode ?? '', /^\d{3}$/);
      assert.ok((country.m49.subregionName ?? '').length > 0);
    }

    // Provenance references resolve
    assert.ok(country.provenanceIds.length > 0);
    for (const id of country.provenanceIds) {
      assert.ok(getProvenanceById(id), `Missing provenance ID: ${id}`);
    }
  }
});

test('IANA time zones match container zone1970.tab conventions and valid zones', () => {
  const zoneTabLines = fs
    .readFileSync('/usr/share/zoneinfo/zone1970.tab', 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#'));
  const validZoneTabSet = new Set(zoneTabLines.map((line) => line.split('\t')[2]));

  let withZones = 0;
  for (const country of ALL_ISO_COUNTRIES) {
    if (country.timeZones.length === 0) {
      assert.ok(
        country.alpha2 === 'BV' || country.alpha2 === 'HM',
        `Unexpected missing timezone for ${country.alpha2}`,
      );
    } else {
      withZones += 1;
      for (const tz of country.timeZones) {
        assert.ok(validZoneTabSet.has(tz), `Zone ${tz} for ${country.alpha2} not in zone1970.tab`);
      }
    }
  }
  assert.equal(withZones, 247);
  assert.deepEqual(getCountryByAlpha2('IN')?.timeZones, ['Asia/Kolkata']);
  assert.ok((getCountryByAlpha2('US')?.timeZones.length ?? 0) >= 20);
});

test('geographical jurisdictions include all 249 countries and complete ISO 3166-2:IN subdivisions', () => {
  assert.equal(COUNTRY_JURISDICTIONS.length, 249);
  for (const country of ALL_ISO_COUNTRIES) {
    const jurisdiction = getCountryJurisdiction(country.alpha2);
    assert.ok(jurisdiction);
    assert.equal(jurisdiction.id, `country:${country.alpha2}`);
    assert.equal(jurisdiction.parentId, null);
    assert.equal(jurisdiction.level, 'country');
  }

  // India: 28 states + 8 union territories = 36
  const indiaSubs = getSubdivisionsForCountry('IN');
  assert.equal(indiaSubs, INDIA_SUBDIVISIONS);
  assert.equal(indiaSubs.length, 36);
  const states = indiaSubs.filter((s) => s.category === 'state');
  const uts = indiaSubs.filter((s) => s.category === 'union_territory');
  assert.equal(states.length, 28);
  assert.equal(uts.length, 8);

  const codes = new Set(indiaSubs.map((s) => s.code));
  assert.equal(codes.size, 36, 'Duplicate ISO 3166-2:IN subdivision code');
  assert.ok(codes.has('IN-DH'));
  assert.ok(codes.has('IN-LA'));
  assert.ok(codes.has('IN-TS'));
  assert.ok(codes.has('IN-CG'));
  assert.ok(codes.has('IN-OD'));
  assert.ok(codes.has('IN-UK'));
  assert.equal(codes.has('IN-DN'), false);
  assert.equal(codes.has('IN-DD'), false);

  // Legacy code resolution is opt-in only
  assert.equal(getSubdivisionByCode('IN-TG'), undefined);
  assert.equal(getSubdivisionByCode('IN-TG', { includeLegacy: true })?.code, 'IN-TS');
  assert.equal(getSubdivisionByCode('IN-CT', { includeLegacy: true })?.code, 'IN-CG');
  assert.equal(getSubdivisionByCode('IN-OR', { includeLegacy: true })?.code, 'IN-OD');
  assert.equal(getSubdivisionByCode('IN-UT', { includeLegacy: true })?.code, 'IN-UK');
  assert.equal(getSubdivisionByCode('IN-DN', { includeLegacy: true })?.code, 'IN-DH');
  assert.equal(getSubdivisionByCode('IN-DD', { includeLegacy: true })?.code, 'IN-DH');

  // Unloaded countries explicitly return empty arrays (no fabricated subdivisions)
  assert.deepEqual(getSubdivisionsForCountry('US'), []);
  assert.equal(getCountryJurisdiction('US')?.hasLoadedSubdivisions, false);
  assert.equal(getCountryJurisdiction('IN')?.hasLoadedSubdivisions, true);
});

test('currency collections keep active fiat, fund, precious-metal, special, and historical codes separated', () => {
  const activeAlpha = new Set();
  const activeNumeric = new Set();

  for (const currency of ALL_ACTIVE_CURRENCY_CODES) {
    assert.equal(currency.status, 'active');
    assert.equal(currency.withdrawnDate, null);
    assert.match(currency.code, /^[A-Z]{3}$/);
    assert.match(currency.numericCode ?? '', /^\d{3}$/);
    assert.equal(activeAlpha.has(currency.code), false, `Duplicate active currency: ${currency.code}`);
    assert.equal(
      activeNumeric.has(currency.numericCode),
      false,
      `Duplicate active numeric code: ${currency.numericCode}`,
    );
    activeAlpha.add(currency.code);
    activeNumeric.add(currency.numericCode);
  }

  for (const currency of ACTIVE_FIAT_CURRENCIES) {
    assert.equal(currency.classification, 'fiat');
    assert.ok(
      currency.minorUnit === 0 || currency.minorUnit === 2 || currency.minorUnit === 3,
      `Unexpected fiat minorUnit ${currency.minorUnit} for ${currency.code}`,
    );
  }

  assert.equal(FUND_CODES.length, 9);
  for (const c of FUND_CODES) assert.equal(c.classification, 'fund');
  assert.equal(getCurrencyByCode('CLF')?.minorUnit, 4);
  assert.equal(getCurrencyByCode('UYW')?.minorUnit, 4);
  assert.equal(getCurrencyByCode('UYI')?.minorUnit, 0);

  assert.deepEqual(PRECIOUS_METAL_CODES.map((c) => c.code).sort(), ['XAG', 'XAU', 'XPD', 'XPT']);
  for (const c of PRECIOUS_METAL_CODES) {
    assert.equal(c.classification, 'precious_metal');
    assert.equal(c.minorUnit, null);
  }

  assert.equal(SPECIAL_CURRENCY_CODES.length, 9);
  for (const c of SPECIAL_CURRENCY_CODES) {
    assert.equal(c.classification, 'special');
    assert.equal(c.minorUnit, null);
  }

  // Historical codes must never overlap active codes
  const historicalAlpha = new Set();
  for (const c of HISTORICAL_CURRENCIES) {
    assert.equal(c.classification, 'historical');
    assert.equal(c.status, 'historical');
    assert.equal(activeAlpha.has(c.code), false, `Historical code ${c.code} overlaps active list`);
    assert.equal(historicalAlpha.has(c.code), false, `Duplicate historical code ${c.code}`);
    historicalAlpha.add(c.code);
    assert.ok(c.withdrawnDate, `Historical code ${c.code} must have withdrawnDate`);
  }

  assert.equal(ALL_CURRENCIES.length, ALL_ACTIVE_CURRENCY_CODES.length + HISTORICAL_CURRENCIES.length);
});

test('ISO 4217 amendments through #180 (2026-01-01) and multi-currency associations are accurate', () => {
  // Bulgaria adopted EUR effective 2026-01-01; BGN moved to historical
  const bg = getCountryByAlpha2('BG');
  assert.equal(bg?.primaryCurrency, 'EUR');
  assert.equal(bg?.effectiveDate, '2026-01-01');
  assert.equal(getCurrencyByCode('BGN'), undefined);
  assert.equal(getCurrencyByCode('BGN', { includeHistorical: true })?.replacedBy, 'EUR');
  assert.equal(getHistoricalCurrencyByCode('BGN')?.withdrawnDate, '2025-12-31');

  // XCG replaced ANG for CW and SX
  assert.equal(getCountryByAlpha2('CW')?.primaryCurrency, 'XCG');
  assert.equal(getCountryByAlpha2('SX')?.primaryCurrency, 'XCG');
  assert.equal(getCurrencyByCode('ANG'), undefined);
  assert.equal(getHistoricalCurrencyByCode('ANG')?.replacedBy, 'XCG');

  // ZWG replaced ZWL for ZW (multi-currency with USD)
  assert.equal(getCountryByAlpha2('ZW')?.primaryCurrency, 'ZWG');
  assert.deepEqual(getCountryByAlpha2('ZW')?.otherCurrencies, ['USD']);
  assert.equal(getCurrencyByCode('ZWL'), undefined);
  assert.equal(getHistoricalCurrencyByCode('ZWL')?.replacedBy, 'ZWG');

  // SLE replaced SLL for SL
  assert.equal(getCountryByAlpha2('SL')?.primaryCurrency, 'SLE');
  assert.equal(getCurrencyByCode('SLE')?.minorUnit, 2);
  assert.equal(getCurrencyByCode('SLL'), undefined);

  // Every country currency resolves to an active fiat record
  for (const country of ALL_ISO_COUNTRIES) {
    const set = getCurrenciesForCountry(country.alpha2);
    assert.ok(set);
    if (country.primaryCurrency) {
      assert.equal(set.primary?.code, country.primaryCurrency);
      assert.equal(set.primary?.classification, 'fiat');
    } else {
      assert.equal(set.primary, null);
    }
    assert.equal(set.other.length, country.otherCurrencies.length);
  }

  // Multi-currency samples
  assert.deepEqual(getCurrenciesForCountry('BT')?.all.map((c) => c.code), ['BTN', 'INR']);
  assert.deepEqual(getCurrenciesForCountry('SG')?.all.map((c) => c.code), ['SGD', 'BND']);
  assert.deepEqual(getCurrenciesForCountry('PA')?.all.map((c) => c.code), ['PAB', 'USD']);
  assert.deepEqual(getCurrenciesForCountry('ZW')?.all.map((c) => c.code), ['ZWG', 'USD']);
  assert.deepEqual(getCurrenciesForCountry('VE')?.all.map((c) => c.code), ['VES', 'VED']);
});

test('global defaults preserve INR business currency and USD reference currency', () => {
  assert.equal(DEFAULT_BUSINESS_CURRENCY, 'INR');
  assert.equal(DEFAULT_REFERENCE_CURRENCY, 'USD');
  assert.equal(DEFAULT_COUNTRY, 'IN');
  assert.equal(getDefaultBusinessCurrency(), 'INR');
  assert.equal(getDefaultReferenceCurrency(), 'USD');
  assert.equal(getDefaultCountry(), 'IN');
  assert.equal(getDefaultBusinessCurrencyRecord().numericCode, '356');
  assert.equal(getDefaultReferenceCurrencyRecord().numericCode, '840');

  const summary = getRegistrySummary();
  assert.equal(summary.baselineStateCount, 195);
  assert.equal(summary.unMemberCount, 193);
  assert.equal(summary.unObserverCount, 2);
  assert.equal(summary.totalIsoCountryEntries, 249);
  assert.equal(summary.indiaStateCount, 28);
  assert.equal(summary.indiaUnionTerritoryCount, 8);
  assert.equal(summary.defaultBusinessCurrency, 'INR');
  assert.equal(summary.defaultReferenceCurrency, 'USD');
  assert.equal(summary.defaultCountry, 'IN');
});

test('validation helpers handle valid, invalid, unknown, and boundary inputs', () => {
  assert.equal(isValidCountryCode('IN'), true);
  assert.equal(isValidCountryCode('in'), true);
  assert.equal(isValidCountryCode('IND', { format: 'alpha3' }), true);
  assert.equal(isValidCountryCode('356', { format: 'numeric' }), true);
  assert.equal(isValidCountryCode('356', { format: 'any' }), true);
  assert.equal(isValidCountryCode('HK', { includeTerritories: true }), true);
  assert.equal(isValidCountryCode('HK', { includeTerritories: false }), false);
  assert.equal(isValidCountryCode('XX'), false);
  assert.equal(isValidCountryCode(''), false);
  assert.equal(isValidCountryCode('123', { format: 'numeric' }), false);
  assert.equal(isValidCountryCode(null), false);

  assert.equal(isValidCurrencyCode('INR'), true);
  assert.equal(isValidCurrencyCode('USD'), true);
  assert.equal(isValidCurrencyCode('eur'), true);
  assert.equal(isValidCurrencyCode('XCG'), true);
  assert.equal(isValidCurrencyCode('ZWG'), true);
  assert.equal(isValidCurrencyCode('XAU'), false);
  assert.equal(isValidCurrencyCode('XAU', { includeNonFiat: true }), true);
  assert.equal(isValidCurrencyCode('CLF'), false);
  assert.equal(isValidCurrencyCode('CLF', { includeNonFiat: true }), true);
  assert.equal(isValidCurrencyCode('BGN'), false);
  assert.equal(isValidCurrencyCode('BGN', { includeHistorical: true }), true);
  assert.equal(isValidCurrencyCode('ZZZ'), false);

  // Minor-unit precision boundaries
  assert.deepEqual(validateCurrencyMinorUnit('INR', '1250.50'), {
    valid: true,
    currencyCode: 'INR',
    minorUnit: 2,
    errorCode: null,
    message: null,
    normalizedMinorUnits: 125050,
  });
  assert.equal(validateCurrencyMinorUnit('INR', 1250.5).normalizedMinorUnits, 125050);
  assert.equal(validateCurrencyMinorUnit('INR', '-42.99').normalizedMinorUnits, -4299);
  assert.equal(validateCurrencyMinorUnit('INR', -0).normalizedMinorUnits, 0);
  assert.equal(validateCurrencyMinorUnit('INR', '12.345').errorCode, 'PRECISION_EXCEEDED');

  assert.equal(validateCurrencyMinorUnit('JPY', 5000).normalizedMinorUnits, 5000);
  assert.equal(validateCurrencyMinorUnit('JPY', '5000.5').errorCode, 'PRECISION_EXCEEDED');

  assert.equal(validateCurrencyMinorUnit('KWD', '12.345').normalizedMinorUnits, 12345);
  assert.equal(validateCurrencyMinorUnit('KWD', '12.3456').errorCode, 'PRECISION_EXCEEDED');

  assert.equal(validateCurrencyMinorUnit('CLF', '1.2345').normalizedMinorUnits, 12345);
  assert.equal(validateCurrencyMinorUnit('CLF', '1.23456').errorCode, 'PRECISION_EXCEEDED');

  assert.equal(validateCurrencyMinorUnit('XAU', 1).errorCode, 'NON_MONETARY_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('XDR', '10.00').errorCode, 'NON_MONETARY_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('XTS', 100).errorCode, 'NON_MONETARY_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('BGN', 100).errorCode, 'HISTORICAL_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('ANG', '50.00').errorCode, 'HISTORICAL_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('ZWL', 10).errorCode, 'HISTORICAL_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('ZZZ', 10).errorCode, 'UNKNOWN_CURRENCY');
  assert.equal(validateCurrencyMinorUnit('12', 10).errorCode, 'INVALID_CURRENCY_CODE');
  assert.equal(validateCurrencyMinorUnit('INR', Number.NaN).errorCode, 'INVALID_AMOUNT');
  assert.equal(validateCurrencyMinorUnit('INR', Number.POSITIVE_INFINITY).errorCode, 'INVALID_AMOUNT');
  assert.equal(validateCurrencyMinorUnit('INR', '1e5').errorCode, 'INVALID_AMOUNT');
  assert.equal(validateCurrencyMinorUnit('INR', '1,000.00').errorCode, 'INVALID_AMOUNT');
  assert.equal(validateCurrencyMinorUnit('INR', '9999999999999999.00').errorCode, 'UNSAFE_INTEGER');
});

test('package is zero-dependency, offline-only, and preserves existing Indian contracts', () => {
  const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG_DIR, 'package.json'), 'utf8'));
  assert.equal(pkgJson.name, '@vepari/global-registry');
  assert.equal(pkgJson.dependencies, undefined, 'Expected zero runtime dependencies');

  assert.ok(DATASET_PROVENANCE.length >= 6);
  for (const prov of DATASET_PROVENANCE) {
    assert.ok(prov.limitations.length > 0, `Provenance ${prov.id} must document honest limitations`);
  }

  // Ensure no Firebase/network imports exist inside src
  const srcFiles = [
    'src/index.ts',
    'src/types.ts',
    'src/provenance.ts',
    'src/defaults.ts',
    'src/lookup.ts',
    'src/validation.ts',
    'src/data/countries.ts',
    'src/data/currencies.ts',
    'src/data/jurisdictions.ts',
    'src/data/timezones.ts',
  ];
  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(PKG_DIR, rel), 'utf8');
    assert.doesNotMatch(content, /firebase|firestore|fetch\(|XMLHttpRequest|axios|process\.env/i);
  }

  // Backward compatibility checks against existing business & accounting files
  const businessService = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/services/businesses/businessService.ts'),
    'utf8',
  );
  assert.match(businessService, /readonly baseCurrency: 'INR';/);
  assert.match(businessService, /baseCurrency: 'INR',/);

  const accountingService = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/services/accounting/accountingService.ts'),
    'utf8',
  );
  assert.match(accountingService, /export const DEFAULT_INDIAN_COA/);
});
