import {
  isValidCountryCode,
  getSubdivisionsForCountry,
} from '../../../../packages/global-registry/dist/index.js';
import { CanonicalTaxonomyRegistry } from '../../../../server/taxonomy/dist/canonical/taxonomyRegistry.js';
import type {
  CollaborationCategory,
  CollaborationStatus,
  EnterpriseSize,
  NetworkEnquiryStatus,
  NetworkReportReason,
  NetworkReportTargetType,
  ProfileVisibility,
  RelationshipGroupCategory,
  TradeListingStatus,
  TradeListingType,
} from '../contracts/types.js';
import {
  NetworkError,
  assertSafeHttpsUrl,
  assertValidId,
  isIsoDateString,
  sanitizePlainText,
  sanitizeStringList,
} from './networkSecurity.js';

const taxonomyRegistry = new CanonicalTaxonomyRegistry();

export function getSharedTaxonomyRegistry(): CanonicalTaxonomyRegistry {
  return taxonomyRegistry;
}

export function assertPlainObject(raw: unknown, label: string): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a JSON object.` },
      400,
    );
  }
  return raw as Record<string, unknown>;
}

export function assertAllowedKeys(
  obj: Record<string, unknown>,
  allowedKeys: readonly string[],
  label: string,
): void {
  const allowed = new Set(allowedKeys);
  const unexpected = Object.keys(obj).filter((k) => !allowed.has(k));
  if (unexpected.length > 0) {
    throw new NetworkError(
      {
        code: 'INVALID_PARAMETER',
        message: `Unexpected field(s) in ${label}: ${unexpected.slice(0, 5).join(', ')}.`,
      },
      400,
    );
  }
}

export function assertRequiredText(
  raw: unknown,
  label: string,
  minLen: number,
  maxLen: number,
): string {
  const clean = sanitizePlainText(raw, maxLen);
  if (clean.length < minLen) {
    throw new NetworkError(
      {
        code: 'INVALID_PARAMETER',
        message: `${label} must be between ${minLen} and ${maxLen} characters.`,
      },
      400,
    );
  }
  return clean;
}

export function assertEnum<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  label: string,
): T {
  if (typeof raw !== 'string' || !allowed.includes(raw as T)) {
    throw new NetworkError(
      {
        code: 'INVALID_PARAMETER',
        message: `${label} must be one of: ${allowed.join(', ')}.`,
      },
      400,
    );
  }
  return raw as T;
}

export function assertCountryCode(raw: unknown, label: string = 'countryCode'): string {
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(code) || !isValidCountryCode(code)) {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a valid ISO 3166-1 alpha-2 country code.` },
      400,
    );
  }
  return code;
}

export function resolveTaxonomyNodeId(rawNodeId: unknown): string | undefined {
  if (rawNodeId === undefined || rawNodeId === null || rawNodeId === '') return undefined;
  const candidate = assertValidId(rawNodeId, 'taxonomyNodeId');
  const resolved = taxonomyRegistry.resolveWithReplacement(candidate);
  if (!resolved.activeReplacement) {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: 'taxonomyNodeId does not match an active canonical taxonomy node.' },
      400,
    );
  }
  return resolved.activeReplacement.id;
}

export function validateJurisdiction(countryCode: string, rawJurisdiction: unknown): string {
  const clean = assertRequiredText(rawJurisdiction, 'jurisdiction', 1, 100);
  const subdivisions = getSubdivisionsForCountry(countryCode);
  if (subdivisions.length > 0) {
    const match = subdivisions.find(
      (s) => s.code.toLowerCase() === clean.toLowerCase() || s.name.toLowerCase() === clean.toLowerCase(),
    );
    if (match) return match.name;
  }
  return clean;
}

