import {
  isValidCountryCode,
  isValidCurrencyCode,
} from '../../../../packages/global-registry/dist/index.js';
import type {
  AuthorityVerificationStatus,
  ComplianceCategory,
  ComplianceChecklistItemStatus,
  ComplianceDeadlineCategory,
  ComplianceDeadlineStatus,
  ComplianceDocumentCategory,
  ComplianceDocumentStatus,
  ComplianceDocumentVisibility,
  ComplianceEmployeeBand,
  ComplianceEntityType,
  ComplianceFilingStatus,
  ComplianceFrequency,
  ComplianceLifecycleStage,
  CompliancePriority,
  ComplianceProvenanceType,
  ComplianceRecordStatus,
  ComplianceRenewalStatus,
  ComplianceTurnoverBand,
  ComplianceVerificationStatus,
  RegulatoryChangeSeverity,
} from '../contracts/types.js';
import {
  ComplianceError,
  assertSafeHttpsUrl,
  assertValidId,
  isIsoDateString,
  sanitizePlainText,
  sanitizeStringList,
  validateDocumentMetadata,
} from './complianceSecurity.js';

const CATEGORIES = new Set<ComplianceCategory>([
  'BUSINESS_REGISTRATION',
  'TAX',
  'LABOUR_AND_SOCIAL_SECURITY',
  'SECTOR_LICENCE',
  'FOOD_SAFETY',
  'TRADE_IMPORT_EXPORT',
  'INTELLECTUAL_PROPERTY',
  'CORPORATE_GOVERNANCE',
  'ENVIRONMENTAL',
  'DATA_AND_PRIVACY',
  'OTHER',
]);

const PROVENANCE_TYPES = new Set<ComplianceProvenanceType>([
  'OFFICIAL_FACT',
  'USER_DECLARATION',
  'ESTIMATE',
  'PLATFORM_RECOMMENDATION',
  'UNVERIFIED',
]);

const ENTITY_TYPES = new Set<ComplianceEntityType>([
  'ASPIRING_FOUNDER',
  'SOLE_PROPRIETORSHIP',
  'PARTNERSHIP',
  'LLP',
  'PRIVATE_LIMITED',
  'PUBLIC_LIMITED',
  'OPC',
  'COOPERATIVE',
  'NON_PROFIT',
  'LLC',
  'CORPORATION',
  'OTHER',
]);

const LIFECYCLE_STAGES = new Set<ComplianceLifecycleStage>([
  'PRE_REGISTRATION',
  'EARLY_OPERATION',
  'GROWTH',
  'ESTABLISHED',
  'WINDING_DOWN',
]);

const EMPLOYEE_BANDS = new Set<ComplianceEmployeeBand>([
  'SOLO',
  'MICRO_1_9',
  'SMALL_10_49',
  'MEDIUM_50_249',
  'LARGE_250_PLUS',
]);

const TURNOVER_BANDS = new Set<ComplianceTurnoverBand>([
  'PRE_REVENUE',
  'UNDER_20L',
  'BETWEEN_20L_40L',
  'BETWEEN_40L_1CR',
  'BETWEEN_1CR_5CR',
  'BETWEEN_5CR_25CR',
  'OVER_25CR',
  'OTHER_CURRENCY',
]);

const FREQUENCIES = new Set<ComplianceFrequency>([
  'ONE_TIME',
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'ANNUAL',
  'EVENT_BASED',
  'RENEWAL_BASED',
  'VARIES_BY_AUTHORITY',
]);

const VERIFICATION_STATUSES = new Set<ComplianceVerificationStatus>([
  'VERIFIED',
  'PARTIALLY_VERIFIED',
  'NEEDS_REVIEW',
  'ARCHIVED',
]);

const RECORD_STATUSES = new Set<ComplianceRecordStatus>(['ACTIVE', 'DRAFT', 'ARCHIVED']);

const CHECKLIST_ITEM_STATUSES = new Set<ComplianceChecklistItemStatus>([
  'NOT_STARTED',
  'IN_PROGRESS',
  'READY_TO_FILE',
  'SUBMITTED',
  'COMPLETED',
  'NOT_APPLICABLE',
]);

const PRIORITIES = new Set<CompliancePriority>(['HIGH', 'MEDIUM', 'LOW']);

