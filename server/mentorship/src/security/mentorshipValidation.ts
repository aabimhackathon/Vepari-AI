import {
  isValidCountryCode,
  isValidCurrencyCode,
  validateCurrencyMinorUnit,
} from '../../../../packages/global-registry/dist/index.js';
import { CanonicalTaxonomyRegistry } from '../../../../server/taxonomy/dist/canonical/taxonomyRegistry.js';
import {
  ACTION_ITEM_STATUSES,
  ATTENDANCE_STATUSES,
  BUSINESS_STAGES,
  DOCUMENT_CATEGORIES,
  MENTEE_VISIBILITIES,
  MENTOR_CATEGORIES,
  MENTOR_PRICING_MODELS,
  MENTOR_VISIBILITIES,
  MENTORSHIP_FORMATS,
  PROGRAMME_APPLICATION_STATUSES,
  PROGRAMME_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  TRUST_DIMENSIONS,
  VERIFICATION_STATUSES,
  type ActionItemStatus,
  type AttendanceStatus,
  type AvailabilityWindow,
  type BusinessStage,
  type MenteeVisibility,
  type MentorCategory,
  type MentorPricingModel,
  type MentorVisibility,
  type MentorshipFormat,
  type ProgrammeApplicationStatus,
  type ProgrammeStatus,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
  type SharedDocumentCategory,
  type TrustDimension,
  type VerificationStatus,
} from '../contracts/types.js';
import {
  MentorshipError,
  assertSafeHttpsUrl,
  assertValidId,
  assertValidIsoTimestamp,
  assertValidTimezone,
  isIsoDateString,
  sanitizePlainText,
  sanitizeStringList,
} from './mentorshipSecurity.js';

let cachedTaxonomyRegistry: CanonicalTaxonomyRegistry | null = null;
export function getSharedTaxonomyRegistry(): CanonicalTaxonomyRegistry {
  if (!cachedTaxonomyRegistry) cachedTaxonomyRegistry = new CanonicalTaxonomyRegistry();
  return cachedTaxonomyRegistry;
}

function asObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'Request body must be a JSON object.' },
      400,
    );
  }
  return raw as Record<string, unknown>;
}

function assertAllowedKeys(obj: Record<string, unknown>, allowed: readonly string[]): void {
  const allowedSet = new Set(allowed);
  const unexpected = Object.keys(obj).filter((k) => !allowedSet.has(k));
  if (unexpected.length > 0) {
    throw new MentorshipError(
      {
        code: 'INVALID_PARAMETER',
        message: `Unexpected field(s) rejected: ${unexpected.slice(0, 8).join(', ')}`,
      },
      400,
    );
  }
}

function assertEnum<T extends string>(raw: unknown, allowed: readonly T[], label: string): T {
  if (typeof raw !== 'string' || !allowed.includes(raw as T)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `Invalid ${label}.` },
      400,
    );
  }
  return raw as T;
}

function assertEnumArray<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  label: string,
  options: { readonly min?: number; readonly max: number },
): T[] {
  if (!Array.isArray(raw)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} must be an array.` },
      400,
    );
  }
  const seen = new Set<T>();
  const out: T[] = [];
  for (const item of raw) {
    const val = assertEnum(item, allowed, label);
    if (!seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
    if (out.length > options.max) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: `${label} exceeds maximum of ${options.max} items.` },
        400,
      );
    }
  }
  if (options.min && out.length < options.min) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} requires at least ${options.min} item(s).` },
      400,
    );
  }
  return out;
}

function assertCountry(raw: unknown): string {
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!isValidCountryCode(code)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `Invalid ISO 3166-1 alpha-2 country code: ${code}` },
      400,
    );
  }
  return code;
}

