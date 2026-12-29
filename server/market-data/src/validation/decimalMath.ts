/**
 * Exact BigInt-scaled decimal arithmetic for financial rates and conversions.
 * Avoids IEEE-754 floating-point drift in stored values and conversions.
 */

const DECIMAL_PATTERN = /^([+-])?(\d+)(?:\.(\d+))?$/;
const DEFAULT_RATE_SCALE = 8;

export interface ScaledDecimal {
  readonly valueScaled: string;
  readonly scale: number;
  readonly decimal: string;
}

function pow10(exponent: number): bigint {
  return 10n ** BigInt(exponent);
}

function formatBigIntDecimal(value: bigint, scale: number): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  if (scale === 0) return `${negative ? '-' : ''}${abs.toString()}`;
  const digits = abs.toString().padStart(scale + 1, '0');
  const intPart = digits.slice(0, -scale);
  const fracPart = digits.slice(-scale).replace(/0+$/, '');
  const prefix = negative ? '-' : '';
  return fracPart.length > 0 ? `${prefix}${intPart}.${fracPart}` : `${prefix}${intPart}`;
}

export function numberToPlainDecimalString(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  if (Object.is(value, -0)) return '0';
  const raw = String(value);
  if (!raw.includes('e') && !raw.includes('E')) return raw;

  // Convert scientific notation safely into exact decimal digits (no float math)
  const match = /^([+-])?(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(raw);
  if (!match) return null;
  const sign = match[1] === '-' ? '-' : '';
  const intDigits = match[2];
  const fracDigits = match[3] ?? '';
  const exp = Number(match[4]);
  if (!Number.isInteger(exp) || Math.abs(exp) > 30) return null;

  const allDigits = `${intDigits}${fracDigits}`;
  const decimalPos = intDigits.length + exp;
  if (decimalPos <= 0) {
    return `${sign}0.${'0'.repeat(-decimalPos)}${allDigits}`.replace(/\.?0+$/, (m) =>
      m.startsWith('.') ? '' : m,
    );
  }
  if (decimalPos >= allDigits.length) {
    return `${sign}${allDigits}${'0'.repeat(decimalPos - allDigits.length)}`;
  }
  return `${sign}${allDigits.slice(0, decimalPos)}.${allDigits.slice(decimalPos)}`;
}

export function parseDecimalToScaled(
  input: string | number,
  targetScale: number = DEFAULT_RATE_SCALE,
): ScaledDecimal | null {
  if (targetScale < 0 || targetScale > 18 || !Number.isInteger(targetScale)) return null;
  const str = typeof input === 'number' ? numberToPlainDecimalString(input) : input.trim();
  if (!str) return null;

  const match = DECIMAL_PATTERN.exec(str);
  if (!match) return null;

  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] ?? '';

  const combined = BigInt(`${intPart}${fracPart}`);
  let scaled: bigint;
  if (fracPart.length <= targetScale) {
    scaled = combined * pow10(targetScale - fracPart.length);
  } else {
    // Round half away from zero
    const drop = fracPart.length - targetScale;
    const divisor = pow10(drop);
    const half = divisor / 2n;
    scaled = (combined + half) / divisor;
  }
  const signed = scaled === 0n ? 0n : sign * scaled;
  return Object.freeze({
    valueScaled: signed.toString(),
    scale: targetScale,
    decimal: formatBigIntDecimal(signed, targetScale),
  });
}

/**
 * Divide two positive scaled decimals (numerator / denominator) returning targetScale decimal.
 * Used for exact inverse rates (1 / rate) and cross-rates (eurToQuote / eurToBase).
 */
export function dividePositiveDecimals(
  numerator: string | number,
  denominator: string | number,
  targetScale: number = DEFAULT_RATE_SCALE,
): ScaledDecimal | null {
  const workScale = Math.max(targetScale + 6, 14);
  const num = parseDecimalToScaled(numerator, workScale);
  const den = parseDecimalToScaled(denominator, workScale);
  if (!num || !den) return null;
  const numBig = BigInt(num.valueScaled);
  const denBig = BigInt(den.valueScaled);
  if (numBig <= 0n || denBig <= 0n) return null;

  const factor = pow10(targetScale);
  const scaledNum = numBig * factor;
  // Half-up rounding
  const result = (scaledNum + denBig / 2n) / denBig;
  return Object.freeze({
    valueScaled: result.toString(),
    scale: targetScale,
    decimal: formatBigIntDecimal(result, targetScale),
  });
}

/**
 * Convert an exact minor-unit integer amount from source currency minor units to
 * target currency minor units using a positive FX rate decimal.
 */
export function convertMinorUnits(
  amountMinorUnits: bigint,
  fromMinorUnit: number,
  toMinorUnit: number,
  rateDecimal: string,
): { readonly convertedMinorUnits: bigint; readonly convertedDecimal: string; readonly roundingApplied: boolean } | null {
  const rateScale = 10;
  const parsedRate = parseDecimalToScaled(rateDecimal, rateScale);
  if (!parsedRate) return null;
  const rateBig = BigInt(parsedRate.valueScaled);
  if (rateBig <= 0n) return null;

  // convertedMinor = amountMinor * rate * 10^(toMinorUnit - fromMinorUnit) / 10^rateScale
  const sign = amountMinorUnits < 0n ? -1n : 1n;
  const absAmount = amountMinorUnits < 0n ? -amountMinorUnits : amountMinorUnits;
  let numerator = absAmount * rateBig;
  let denominator = pow10(rateScale);

  const unitDiff = toMinorUnit - fromMinorUnit;
  if (unitDiff >= 0) {
    numerator *= pow10(unitDiff);
  } else {
    denominator *= pow10(-unitDiff);
  }

  const remainder = numerator % denominator;
  const roundingApplied = remainder !== 0n;
  const rounded = (numerator + denominator / 2n) / denominator;
  const signedResult = rounded === 0n ? 0n : sign * rounded;

  return {
    convertedMinorUnits: signedResult,
    convertedDecimal: formatBigIntDecimal(signedResult, toMinorUnit),
    roundingApplied,
  };
}

/**
 * Exact percentage movement: ((end - start) / start) * 100 rounded to 2 decimal places.
 */
export function computePercentChange(
  startDecimal: string | number,
  endDecimal: string | number,
): string | null {
  const scale = 10;
  const s = parseDecimalToScaled(startDecimal, scale);
  const e = parseDecimalToScaled(endDecimal, scale);
  if (!s || !e) return null;
  const startBig = BigInt(s.valueScaled);
  const endBig = BigInt(e.valueScaled);
  if (startBig <= 0n) return null;

  const diff = endBig - startBig;
  const absDiff = diff < 0n ? -diff : diff;
  // Scale by 10,000 for 2 decimal places in percent (100 * 100)
  const pctScaled = (absDiff * 10000n + startBig / 2n) / startBig;
  const signed = diff < 0n && pctScaled !== 0n ? -pctScaled : pctScaled;
  return formatBigIntDecimal(signed, 2);
}

export function compareScaledDecimals(a: string, b: string): number {
  const parsedA = parseDecimalToScaled(a, 10);
  const parsedB = parseDecimalToScaled(b, 10);
  if (!parsedA || !parsedB) return 0;
  const bigA = BigInt(parsedA.valueScaled);
  const bigB = BigInt(parsedB.valueScaled);
  return bigA < bigB ? -1 : bigA > bigB ? 1 : 0;
}