const DOC_CATEGORIES = new Set<ComplianceDocumentCategory>([
  'INCORPORATION',
  'TAX',
  'LICENCE',
  'IDENTITY',
  'FINANCIAL',
  'LABOUR',
  'TRADE',
  'CONTRACT',
  'COMPLIANCE_PROOF',
  'OTHER',
]);

const DOC_VISIBILITIES = new Set<ComplianceDocumentVisibility>(['PRIVATE', 'BUSINESS_MEMBERS']);

const DOC_STATUSES = new Set<ComplianceDocumentStatus>([
  'DRAFT',
  'READY',
  'ACTIVE',
  'EXPIRING_SOON',
  'EXPIRED',
  'ARCHIVED',
]);

const RENEWAL_STATUSES = new Set<ComplianceRenewalStatus>([
  'UPCOMING',
  'DUE_SOON',
  'OVERDUE',
  'RENEWAL_IN_PROGRESS',
  'RENEWED',
  'DISMISSED',
]);

const FILING_STATUSES = new Set<ComplianceFilingStatus>([
  'DRAFT',
  'PREPARING',
  'READY_TO_FILE',
  'SUBMITTED_BY_USER',
  'ACKNOWLEDGED',
  'CLOSED',
  'CANCELLED',
]);

const AUTHORITY_VERIFICATION_STATUSES = new Set<AuthorityVerificationStatus>([
  'UNVERIFIED',
  'USER_RECORDED_REF',
  'ADMIN_REVIEWED',
  'REJECTED',
]);

const DEADLINE_CATEGORIES = new Set<ComplianceDeadlineCategory>([
  'FILING',
  'RENEWAL',
  'LICENCE',
  'TAX',
  'LABOUR',
  'GOVERNANCE',
  'OTHER',
]);

const DEADLINE_STATUSES = new Set<ComplianceDeadlineStatus>([
  'SCHEDULED',
  'DUE_SOON',
  'OVERDUE',
  'COMPLETED',
  'DISMISSED',
]);

const SEVERITIES = new Set<RegulatoryChangeSeverity>(['INFO', 'ACTION_NEEDED', 'HIGH_IMPACT']);

function assertObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Request body must be a JSON object.' },
      400,
    );
  }
  return raw as Record<string, unknown>;
}

function assertAllowedKeys(obj: Record<string, unknown>, allowed: readonly string[]): void {
  const allowSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowSet.has(key)) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: `Unexpected field: ${key}`, field: key },
        400,
      );
    }
  }
}

function assertEnum<T extends string>(val: unknown, allowed: Set<T>, field: string): T {
  if (typeof val !== 'string' || !allowed.has(val as T)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: `Invalid value for ${field}.`, field },
      400,
    );
  }
  return val as T;
}

function requireText(raw: unknown, field: string, minLen: number, maxLen: number): string {
  const value = sanitizePlainText(raw, maxLen);
  if (value.length < minLen) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: `${field} must be at least ${minLen} characters.`, field },
      400,
    );
  }
  return value;
}

function optionalDate(raw: unknown, field: string): string | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (!isIsoDateString(raw)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: `${field} must be formatted as YYYY-MM-DD.`, field },
      400,
    );
  }
  return raw;
}

function assertCountry(raw: unknown): string {
  const code = sanitizePlainText(raw, 2).toUpperCase();
  if (!isValidCountryCode(code)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Invalid ISO 3166-1 alpha-2 country code.', field: 'countryCode' },
      400,
    );
  }
  return code;
}

function assertCurrency(raw: unknown): string {
  const code = sanitizePlainText(raw, 3).toUpperCase();
  if (!isValidCurrencyCode(code)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Invalid ISO 4217 currency code.', field: 'currencyCode' },
      400,
    );
  }
  return code;
}