const VISIBILITIES: readonly ProfileVisibility[] = ['PUBLIC', 'CONNECTIONS_ONLY', 'PRIVATE'];
const ENTERPRISE_SIZES: readonly EnterpriseSize[] = ['MICRO', 'SMALL', 'MEDIUM', 'LARGE', 'STARTUP'];
const RELATIONSHIP_GROUPS: readonly RelationshipGroupCategory[] = [
  'SUPPLIERS',
  'BUYERS',
  'CUSTOMERS',
  'PARTNERS',
  'PEERS',
  'PROFESSIONALS',
  'INVESTORS',
  'OTHER',
];
const TRADE_TYPES: readonly TradeListingType[] = [
  'OFFERING_SUPPLY',
  'SEEKING_SUPPLY',
  'OFFERING_BUYER',
  'SEEKING_BUYER',
];
const TRADE_STATUSES: readonly TradeListingStatus[] = ['ACTIVE', 'CLOSED', 'EXPIRED'];
const COLLAB_CATEGORIES: readonly CollaborationCategory[] = [
  'CO_FOUNDER',
  'PARTNER',
  'SUPPLIER',
  'BUYER',
  'DISTRIBUTOR',
  'MANUFACTURER',
  'RESEARCH_COLLAB',
];
const COLLAB_STATUSES: readonly CollaborationStatus[] = ['ACTIVE', 'FULFILLED', 'CLOSED'];
const REPORT_TARGETS: readonly NetworkReportTargetType[] = [
  'USER',
  'MESSAGE',
  'LISTING',
  'COLLABORATION',
  'EVENT',
  'ORGANISATION',
];
const REPORT_REASONS: readonly NetworkReportReason[] = [
  'SPAM',
  'IMPERSONATION',
  'HARASSMENT',
  'FRAUD',
  'INACCURATE_INFO',
  'OTHER',
];
const ENQUIRY_STATUSES: readonly NetworkEnquiryStatus[] = ['OPEN', 'ACCEPTED', 'DECLINED', 'ARCHIVED'];

export interface ValidatedIndividualProfileInput {
  readonly fullName: string;
  readonly professionalDesignation: string;
  readonly professionalSummary: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly cityOrRegion: string;
  readonly languages: string[];
  readonly skills: string[];
  readonly industryExpertise: string[];
  readonly networkingObjectives: string[];
  readonly visibility: ProfileVisibility;
  readonly allowDirectMessages: boolean;
}

export function validateIndividualProfileInput(raw: unknown): ValidatedIndividualProfileInput {
  const obj = assertPlainObject(raw, 'profile');
  assertAllowedKeys(
    obj,
    [
      'fullName',
      'professionalDesignation',
      'professionalSummary',
      'countryCode',
      'jurisdiction',
      'cityOrRegion',
      'languages',
      'skills',
      'industryExpertise',
      'networkingObjectives',
      'visibility',
      'allowDirectMessages',
    ],
    'profile',
  );
  const countryCode = assertCountryCode(obj.countryCode);
  return {
    fullName: assertRequiredText(obj.fullName, 'fullName', 2, 120),
    professionalDesignation: assertRequiredText(obj.professionalDesignation, 'professionalDesignation', 2, 140),
    professionalSummary: assertRequiredText(obj.professionalSummary, 'professionalSummary', 5, 1000),
    countryCode,
    jurisdiction: validateJurisdiction(countryCode, obj.jurisdiction),
    cityOrRegion: assertRequiredText(obj.cityOrRegion, 'cityOrRegion', 1, 120),
    languages: sanitizeStringList(obj.languages ?? ['English'], { maxItems: 12 }),
    skills: sanitizeStringList(obj.skills ?? [], { maxItems: 20 }),
    industryExpertise: sanitizeStringList(obj.industryExpertise ?? [], { maxItems: 15 }),
    networkingObjectives: sanitizeStringList(obj.networkingObjectives ?? [], { maxItems: 12 }),
    visibility: obj.visibility === undefined ? 'PUBLIC' : assertEnum(obj.visibility, VISIBILITIES, 'visibility'),
    allowDirectMessages:
      obj.allowDirectMessages === undefined
        ? true
        : (() => {
            if (typeof obj.allowDirectMessages !== 'boolean') {
              throw new NetworkError(
                { code: 'INVALID_PARAMETER', message: 'allowDirectMessages must be a boolean.' },
                400,
              );
            }
            return obj.allowDirectMessages;
          })(),
  };
}

