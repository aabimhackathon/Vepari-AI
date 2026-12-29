import crypto from 'node:crypto';
import path from 'node:path';
import {
  getCountryByAlpha2,
  getCurrencyByCode,
  getSubdivisionByCode,
  isValidCountryCode,
  isValidCurrencyCode,
} from '../../../../packages/global-registry/dist/index.js';
import {
  EndpointRateLimiter,
  isPrivateOrReservedHost,
  sanitizeErrorMessage,
  sanitizeExternalReferenceUrl,
  verifyFirebaseIdToken,
  type VerifiedFirebaseCaller,
} from '../../../../server/intelligence/dist/security/authAndLimits.js';
import {
  assertValidIdentifier,
  sanitizePlainText,
  sanitizeStringList,
} from '../../../../server/monitoring/dist/security/monitoringSecurity.js';
import type {
  AttachmentMetadataRecord,
  IdeaLabErrorPayload,
} from '../contracts/types.js';

export type { VerifiedFirebaseCaller };
export {
  EndpointRateLimiter,
  assertValidIdentifier,
  isPrivateOrReservedHost,
  sanitizeErrorMessage,
  sanitizeExternalReferenceUrl,
  sanitizePlainText,
  sanitizeStringList,
  verifyFirebaseIdToken,
};

export const sharedIdeaLabRateLimiter = new EndpointRateLimiter(3_000);

export class IdeaLabError extends Error {
  readonly payload: IdeaLabErrorPayload;
  readonly httpStatus: number;

  constructor(payload: IdeaLabErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}

export function validateOptionalPublicHttpsUrl(
  rawUrl: unknown,
  fieldName: string,
): string | null {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    return null;
  }
  if (typeof rawUrl !== 'string') {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `${fieldName} must be a string URL.` },
      400,
    );
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new IdeaLabError(
      { code: 'UNSAFE_URL', message: `${fieldName} is not a valid URL.` },
      400,
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new IdeaLabError(
      { code: 'UNSAFE_URL', message: `${fieldName} must use HTTPS.` },
      400,
    );
  }
  if (parsed.username || parsed.password) {
    throw new IdeaLabError(
      { code: 'UNSAFE_URL', message: `${fieldName} must not embed credentials.` },
      400,
    );
  }
  if (isPrivateOrReservedHost(parsed.hostname)) {
    throw new IdeaLabError(
      {
        code: 'FORBIDDEN',
        message: `${fieldName} cannot reference private, localhost, or reserved network hosts.`,
      },
      403,
    );
  }

  const sanitized = sanitizeExternalReferenceUrl(trimmed);
  if (!sanitized) {
    throw new IdeaLabError(
      { code: 'UNSAFE_URL', message: `${fieldName} failed URL safety verification.` },
      400,
    );
  }
  return sanitized;
}

const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.pdf',
  '.csv',
  '.xlsx',
  '.xls',
  '.docx',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/csv',
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export function validateAttachmentMetadataInput(raw: {
  readonly fileName?: unknown;
  readonly mimeType?: unknown;
  readonly sizeBytes?: unknown;
  readonly externalUrl?: unknown;
  readonly description?: unknown;
}): AttachmentMetadataRecord {
  const rawName = sanitizePlainText(raw.fileName, 160);
  if (!rawName || rawName.includes('..') || rawName.includes('/') || rawName.includes('\\')) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'Attachment fileName is required and must not contain path segments.' },
      400,
    );
  }

  const ext = path.extname(rawName).toLowerCase();
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    throw new IdeaLabError(
      {
        code: 'INVALID_PARAMETER',
        message: `Unsupported attachment file extension "${ext || 'none'}". Allowed: PDF, CSV, XLSX, DOCX, TXT, MD, PNG, JPG, WEBP.`,
      },
      400,
    );
  }

  const mimeType = sanitizePlainText(raw.mimeType, 120).toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `Unsupported attachment MIME type "${mimeType}".` },
      400,
    );
  }

  const sizeBytes = Number(raw.sizeBytes);
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
    throw new IdeaLabError(
      {
        code: 'INVALID_PARAMETER',
        message: 'Attachment sizeBytes must be a positive integer <= 25 MB (26,214,400 bytes).',
      },
      400,
    );
  }

  const externalUrl = validateOptionalPublicHttpsUrl(raw.externalUrl, 'externalUrl');

  return {
    id: `att_${crypto.randomUUID().slice(0, 12)}`,
    fileName: rawName,
    mimeType,
    sizeBytes,
    externalUrl,
    storageStatus: 'metadata_only_storage_unconfigured',
    uploadedAt: new Date().toISOString(),
    description: sanitizePlainText(raw.description ?? '', 280),
  };
}

export function resolveCountryAndCurrency(
  rawCountryCode?: string | null,
  rawCurrencyCode?: string | null,
  rawSubdivisionCode?: string | null,
): {
  readonly countryCode: string;
  readonly countryName: string;
  readonly currencyCode: string;
  readonly minorUnit: number;
  readonly subdivisionCode: string | null;
  readonly subdivisionName: string | null;
  readonly m49Region: string;
} {
  const countryCandidate = (rawCountryCode ?? 'IN').trim().toUpperCase();
  if (!isValidCountryCode(countryCandidate, { format: 'alpha2', includeTerritories: true })) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `Unsupported ISO 3166-1 country code "${sanitizePlainText(countryCandidate, 10)}".` },
      400,
    );
  }
  const country = getCountryByAlpha2(countryCandidate);
  if (!country) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `Unknown country "${countryCandidate}".` },
      400,
    );
  }

  const currencyCandidate = (
    rawCurrencyCode?.trim() ||
    country.primaryCurrency ||
    'INR'
  ).toUpperCase();

  if (!isValidCurrencyCode(currencyCandidate)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `Unsupported or non-active ISO 4217 currency code "${sanitizePlainText(currencyCandidate, 10)}".` },
      400,
    );
  }

  const currencyRecord = getCurrencyByCode(currencyCandidate);
  const minorUnit = currencyRecord?.minorUnit ?? 2;

  let subdivisionCode: string | null = null;
  let subdivisionName: string | null = null;
  if (rawSubdivisionCode && rawSubdivisionCode.trim() !== '') {
    const cleanSub = rawSubdivisionCode.trim().toUpperCase();
    const sub = getSubdivisionByCode(cleanSub);
    if (!sub || sub.countryAlpha2 !== country.alpha2) {
      throw new IdeaLabError(
        {
          code: 'INVALID_PARAMETER',
          message: `Subdivision code "${sanitizePlainText(cleanSub, 16)}" does not belong to country ${country.alpha2}.`,
        },
        400,
      );
    }
    subdivisionCode = sub.code;
    subdivisionName = sub.name;
  }

  return {
    countryCode: country.alpha2,
    countryName: country.commonName,
    currencyCode: currencyCandidate,
    minorUnit,
    subdivisionCode,
    subdivisionName,
    m49Region: country.m49.regionName,
  };
}