export function validateProfileInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'profileId',
    'businessId',
    'businessName',
    'countryCode',
    'jurisdiction',
    'entityType',
    'lifecycleStage',
    'sectorCode',
    'industryLabels',
    'employeeBand',
    'annualTurnoverBand',
    'currencyCode',
    'flags',
  ]);

  const businessId =
    obj.businessId !== undefined && obj.businessId !== ''
      ? assertValidId(obj.businessId, 'businessId')
      : undefined;

  return {
    ...(obj.profileId ? { profileId: assertValidId(obj.profileId, 'profileId') } : {}),
    ...(businessId ? { businessId } : {}),
    businessName: requireText(obj.businessName, 'businessName', 2, 160),
    countryCode: assertCountry(obj.countryCode),
    jurisdiction: requireText(obj.jurisdiction, 'jurisdiction', 1, 120),
    entityType: assertEnum(obj.entityType, ENTITY_TYPES, 'entityType'),
    lifecycleStage: assertEnum(obj.lifecycleStage, LIFECYCLE_STAGES, 'lifecycleStage'),
    ...(obj.sectorCode ? { sectorCode: sanitizePlainText(obj.sectorCode, 64) } : {}),
    industryLabels: sanitizeStringList(obj.industryLabels ?? [], { maxItems: 12, maxItemLength: 80 }),
    employeeBand: assertEnum(obj.employeeBand, EMPLOYEE_BANDS, 'employeeBand'),
    annualTurnoverBand: assertEnum(obj.annualTurnoverBand, TURNOVER_BANDS, 'annualTurnoverBand'),
    currencyCode: assertCurrency(obj.currencyCode ?? 'INR'),
    flags: sanitizeStringList(obj.flags ?? [], { maxItems: 20, maxItemLength: 60 }).map((f) =>
      f.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
    ),
  };
}

export function validateChecklistInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['profileId', 'businessId', 'title', 'countryCode', 'includeConditional']);
  return {
    profileId: assertValidId(obj.profileId, 'profileId'),
    ...(obj.businessId !== undefined && obj.businessId !== ''
      ? { businessId: assertValidId(obj.businessId, 'businessId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    countryCode: assertCountry(obj.countryCode),
    includeConditional: obj.includeConditional === true,
  };
}

export function validateChecklistItemCreateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['requirementId', 'title', 'notes', 'priority', 'dueDate']);
  return {
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 200),
    ...(obj.notes !== undefined ? { notes: sanitizePlainText(obj.notes, 1500) } : {}),
    priority: obj.priority !== undefined ? assertEnum(obj.priority, PRIORITIES, 'priority') : 'MEDIUM',
    ...(optionalDate(obj.dueDate, 'dueDate') ? { dueDate: optionalDate(obj.dueDate, 'dueDate') } : {}),
  };
}

export function validateChecklistItemUpdateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['title', 'notes', 'priority', 'status', 'dueDate']);
  const out: {
    title?: string;
    notes?: string;
    priority?: CompliancePriority;
    status?: ComplianceChecklistItemStatus;
    dueDate?: string;
  } = {};
  if (obj.title !== undefined) out.title = requireText(obj.title, 'title', 2, 200);
  if (obj.notes !== undefined) out.notes = sanitizePlainText(obj.notes, 1500);
  if (obj.priority !== undefined) out.priority = assertEnum(obj.priority, PRIORITIES, 'priority');
  if (obj.status !== undefined) out.status = assertEnum(obj.status, CHECKLIST_ITEM_STATUSES, 'status');
  if (obj.dueDate !== undefined) out.dueDate = optionalDate(obj.dueDate, 'dueDate') ?? '';
  return out;
}

export function validateDocumentCreateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'businessId',
    'requirementId',
    'title',
    'category',
    'fileName',
    'mimeType',
    'fileSizeBytes',
    'storageRefUrl',
    'visibility',
    'issuedDate',
    'expiryDate',
  ]);
  const meta = validateDocumentMetadata({
    fileName: obj.fileName,
    mimeType: obj.mimeType,
    fileSizeBytes: obj.fileSizeBytes,
    storageRefUrl: obj.storageRefUrl,
  });

  const businessId =
    obj.businessId !== undefined && obj.businessId !== ''
      ? assertValidId(obj.businessId, 'businessId')
      : undefined;
  const visibility =
    obj.visibility !== undefined
      ? assertEnum(obj.visibility, DOC_VISIBILITIES, 'visibility')
      : 'PRIVATE';
  if (visibility === 'BUSINESS_MEMBERS' && !businessId) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'businessId is required when visibility is BUSINESS_MEMBERS.', field: 'businessId' },
      400,
    );
  }

  return {
    ...(businessId ? { businessId } : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    category: assertEnum(obj.category, DOC_CATEGORIES, 'category'),
    ...meta,
    visibility,
    ...(optionalDate(obj.issuedDate, 'issuedDate') ? { issuedDate: optionalDate(obj.issuedDate, 'issuedDate') } : {}),
    ...(optionalDate(obj.expiryDate, 'expiryDate') ? { expiryDate: optionalDate(obj.expiryDate, 'expiryDate') } : {}),
  };
}