export interface ValidatedBusinessProfileInput {
  readonly businessName: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly businessActivities: string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly enterpriseSize: EnterpriseSize;
  readonly businessStage: string;
  readonly websiteUrl?: string;
  readonly partnershipInterests: string[];
  readonly buyerRequirements: string[];
  readonly supplierRequirements: string[];
  readonly visibility: ProfileVisibility;
}

export function validateBusinessProfileInput(raw: unknown): ValidatedBusinessProfileInput {
  const obj = assertPlainObject(raw, 'business profile');
  assertAllowedKeys(
    obj,
    [
      'businessName',
      'description',
      'industry',
      'taxonomyNodeId',
      'businessActivities',
      'countryCode',
      'jurisdiction',
      'enterpriseSize',
      'businessStage',
      'websiteUrl',
      'partnershipInterests',
      'buyerRequirements',
      'supplierRequirements',
      'visibility',
    ],
    'business profile',
  );
  const countryCode = assertCountryCode(obj.countryCode);
  const websiteUrl = assertSafeHttpsUrl(obj.websiteUrl, 'websiteUrl', { allowEmpty: true });
  return {
    businessName: assertRequiredText(obj.businessName, 'businessName', 2, 160),
    description: assertRequiredText(obj.description, 'description', 5, 1000),
    industry: assertRequiredText(obj.industry, 'industry', 2, 140),
    ...(resolveTaxonomyNodeId(obj.taxonomyNodeId) ? { taxonomyNodeId: resolveTaxonomyNodeId(obj.taxonomyNodeId) } : {}),
    businessActivities: sanitizeStringList(obj.businessActivities ?? [], { maxItems: 15 }),
    countryCode,
    jurisdiction: validateJurisdiction(countryCode, obj.jurisdiction),
    enterpriseSize: assertEnum(obj.enterpriseSize, ENTERPRISE_SIZES, 'enterpriseSize'),
    businessStage: assertRequiredText(obj.businessStage, 'businessStage', 2, 60),
    ...(websiteUrl ? { websiteUrl } : {}),
    partnershipInterests: sanitizeStringList(obj.partnershipInterests ?? [], { maxItems: 15 }),
    buyerRequirements: sanitizeStringList(obj.buyerRequirements ?? [], { maxItems: 15 }),
    supplierRequirements: sanitizeStringList(obj.supplierRequirements ?? [], { maxItems: 15 }),
    visibility: obj.visibility === undefined ? 'PUBLIC' : assertEnum(obj.visibility, VISIBILITIES, 'visibility'),
  };
}

export function validateConnectionRequestInput(raw: unknown): {
  readonly recipientUserId: string;
  readonly personalMessage: string;
} {
  const obj = assertPlainObject(raw, 'connection request');
  assertAllowedKeys(obj, ['recipientUserId', 'personalMessage'], 'connection request');
  return {
    recipientUserId: assertValidId(obj.recipientUserId, 'recipientUserId'),
    personalMessage: sanitizePlainText(obj.personalMessage ?? '', 500),
  };
}

export function validateConnectionActionInput(raw: unknown, field: 'requestId' | 'targetUserId'): string {
  const obj = assertPlainObject(raw, 'connection action');
  assertAllowedKeys(obj, [field, 'reason'], 'connection action');
  return assertValidId(obj[field], field);
}

export function validateBlockInput(raw: unknown): {
  readonly blockedUid: string;
  readonly reason: string;
} {
  const obj = assertPlainObject(raw, 'block request');
  assertAllowedKeys(obj, ['blockedUid', 'reason'], 'block request');
  return {
    blockedUid: assertValidId(obj.blockedUid, 'blockedUid'),
    reason: sanitizePlainText(obj.reason ?? '', 300),
  };
}

export function validateMessageInput(raw: unknown): {
  readonly recipientUserId: string;
  readonly messageText: string;
} {
  const obj = assertPlainObject(raw, 'message');
  assertAllowedKeys(obj, ['recipientUserId', 'messageText'], 'message');
  return {
    recipientUserId: assertValidId(obj.recipientUserId, 'recipientUserId'),
    messageText: assertRequiredText(obj.messageText, 'messageText', 1, 1000),
  };
}

