import {
  getCurrencyByCode,
  isValidCurrencyCode,
  validateCurrencyMinorUnit,
} from '../../../../packages/global-registry/dist/index.js';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ASSET_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.^=-]{0,19}$/;
const SEARCH_QUERY_PATTERN = /^[A-Za-z0-9\s.-]{1,40}$/;

export function validateIsoFiatCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const normalized = input.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) return null;
  if (!isValidCurrencyCode(normalized, { includeNonFiat: false, includeHistorical: false })) {
    return null;
  }
  return normalized;
}

export function getCurrencyMinorUnit(code: string): number {
  const record = getCurrencyByCode(code, { includeNonFiat: false, includeHistorical: false });
  return record?.minorUnit ?? 2;
}

export function validateIsoDate(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1999 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

export function validateDateRange(
  fromInput: unknown,
  toInput: unknown,
  maxDays: number = 366,
): { readonly from: string; readonly to: string } | null {
  const from = validateIsoDate(fromInput);
  const to = validateIsoDate(toInput);
  if (!from || !to) return null;
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) return null;
  const days = Math.floor((toMs - fromMs) / 86_400_000);
  if (days > maxDays) return null;
  return { from, to };
}

export function validatePositiveAmountForCurrency(
  currencyCode: string,
  amountInput: unknown,
): { readonly minorUnits: bigint; readonly decimal: string; readonly minorUnit: number } | null {
  if (typeof amountInput !== 'string' && typeof amountInput !== 'number') return null;
  const result = validateCurrencyMinorUnit(currencyCode, amountInput);
  if (!result.valid || result.normalizedMinorUnits === null || result.minorUnit === null) {
    return null;
  }
  const minor = BigInt(result.normalizedMinorUnits);
  if (minor < 0n) return null;
  const trimmed = String(amountInput).trim();
  return {
    minorUnits: minor,
    decimal: trimmed.startsWith('+') ? trimmed.slice(1) : trimmed,
    minorUnit: result.minorUnit,
  };
}

export function validateBoundedInteger(
  input: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (input === undefined || input === null || input === '') return fallback;
  const n = Number(input);
  if (!Number.isInteger(n) || n < min || n > max) return fallback;
  return n;
}

export function validateCryptoAssetId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const normalized = input.trim().toLowerCase();
  return ASSET_ID_PATTERN.test(normalized) ? normalized : null;
}

export function validateSecuritySymbol(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const normalized = input.trim().toUpperCase();
  return TICKER_PATTERN.test(normalized) ? normalized : null;
}

export function validateSearchQuery(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  return SEARCH_QUERY_PATTERN.test(trimmed) ? trimmed : null;
}

export interface FrankfurterV2RateRow {
  readonly date: string;
  readonly base: string;
  readonly quote: string;
  readonly rate: number;
}

export function validateFrankfurterRateObject(payload: unknown): FrankfurterV2RateRow | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const row = payload as Record<string, unknown>;
  if (
    typeof row.date !== 'string' ||
    !validateIsoDate(row.date) ||
    typeof row.base !== 'string' ||
    !/^[A-Z]{3}$/.test(row.base) ||
    typeof row.quote !== 'string' ||
    !/^[A-Z]{3}$/.test(row.quote) ||
    typeof row.rate !== 'number' ||
    !Number.isFinite(row.rate) ||
    row.rate <= 0
  ) {
    return null;
  }
  return {
    date: row.date,
    base: row.base,
    quote: row.quote,
    rate: row.rate,
  };
}

export function validateFrankfurterRateArray(payload: unknown): FrankfurterV2RateRow[] | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const rows: FrankfurterV2RateRow[] = [];
  for (const item of payload) {
    const valid = validateFrankfurterRateObject(item);
    if (!valid) return null;
    rows.push(valid);
  }
  return rows;
}