export function validateDocumentUpdateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['title', 'category', 'storageRefUrl', 'visibility', 'status', 'issuedDate', 'expiryDate']);
  const out: {
    title?: string;
    category?: ComplianceDocumentCategory;
    storageRefUrl?: string;
    visibility?: ComplianceDocumentVisibility;
    status?: ComplianceDocumentStatus;
    issuedDate?: string;
    expiryDate?: string;
  } = {};
  if (obj.title !== undefined) out.title = requireText(obj.title, 'title', 2, 180);
  if (obj.category !== undefined) out.category = assertEnum(obj.category, DOC_CATEGORIES, 'category');
  if (obj.storageRefUrl !== undefined) {
    out.storageRefUrl = obj.storageRefUrl === '' ? '' : assertSafeHttpsUrl(obj.storageRefUrl, 'storageRefUrl');
  }
  if (obj.visibility !== undefined) out.visibility = assertEnum(obj.visibility, DOC_VISIBILITIES, 'visibility');
  if (obj.status !== undefined) out.status = assertEnum(obj.status, DOC_STATUSES, 'status');
  if (obj.issuedDate !== undefined) out.issuedDate = optionalDate(obj.issuedDate, 'issuedDate') ?? '';
  if (obj.expiryDate !== undefined) out.expiryDate = optionalDate(obj.expiryDate, 'expiryDate') ?? '';
  return out;
}

export function validateDocumentUploadInput(raw: unknown) {
  const obj = assertObject(raw);
  // Explicitly disallow client-supplied storageObjectPath, ownerUid, storageProvider, sha256, or retentionHold.
  assertAllowedKeys(obj, [
    'businessId',
    'requirementId',
    'title',
    'category',
    'fileName',
    'mimeType',
    'contentBase64',
    'visibility',
    'issuedDate',
    'expiryDate',
    'retentionUntil',
    'changeNote',
  ]);
  const businessId =
    obj.businessId !== undefined && obj.businessId !== ''
      ? assertValidId(obj.businessId, 'businessId')
      : undefined;
  const visibility =
    obj.visibility !== undefined
      ? assertEnum(obj.visibility, DOC_VISIBILITIES, 'visibility')
      : 'PRIVATE';
  if (visibility === 'BUSINESS_MEMBERS' && !businessId) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'businessId is required when visibility is BUSINESS_MEMBERS.', field: 'businessId' },
      400,
    );
  }
  return {
    ...(businessId ? { businessId } : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    category: assertEnum(obj.category, DOC_CATEGORIES, 'category'),
    fileName: obj.fileName,
    mimeType: obj.mimeType,
    contentBase64: obj.contentBase64,
    visibility,
    ...(optionalDate(obj.issuedDate, 'issuedDate') ? { issuedDate: optionalDate(obj.issuedDate, 'issuedDate') } : {}),
    ...(optionalDate(obj.expiryDate, 'expiryDate') ? { expiryDate: optionalDate(obj.expiryDate, 'expiryDate') } : {}),
    ...(optionalDate(obj.retentionUntil, 'retentionUntil')
      ? { retentionUntil: optionalDate(obj.retentionUntil, 'retentionUntil') }
      : {}),
    ...(obj.changeNote !== undefined ? { changeNote: sanitizePlainText(obj.changeNote, 300) } : {}),
  };
}

export function validateDocumentVersionReplaceInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['fileName', 'mimeType', 'contentBase64', 'changeNote', 'expiryDate']);
  return {
    fileName: obj.fileName,
    mimeType: obj.mimeType,
    contentBase64: obj.contentBase64,
    ...(obj.changeNote !== undefined ? { changeNote: sanitizePlainText(obj.changeNote, 300) } : {}),
    ...(optionalDate(obj.expiryDate, 'expiryDate') ? { expiryDate: optionalDate(obj.expiryDate, 'expiryDate') } : {}),
  };
}