export function validateMessageReadInput(raw: unknown): {
  readonly conversationId: string;
  readonly messageId: string;
} {
  const obj = assertPlainObject(raw, 'message read receipt');
  assertAllowedKeys(obj, ['conversationId', 'messageId'], 'message read receipt');
  return {
    conversationId: assertValidId(obj.conversationId, 'conversationId'),
    messageId: assertValidId(obj.messageId, 'messageId'),
  };
}

export function validateNoteInput(raw: unknown, isUpdate = false): {
  readonly targetUserId?: string;
  readonly groupCategory: RelationshipGroupCategory;
  readonly privateNotes: string;
  readonly followUpDate?: string;
} {
  const obj = assertPlainObject(raw, 'relationship note');
  const allowed = isUpdate
    ? ['groupCategory', 'privateNotes', 'followUpDate']
    : ['targetUserId', 'groupCategory', 'privateNotes', 'followUpDate'];
  assertAllowedKeys(obj, allowed, 'relationship note');
  const followUpRaw = obj.followUpDate;
  let followUpDate: string | undefined;
  if (followUpRaw !== undefined && followUpRaw !== null && followUpRaw !== '') {
    if (!isIsoDateString(followUpRaw)) {
      throw new NetworkError(
        { code: 'INVALID_PARAMETER', message: 'followUpDate must be a valid YYYY-MM-DD date.' },
        400,
      );
    }
    followUpDate = followUpRaw;
  }
  return {
    ...(isUpdate ? {} : { targetUserId: assertValidId(obj.targetUserId, 'targetUserId') }),
    groupCategory: assertEnum(obj.groupCategory, RELATIONSHIP_GROUPS, 'groupCategory'),
    privateNotes: assertRequiredText(obj.privateNotes, 'privateNotes', 1, 1000),
    ...(followUpDate ? { followUpDate } : {}),
  };
}

export function validateEnquiryCreateInput(raw: unknown): {
  readonly recipientUid: string;
  readonly recipientName: string;
  readonly senderName: string;
  readonly subject: string;
  readonly message: string;
  readonly listingId?: string;
} {
  const obj = assertPlainObject(raw, 'enquiry');
  assertAllowedKeys(
    obj,
    ['recipientUid', 'recipientName', 'senderName', 'subject', 'message', 'listingId'],
    'enquiry',
  );
  return {
    recipientUid: assertValidId(obj.recipientUid, 'recipientUid'),
    recipientName: assertRequiredText(obj.recipientName, 'recipientName', 1, 120),
    senderName: assertRequiredText(obj.senderName, 'senderName', 1, 120),
    subject: assertRequiredText(obj.subject, 'subject', 2, 180),
    message: assertRequiredText(obj.message, 'message', 5, 1200),
    ...(obj.listingId !== undefined && obj.listingId !== ''
      ? { listingId: assertValidId(obj.listingId, 'listingId') }
      : {}),
  };
}

export function validateEnquiryStatusInput(raw: unknown): NetworkEnquiryStatus {
  const obj = assertPlainObject(raw, 'enquiry status update');
  assertAllowedKeys(obj, ['status'], 'enquiry status update');
  return assertEnum(obj.status, ENQUIRY_STATUSES, 'status');
}

export function validateTradeListingInput(raw: unknown, isUpdate = false): {
  readonly listingType: TradeListingType;
  readonly title: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly countryCode: string;
  readonly quantityDetails: string;
  readonly status?: TradeListingStatus;
} {
  const obj = assertPlainObject(raw, 'trade listing');
  const allowed = isUpdate
    ? ['listingType', 'title', 'description', 'industry', 'taxonomyNodeId', 'countryCode', 'quantityDetails', 'status']
    : ['listingType', 'title', 'description', 'industry', 'taxonomyNodeId', 'countryCode', 'quantityDetails'];
  assertAllowedKeys(obj, allowed, 'trade listing');
  const taxonomyNodeId = resolveTaxonomyNodeId(obj.taxonomyNodeId);
  return {
    listingType: assertEnum(obj.listingType, TRADE_TYPES, 'listingType'),
    title: assertRequiredText(obj.title, 'title', 3, 160),
    description: assertRequiredText(obj.description, 'description', 10, 1000),
    industry: assertRequiredText(obj.industry, 'industry', 2, 140),
    ...(taxonomyNodeId ? { taxonomyNodeId } : {}),
    countryCode: assertCountryCode(obj.countryCode),
    quantityDetails: assertRequiredText(obj.quantityDetails, 'quantityDetails', 1, 200),
    ...(isUpdate && obj.status !== undefined
      ? { status: assertEnum(obj.status, TRADE_STATUSES, 'status') }
      : {}),
  };
}