function assertCurrencyAndMinor(
  currencyRaw: unknown,
  amountRaw: unknown,
  label: string,
): { readonly currencyCode: string; readonly amountMinor: number } {
  const currencyCode = typeof currencyRaw === 'string' ? currencyRaw.trim().toUpperCase() : '';
  if (!isValidCurrencyCode(currencyCode)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `Invalid ISO 4217 currency code: ${currencyCode}` },
      400,
    );
  }
  const amount = typeof amountRaw === 'number' ? amountRaw : Number(amountRaw);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a non-negative integer in minor units.` },
      400,
    );
  }
  const check = validateCurrencyMinorUnit(currencyCode, amount);
  if (!check.valid) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: check.message ?? `Invalid amount for ${currencyCode}.` },
      400,
    );
  }
  return { currencyCode, amountMinor: amount };
}

function sanitizeTaxonomyIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const registry = getSharedTaxonomyRegistry();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const node = registry.getById(item) ?? registry.getByCode(item);
    if (node && !seen.has(node.id)) {
      seen.add(node.id);
      out.push(node.id);
      if (out.length >= 10) break;
    }
  }
  return out;
}

function sanitizeAvailabilityWindows(raw: unknown): AvailabilityWindow[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'availabilityWindows must be an array.' },
      400,
    );
  }
  if (raw.length > 14) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'availabilityWindows supports up to 14 windows.' },
      400,
    );
  }
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  return raw.map((entry) => {
    const obj = asObject(entry);
    const dayOfWeek = Number(obj.dayOfWeek);
    const startTime = typeof obj.startTime === 'string' ? obj.startTime.trim() : '';
    const endTime = typeof obj.endTime === 'string' ? obj.endTime.trim() : '';
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: 'dayOfWeek must be an integer 0–6.' },
        400,
      );
    }
    if (!timePattern.test(startTime) || !timePattern.test(endTime) || startTime >= endTime) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: 'Availability windows must use valid HH:MM start < end.' },
        400,
      );
    }
    return { dayOfWeek, startTime, endTime };
  });
}

function assertMinLength(val: string, min: number, label: string): string {
  if (val.length < min) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} must be at least ${min} characters.` },
      400,
    );
  }
  return val;
}