export function validateUploadSessionInitInput(raw: unknown) {
  const obj = assertObject(raw);
  // Explicitly disallow client-supplied storageObjectPath, ownerUid, storageProvider, sha256, retentionHold, or status.
  assertAllowedKeys(obj, [
    'businessId',
    'requirementId',
    'title',
    'category',
    'fileName',
    'mimeType',
    'fileSizeBytes',
    'visibility',
    'issuedDate',
    'expiryDate',
    'retentionUntil',
    'changeNote',
  ]);
  const businessId =
    obj.businessId !== undefined && obj.businessId !== ''
      ? assertValidId(obj.businessId, 'businessId')
      : undefined;
  const visibility =
    obj.visibility !== undefined
      ? assertEnum(obj.visibility, DOC_VISIBILITIES, 'visibility')
      : 'PRIVATE';
  if (visibility === 'BUSINESS_MEMBERS' && !businessId) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'businessId is required when visibility is BUSINESS_MEMBERS.', field: 'businessId' },
      400,
    );
  }
  return {
    ...(businessId ? { businessId } : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    category: assertEnum(obj.category, DOC_CATEGORIES, 'category'),
    fileName: obj.fileName,
    mimeType: obj.mimeType,
    fileSizeBytes: obj.fileSizeBytes,
    visibility,
    ...(optionalDate(obj.issuedDate, 'issuedDate') ? { issuedDate: optionalDate(obj.issuedDate, 'issuedDate') } : {}),
    ...(optionalDate(obj.expiryDate, 'expiryDate') ? { expiryDate: optionalDate(obj.expiryDate, 'expiryDate') } : {}),
    ...(optionalDate(obj.retentionUntil, 'retentionUntil')
      ? { retentionUntil: optionalDate(obj.retentionUntil, 'retentionUntil') }
      : {}),
    ...(obj.changeNote !== undefined ? { changeNote: sanitizePlainText(obj.changeNote, 300) } : {}),
  };
}

export function validateVersionSessionInitInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['fileName', 'mimeType', 'fileSizeBytes', 'changeNote', 'expiryDate']);
  return {
    fileName: obj.fileName,
    mimeType: obj.mimeType,
    fileSizeBytes: obj.fileSizeBytes,
    ...(obj.changeNote !== undefined ? { changeNote: sanitizePlainText(obj.changeNote, 300) } : {}),
    ...(optionalDate(obj.expiryDate, 'expiryDate') ? { expiryDate: optionalDate(obj.expiryDate, 'expiryDate') } : {}),
  };
}

export function validateUploadSessionFinalizeInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['uploadToken']);
  if (typeof obj.uploadToken !== 'string' || obj.uploadToken.trim().length < 16 || obj.uploadToken.length > 4096) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'A valid server-issued uploadToken is required.', field: 'uploadToken' },
      400,
    );
  }
  return { uploadToken: obj.uploadToken.trim() };
}

export function validateUploadSessionAbortInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['reason']);
  return {
    reason: obj.reason !== undefined ? sanitizePlainText(obj.reason, 300) : 'Aborted by client before completion.',
  };
}

export function validateDocumentShareInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['recipientUid']);
  return {
    recipientUid: assertValidId(obj.recipientUid, 'recipientUid'),
  };
}

export function validateDocumentArchiveInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['reason', 'retentionUntil']);
  return {
    reason: requireText(obj.reason, 'reason', 3, 300),
    ...(optionalDate(obj.retentionUntil, 'retentionUntil')
      ? { retentionUntil: optionalDate(obj.retentionUntil, 'retentionUntil') }
      : {}),
  };
}

export function validateDownloadTicketInput(raw: unknown): {
  readonly action: 'download' | 'preview';
  readonly versionNumber?: number;
} {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['versionNumber', 'action']);
  const action: 'download' | 'preview' | null =
    obj.action === 'preview' ? 'preview' : obj.action === 'download' || obj.action === undefined ? 'download' : null;
  if (!action) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'action must be download or preview.', field: 'action' },
      400,
    );
  }
  let versionNumber: number | undefined;
  if (obj.versionNumber !== undefined) {
    const parsed = Number(obj.versionNumber);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'versionNumber must be an integer between 1 and 1000.', field: 'versionNumber' },
        400,
      );
    }
    versionNumber = parsed;
  }
  return { action, ...(versionNumber !== undefined ? { versionNumber } : {}) };
}

export function validateRenewalCreateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['businessId', 'docId', 'requirementId', 'title', 'expiryDate', 'reminderDaysBefore', 'notes']);
  const expiryDate = optionalDate(obj.expiryDate, 'expiryDate');
  if (!expiryDate) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'expiryDate is required (YYYY-MM-DD).', field: 'expiryDate' },
      400,
    );
  }
  const reminderDaysBefore = obj.reminderDaysBefore !== undefined ? Number(obj.reminderDaysBefore) : 30;
  if (!Number.isInteger(reminderDaysBefore) || reminderDaysBefore < 1 || reminderDaysBefore > 365) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'reminderDaysBefore must be between 1 and 365.', field: 'reminderDaysBefore' },
      400,
    );
  }
  return {
    ...(obj.businessId !== undefined && obj.businessId !== ''
      ? { businessId: assertValidId(obj.businessId, 'businessId') }
      : {}),
    ...(obj.docId !== undefined && obj.docId !== ''
      ? { docId: assertValidId(obj.docId, 'docId') }
      : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    expiryDate,
    reminderDaysBefore,
    ...(obj.notes !== undefined ? { notes: sanitizePlainText(obj.notes, 1000) } : {}),
  };
}