export function validateCollaborationInput(raw: unknown, isUpdate = false): {
  readonly title: string;
  readonly description: string;
  readonly category: CollaborationCategory;
  readonly countryCode: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly requiredCapabilities: string[];
  readonly status?: CollaborationStatus;
} {
  const obj = assertPlainObject(raw, 'collaboration opportunity');
  const allowed = isUpdate
    ? ['title', 'description', 'category', 'countryCode', 'industry', 'taxonomyNodeId', 'requiredCapabilities', 'status']
    : ['title', 'description', 'category', 'countryCode', 'industry', 'taxonomyNodeId', 'requiredCapabilities'];
  assertAllowedKeys(obj, allowed, 'collaboration opportunity');
  const taxonomyNodeId = resolveTaxonomyNodeId(obj.taxonomyNodeId);
  return {
    title: assertRequiredText(obj.title, 'title', 3, 160),
    description: assertRequiredText(obj.description, 'description', 10, 1000),
    category: assertEnum(obj.category, COLLAB_CATEGORIES, 'category'),
    countryCode: assertCountryCode(obj.countryCode),
    industry: assertRequiredText(obj.industry, 'industry', 2, 140),
    ...(taxonomyNodeId ? { taxonomyNodeId } : {}),
    requiredCapabilities: sanitizeStringList(obj.requiredCapabilities ?? [], { maxItems: 15 }),
    ...(isUpdate && obj.status !== undefined
      ? { status: assertEnum(obj.status, COLLAB_STATUSES, 'status') }
      : {}),
  };
}

export function validateReportInput(raw: unknown): {
  readonly targetType: NetworkReportTargetType;
  readonly targetId: string;
  readonly reason: NetworkReportReason;
  readonly details: string;
} {
  const obj = assertPlainObject(raw, 'report');
  assertAllowedKeys(obj, ['targetType', 'targetId', 'reason', 'details'], 'report');
  return {
    targetType: assertEnum(obj.targetType, REPORT_TARGETS, 'targetType'),
    targetId: assertRequiredText(obj.targetId, 'targetId', 1, 128),
    reason: assertEnum(obj.reason, REPORT_REASONS, 'reason'),
    details: assertRequiredText(obj.details, 'details', 5, 1000),
  };
}

export function validateVerificationInput(raw: unknown): {
  readonly entityType: 'INDIVIDUAL' | 'BUSINESS' | 'ORGANISATION';
  readonly entityId: string;
  readonly evidenceSummary: string;
  readonly officialWebsiteUrl?: string;
} {
  const obj = assertPlainObject(raw, 'verification submission');
  assertAllowedKeys(
    obj,
    ['entityType', 'entityId', 'evidenceSummary', 'officialWebsiteUrl'],
    'verification submission',
  );
  const officialWebsiteUrl = assertSafeHttpsUrl(obj.officialWebsiteUrl, 'officialWebsiteUrl', {
    allowEmpty: true,
  });
  return {
    entityType: assertEnum(obj.entityType, ['INDIVIDUAL', 'BUSINESS', 'ORGANISATION'] as const, 'entityType'),
    entityId: assertValidId(obj.entityId, 'entityId'),
    evidenceSummary: assertRequiredText(obj.evidenceSummary, 'evidenceSummary', 10, 1000),
    ...(officialWebsiteUrl ? { officialWebsiteUrl } : {}),
  };
}