export function validateMentorProfileInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, [
    'displayName',
    'headline',
    'bio',
    'mentorCategories',
    'expertiseAreas',
    'industries',
    'taxonomyNodeIds',
    'languages',
    'countryCode',
    'jurisdiction',
    'cityOrRegion',
    'timezone',
    'yearsExperience',
    'mentorshipFormats',
    'availabilityWindows',
    'pricingModel',
    'currencyCode',
    'sessionFeeMinor',
    'acceptingMentees',
    'visibility',
    'privateContactEmail',
    'privateContactPhone',
    'privateLinkedInUrl',
  ]);

  const displayName = assertMinLength(sanitizePlainText(obj.displayName, 120), 2, 'displayName');
  const headline = assertMinLength(sanitizePlainText(obj.headline, 160), 4, 'headline');
  const bio = assertMinLength(sanitizePlainText(obj.bio, 1500), 10, 'bio');
  const mentorCategories = assertEnumArray<MentorCategory>(
    obj.mentorCategories,
    MENTOR_CATEGORIES,
    'mentorCategories',
    { min: 1, max: 6 },
  );
  const expertiseAreas = sanitizeStringList(obj.expertiseAreas, { maxItems: 15, maxItemLength: 80 });
  const industries = sanitizeStringList(obj.industries, { maxItems: 12, maxItemLength: 80 });
  const taxonomyNodeIds = sanitizeTaxonomyIds(obj.taxonomyNodeIds);
  const languages = sanitizeStringList(obj.languages, { maxItems: 12, maxItemLength: 40 });
  if (expertiseAreas.length === 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'At least one expertise area is required.' },
      400,
    );
  }
  if (languages.length === 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'At least one mentorship language is required.' },
      400,
    );
  }
  const countryCode = assertCountry(obj.countryCode);
  const jurisdiction = assertMinLength(sanitizePlainText(obj.jurisdiction, 100), 1, 'jurisdiction');
  const cityOrRegion = sanitizePlainText(obj.cityOrRegion, 120) || undefined;
  const timezone = assertValidTimezone(obj.timezone);
  const yearsExperience = Number(obj.yearsExperience);
  if (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 70) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'yearsExperience must be an integer between 0 and 70.' },
      400,
    );
  }
  const mentorshipFormats = assertEnumArray<MentorshipFormat>(
    obj.mentorshipFormats,
    MENTORSHIP_FORMATS,
    'mentorshipFormats',
    { min: 1, max: 6 },
  );
  const availabilityWindows = sanitizeAvailabilityWindows(obj.availabilityWindows);
  const pricingModel = assertEnum<MentorPricingModel>(
    obj.pricingModel,
    MENTOR_PRICING_MODELS,
    'pricingModel',
  );
  const feeCheck = assertCurrencyAndMinor(
    obj.currencyCode ?? 'USD',
    obj.sessionFeeMinor ?? 0,
    'sessionFeeMinor',
  );
  if ((pricingModel === 'FREE' || pricingModel === 'PRO_BONO') && feeCheck.amountMinor > 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'FREE/PRO_BONO mentors must have sessionFeeMinor set to 0.' },
      400,
    );
  }
  const acceptingMentees = Boolean(obj.acceptingMentees);
  const visibility = assertEnum<MentorVisibility>(obj.visibility ?? 'PUBLIC', MENTOR_VISIBILITIES, 'visibility');
  const privateContactEmail = sanitizePlainText(obj.privateContactEmail, 200) || undefined;
  const privateContactPhone = sanitizePlainText(obj.privateContactPhone, 40) || undefined;
  const privateLinkedInUrl = obj.privateLinkedInUrl
    ? assertSafeHttpsUrl(obj.privateLinkedInUrl, 'privateLinkedInUrl', { allowEmpty: true }) || undefined
    : undefined;

  return {
    displayName,
    headline,
    bio,
    mentorCategories,
    expertiseAreas,
    industries,
    taxonomyNodeIds,
    languages,
    countryCode,
    jurisdiction,
    cityOrRegion,
    timezone,
    yearsExperience,
    mentorshipFormats,
    availabilityWindows,
    pricingModel,
    currencyCode: feeCheck.currencyCode,
    sessionFeeMinor: feeCheck.amountMinor,
    acceptingMentees,
    visibility,
    privateContactEmail,
    privateContactPhone,
    privateLinkedInUrl,
  };
}

export function validateMenteeProfileInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, [
    'displayName',
    'businessStage',
    'hasRegisteredBusiness',
    'businessName',
    'sectors',
    'taxonomyNodeIds',
    'goals',
    'challenges',
    'preferredExpertise',
    'preferredFormats',
    'languages',
    'countryCode',
    'jurisdiction',
    'timezone',
    'budgetCurrencyCode',
    'maxBudgetMinor',
    'edpProgrammeRef',
    'visibility',
  ]);
  const displayName = assertMinLength(sanitizePlainText(obj.displayName, 120), 2, 'displayName');
  const businessStage = assertEnum<BusinessStage>(obj.businessStage, BUSINESS_STAGES, 'businessStage');
  const hasRegisteredBusiness = Boolean(obj.hasRegisteredBusiness);
  const businessName = sanitizePlainText(obj.businessName, 140) || undefined;
  const sectors = sanitizeStringList(obj.sectors, { maxItems: 10, maxItemLength: 80 });
  const taxonomyNodeIds = sanitizeTaxonomyIds(obj.taxonomyNodeIds);
  const goals = sanitizeStringList(obj.goals, { maxItems: 10, maxItemLength: 140 });
  const challenges = sanitizeStringList(obj.challenges, { maxItems: 10, maxItemLength: 140 });
  const preferredExpertise = sanitizeStringList(obj.preferredExpertise, { maxItems: 12, maxItemLength: 80 });
  const preferredFormats = assertEnumArray<MentorshipFormat>(
    obj.preferredFormats ?? ['VIDEO_CALL'],
    MENTORSHIP_FORMATS,
    'preferredFormats',
    { min: 1, max: 6 },
  );
  const languages = sanitizeStringList(obj.languages, { maxItems: 12, maxItemLength: 40 });
  if (languages.length === 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'At least one preferred language is required.' },
      400,
    );
  }
  const countryCode = assertCountry(obj.countryCode);
  const jurisdiction = assertMinLength(sanitizePlainText(obj.jurisdiction, 100), 1, 'jurisdiction');
  const timezone = assertValidTimezone(obj.timezone);
  const budget = assertCurrencyAndMinor(
    obj.budgetCurrencyCode ?? 'USD',
    obj.maxBudgetMinor ?? 0,
    'maxBudgetMinor',
  );
  const edpProgrammeRef = obj.edpProgrammeRef ? assertValidId(obj.edpProgrammeRef, 'edpProgrammeRef') : undefined;
  const visibility = assertEnum<MenteeVisibility>(obj.visibility ?? 'PRIVATE', MENTEE_VISIBILITIES, 'visibility');

  return {
    displayName,
    businessStage,
    hasRegisteredBusiness,
    businessName,
    sectors,
    taxonomyNodeIds,
    goals,
    challenges,
    preferredExpertise,
    preferredFormats,
    languages,
    countryCode,
    jurisdiction,
    timezone,
    budgetCurrencyCode: budget.currencyCode,
    maxBudgetMinor: budget.amountMinor,
    edpProgrammeRef,
    visibility,
  };
}