export function validateRenewalUpdateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['title', 'expiryDate', 'reminderDaysBefore', 'status', 'notes']);
  const out: {
    title?: string;
    expiryDate?: string;
    reminderDaysBefore?: number;
    status?: ComplianceRenewalStatus;
    notes?: string;
  } = {};
  if (obj.title !== undefined) out.title = requireText(obj.title, 'title', 2, 180);
  if (obj.expiryDate !== undefined) {
    const dt = optionalDate(obj.expiryDate, 'expiryDate');
    if (!dt) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'expiryDate must be YYYY-MM-DD.', field: 'expiryDate' },
        400,
      );
    }
    out.expiryDate = dt;
  }
  if (obj.reminderDaysBefore !== undefined) {
    const days = Number(obj.reminderDaysBefore);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'reminderDaysBefore must be between 1 and 365.', field: 'reminderDaysBefore' },
        400,
      );
    }
    out.reminderDaysBefore = days;
  }
  if (obj.status !== undefined) out.status = assertEnum(obj.status, RENEWAL_STATUSES, 'status');
  if (obj.notes !== undefined) out.notes = sanitizePlainText(obj.notes, 1000);
  return out;
}

export function validateFilingCreateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'businessId',
    'requirementId',
    'title',
    'authorityName',
    'portalUrl',
    'periodLabel',
    'referenceNumber',
    'dueDate',
    'submittedDate',
    'status',
    'notes',
  ]);
  const status = obj.status !== undefined ? assertEnum(obj.status, FILING_STATUSES, 'status') : 'DRAFT';
  const referenceNumber = obj.referenceNumber !== undefined ? sanitizePlainText(obj.referenceNumber, 120) : undefined;
  return {
    ...(obj.businessId !== undefined && obj.businessId !== ''
      ? { businessId: assertValidId(obj.businessId, 'businessId') }
      : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    authorityName: requireText(obj.authorityName, 'authorityName', 2, 180),
    ...(obj.portalUrl !== undefined && obj.portalUrl !== ''
      ? { portalUrl: assertSafeHttpsUrl(obj.portalUrl, 'portalUrl') }
      : {}),
    ...(obj.periodLabel !== undefined ? { periodLabel: sanitizePlainText(obj.periodLabel, 64) } : {}),
    ...(referenceNumber ? { referenceNumber } : {}),
    ...(optionalDate(obj.dueDate, 'dueDate') ? { dueDate: optionalDate(obj.dueDate, 'dueDate') } : {}),
    ...(optionalDate(obj.submittedDate, 'submittedDate')
      ? { submittedDate: optionalDate(obj.submittedDate, 'submittedDate') }
      : {}),
    status,
    ...(obj.notes !== undefined ? { notes: sanitizePlainText(obj.notes, 1500) } : {}),
  };
}

export function validateFilingUpdateInput(raw: unknown, isAdmin: boolean) {
  const obj = assertObject(raw);
  const allowed = isAdmin
    ? ['title', 'portalUrl', 'periodLabel', 'referenceNumber', 'dueDate', 'submittedDate', 'status', 'authorityVerificationStatus', 'notes']
    : ['title', 'portalUrl', 'periodLabel', 'referenceNumber', 'dueDate', 'submittedDate', 'status', 'notes'];
  assertAllowedKeys(obj, allowed);

  const out: {
    title?: string;
    portalUrl?: string;
    periodLabel?: string;
    referenceNumber?: string;
    dueDate?: string;
    submittedDate?: string;
    status?: ComplianceFilingStatus;
    authorityVerificationStatus?: AuthorityVerificationStatus;
    notes?: string;
  } = {};

  if (obj.title !== undefined) out.title = requireText(obj.title, 'title', 2, 180);
  if (obj.portalUrl !== undefined) {
    out.portalUrl = obj.portalUrl === '' ? '' : assertSafeHttpsUrl(obj.portalUrl, 'portalUrl');
  }
  if (obj.periodLabel !== undefined) out.periodLabel = sanitizePlainText(obj.periodLabel, 64);
  if (obj.referenceNumber !== undefined) out.referenceNumber = sanitizePlainText(obj.referenceNumber, 120);
  if (obj.dueDate !== undefined) out.dueDate = optionalDate(obj.dueDate, 'dueDate') ?? '';
  if (obj.submittedDate !== undefined) out.submittedDate = optionalDate(obj.submittedDate, 'submittedDate') ?? '';
  if (obj.status !== undefined) out.status = assertEnum(obj.status, FILING_STATUSES, 'status');
  if (isAdmin && obj.authorityVerificationStatus !== undefined) {
    out.authorityVerificationStatus = assertEnum(
      obj.authorityVerificationStatus,
      AUTHORITY_VERIFICATION_STATUSES,
      'authorityVerificationStatus',
    );
  }
  if (obj.notes !== undefined) out.notes = sanitizePlainText(obj.notes, 1500);
  return out;
}

