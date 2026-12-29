export type MentorshipErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_PARAMETER'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface MentorshipErrorPayload {
  readonly code: MentorshipErrorCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export interface MentorshipCallerContext {
  readonly uid: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly idToken: string;
  readonly isAdmin?: boolean;
}

export const MENTOR_CATEGORIES = [
  'STARTUP_FOUNDER',
  'BUSINESS_GROWTH',
  'OPERATIONS',
  'FINANCE_ACCOUNTING',
  'FUNDRAISING_CAPITAL',
  'MARKETING_SALES',
  'PRODUCT_TECHNOLOGY',
  'LEGAL_COMPLIANCE',
  'EXPORT_TRADE',
  'SUPPLY_CHAIN',
  'HR_LEADERSHIP',
  'SUSTAINABILITY_ESG',
  'WOMEN_ENTREPRENEURSHIP',
  'RURAL_SOCIAL_ENTERPRISE',
  'SECTOR_SPECIALIST',
  'ACADEMIC_RESEARCH',
  'GOVERNMENT_POLICY',
  'OTHER',
] as const;

export type MentorCategory = (typeof MENTOR_CATEGORIES)[number];

export const MENTORSHIP_FORMATS = [
  'VIDEO_CALL',
  'AUDIO_CALL',
  'IN_PERSON',
  'ASYNC_MESSAGE',
  'COHORT_WORKSHOP',
  'HYBRID',
] as const;

export type MentorshipFormat = (typeof MENTORSHIP_FORMATS)[number];

export const MENTOR_PRICING_MODELS = [
  'FREE',
  'PRO_BONO',
  'PAID_SESSION',
  'PAID_PACKAGE',
  'INSTITUTIONAL',
] as const;

export type MentorPricingModel = (typeof MENTOR_PRICING_MODELS)[number];

export const MENTOR_VISIBILITIES = ['PUBLIC', 'REGISTERED_ONLY', 'PRIVATE'] as const;
export type MentorVisibility = (typeof MENTOR_VISIBILITIES)[number];

export const MENTEE_VISIBILITIES = ['PRIVATE', 'MENTORS_ONLY'] as const;
export type MenteeVisibility = (typeof MENTEE_VISIBILITIES)[number];

export const BUSINESS_STAGES = [
  'EXPLORING',
  'IDEA',
  'PRE_LAUNCH',
  'EARLY_STAGE',
  'GROWTH',
  'ESTABLISHED',
  'PIVOTING',
] as const;

export type BusinessStage = (typeof BUSINESS_STAGES)[number];

export const VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'SUBMITTED',
  'UNDER_REVIEW',
  'VERIFIED',
  'PARTIALLY_VERIFIED',
  'REJECTED',
  'EXPIRED',
  'REVOKED',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const TRUST_DIMENSIONS = [
  'identityVerified',
  'credentialsVerified',
  'experienceVerified',
  'institutionAffiliated',
  'backgroundChecked',
  'activeInGoodStanding',
] as const;

export type TrustDimension = (typeof TRUST_DIMENSIONS)[number];

export interface MentorTrustFlags {
  readonly identityVerified: boolean;
  readonly credentialsVerified: boolean;
  readonly experienceVerified: boolean;
  readonly institutionAffiliated: boolean;
  readonly backgroundChecked: boolean;
  readonly activeInGoodStanding: boolean;
}

export interface AvailabilityWindow {
  readonly dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  readonly startTime: string; // HH:MM
  readonly endTime: string; // HH:MM
}