export function validateVerificationSubmitInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['requestedDimensions', 'evidenceSummary', 'evidenceUrls']);
  const requestedDimensions = assertEnumArray<TrustDimension>(
    obj.requestedDimensions,
    TRUST_DIMENSIONS,
    'requestedDimensions',
    { min: 1, max: 6 },
  );
  const evidenceSummary = assertMinLength(sanitizePlainText(obj.evidenceSummary, 1000), 5, 'evidenceSummary');
  const rawUrls = Array.isArray(obj.evidenceUrls) ? obj.evidenceUrls : [];
  if (rawUrls.length > 5) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'Maximum 5 evidence URLs permitted.' },
      400,
    );
  }
  const evidenceUrls = rawUrls.map((u, idx) => assertSafeHttpsUrl(u, `evidenceUrls[${idx}]`));
  return { requestedDimensions, evidenceSummary, evidenceUrls };
}

export function validateVerificationReviewInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['status', 'grantedDimensions', 'reviewNotes', 'expiresAt']);
  const status = assertEnum<VerificationStatus>(obj.status, VERIFICATION_STATUSES, 'status');
  if (status === 'SUBMITTED' || status === 'UNVERIFIED') {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'Reviewer transition must be UNDER_REVIEW, VERIFIED, PARTIALLY_VERIFIED, REJECTED, EXPIRED, or REVOKED.' },
      400,
    );
  }
  const grantedDimensions = obj.grantedDimensions
    ? assertEnumArray<TrustDimension>(obj.grantedDimensions, TRUST_DIMENSIONS, 'grantedDimensions', { max: 6 })
    : [];
  const reviewNotes = assertMinLength(sanitizePlainText(obj.reviewNotes, 1000), 3, 'reviewNotes');
  const expiresAt = obj.expiresAt ? assertValidIsoTimestamp(obj.expiresAt, 'expiresAt') : undefined;
  return { status, grantedDimensions, reviewNotes, expiresAt };
}

export function validateRequestCreateInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['mentorUid', 'objective', 'message', 'preferredFormat', 'preferredLanguages', 'submitImmediately']);
  const mentorUid = assertValidId(obj.mentorUid, 'mentorUid');
  const objective = assertMinLength(sanitizePlainText(obj.objective, 400), 5, 'objective');
  const message = assertMinLength(sanitizePlainText(obj.message, 1500), 5, 'message');
  const preferredFormat = assertEnum<MentorshipFormat>(obj.preferredFormat ?? 'VIDEO_CALL', MENTORSHIP_FORMATS, 'preferredFormat');
  const preferredLanguages = sanitizeStringList(obj.preferredLanguages, { maxItems: 6, maxItemLength: 40 });
  if (preferredLanguages.length === 0) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'At least one preferred language is required.' },
      400,
    );
  }
  const submitImmediately = obj.submitImmediately !== false;
  return { mentorUid, objective, message, preferredFormat, preferredLanguages, submitImmediately };
}