export function validateDeadlineCreateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['businessId', 'requirementId', 'title', 'dueDate', 'category', 'notes']);
  const dueDate = optionalDate(obj.dueDate, 'dueDate');
  if (!dueDate) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'dueDate is required (YYYY-MM-DD).', field: 'dueDate' },
      400,
    );
  }
  return {
    ...(obj.businessId !== undefined && obj.businessId !== ''
      ? { businessId: assertValidId(obj.businessId, 'businessId') }
      : {}),
    ...(obj.requirementId !== undefined && obj.requirementId !== ''
      ? { requirementId: assertValidId(obj.requirementId, 'requirementId') }
      : {}),
    title: requireText(obj.title, 'title', 2, 180),
    dueDate,
    category: assertEnum(obj.category, DEADLINE_CATEGORIES, 'category'),
    ...(obj.notes !== undefined ? { notes: sanitizePlainText(obj.notes, 1000) } : {}),
  };
}

export function validateDeadlineUpdateInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['title', 'dueDate', 'category', 'status', 'notes']);
  const out: {
    title?: string;
    dueDate?: string;
    category?: ComplianceDeadlineCategory;
    status?: ComplianceDeadlineStatus;
    notes?: string;
  } = {};
  if (obj.title !== undefined) out.title = requireText(obj.title, 'title', 2, 180);
  if (obj.dueDate !== undefined) {
    const dt = optionalDate(obj.dueDate, 'dueDate');
    if (!dt) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'dueDate must be YYYY-MM-DD.', field: 'dueDate' },
        400,
      );
    }
    out.dueDate = dt;
  }
  if (obj.category !== undefined) out.category = assertEnum(obj.category, DEADLINE_CATEGORIES, 'category');
  if (obj.status !== undefined) out.status = assertEnum(obj.status, DEADLINE_STATUSES, 'status');
  if (obj.notes !== undefined) out.notes = sanitizePlainText(obj.notes, 1000);
  return out;
}

export function validateRequirementAdminInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'requirementId',
    'title',
    'category',
    'countryCode',
    'jurisdictionScope',
    'authorityName',
    'officialSourceUrl',
    'summary',
    'frequency',
    'applicableEntityTypes',
    'triggerFlags',
    'requiredDocumentHints',
    'provenanceType',
    'verificationStatus',
    'lastVerifiedDate',
    'status',
    'disclaimer',
  ]);
  const lastVerifiedDate = optionalDate(obj.lastVerifiedDate, 'lastVerifiedDate');
  if (!lastVerifiedDate) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'lastVerifiedDate is required (YYYY-MM-DD).', field: 'lastVerifiedDate' },
      400,
    );
  }
  return {
    ...(obj.requirementId ? { requirementId: assertValidId(obj.requirementId, 'requirementId') } : {}),
    title: requireText(obj.title, 'title', 3, 200),
    category: assertEnum(obj.category, CATEGORIES, 'category'),
    countryCode: assertCountry(obj.countryCode),
    jurisdictionScope: requireText(obj.jurisdictionScope, 'jurisdictionScope', 2, 120),
    authorityName: requireText(obj.authorityName, 'authorityName', 2, 180),
    officialSourceUrl: assertSafeHttpsUrl(obj.officialSourceUrl, 'officialSourceUrl'),
    summary: requireText(obj.summary, 'summary', 10, 1500),
    frequency: assertEnum(obj.frequency, FREQUENCIES, 'frequency'),
    applicableEntityTypes: sanitizeStringList(obj.applicableEntityTypes ?? [], { maxItems: 15, maxItemLength: 40 }),
    triggerFlags: sanitizeStringList(obj.triggerFlags ?? [], { maxItems: 20, maxItemLength: 60 }),
    requiredDocumentHints: sanitizeStringList(obj.requiredDocumentHints ?? [], { maxItems: 20, maxItemLength: 120 }),
    provenanceType: assertEnum(obj.provenanceType ?? 'OFFICIAL_FACT', PROVENANCE_TYPES, 'provenanceType'),
    verificationStatus: assertEnum(obj.verificationStatus ?? 'VERIFIED', VERIFICATION_STATUSES, 'verificationStatus'),
    lastVerifiedDate,
    status: assertEnum(obj.status ?? 'ACTIVE', RECORD_STATUSES, 'status'),
    disclaimer: requireText(obj.disclaimer, 'disclaimer', 10, 500),
  };
}