export interface MentorProfileRecord {
  readonly mentorId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly headline: string;
  readonly bio: string;
  readonly mentorCategories: readonly MentorCategory[];
  readonly expertiseAreas: readonly string[];
  readonly industries: readonly string[];
  readonly taxonomyNodeIds?: readonly string[];
  readonly languages: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly cityOrRegion?: string;
  readonly timezone: string;
  readonly yearsExperience: number;
  readonly mentorshipFormats: readonly MentorshipFormat[];
  readonly availabilityWindows?: readonly AvailabilityWindow[];
  readonly pricingModel: MentorPricingModel;
  readonly currencyCode: string;
  readonly sessionFeeMinor: number;
  readonly acceptingMentees: boolean;
  readonly visibility: MentorVisibility;
  readonly verificationStatus: VerificationStatus;
  readonly trustFlags: MentorTrustFlags;
  readonly privateContactEmail?: string;
  readonly privateContactPhone?: string;
  readonly privateLinkedInUrl?: string;
  readonly completedSessionsCount: number;
  readonly feedbackCount: number;
  readonly averageRating?: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PublicMentorProfileView {
  readonly mentorId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly headline: string;
  readonly bio: string;
  readonly mentorCategories: readonly MentorCategory[];
  readonly expertiseAreas: readonly string[];
  readonly industries: readonly string[];
  readonly taxonomyNodeIds: readonly string[];
  readonly languages: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly cityOrRegion: string | null;
  readonly timezone: string;
  readonly yearsExperience: number;
  readonly mentorshipFormats: readonly MentorshipFormat[];
  readonly availabilityWindows: readonly AvailabilityWindow[];
  readonly pricingModel: MentorPricingModel;
  readonly currencyCode: string;
  readonly sessionFeeMinor: number;
  readonly acceptingMentees: boolean;
  readonly visibility: MentorVisibility;
  readonly verificationStatus: VerificationStatus;
  readonly trustFlags: MentorTrustFlags;
  readonly completedSessionsCount: number;
  readonly feedbackCount: number;
  readonly averageRating: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MenteeProfileRecord {
  readonly menteeId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly businessStage: BusinessStage;
  readonly hasRegisteredBusiness: boolean;
  readonly businessName?: string;
  readonly sectors: readonly string[];
  readonly taxonomyNodeIds?: readonly string[];
  readonly goals: readonly string[];
  readonly challenges: readonly string[];
  readonly preferredExpertise: readonly string[];
  readonly preferredFormats: readonly MentorshipFormat[];
  readonly languages: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly timezone: string;
  readonly budgetCurrencyCode: string;
  readonly maxBudgetMinor: number;
  readonly edpProgrammeRef?: string;
  readonly visibility: MenteeVisibility;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface VerificationHistoryEntry {
  readonly status: VerificationStatus;
  readonly actorUid: string;
  readonly note: string;
  readonly at: string;
}

export interface MentorshipVerificationRecord {
  readonly recordId: string;
  readonly mentorId: string;
  readonly applicantUid: string;
  readonly requestedDimensions: readonly TrustDimension[];
  readonly evidenceSummary: string;
  readonly evidenceUrls: readonly string[];
  readonly status: VerificationStatus;
  readonly reviewerUid?: string;
  readonly reviewNotes?: string;
  readonly expiresAt?: string;
  readonly history: readonly VerificationHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const REQUEST_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'PENDING_REVIEW',
  'SENT_TO_MENTOR',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'TERMINATED',
  'EXPIRED',
] as const;

export type MentorshipRequestStatus = (typeof REQUEST_STATUSES)[number];

export const RELATIONSHIP_STATUSES = ['ACTIVE', 'PAUSED', 'COMPLETED', 'TERMINATED'] as const;
export type MentorshipRelationshipStatus = (typeof RELATIONSHIP_STATUSES)[number];

export const SESSION_STATUSES = [
  'PROPOSED',
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'RESCHEDULE_REQUESTED',
  'CANCELLED',
  'COMPLETED',
  'MISSED',
] as const;

export type MentorshipSessionStatus = (typeof SESSION_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['UNKNOWN', 'ATTENDED', 'NO_SHOW'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ACTION_ITEM_STATUSES = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'BLOCKED',
  'UNDER_REVIEW',
  'COMPLETED',
  'CANCELLED',
] as const;

export type ActionItemStatus = (typeof ACTION_ITEM_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'NOT_REQUIRED',
  'PENDING',
  'PAID',
  'FAILED',
  'REFUNDED',
  'REQUIRES_PROVIDER',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PROGRAMME_STATUSES = ['DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED'] as const;
export type ProgrammeStatus = (typeof PROGRAMME_STATUSES)[number];

export const PROGRAMME_APPLICATION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
] as const;

export type ProgrammeApplicationStatus = (typeof PROGRAMME_APPLICATION_STATUSES)[number];

export const REPORT_TARGET_TYPES = [
  'MENTOR',
  'MENTEE',
  'RELATIONSHIP',
  'SESSION',
  'PROGRAMME',
  'FEEDBACK',
] as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  'IMPERSONATION',
  'HARASSMENT',
  'FRAUD',
  'MISCONDUCT',
  'UNVERIFIED_CLAIM',
  'SPAM',
  'OTHER',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const DOCUMENT_CATEGORIES = [
  'AGENDA',
  'NOTES',
  'PITCH_DECK',
  'PLAN',
  'TEMPLATE',
  'OTHER',
] as const;

export type SharedDocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface LifecycleHistoryEntry {
  readonly status: string;
  readonly actorUid: string;
  readonly note: string;
  readonly at: string;
}

export interface MentorshipRequestRecord {
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly menteeUid: string;
  readonly mentorUid: string;
  readonly objective: string;
  readonly message: string;
  readonly preferredFormat: MentorshipFormat;
  readonly preferredLanguages: readonly string[];
  readonly status: MentorshipRequestStatus;
  readonly paymentStatus: PaymentStatus;
  readonly quotedCurrencyCode: string;
  readonly quotedFeeMinor: number;
  readonly relationshipId?: string;
  readonly statusHistory: readonly LifecycleHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipRelationshipRecord {
  readonly relationshipId: string;
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly menteeUid: string;
  readonly mentorUid: string;
  readonly objective: string;
  readonly status: MentorshipRelationshipStatus;
  readonly programmeId?: string;
  readonly paymentStatus: PaymentStatus;
  readonly statusHistory: readonly LifecycleHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipSessionRecord {
  readonly sessionId: string;
  readonly relationshipId: string;
  readonly participantUids: readonly [string, string];
  readonly mentorUid: string;
  readonly menteeUid: string;
  readonly proposedByUid: string;
  readonly title: string;
  readonly agenda?: string;
  readonly scheduledStartIso: string;
  readonly durationMinutes: number;
  readonly timezone: string;
  readonly format: MentorshipFormat;
  readonly meetingLink?: string;
  readonly providerStatus: 'MANUAL_LINK' | 'REQUIRES_CREDENTIALS';
  readonly status: MentorshipSessionStatus;
  readonly attendanceMentor: AttendanceStatus;
  readonly attendanceMentee: AttendanceStatus;
  readonly paymentStatus: PaymentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipActionPlanRecord {
  readonly planId: string;
  readonly relationshipId: string;
  readonly participantUids: readonly [string, string];
  readonly title: string;
  readonly summary?: string;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipActionItemRecord {
  readonly itemId: string;
  readonly planId: string;
  readonly relationshipId: string;
  readonly participantUids: readonly [string, string];
  readonly title: string;
  readonly description?: string;
  readonly assignedToUid: string;
  readonly dueDate?: string;
  readonly status: ActionItemStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ActionPlanWithMetrics {
  readonly plan: MentorshipActionPlanRecord;
  readonly items: readonly MentorshipActionItemRecord[];
  readonly metrics: {
    readonly total: number;
    readonly completed: number;
    readonly inProgress: number;
    readonly blocked: number;
    readonly cancelled: number;
    readonly overdue: number;
    readonly completionPercent: number;
  };
}

export interface MentorshipProgrammeRecord {
  readonly programmeId: string;
  readonly title: string;
  readonly organiserName: string;
  readonly description: string;
  readonly countryCode: string;
  readonly sectors: readonly string[];
  readonly officialSourceUrl: string;
  readonly verificationStatus: VerificationStatus;
  readonly status: ProgrammeStatus;
  readonly applicationDeadline?: string;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipProgrammeApplicationRecord {
  readonly applicationId: string;
  readonly programmeId: string;
  readonly applicantUid: string;
  readonly statement: string;
  readonly status: ProgrammeApplicationStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipFeedbackRecord {
  readonly feedbackId: string;
  readonly relationshipId: string;
  readonly authorUid: string;
  readonly recipientUid: string;
  readonly rating: number;
  readonly comment: string;
  readonly createdAt: string;
}

export interface MentorshipReportRecord {
  readonly reportId: string;
  readonly reporterUid: string;
  readonly targetType: ReportTargetType;
  readonly targetId: string;
  readonly reason: ReportReason;
  readonly details: string;
  readonly status: ReportStatus;
  readonly reviewerNotes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipPrivateNoteRecord {
  readonly noteId: string;
  readonly relationshipId: string;
  readonly participantUids: readonly [string, string];
  readonly authorUid: string;
  readonly visibility: 'PRIVATE' | 'SHARED';
  readonly title: string;
  readonly content: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipSharedDocumentRecord {
  readonly docId: string;
  readonly relationshipId: string;
  readonly participantUids: readonly [string, string];
  readonly uploadedByUid: string;
  readonly title: string;
  readonly externalUrl: string;
  readonly category: SharedDocumentCategory;
  readonly createdAt: string;
}

export interface MentorshipAuditLogRecord {
  readonly auditId: string;
  readonly actorUid: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly summary: string;
  readonly createdAt: string;
}

export interface MatchFactorExplanation {
  readonly factor: string;
  readonly matched: boolean;
  readonly detail: string;
  readonly points: number;
  readonly maxPoints: number;
}

export interface MentorMatchRecommendation {
  readonly mentor: PublicMentorProfileView;
  readonly deterministicScore: number;
  readonly maxPossibleScore: number;
  readonly matchedFactors: readonly MatchFactorExplanation[];
  readonly limitations: readonly string[];
  readonly basis: 'DETERMINISTIC_PROFILE_MATCH';
}

export interface MentorshipNotificationEvent {
  readonly eventType: string;
  readonly recipientUid: string;
  readonly title: string;
  readonly body: string;
  readonly entityId: string;
  readonly createdAt: string;
}

export interface MentorshipAiDraftResult {
  readonly liveAiStatus: 'UNAVAILABLE_NOT_CONFIGURED';
  readonly disclosure: string;
  readonly mode: 'DETERMINISTIC_TEMPLATE_HELPER';
  readonly suggestedObjective: string;
  readonly suggestedAgenda: readonly string[];
  readonly preparationChecklist: readonly string[];
}

export interface MentorshipReferenceData {
  readonly countries: readonly { readonly code: string; readonly name: string }[];
  readonly languages: readonly { readonly code: string; readonly name: string; readonly nativeName: string }[];
  readonly mentorCategories: readonly MentorCategory[];
  readonly formats: readonly MentorshipFormat[];
  readonly pricingModels: readonly MentorPricingModel[];
  readonly businessStages: readonly BusinessStage[];
  readonly edpProgrammes: readonly {
    readonly programmeId: string;
    readonly title: string;
    readonly countryScope: string;
    readonly status: string;
  }[];
  readonly capitalLinks: readonly {
    readonly opportunityId: string;
    readonly name: string;
    readonly provider: string;
    readonly status: string;
    readonly appRoute: string;
  }[];
  readonly networkOrganisations: readonly {
    readonly organisationId: string;
    readonly organisationName: string;
    readonly organisationType: string;
    readonly countryCode: string;
    readonly officialWebsite: string;
  }[];
  readonly providerCapabilities: {
    readonly videoConferencing: 'REQUIRES_CREDENTIALS';
    readonly externalCalendarSync: 'REQUIRES_CREDENTIALS';
    readonly icsDownload: 'AVAILABLE';
    readonly paymentProcessing: 'REQUIRES_PROVIDER';
    readonly generativeAiAssistant: 'UNAVAILABLE_NOT_CONFIGURED';
  };
}

export interface MentorshipOverviewMetrics {
  readonly activeRelationships: number;
  readonly pendingRequests: number;
  readonly upcomingSessions: number;
  readonly completedSessions: number;
  readonly pendingVerificationCount: number;
  readonly openActionItems: number;
  readonly overdueActionItems: number;
}