export function validateSessionCreateInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, [
    'relationshipId',
    'title',
    'agenda',
    'scheduledStartIso',
    'durationMinutes',
    'timezone',
    'format',
    'meetingLink',
  ]);
  const relationshipId = assertValidId(obj.relationshipId, 'relationshipId');
  const title = assertMinLength(sanitizePlainText(obj.title, 160), 3, 'title');
  const agenda = sanitizePlainText(obj.agenda, 1500) || undefined;
  const scheduledStartIso = assertValidIsoTimestamp(obj.scheduledStartIso, 'scheduledStartIso');
  const durationMinutes = Number(obj.durationMinutes ?? 45);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 240) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'durationMinutes must be an integer between 15 and 240.' },
      400,
    );
  }
  const timezone = assertValidTimezone(obj.timezone);
  const format = assertEnum<MentorshipFormat>(obj.format ?? 'VIDEO_CALL', MENTORSHIP_FORMATS, 'format');
  const meetingLink = obj.meetingLink
    ? assertSafeHttpsUrl(obj.meetingLink, 'meetingLink', { allowEmpty: true }) || undefined
    : undefined;
  return { relationshipId, title, agenda, scheduledStartIso, durationMinutes, timezone, format, meetingLink };
}

export function validateAttendanceInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['attendance']);
  return { attendance: assertEnum<AttendanceStatus>(obj.attendance, ATTENDANCE_STATUSES, 'attendance') };
}

export function validateActionPlanInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['relationshipId', 'title', 'summary']);
  return {
    relationshipId: assertValidId(obj.relationshipId, 'relationshipId'),
    title: assertMinLength(sanitizePlainText(obj.title, 160), 3, 'title'),
    summary: sanitizePlainText(obj.summary, 1000) || undefined,
  };
}

export function validateActionItemCreateInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['title', 'description', 'assignedToUid', 'dueDate']);
  const dueDate = obj.dueDate ? (isIsoDateString(obj.dueDate) ? obj.dueDate : (() => {
    throw new MentorshipError({ code: 'INVALID_PARAMETER', message: 'dueDate must use YYYY-MM-DD format.' }, 400);
  })()) : undefined;
  return {
    title: assertMinLength(sanitizePlainText(obj.title, 180), 2, 'title'),
    description: sanitizePlainText(obj.description, 1000) || undefined,
    assignedToUid: assertValidId(obj.assignedToUid, 'assignedToUid'),
    dueDate,
  };
}

export function validateActionItemUpdateInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['title', 'description', 'assignedToUid', 'dueDate', 'status']);
  const dueDate = obj.dueDate
    ? (isIsoDateString(obj.dueDate)
        ? obj.dueDate
        : (() => {
            throw new MentorshipError({ code: 'INVALID_PARAMETER', message: 'dueDate must use YYYY-MM-DD format.' }, 400);
          })())
    : undefined;
  return {
    title: obj.title !== undefined ? assertMinLength(sanitizePlainText(obj.title, 180), 2, 'title') : undefined,
    description: obj.description !== undefined ? sanitizePlainText(obj.description, 1000) : undefined,
    assignedToUid: obj.assignedToUid !== undefined ? assertValidId(obj.assignedToUid, 'assignedToUid') : undefined,
    dueDate,
    status: obj.status !== undefined ? assertEnum<ActionItemStatus>(obj.status, ACTION_ITEM_STATUSES, 'status') : undefined,
  };
}