export function validatePortalAdminInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'portalId',
    'name',
    'authorityName',
    'countryCode',
    'jurisdictionScope',
    'category',
    'officialUrl',
    'description',
    'lastVerifiedDate',
    'status',
  ]);
  const lastVerifiedDate = optionalDate(obj.lastVerifiedDate, 'lastVerifiedDate');
  if (!lastVerifiedDate) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'lastVerifiedDate is required (YYYY-MM-DD).', field: 'lastVerifiedDate' },
      400,
    );
  }
  return {
    ...(obj.portalId ? { portalId: assertValidId(obj.portalId, 'portalId') } : {}),
    name: requireText(obj.name, 'name', 2, 180),
    authorityName: requireText(obj.authorityName, 'authorityName', 2, 180),
    countryCode: assertCountry(obj.countryCode),
    jurisdictionScope: requireText(obj.jurisdictionScope, 'jurisdictionScope', 2, 120),
    category: assertEnum(obj.category, CATEGORIES, 'category'),
    officialUrl: assertSafeHttpsUrl(obj.officialUrl, 'officialUrl'),
    description: requireText(obj.description, 'description', 10, 1000),
    lastVerifiedDate,
    status: assertEnum(obj.status ?? 'ACTIVE', RECORD_STATUSES, 'status'),
  };
}

export function validateRegulatoryChangeAdminInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, [
    'changeId',
    'title',
    'countryCode',
    'authorityName',
    'category',
    'summary',
    'effectiveDate',
    'officialSourceUrl',
    'severity',
    'verificationStatus',
    'status',
    'publishedDate',
  ]);
  const publishedDate = optionalDate(obj.publishedDate, 'publishedDate');
  if (!publishedDate) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'publishedDate is required (YYYY-MM-DD).', field: 'publishedDate' },
      400,
    );
  }
  return {
    ...(obj.changeId ? { changeId: assertValidId(obj.changeId, 'changeId') } : {}),
    title: requireText(obj.title, 'title', 5, 220),
    countryCode: assertCountry(obj.countryCode),
    authorityName: requireText(obj.authorityName, 'authorityName', 2, 180),
    category: assertEnum(obj.category, CATEGORIES, 'category'),
    summary: requireText(obj.summary, 'summary', 10, 1500),
    ...(optionalDate(obj.effectiveDate, 'effectiveDate')
      ? { effectiveDate: optionalDate(obj.effectiveDate, 'effectiveDate') }
      : {}),
    officialSourceUrl: assertSafeHttpsUrl(obj.officialSourceUrl, 'officialSourceUrl'),
    severity: assertEnum(obj.severity ?? 'INFO', SEVERITIES, 'severity'),
    verificationStatus: assertEnum(obj.verificationStatus ?? 'VERIFIED', VERIFICATION_STATUSES, 'verificationStatus'),
    status: assertEnum(obj.status ?? 'ACTIVE', RECORD_STATUSES, 'status'),
    publishedDate,
  };
}

export function validateAiAssistInput(raw: unknown) {
  const obj = assertObject(raw);
  assertAllowedKeys(obj, ['prompt', 'countryCode', 'profileId']);
  return {
    prompt: requireText(obj.prompt, 'prompt', 5, 1000),
    countryCode: obj.countryCode ? assertCountry(obj.countryCode) : 'IN',
    ...(obj.profileId ? { profileId: assertValidId(obj.profileId, 'profileId') } : {}),
  };
}
