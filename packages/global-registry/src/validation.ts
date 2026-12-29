import {
  getCountryByAlpha2,
  getCountryByAlpha3,
  getCountryByNumericCode,
  getCurrencyByCode,
  getHistoricalCurrencyByCode,
} from './lookup.js';
import type {
  CountryValidationOptions,
  CurrencyLookupOptions,
  MinorUnitValidationResult,
} from './types.js';

const DECIMAL_STRING_PATTERN = /^([+-])?(\d+)(?:\.(\d+))?$/;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

/**
 * Validate whether a code identifies a known ISO 3166-1 country (or territory/special area).
 * Defaults to alpha-2 format with territories allowed.
 */
export function isValidCountryCode(
  code: unknown,
  options: CountryValidationOptions = {},
): boolean {
  if (typeof code !== 'string') return false;
  const format = options.format ?? 'alpha2';
  const includeTerritories = options.includeTerritories ?? true;

  let record;
  if (format === 'alpha2') {
    record = getCountryByAlpha2(code);
  } else if (format === 'alpha3') {
    record = getCountryByAlpha3(code);
  } else if (format === 'numeric') {
    record = getCountryByNumericCode(code);
  } else {
    record =
      getCountryByAlpha2(code) ??
      getCountryByAlpha3(code) ??
      getCountryByNumericCode(code);
  }

  if (!record) return false;
  if (!includeTerritories && record.classification !== 'country') return false;
  return true;
}

/**
 * Validate whether a code is a known ISO 4217 currency code.
 * Defaults to active fiat currencies only (excludes historical, fund, metal, and special codes).
 */
export function isValidCurrencyCode(
  code: unknown,
  options: CurrencyLookupOptions = {},
): boolean {
  if (typeof code !== 'string') return false;
  const includeNonFiat = options.includeNonFiat ?? false;
  const includeHistorical = options.includeHistorical ?? false;
  return getCurrencyByCode(code, { includeNonFiat, includeHistorical }) !== undefined;
}

function failValidation(
  currencyCode: string | null,
  minorUnit: number | null,
  errorCode: NonNullable<MinorUnitValidationResult['errorCode']>,
  message: string,
): MinorUnitValidationResult {
  return Object.freeze({
    valid: false,
    currencyCode,
    minorUnit,
    errorCode,
    message,
    normalizedMinorUnits: null,
  });
}

/**
 * Validate a monetary amount against a currency's ISO 4217 minor-unit precision.
 *
 * Accepts a finite number or a plain decimal string (e.g. "125.50", "100", "-42.995").
 * Rejects unknown, historical, and non-monetary codes (such as XAU, XDR, XTS, XXX),
 * scientific notation, NaN/Infinity, excess fractional digits, and results outside
 * JavaScript's safe integer range.
 *
 * Performs zero floating-point multiplication for stored minor-unit calculation.
 */
export function validateCurrencyMinorUnit(
  currencyCode: unknown,
  amount: number | string,
): MinorUnitValidationResult {
  if (typeof currencyCode !== 'string' || !/^[A-Za-z]{3}$/.test(currencyCode.trim())) {
    return failValidation(
      null,
      null,
      'INVALID_CURRENCY_CODE',
      'Currency code must be a 3-letter ISO 4217 alphabetic code.',
    );
  }

  const normalizedCode = currencyCode.trim().toUpperCase();
  const activeCurrency = getCurrencyByCode(normalizedCode, {
    includeHistorical: false,
    includeNonFiat: true,
  });

  if (!activeCurrency) {
    const historicalCurrency = getHistoricalCurrencyByCode(normalizedCode);
    if (historicalCurrency) {
      return failValidation(
        normalizedCode,
        historicalCurrency.minorUnit,
        'HISTORICAL_CURRENCY',
        `${normalizedCode} is a historical/withdrawn ISO 4217 currency and cannot be used for active transactions.`,
      );
    }
    return failValidation(
      normalizedCode,
      null,
      'UNKNOWN_CURRENCY',
      `Unknown ISO 4217 currency code: ${normalizedCode}.`,
    );
  }

  if (activeCurrency.minorUnit === null) {
    return failValidation(
      normalizedCode,
      null,
      'NON_MONETARY_CURRENCY',
      `${normalizedCode} (${activeCurrency.classification}) does not define an ISO 4217 minor unit.`,
    );
  }

  const expectedScale = activeCurrency.minorUnit;

  let amountString: string;
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) {
      return failValidation(
        normalizedCode,
        expectedScale,
        'INVALID_AMOUNT',
        'Amount must be a finite number.',
      );
    }
    amountString = Object.is(amount, -0) ? '0' : String(amount);
    // Reject JS scientific notation (e.g. 1e-7 or 1e+21) rather than rounding implicitly.
    if (amountString.includes('e') || amountString.includes('E')) {
      return failValidation(
        normalizedCode,
        expectedScale,
        'INVALID_AMOUNT',
        'Amount must be represented as a plain decimal value without exponent notation.',
      );
    }
  } else if (typeof amount === 'string') {
    amountString = amount.trim();
  } else {
    return failValidation(
      normalizedCode,
      expectedScale,
      'INVALID_AMOUNT',
      'Amount must be a finite number or decimal string.',
    );
  }

  const match = DECIMAL_STRING_PATTERN.exec(amountString);
  if (!match) {
    return failValidation(
      normalizedCode,
      expectedScale,
      'INVALID_AMOUNT',
      'Amount must be a plain decimal number without separators or exponent notation.',
    );
  }

  const sign = match[1] === '-' ? '-' : '';
  const integerPart = match[2];
  const fractionalPart = match[3] ?? '';

  if (fractionalPart.length > expectedScale) {
    return failValidation(
      normalizedCode,
      expectedScale,
      'PRECISION_EXCEEDED',
      `${normalizedCode} allows at most ${expectedScale} decimal place${expectedScale === 1 ? '' : 's'}.`,
    );
  }

  const paddedFraction = fractionalPart.padEnd(expectedScale, '0');
  const rawDigits = `${integerPart}${paddedFraction}`.replace(/^0+(?=\d)/, '');
  const signedBigInt = BigInt(rawDigits === '0' ? '0' : `${sign}${rawDigits}`);

  if (signedBigInt > MAX_SAFE_BIGINT || signedBigInt < MIN_SAFE_BIGINT) {
    return failValidation(
      normalizedCode,
      expectedScale,
      'UNSAFE_INTEGER',
      'Converted minor-unit amount exceeds JavaScript safe integer precision.',
    );
  }

  return Object.freeze({
    valid: true,
    currencyCode: normalizedCode,
    minorUnit: expectedScale,
    errorCode: null,
    message: null,
    normalizedMinorUnits: Number(signedBigInt),
  });
}