export function validateProgrammeInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, [
    'title',
    'organiserName',
    'description',
    'countryCode',
    'sectors',
    'officialSourceUrl',
    'status',
    'applicationDeadline',
  ]);
  const deadline = obj.applicationDeadline
    ? (isIsoDateString(obj.applicationDeadline)
        ? obj.applicationDeadline
        : (() => {
            throw new MentorshipError({ code: 'INVALID_PARAMETER', message: 'applicationDeadline must be YYYY-MM-DD.' }, 400);
          })())
    : undefined;
  return {
    title: assertMinLength(sanitizePlainText(obj.title, 180), 4, 'title'),
    organiserName: assertMinLength(sanitizePlainText(obj.organiserName, 160), 2, 'organiserName'),
    description: assertMinLength(sanitizePlainText(obj.description, 2000), 10, 'description'),
    countryCode: assertCountry(obj.countryCode),
    sectors: sanitizeStringList(obj.sectors, { maxItems: 10, maxItemLength: 80 }),
    officialSourceUrl: assertSafeHttpsUrl(obj.officialSourceUrl, 'officialSourceUrl'),
    status: assertEnum<ProgrammeStatus>(obj.status ?? 'DRAFT', PROGRAMME_STATUSES, 'status'),
    applicationDeadline: deadline,
  };
}

export function validateProgrammeApplicationInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['statement']);
  return {
    statement: assertMinLength(sanitizePlainText(obj.statement, 1500), 10, 'statement'),
  };
}

export function validateProgrammeApplicationStatusInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['status']);
  return {
    status: assertEnum<ProgrammeApplicationStatus>(obj.status, PROGRAMME_APPLICATION_STATUSES, 'status'),
  };
}

export function validateFeedbackInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['relationshipId', 'rating', 'comment']);
  const rating = Number(obj.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'rating must be an integer between 1 and 5.' },
      400,
    );
  }
  return {
    relationshipId: assertValidId(obj.relationshipId, 'relationshipId'),
    rating,
    comment: assertMinLength(sanitizePlainText(obj.comment, 1200), 5, 'comment'),
  };
}

export function validateReportInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['targetType', 'targetId', 'reason', 'details']);
  return {
    targetType: assertEnum<ReportTargetType>(obj.targetType, REPORT_TARGET_TYPES, 'targetType'),
    targetId: assertValidId(obj.targetId, 'targetId'),
    reason: assertEnum<ReportReason>(obj.reason, REPORT_REASONS, 'reason'),
    details: assertMinLength(sanitizePlainText(obj.details, 1500), 10, 'details'),
  };
}

export function validateReportStatusInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['status', 'reviewerNotes']);
  return {
    status: assertEnum<ReportStatus>(obj.status, REPORT_STATUSES, 'status'),
    reviewerNotes: sanitizePlainText(obj.reviewerNotes, 1000) || undefined,
  };
}

export function validatePrivateNoteInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['relationshipId', 'visibility', 'title', 'content']);
  return {
    relationshipId: assertValidId(obj.relationshipId, 'relationshipId'),
    visibility: assertEnum<'PRIVATE' | 'SHARED'>(obj.visibility ?? 'PRIVATE', ['PRIVATE', 'SHARED'], 'visibility'),
    title: assertMinLength(sanitizePlainText(obj.title, 160), 2, 'title'),
    content: assertMinLength(sanitizePlainText(obj.content, 3000), 1, 'content'),
  };
}

export function validateSharedDocumentInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['relationshipId', 'title', 'externalUrl', 'category']);
  return {
    relationshipId: assertValidId(obj.relationshipId, 'relationshipId'),
    title: assertMinLength(sanitizePlainText(obj.title, 160), 2, 'title'),
    externalUrl: assertSafeHttpsUrl(obj.externalUrl, 'externalUrl'),
    category: assertEnum<SharedDocumentCategory>(obj.category ?? 'OTHER', DOCUMENT_CATEGORIES, 'category'),
  };
}

export function validateAiDraftInput(raw: unknown) {
  const obj = asObject(raw);
  assertAllowedKeys(obj, ['topic', 'businessStage', 'challenge']);
  return {
    topic: assertMinLength(sanitizePlainText(obj.topic, 160), 3, 'topic'),
    businessStage: obj.businessStage
      ? assertEnum<BusinessStage>(obj.businessStage, BUSINESS_STAGES, 'businessStage')
      : 'EARLY_STAGE',
    challenge: sanitizePlainText(obj.challenge, 400) || '',
  };
}
