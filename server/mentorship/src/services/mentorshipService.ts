import { randomUUID } from 'node:crypto';
import { ALL_ISO_COUNTRIES } from '../../../../packages/global-registry/dist/index.js';
import { SUPPORTED_LANGUAGES } from '../../../../packages/i18n-heritage/dist/index.js';
import { capitalRepository } from '../../../../server/capital/dist/store/capitalRepository.js';
import { edpRepository } from '../../../../server/edp/dist/store/edpRepository.js';
import { CURATED_ORGANISATIONS } from '../../../../server/network/dist/store/networkCatalog.js';
import {
  BUSINESS_STAGES,
  MENTOR_CATEGORIES,
  MENTOR_PRICING_MODELS,
  MENTORSHIP_FORMATS,
  type ActionItemStatus,
  type ActionPlanWithMetrics,
  type AttendanceStatus,
  type MentorMatchRecommendation,
  type MentorProfileRecord,
  type MentorTrustFlags,
  type MenteeProfileRecord,
  type MentorshipActionItemRecord,
  type MentorshipActionPlanRecord,
  type MentorshipAiDraftResult,
  type MentorshipAuditLogRecord,
  type MentorshipCallerContext,
  type MentorshipFeedbackRecord,
  type MentorshipNotificationEvent,
  type MentorshipOverviewMetrics,
  type MentorshipPrivateNoteRecord,
  type MentorshipProgrammeApplicationRecord,
  type MentorshipProgrammeRecord,
  type MentorshipReferenceData,
  type MentorshipRelationshipRecord,
  type MentorshipRelationshipStatus,
  type MentorshipReportRecord,
  type MentorshipRequestRecord,
  type MentorshipRequestStatus,
  type MentorshipSessionRecord,
  type MentorshipSessionStatus,
  type MentorshipSharedDocumentRecord,
  type MentorshipVerificationRecord,
  type PublicMentorProfileView,
  type VerificationStatus,
} from '../contracts/types.js';
import {
  MentorshipError,
  assertValidId,
  assertVerifiedEmail,
  buildMentorshipIcs,
  feedbackDocId,
  programmeApplicationDocId,
  relationshipDocId,
  sanitizePlainText,
  sortedPair,
} from '../security/mentorshipSecurity.js';
import {
  validateActionItemCreateInput,
  validateActionItemUpdateInput,
  validateActionPlanInput,
  validateAiDraftInput,
  validateAttendanceInput,
  validateFeedbackInput,
  validateMenteeProfileInput,
  validateMentorProfileInput,
  validatePrivateNoteInput,
  validateProgrammeApplicationInput,
  validateProgrammeApplicationStatusInput,
  validateProgrammeInput,
  validateReportInput,
  validateReportStatusInput,
  validateRequestCreateInput,
  validateSessionCreateInput,
  validateSharedDocumentInput,
  validateVerificationReviewInput,
  validateVerificationSubmitInput,
} from '../security/mentorshipValidation.js';
import type { MentorshipStore } from '../store/mentorshipRepository.js';
import { rankMentorsForMentee } from './mentorshipMatchingService.js';

export interface MentorshipSearchFilters {
  readonly q?: string;
  readonly category?: string;
  readonly countryCode?: string;
  readonly language?: string;
  readonly format?: string;
  readonly pricingModel?: string;
  readonly verifiedOnly?: boolean;
  readonly acceptingOnly?: boolean;
  readonly sort?: 'EXPERIENCE_DESC' | 'COMPLETED_SESSIONS_DESC' | 'FEE_ASC' | 'RATING_DESC';
}

const DEFAULT_TRUST_FLAGS: MentorTrustFlags = {
  identityVerified: false,
  credentialsVerified: false,
  experienceVerified: false,
  institutionAffiliated: false,
  backgroundChecked: false,
  activeInGoodStanding: true,
};

const VALID_REQUEST_TRANSITIONS: Record<MentorshipRequestStatus, readonly MentorshipRequestStatus[]> = {
  DRAFT: ['SUBMITTED', 'SENT_TO_MENTOR', 'WITHDRAWN', 'CANCELLED'],
  SUBMITTED: ['PENDING_REVIEW', 'SENT_TO_MENTOR', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CANCELLED', 'EXPIRED'],
  PENDING_REVIEW: ['SENT_TO_MENTOR', 'DECLINED', 'WITHDRAWN', 'CANCELLED', 'EXPIRED'],
  SENT_TO_MENTOR: ['ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CANCELLED', 'EXPIRED'],
  ACCEPTED: ['ACTIVE', 'CANCELLED'],
  DECLINED: [],
  WITHDRAWN: [],
  ACTIVE: ['PAUSED', 'COMPLETED', 'TERMINATED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'TERMINATED'],
  COMPLETED: [],
  CANCELLED: [],
  TERMINATED: [],
  EXPIRED: [],
};

const VALID_RELATIONSHIP_TRANSITIONS: Record<MentorshipRelationshipStatus, readonly MentorshipRelationshipStatus[]> = {
  ACTIVE: ['PAUSED', 'COMPLETED', 'TERMINATED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'TERMINATED'],
  COMPLETED: [],
  TERMINATED: [],
};

const VALID_SESSION_TRANSITIONS: Record<MentorshipSessionStatus, readonly MentorshipSessionStatus[]> = {
  PROPOSED: ['PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULE_REQUESTED', 'CANCELLED'],
  PENDING_CONFIRMATION: ['CONFIRMED', 'RESCHEDULE_REQUESTED', 'CANCELLED'],
  CONFIRMED: ['RESCHEDULE_REQUESTED', 'CANCELLED', 'COMPLETED', 'MISSED'],
  RESCHEDULE_REQUESTED: ['CONFIRMED', 'CANCELLED'],
  CANCELLED: [],
  COMPLETED: [],
  MISSED: [],
};

export function toPublicMentorView(profile: MentorProfileRecord): PublicMentorProfileView {
  return {
    mentorId: profile.mentorId,
    userId: profile.userId,
    displayName: profile.displayName,
    headline: profile.headline,
    bio: profile.bio,
    mentorCategories: profile.mentorCategories,
    expertiseAreas: profile.expertiseAreas,
    industries: profile.industries,
    taxonomyNodeIds: profile.taxonomyNodeIds ?? [],
    languages: profile.languages,
    countryCode: profile.countryCode,
    jurisdiction: profile.jurisdiction,
    cityOrRegion: profile.cityOrRegion ?? null,
    timezone: profile.timezone,
    yearsExperience: profile.yearsExperience,
    mentorshipFormats: profile.mentorshipFormats,
    availabilityWindows: profile.availabilityWindows ?? [],
    pricingModel: profile.pricingModel,
    currencyCode: profile.currencyCode,
    sessionFeeMinor: profile.sessionFeeMinor,
    acceptingMentees: profile.acceptingMentees,
    visibility: profile.visibility,
    verificationStatus: profile.verificationStatus,
    trustFlags: profile.trustFlags,
    completedSessionsCount: profile.completedSessionsCount,
    feedbackCount: profile.feedbackCount,
    // Never fabricate a rating before genuine engagement feedback exists
    averageRating: profile.feedbackCount > 0 && typeof profile.averageRating === 'number'
      ? Number(profile.averageRating.toFixed(2))
      : null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export class MentorshipService {
  private readonly store: MentorshipStore;
  private readonly onNotification?: (event: MentorshipNotificationEvent) => void;

  constructor(options: {
    readonly store: MentorshipStore;
    readonly onNotification?: (event: MentorshipNotificationEvent) => void;
  }) {
    this.store = options.store;
    this.onNotification = options.onNotification;
  }

  private emitNotification(
    eventType: string,
    recipientUid: string,
    title: string,
    body: string,
    entityId: string,
  ): void {
    this.onNotification?.({
      eventType,
      recipientUid,
      title: sanitizePlainText(title, 120),
      body: sanitizePlainText(body, 280),
      entityId,
      createdAt: new Date().toISOString(),
    });
  }

  private async logAudit(
    caller: MentorshipCallerContext,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
  ): Promise<void> {
    const entry: MentorshipAuditLogRecord = {
      auditId: `aud_${randomUUID().replace(/-/g, '').slice(0, 28)}`,
      actorUid: caller.uid,
      action,
      entityType,
      entityId,
      summary: sanitizePlainText(summary, 300),
      createdAt: new Date().toISOString(),
    };
    try {
      await this.store.appendAuditLog(entry, caller.idToken);
    } catch {
      // Do not fail primary business action if secondary audit append hits transient error
    }
  }

  private assertAdmin(caller: MentorshipCallerContext): void {
    if (!caller.isAdmin) {
      throw new MentorshipError(
        { code: 'FORBIDDEN', message: 'Administrator / reviewer privileges are required for this action.' },
        403,
      );
    }
  }

  getReferenceData(): MentorshipReferenceData {
    const countries = ALL_ISO_COUNTRIES.map((c) => ({ code: c.alpha2, name: c.commonName }));
    const languages = SUPPORTED_LANGUAGES.map((l) => ({
      code: l.code,
      name: l.englishName,
      nativeName: l.nativeName,
    }));
    const edpProgrammes = edpRepository.listProgrammes().map((p) => ({
      programmeId: p.programmeId,
      title: p.title,
      countryScope: p.countryScope,
      status: p.status,
    }));
    const capitalLinks = capitalRepository
      .listOpportunities()
      .slice(0, 8)
      .map((o) => ({
        opportunityId: o.opportunityId,
        name: o.programmeName,
        provider: o.fundingOrganisation,
        status: o.status,
        appRoute: `/app/capital?opportunity=${encodeURIComponent(o.opportunityId)}`,
      }));
    const networkOrganisations = CURATED_ORGANISATIONS.map((org) => ({
      organisationId: org.organisationId,
      organisationName: org.organisationName,
      organisationType: org.organisationType,
      countryCode: org.countryCode,
      officialWebsite: org.officialWebsite,
    }));

    return {
      countries,
      languages,
      mentorCategories: MENTOR_CATEGORIES,
      formats: MENTORSHIP_FORMATS,
      pricingModels: MENTOR_PRICING_MODELS,
      businessStages: BUSINESS_STAGES,
      edpProgrammes,
      capitalLinks,
      networkOrganisations,
      providerCapabilities: {
        videoConferencing: 'REQUIRES_CREDENTIALS',
        externalCalendarSync: 'REQUIRES_CREDENTIALS',
        icsDownload: 'AVAILABLE',
        paymentProcessing: 'REQUIRES_PROVIDER',
        generativeAiAssistant: 'UNAVAILABLE_NOT_CONFIGURED',
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Mentor & Mentee Profiles
  // ---------------------------------------------------------------------------

  async getMyMentorProfile(caller: MentorshipCallerContext): Promise<MentorProfileRecord | null> {
    assertVerifiedEmail(caller);
    return this.store.getMentorProfile(caller.uid, caller.idToken);
  }

  async upsertMyMentorProfile(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorProfileRecord> {
    assertVerifiedEmail(caller);
    const input = validateMentorProfileInput(rawInput);
    const existing = await this.store.getMentorProfile(caller.uid, caller.idToken);
    const now = new Date().toISOString();
    const record: MentorProfileRecord = {
      mentorId: caller.uid,
      userId: caller.uid,
      ...input,
      // Owner cannot self-assign verification, trust flags, or aggregate stats
      verificationStatus: existing?.verificationStatus ?? 'UNVERIFIED',
      trustFlags: existing?.trustFlags ?? DEFAULT_TRUST_FLAGS,
      completedSessionsCount: existing?.completedSessionsCount ?? 0,
      feedbackCount: existing?.feedbackCount ?? 0,
      averageRating: existing?.averageRating,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const saved = await this.store.upsertMentorProfile(record, !existing, caller.idToken);
    await this.logAudit(
      caller,
      existing ? 'MENTOR_PROFILE_UPDATED' : 'MENTOR_PROFILE_CREATED',
      'MENTOR_PROFILE',
      caller.uid,
      existing ? 'Updated own mentor profile.' : 'Created mentor profile (UNVERIFIED).',
    );
    return saved;
  }

  async getMentorPublicProfile(
    mentorIdRaw: string,
    caller?: MentorshipCallerContext | null,
  ): Promise<PublicMentorProfileView> {
    const mentorId = assertValidId(mentorIdRaw, 'mentorId');
    const profile = await this.store.getMentorProfile(mentorId, caller?.idToken);
    if (!profile) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Mentor profile not found.' }, 404);
    }
    const isOwner = caller?.uid === profile.userId;
    const isAdmin = Boolean(caller?.isAdmin);
    if (profile.visibility === 'PRIVATE' && !isOwner && !isAdmin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'This mentor profile is private.' }, 403);
    }
    if (profile.visibility === 'REGISTERED_ONLY' && !caller && !isAdmin) {
      throw new MentorshipError(
        { code: 'UNAUTHORIZED', message: 'Sign in with a verified account to view this mentor profile.' },
        401,
      );
    }
    return toPublicMentorView(profile);
  }

  async discoverMentors(
    filters: MentorshipSearchFilters,
    caller?: MentorshipCallerContext | null,
  ): Promise<PublicMentorProfileView[]> {
    const rawList = caller
      ? await this.store.listRegisteredMentorProfiles(caller.idToken)
      : await this.store.listPublicMentorProfiles();

    const q = filters.q?.trim().toLowerCase() ?? '';
    const category = filters.category?.trim().toUpperCase() ?? '';
    const countryCode = filters.countryCode?.trim().toUpperCase() ?? '';
    const language = filters.language?.trim().toLowerCase() ?? '';
    const format = filters.format?.trim().toUpperCase() ?? '';
    const pricingModel = filters.pricingModel?.trim().toUpperCase() ?? '';

    const views = rawList
      .map(toPublicMentorView)
      .filter((m) => {
        if (filters.verifiedOnly && m.verificationStatus !== 'VERIFIED' && m.verificationStatus !== 'PARTIALLY_VERIFIED') {
          return false;
        }
        if (filters.acceptingOnly && !m.acceptingMentees) return false;
        if (category && !m.mentorCategories.includes(category as (typeof MENTOR_CATEGORIES)[number])) return false;
        if (countryCode && m.countryCode !== countryCode) return false;
        if (language && !m.languages.some((l) => l.toLowerCase().includes(language))) return false;
        if (format && !m.mentorshipFormats.includes(format as (typeof MENTORSHIP_FORMATS)[number])) return false;
        if (pricingModel && m.pricingModel !== pricingModel) return false;
        if (q) {
          const hay = [
            m.displayName,
            m.headline,
            m.bio,
            m.jurisdiction,
            ...m.expertiseAreas,
            ...m.industries,
            ...m.mentorCategories,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    switch (filters.sort) {
      case 'EXPERIENCE_DESC':
        return views.sort((a, b) => b.yearsExperience - a.yearsExperience);
      case 'FEE_ASC':
        return views.sort((a, b) => a.sessionFeeMinor - b.sessionFeeMinor);
      case 'RATING_DESC':
        return views.sort((a, b) => {
          const ra = a.averageRating ?? -1;
          const rb = b.averageRating ?? -1;
          return rb - ra;
        });
      case 'COMPLETED_SESSIONS_DESC':
      default:
        return views.sort((a, b) => b.completedSessionsCount - a.completedSessionsCount);
    }
  }

  async getMyMenteeProfile(caller: MentorshipCallerContext): Promise<MenteeProfileRecord | null> {
    assertVerifiedEmail(caller);
    return this.store.getMenteeProfile(caller.uid, caller.idToken);
  }

  async upsertMyMenteeProfile(caller: MentorshipCallerContext, rawInput: unknown): Promise<MenteeProfileRecord> {
    assertVerifiedEmail(caller);
    const input = validateMenteeProfileInput(rawInput);
    const existing = await this.store.getMenteeProfile(caller.uid, caller.idToken);
    const now = new Date().toISOString();
    const record: MenteeProfileRecord = {
      menteeId: caller.uid,
      userId: caller.uid,
      ...input,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const saved = await this.store.upsertMenteeProfile(record, !existing, caller.idToken);
    await this.logAudit(
      caller,
      existing ? 'MENTEE_PROFILE_UPDATED' : 'MENTEE_PROFILE_CREATED',
      'MENTEE_PROFILE',
      caller.uid,
      'Saved mentee profile.',
    );
    return saved;
  }

  async getRecommendations(caller: MentorshipCallerContext): Promise<MentorMatchRecommendation[]> {
    assertVerifiedEmail(caller);
    const mentee = await this.store.getMenteeProfile(caller.uid, caller.idToken);
    if (!mentee) {
      throw new MentorshipError(
        { code: 'NOT_FOUND', message: 'Complete your mentee profile first to generate explainable mentor matches.' },
        404,
      );
    }
    const mentors = await this.store.listRegisteredMentorProfiles(caller.idToken);
    return rankMentorsForMentee(mentee, mentors.map(toPublicMentorView));
  }

  // ---------------------------------------------------------------------------
  // Mentor Verification Workflow
  // ---------------------------------------------------------------------------

  async submitVerification(
    caller: MentorshipCallerContext,
    rawInput: unknown,
  ): Promise<MentorshipVerificationRecord> {
    assertVerifiedEmail(caller);
    const mentor = await this.store.getMentorProfile(caller.uid, caller.idToken);
    if (!mentor) {
      throw new MentorshipError(
        { code: 'NOT_FOUND', message: 'Create a mentor profile before submitting verification evidence.' },
        404,
      );
    }
    const input = validateVerificationSubmitInput(rawInput);
    const now = new Date().toISOString();
    const record: MentorshipVerificationRecord = {
      recordId: `ver_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      mentorId: caller.uid,
      applicantUid: caller.uid,
      requestedDimensions: input.requestedDimensions,
      evidenceSummary: input.evidenceSummary,
      evidenceUrls: input.evidenceUrls,
      status: 'SUBMITTED',
      history: [
        {
          status: 'SUBMITTED',
          actorUid: caller.uid,
          note: 'Verification evidence submitted for independent review.',
          at: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.createVerificationRecord(record, caller.idToken);
    await this.logAudit(
      caller,
      'VERIFICATION_SUBMITTED',
      'VERIFICATION',
      saved.recordId,
      `Submitted verification for ${input.requestedDimensions.join(', ')}.`,
    );
    return saved;
  }

  async listVerificationRecords(caller: MentorshipCallerContext): Promise<MentorshipVerificationRecord[]> {
    assertVerifiedEmail(caller);
    if (caller.isAdmin) return this.store.listAllVerificationRecords(caller.idToken);
    return this.store.listVerificationRecordsByApplicant(caller.uid, caller.idToken);
  }

  async reviewVerification(
    caller: MentorshipCallerContext,
    recordIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipVerificationRecord> {
    assertVerifiedEmail(caller);
    this.assertAdmin(caller);
    const recordId = assertValidId(recordIdRaw, 'recordId');
    const input = validateVerificationReviewInput(rawInput);
    const existing = await this.store.getVerificationRecord(recordId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Verification record not found.' }, 404);
    }
    const now = new Date().toISOString();
    const nextStatus: VerificationStatus = input.status;
    const updated: MentorshipVerificationRecord = {
      ...existing,
      status: nextStatus,
      reviewerUid: caller.uid,
      reviewNotes: input.reviewNotes,
      expiresAt: input.expiresAt ?? existing.expiresAt,
      history: [
        ...existing.history,
        {
          status: nextStatus,
          actorUid: caller.uid,
          note: input.reviewNotes,
          at: now,
        },
      ].slice(-50),
      updatedAt: now,
    };
    const saved = await this.store.updateVerificationRecord(updated, caller.idToken);

    const mentor = await this.store.getMentorProfile(existing.mentorId, caller.idToken);
    if (mentor) {
      const nextFlags: MentorTrustFlags = {
        ...mentor.trustFlags,
        ...(nextStatus === 'VERIFIED' || nextStatus === 'PARTIALLY_VERIFIED'
          ? Object.fromEntries(input.grantedDimensions.map((d) => [d, true]))
          : nextStatus === 'REVOKED' || nextStatus === 'EXPIRED' || nextStatus === 'REJECTED'
            ? {
                identityVerified: false,
                credentialsVerified: false,
                experienceVerified: false,
                institutionAffiliated: false,
                backgroundChecked: false,
                activeInGoodStanding: nextStatus !== 'REVOKED',
              }
            : {}),
      };
      await this.store.updateMentorVerificationFields(
        mentor.mentorId,
        { verificationStatus: nextStatus, trustFlags: nextFlags },
        caller.idToken,
      );
    }

    this.emitNotification(
      'MENTOR_VERIFICATION_UPDATED',
      existing.applicantUid,
      `Verification status updated: ${nextStatus}`,
      input.reviewNotes,
      saved.recordId,
    );
    await this.logAudit(
      caller,
      `VERIFICATION_${nextStatus}`,
      'VERIFICATION',
      saved.recordId,
      `Reviewer set verification status to ${nextStatus}.`,
    );
    return saved;
  }

  // ---------------------------------------------------------------------------
  // Mentorship Requests & Relationships
  // ---------------------------------------------------------------------------

  async createRequest(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipRequestRecord> {
    assertVerifiedEmail(caller);
    const input = validateRequestCreateInput(rawInput);
    if (input.mentorUid === caller.uid) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: 'Self-mentorship requests are not permitted.' },
        400,
      );
    }
    const mentor = await this.store.getMentorProfile(input.mentorUid, caller.idToken);
    if (!mentor || mentor.visibility === 'PRIVATE') {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Selected mentor is not available.' }, 404);
    }
    if (!mentor.acceptingMentees) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: 'This mentor is not currently accepting new mentorship requests.' },
        409,
      );
    }

    // Prevent duplicate active/open requests between same mentee and mentor
    const myRequests = await this.store.listRequestsForUser(caller.uid, caller.idToken);
    const openStatuses = new Set<MentorshipRequestStatus>([
      'DRAFT',
      'SUBMITTED',
      'PENDING_REVIEW',
      'SENT_TO_MENTOR',
      'ACCEPTED',
      'ACTIVE',
      'PAUSED',
    ]);
    const duplicate = myRequests.find(
      (r) => r.menteeUid === caller.uid && r.mentorUid === input.mentorUid && openStatuses.has(r.status),
    );
    if (duplicate) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: 'An active or open mentorship request already exists with this mentor.' },
        409,
      );
    }

    const now = new Date().toISOString();
    const initialStatus: MentorshipRequestStatus = input.submitImmediately ? 'SENT_TO_MENTOR' : 'DRAFT';
    const requiresPayment =
      mentor.pricingModel !== 'FREE' &&
      mentor.pricingModel !== 'PRO_BONO' &&
      mentor.pricingModel !== 'INSTITUTIONAL' &&
      mentor.sessionFeeMinor > 0;
    const record: MentorshipRequestRecord = {
      requestId: `mreq_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      participantUids: sortedPair(caller.uid, input.mentorUid),
      menteeUid: caller.uid,
      mentorUid: input.mentorUid,
      objective: input.objective,
      message: input.message,
      preferredFormat: input.preferredFormat,
      preferredLanguages: input.preferredLanguages,
      status: initialStatus,
      paymentStatus: requiresPayment ? 'REQUIRES_PROVIDER' : 'NOT_REQUIRED',
      quotedCurrencyCode: mentor.currencyCode,
      quotedFeeMinor: mentor.sessionFeeMinor,
      statusHistory: [
        { status: initialStatus, actorUid: caller.uid, note: 'Request created.', at: now },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const saved = await this.store.createRequest(record, caller.idToken);
    if (initialStatus === 'SENT_TO_MENTOR') {
      this.emitNotification(
        'MENTORSHIP_REQUEST_RECEIVED',
        input.mentorUid,
        'New mentorship request',
        `Objective: ${input.objective}`,
        saved.requestId,
      );
    }
    await this.logAudit(
      caller,
      'REQUEST_CREATED',
      'REQUEST',
      saved.requestId,
      `Created mentorship request (${initialStatus}) to ${input.mentorUid}.`,
    );
    return saved;
  }

  async listMyRequests(caller: MentorshipCallerContext): Promise<MentorshipRequestRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listRequestsForUser(caller.uid, caller.idToken);
  }

  async transitionRequest(
    caller: MentorshipCallerContext,
    requestIdRaw: string,
    targetStatus: MentorshipRequestStatus,
    noteRaw?: string,
  ): Promise<{ readonly request: MentorshipRequestRecord; readonly relationship?: MentorshipRelationshipRecord }> {
    assertVerifiedEmail(caller);
    const requestId = assertValidId(requestIdRaw, 'requestId');
    const existing = await this.store.getRequest(requestId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Mentorship request not found.' }, 404);
    }
    const isMentor = caller.uid === existing.mentorUid;
    const isMentee = caller.uid === existing.menteeUid;
    if (!isMentor && !isMentee && !caller.isAdmin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Not a participant in this request.' }, 403);
    }

    const allowedNext = VALID_REQUEST_TRANSITIONS[existing.status] ?? [];
    if (!allowedNext.includes(targetStatus)) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: `Cannot transition request from ${existing.status} to ${targetStatus}.` },
        409,
      );
    }

    // Strict actor authorization per transition
    if (targetStatus === 'ACCEPTED' || targetStatus === 'DECLINED') {
      if (!isMentor && !caller.isAdmin) {
        throw new MentorshipError({ code: 'FORBIDDEN', message: 'Only the mentor may accept or decline a request.' }, 403);
      }
    }
    if (targetStatus === 'WITHDRAWN' || targetStatus === 'SENT_TO_MENTOR' || targetStatus === 'SUBMITTED') {
      if (!isMentee && !caller.isAdmin) {
        throw new MentorshipError({ code: 'FORBIDDEN', message: 'Only the mentee may submit or withdraw a request.' }, 403);
      }
    }

    const now = new Date().toISOString();
    const note = sanitizePlainText(noteRaw ?? `Transitioned to ${targetStatus}.`, 240);
    let relationship: MentorshipRelationshipRecord | undefined;
    let nextRequestStatus: MentorshipRequestStatus = targetStatus;
    let relationshipId = existing.relationshipId;

    if (targetStatus === 'ACCEPTED') {
      const relId = relationshipDocId(existing.menteeUid, existing.mentorUid, existing.requestId);
      const existingRel = await this.store.getRelationship(relId, caller.idToken);
      if (!existingRel) {
        relationship = await this.store.createRelationship(
          {
            relationshipId: relId,
            requestId: existing.requestId,
            participantUids: existing.participantUids,
            menteeUid: existing.menteeUid,
            mentorUid: existing.mentorUid,
            objective: existing.objective,
            status: 'ACTIVE',
            paymentStatus: existing.paymentStatus,
            statusHistory: [
              { status: 'ACTIVE', actorUid: caller.uid, note: 'Relationship started on request acceptance.', at: now },
            ],
            createdAt: now,
            updatedAt: now,
          },
          caller.idToken,
        );
      } else {
        relationship = existingRel;
      }
      relationshipId = relationship.relationshipId;
      nextRequestStatus = 'ACTIVE';
    }

    const updated = await this.store.updateRequest(
      {
        ...existing,
        status: nextRequestStatus,
        relationshipId,
        statusHistory: [
          ...existing.statusHistory,
          { status: nextRequestStatus, actorUid: caller.uid, note, at: now },
        ].slice(-50),
        updatedAt: now,
      },
      caller.idToken,
    );

    const otherUid = isMentor ? existing.menteeUid : existing.mentorUid;
    this.emitNotification(
      `MENTORSHIP_REQUEST_${nextRequestStatus}`,
      otherUid,
      `Mentorship request ${nextRequestStatus.toLowerCase()}`,
      note,
      updated.requestId,
    );
    await this.logAudit(
      caller,
      `REQUEST_${nextRequestStatus}`,
      'REQUEST',
      updated.requestId,
      `Request transitioned ${existing.status} -> ${nextRequestStatus}.`,
    );

    return { request: updated, relationship };
  }

  async listMyRelationships(caller: MentorshipCallerContext): Promise<MentorshipRelationshipRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listRelationshipsForUser(caller.uid, caller.idToken);
  }

  private async requireParticipantRelationship(
    caller: MentorshipCallerContext,
    relationshipIdRaw: string,
  ): Promise<MentorshipRelationshipRecord> {
    const relationshipId = assertValidId(relationshipIdRaw, 'relationshipId');
    const rel = await this.store.getRelationship(relationshipId, caller.idToken);
    if (!rel) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Mentorship relationship not found.' }, 404);
    }
    if (!rel.participantUids.includes(caller.uid) && !caller.isAdmin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Access restricted to relationship participants.' }, 403);
    }
    return rel;
  }

  async transitionRelationship(
    caller: MentorshipCallerContext,
    relationshipIdRaw: string,
    targetStatus: MentorshipRelationshipStatus,
    noteRaw?: string,
  ): Promise<MentorshipRelationshipRecord> {
    assertVerifiedEmail(caller);
    const rel = await this.requireParticipantRelationship(caller, relationshipIdRaw);
    const allowed = VALID_RELATIONSHIP_TRANSITIONS[rel.status] ?? [];
    if (!allowed.includes(targetStatus)) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: `Cannot transition relationship from ${rel.status} to ${targetStatus}.` },
        409,
      );
    }
    const now = new Date().toISOString();
    const note = sanitizePlainText(noteRaw ?? `Relationship marked ${targetStatus}.`, 240);
    const saved = await this.store.updateRelationship(
      {
        ...rel,
        status: targetStatus,
        statusHistory: [
          ...rel.statusHistory,
          { status: targetStatus, actorUid: caller.uid, note, at: now },
        ].slice(-50),
        updatedAt: now,
      },
      caller.idToken,
    );
    const otherUid = caller.uid === rel.mentorUid ? rel.menteeUid : rel.mentorUid;
    this.emitNotification(
      `RELATIONSHIP_${targetStatus}`,
      otherUid,
      `Mentorship engagement ${targetStatus.toLowerCase()}`,
      note,
      saved.relationshipId,
    );
    await this.logAudit(
      caller,
      `RELATIONSHIP_${targetStatus}`,
      'RELATIONSHIP',
      saved.relationshipId,
      `Relationship transitioned ${rel.status} -> ${targetStatus}.`,
    );
    return saved;
  }

  // ---------------------------------------------------------------------------
  // Sessions (Timezone-aware + ICS + Honest Video Provider Boundary)
  // ---------------------------------------------------------------------------

  async scheduleSession(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipSessionRecord> {
    assertVerifiedEmail(caller);
    const input = validateSessionCreateInput(rawInput);
    const rel = await this.requireParticipantRelationship(caller, input.relationshipId);
    if (rel.status !== 'ACTIVE') {
      throw new MentorshipError(
        { code: 'CONFLICT', message: 'Sessions can only be scheduled for ACTIVE mentorship relationships.' },
        409,
      );
    }
    const now = new Date().toISOString();
    const record: MentorshipSessionRecord = {
      sessionId: `mses_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      relationshipId: rel.relationshipId,
      participantUids: rel.participantUids,
      mentorUid: rel.mentorUid,
      menteeUid: rel.menteeUid,
      proposedByUid: caller.uid,
      title: input.title,
      agenda: input.agenda,
      scheduledStartIso: input.scheduledStartIso,
      durationMinutes: input.durationMinutes,
      timezone: input.timezone,
      format: input.format,
      meetingLink: input.meetingLink,
      providerStatus: input.meetingLink ? 'MANUAL_LINK' : 'REQUIRES_CREDENTIALS',
      status: 'PENDING_CONFIRMATION',
      attendanceMentor: 'UNKNOWN',
      attendanceMentee: 'UNKNOWN',
      paymentStatus: rel.paymentStatus,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.createSession(record, caller.idToken);
    const otherUid = caller.uid === rel.mentorUid ? rel.menteeUid : rel.mentorUid;
    this.emitNotification(
      'SESSION_PROPOSED',
      otherUid,
      `Session proposed: ${input.title}`,
      `${input.scheduledStartIso} (${input.timezone})`,
      saved.sessionId,
    );
    await this.logAudit(caller, 'SESSION_SCHEDULED', 'SESSION', saved.sessionId, `Proposed session ${input.title}.`);
    return saved;
  }

  async listMySessions(caller: MentorshipCallerContext): Promise<MentorshipSessionRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listSessionsForUser(caller.uid, caller.idToken);
  }

  async transitionSession(
    caller: MentorshipCallerContext,
    sessionIdRaw: string,
    targetStatus: MentorshipSessionStatus,
    patch?: { readonly scheduledStartIso?: string; readonly timezone?: string; readonly meetingLink?: string },
  ): Promise<MentorshipSessionRecord> {
    assertVerifiedEmail(caller);
    const sessionId = assertValidId(sessionIdRaw, 'sessionId');
    const existing = await this.store.getSession(sessionId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Session not found.' }, 404);
    }
    if (!existing.participantUids.includes(caller.uid) && !caller.isAdmin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Not a participant in this session.' }, 403);
    }
    const allowed = VALID_SESSION_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(targetStatus)) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: `Cannot transition session from ${existing.status} to ${targetStatus}.` },
        409,
      );
    }
    const nextMeetingLink = patch?.meetingLink ?? existing.meetingLink;
    const saved = await this.store.updateSession(
      {
        ...existing,
        status: targetStatus,
        scheduledStartIso: patch?.scheduledStartIso ?? existing.scheduledStartIso,
        timezone: patch?.timezone ?? existing.timezone,
        meetingLink: nextMeetingLink,
        providerStatus: nextMeetingLink ? 'MANUAL_LINK' : 'REQUIRES_CREDENTIALS',
        updatedAt: new Date().toISOString(),
      },
      caller.idToken,
    );

    if (targetStatus === 'COMPLETED') {
      const mentor = await this.store.getMentorProfile(existing.mentorUid, caller.idToken);
      if (mentor) {
        await this.store.updateMentorAggregateStats(
          mentor.mentorId,
          { completedSessionsCount: mentor.completedSessionsCount + 1 },
          caller.idToken,
        );
      }
    }

    const otherUid = caller.uid === existing.mentorUid ? existing.menteeUid : existing.mentorUid;
    this.emitNotification(
      `SESSION_${targetStatus}`,
      otherUid,
      `Session ${targetStatus.toLowerCase()}`,
      existing.title,
      saved.sessionId,
    );
    await this.logAudit(
      caller,
      `SESSION_${targetStatus}`,
      'SESSION',
      saved.sessionId,
      `Session transitioned ${existing.status} -> ${targetStatus}.`,
    );
    return saved;
  }

  async markSessionAttendance(
    caller: MentorshipCallerContext,
    sessionIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipSessionRecord> {
    assertVerifiedEmail(caller);
    const sessionId = assertValidId(sessionIdRaw, 'sessionId');
    const existing = await this.store.getSession(sessionId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Session not found.' }, 404);
    }
    const { attendance } = validateAttendanceInput(rawInput);
    const isMentor = caller.uid === existing.mentorUid;
    const isMentee = caller.uid === existing.menteeUid;
    if (!isMentor && !isMentee) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Only session participants can mark attendance.' }, 403);
    }
    const attendanceMentor: AttendanceStatus = isMentor ? attendance : existing.attendanceMentor;
    const attendanceMentee: AttendanceStatus = isMentee ? attendance : existing.attendanceMentee;
    return this.store.updateSession(
      { ...existing, attendanceMentor, attendanceMentee, updatedAt: new Date().toISOString() },
      caller.idToken,
    );
  }

  async getSessionIcs(caller: MentorshipCallerContext, sessionIdRaw: string): Promise<string> {
    assertVerifiedEmail(caller);
    const sessionId = assertValidId(sessionIdRaw, 'sessionId');
    const session = await this.store.getSession(sessionId, caller.idToken);
    if (!session) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Session not found.' }, 404);
    }
    if (!session.participantUids.includes(caller.uid) && !caller.isAdmin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Not a participant in this session.' }, 403);
    }
    return buildMentorshipIcs(session);
  }

  // ---------------------------------------------------------------------------
  // Action Plans & Progress Computation
  // ---------------------------------------------------------------------------

  async createActionPlan(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipActionPlanRecord> {
    assertVerifiedEmail(caller);
    const input = validateActionPlanInput(rawInput);
    const rel = await this.requireParticipantRelationship(caller, input.relationshipId);
    const now = new Date().toISOString();
    const plan: MentorshipActionPlanRecord = {
      planId: `mplan_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      relationshipId: rel.relationshipId,
      participantUids: rel.participantUids,
      title: input.title,
      summary: input.summary,
      createdByUid: caller.uid,
      createdAt: now,
      updatedAt: now,
    };
    return this.store.createActionPlan(plan, caller.idToken);
  }

  async listActionPlansWithMetrics(caller: MentorshipCallerContext): Promise<ActionPlanWithMetrics[]> {
    assertVerifiedEmail(caller);
    const plans = await this.store.listActionPlansForUser(caller.uid, caller.idToken);
    const today = new Date().toISOString().slice(0, 10);
    const results: ActionPlanWithMetrics[] = [];
    for (const plan of plans) {
      const items = await this.store.listActionItems(plan.planId, caller.idToken);
      const activeItems = items.filter((i) => i.status !== 'CANCELLED');
      const completed = activeItems.filter((i) => i.status === 'COMPLETED').length;
      const inProgress = activeItems.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'UNDER_REVIEW').length;
      const blocked = activeItems.filter((i) => i.status === 'BLOCKED').length;
      const cancelled = items.filter((i) => i.status === 'CANCELLED').length;
      const overdue = activeItems.filter(
        (i) => i.status !== 'COMPLETED' && i.dueDate !== undefined && i.dueDate < today,
      ).length;
      const completionPercent =
        activeItems.length === 0 ? 0 : Math.round((completed / activeItems.length) * 100);
      results.push({
        plan,
        items,
        metrics: {
          total: items.length,
          completed,
          inProgress,
          blocked,
          cancelled,
          overdue,
          completionPercent,
        },
      });
    }
    return results;
  }

  async addActionItem(
    caller: MentorshipCallerContext,
    planIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipActionItemRecord> {
    assertVerifiedEmail(caller);
    const planId = assertValidId(planIdRaw, 'planId');
    const plan = await this.store.getActionPlan(planId, caller.idToken);
    if (!plan) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Action plan not found.' }, 404);
    }
    if (!plan.participantUids.includes(caller.uid)) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Not a participant in this action plan.' }, 403);
    }
    const input = validateActionItemCreateInput(rawInput);
    if (!plan.participantUids.includes(input.assignedToUid)) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: 'Action items can only be assigned to relationship participants.' },
        400,
      );
    }
    const now = new Date().toISOString();
    return this.store.createActionItem(
      {
        itemId: `mitem_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
        planId: plan.planId,
        relationshipId: plan.relationshipId,
        participantUids: plan.participantUids,
        title: input.title,
        description: input.description,
        assignedToUid: input.assignedToUid,
        dueDate: input.dueDate,
        status: 'NOT_STARTED',
        createdAt: now,
        updatedAt: now,
      },
      caller.idToken,
    );
  }

  async updateActionItem(
    caller: MentorshipCallerContext,
    planIdRaw: string,
    itemIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipActionItemRecord> {
    assertVerifiedEmail(caller);
    const planId = assertValidId(planIdRaw, 'planId');
    const itemId = assertValidId(itemIdRaw, 'itemId');
    const existing = await this.store.getActionItem(planId, itemId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Action item not found.' }, 404);
    }
    if (!existing.participantUids.includes(caller.uid)) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Not a participant in this action plan.' }, 403);
    }
    const patch = validateActionItemUpdateInput(rawInput);
    if (patch.assignedToUid && !existing.participantUids.includes(patch.assignedToUid)) {
      throw new MentorshipError(
        { code: 'INVALID_PARAMETER', message: 'Assignee must be a relationship participant.' },
        400,
      );
    }
    const nextStatus: ActionItemStatus = patch.status ?? existing.status;
    return this.store.updateActionItem(
      {
        ...existing,
        title: patch.title ?? existing.title,
        description: patch.description ?? existing.description,
        assignedToUid: patch.assignedToUid ?? existing.assignedToUid,
        dueDate: patch.dueDate ?? existing.dueDate,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      },
      caller.idToken,
    );
  }

  // ---------------------------------------------------------------------------
  // Institutional Programmes
  // ---------------------------------------------------------------------------

  async listProgrammes(caller?: MentorshipCallerContext | null): Promise<MentorshipProgrammeRecord[]> {
    if (caller?.isAdmin) return this.store.listAllProgrammes(caller.idToken);
    return this.store.listActiveProgrammes(caller?.idToken);
  }

  async createProgramme(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipProgrammeRecord> {
    assertVerifiedEmail(caller);
    this.assertAdmin(caller);
    const input = validateProgrammeInput(rawInput);
    const now = new Date().toISOString();
    const record: MentorshipProgrammeRecord = {
      programmeId: `mprog_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      ...input,
      verificationStatus: 'UNVERIFIED',
      createdByUid: caller.uid,
      createdAt: now,
      updatedAt: now,
    };
    return this.store.createProgramme(record, caller.idToken);
  }

  async applyToProgramme(
    caller: MentorshipCallerContext,
    programmeIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipProgrammeApplicationRecord> {
    assertVerifiedEmail(caller);
    const programmeId = assertValidId(programmeIdRaw, 'programmeId');
    const prog = await this.store.getProgramme(programmeId, caller.idToken);
    if (!prog || prog.status !== 'ACTIVE') {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Active mentorship programme not found.' }, 404);
    }
    const input = validateProgrammeApplicationInput(rawInput);
    const appId = programmeApplicationDocId(programmeId, caller.uid);
    const existing = await this.store.getProgrammeApplication(appId, caller.idToken);
    if (existing) {
      throw new MentorshipError({ code: 'CONFLICT', message: 'You have already applied to this programme.' }, 409);
    }
    const now = new Date().toISOString();
    return this.store.createProgrammeApplication(
      {
        applicationId: appId,
        programmeId,
        applicantUid: caller.uid,
        statement: input.statement,
        status: 'SUBMITTED',
        createdAt: now,
        updatedAt: now,
      },
      caller.idToken,
    );
  }

  async listMyProgrammeApplications(caller: MentorshipCallerContext): Promise<MentorshipProgrammeApplicationRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listProgrammeApplicationsForUser(caller.uid, caller.idToken);
  }

  async updateProgrammeApplicationStatus(
    caller: MentorshipCallerContext,
    applicationIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipProgrammeApplicationRecord> {
    assertVerifiedEmail(caller);
    const applicationId = assertValidId(applicationIdRaw, 'applicationId');
    const existing = await this.store.getProgrammeApplication(applicationId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Programme application not found.' }, 404);
    }
    const { status } = validateProgrammeApplicationStatusInput(rawInput);
    const isApplicant = existing.applicantUid === caller.uid;
    if (!caller.isAdmin && !(isApplicant && status === 'WITHDRAWN')) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Insufficient permission to update this application.' }, 403);
    }
    return this.store.updateProgrammeApplication(
      { ...existing, status, updatedAt: new Date().toISOString() },
      caller.idToken,
    );
  }

  // ---------------------------------------------------------------------------
  // Engagement-Tied Feedback & Abuse Reports
  // ---------------------------------------------------------------------------

  async submitFeedback(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipFeedbackRecord> {
    assertVerifiedEmail(caller);
    const input = validateFeedbackInput(rawInput);
    const rel = await this.requireParticipantRelationship(caller, input.relationshipId);
    const recipientUid = caller.uid === rel.mentorUid ? rel.menteeUid : rel.mentorUid;
    if (recipientUid === caller.uid) {
      throw new MentorshipError({ code: 'INVALID_PARAMETER', message: 'Self-feedback is not allowed.' }, 400);
    }
    const fbId = feedbackDocId(rel.relationshipId, caller.uid);
    const existing = await this.store.getFeedback(fbId, caller.idToken);
    if (existing) {
      throw new MentorshipError(
        { code: 'CONFLICT', message: 'Feedback has already been submitted for this engagement.' },
        409,
      );
    }
    const saved = await this.store.createFeedback(
      {
        feedbackId: fbId,
        relationshipId: rel.relationshipId,
        authorUid: caller.uid,
        recipientUid,
        rating: input.rating,
        comment: input.comment,
        createdAt: new Date().toISOString(),
      },
      caller.idToken,
    );

    // Update mentor aggregate rating strictly from genuine feedback
    if (recipientUid === rel.mentorUid) {
      const mentor = await this.store.getMentorProfile(recipientUid, caller.idToken);
      if (mentor) {
        const allFeedback = await this.store.listFeedbackForRecipient(recipientUid, caller.idToken);
        const count = allFeedback.length;
        const avg = count > 0 ? allFeedback.reduce((s, f) => s + f.rating, 0) / count : undefined;
        await this.store.updateMentorAggregateStats(
          recipientUid,
          { feedbackCount: count, averageRating: avg },
          caller.idToken,
        );
      }
    }

    await this.logAudit(
      caller,
      'FEEDBACK_SUBMITTED',
      'FEEDBACK',
      saved.feedbackId,
      `Submitted ${input.rating}/5 feedback for relationship ${rel.relationshipId}.`,
    );
    return saved;
  }

  async submitReport(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipReportRecord> {
    assertVerifiedEmail(caller);
    const input = validateReportInput(rawInput);
    const now = new Date().toISOString();
    const saved = await this.store.createReport(
      {
        reportId: `mrep_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
        reporterUid: caller.uid,
        ...input,
        status: 'OPEN',
        createdAt: now,
        updatedAt: now,
      },
      caller.idToken,
    );
    await this.logAudit(
      caller,
      'REPORT_SUBMITTED',
      'REPORT',
      saved.reportId,
      `Submitted ${input.reason} report targeting ${input.targetType}.`,
    );
    return saved;
  }

  async listReports(caller: MentorshipCallerContext): Promise<MentorshipReportRecord[]> {
    assertVerifiedEmail(caller);
    if (caller.isAdmin) return this.store.listAllReports(caller.idToken);
    return this.store.listReportsByReporter(caller.uid, caller.idToken);
  }

  async reviewReport(
    caller: MentorshipCallerContext,
    reportIdRaw: string,
    rawInput: unknown,
  ): Promise<MentorshipReportRecord> {
    assertVerifiedEmail(caller);
    this.assertAdmin(caller);
    const reportId = assertValidId(reportIdRaw, 'reportId');
    const existing = await this.store.getReport(reportId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Report not found.' }, 404);
    }
    const patch = validateReportStatusInput(rawInput);
    return this.store.updateReport(
      {
        ...existing,
        status: patch.status,
        reviewerNotes: patch.reviewerNotes ?? existing.reviewerNotes,
        updatedAt: new Date().toISOString(),
      },
      caller.idToken,
    );
  }

  // ---------------------------------------------------------------------------
  // Private / Shared Notes & Shared Documents
  // ---------------------------------------------------------------------------

  async createNote(caller: MentorshipCallerContext, rawInput: unknown): Promise<MentorshipPrivateNoteRecord> {
    assertVerifiedEmail(caller);
    const input = validatePrivateNoteInput(rawInput);
    const rel = await this.requireParticipantRelationship(caller, input.relationshipId);
    const now = new Date().toISOString();
    return this.store.createNote(
      {
        noteId: `mnote_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
        relationshipId: rel.relationshipId,
        participantUids: rel.participantUids,
        authorUid: caller.uid,
        visibility: input.visibility,
        title: input.title,
        content: input.content,
        createdAt: now,
        updatedAt: now,
      },
      caller.idToken,
    );
  }

  async listMyNotes(caller: MentorshipCallerContext): Promise<MentorshipPrivateNoteRecord[]> {
    assertVerifiedEmail(caller);
    const notes = await this.store.listNotesForUser(caller.uid, caller.idToken);
    return notes.filter((n) => n.authorUid === caller.uid || (n.visibility === 'SHARED' && n.participantUids.includes(caller.uid)));
  }

  async deleteNote(caller: MentorshipCallerContext, noteIdRaw: string): Promise<void> {
    assertVerifiedEmail(caller);
    const noteId = assertValidId(noteIdRaw, 'noteId');
    const existing = await this.store.getNote(noteId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Note not found.' }, 404);
    }
    if (existing.authorUid !== caller.uid) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Only the note author may delete this note.' }, 403);
    }
    await this.store.deleteNote(noteId, caller.idToken);
  }

  async addSharedDocument(
    caller: MentorshipCallerContext,
    rawInput: unknown,
  ): Promise<MentorshipSharedDocumentRecord> {
    assertVerifiedEmail(caller);
    const input = validateSharedDocumentInput(rawInput);
    const rel = await this.requireParticipantRelationship(caller, input.relationshipId);
    return this.store.createSharedDocument(
      {
        docId: `mdoc_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
        relationshipId: rel.relationshipId,
        participantUids: rel.participantUids,
        uploadedByUid: caller.uid,
        title: input.title,
        externalUrl: input.externalUrl,
        category: input.category,
        createdAt: new Date().toISOString(),
      },
      caller.idToken,
    );
  }

  async listMySharedDocuments(caller: MentorshipCallerContext): Promise<MentorshipSharedDocumentRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listSharedDocumentsForUser(caller.uid, caller.idToken);
  }

  async deleteSharedDocument(caller: MentorshipCallerContext, docIdRaw: string): Promise<void> {
    assertVerifiedEmail(caller);
    const docId = assertValidId(docIdRaw, 'docId');
    const existing = await this.store.getSharedDocument(docId, caller.idToken);
    if (!existing) {
      throw new MentorshipError({ code: 'NOT_FOUND', message: 'Document reference not found.' }, 404);
    }
    if (existing.uploadedByUid !== caller.uid) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Only the uploader may remove this document reference.' }, 403);
    }
    await this.store.deleteSharedDocument(docId, caller.idToken);
  }

  // ---------------------------------------------------------------------------
  // Honest AI Assistance Boundary (Deterministic Template Helper)
  // ---------------------------------------------------------------------------

  draftSessionAgenda(caller: MentorshipCallerContext, rawInput: unknown): MentorshipAiDraftResult {
    assertVerifiedEmail(caller);
    const { topic, businessStage, challenge } = validateAiDraftInput(rawInput);
    const challengeLine = challenge
      ? `Diagnose primary blocker: ${challenge}`
      : 'Clarify current constraints, resources, and near-term decision deadlines.';
    return {
      liveAiStatus: 'UNAVAILABLE_NOT_CONFIGURED',
      disclosure:
        'Live generative AI mentorship drafting is not configured on this server. This structured template was produced deterministically from your inputs.',
      mode: 'DETERMINISTIC_TEMPLATE_HELPER',
      suggestedObjective: `Advance ${businessStage.toLowerCase().replace(/_/g, ' ')} execution on "${topic}" with concrete next-step milestones.`,
      suggestedAgenda: [
        `Context & goal check (${topic}) — 5 min`,
        `${challengeLine} — 15 min`,
        'Review options, trade-offs, and mentor recommendations — 15 min',
        'Confirm action items, owners, and due dates — 10 min',
      ],
      preparationChecklist: [
        'Share one concise summary of current metrics or validation evidence.',
        'List 2–3 specific questions you want answered during the session.',
        'Bring any relevant deck, budget, or draft plan link into Shared Documents.',
      ],
    };
  }

  // ---------------------------------------------------------------------------
  // Overview Metrics (Strictly computed from persisted records)
  // ---------------------------------------------------------------------------

  async getOverviewMetrics(caller: MentorshipCallerContext): Promise<MentorshipOverviewMetrics> {
    assertVerifiedEmail(caller);
    const [requests, relationships, sessions, plans, verifications] = await Promise.all([
      this.store.listRequestsForUser(caller.uid, caller.idToken),
      this.store.listRelationshipsForUser(caller.uid, caller.idToken),
      this.store.listSessionsForUser(caller.uid, caller.idToken),
      this.listActionPlansWithMetrics(caller),
      this.listVerificationRecords(caller),
    ]);
    const nowIso = new Date().toISOString();
    const pendingReqStatuses = new Set<MentorshipRequestStatus>(['SUBMITTED', 'PENDING_REVIEW', 'SENT_TO_MENTOR']);
    return {
      activeRelationships: relationships.filter((r) => r.status === 'ACTIVE').length,
      pendingRequests: requests.filter((r) => pendingReqStatuses.has(r.status)).length,
      upcomingSessions: sessions.filter(
        (s) =>
          (s.status === 'PROPOSED' || s.status === 'PENDING_CONFIRMATION' || s.status === 'CONFIRMED') &&
          s.scheduledStartIso >= nowIso,
      ).length,
      completedSessions: sessions.filter((s) => s.status === 'COMPLETED').length,
      pendingVerificationCount: verifications.filter(
        (v) => v.status === 'SUBMITTED' || v.status === 'UNDER_REVIEW',
      ).length,
      openActionItems: plans.reduce(
        (sum, p) => sum + p.items.filter((i) => i.status !== 'COMPLETED' && i.status !== 'CANCELLED').length,
        0,
      ),
      overdueActionItems: plans.reduce((sum, p) => sum + p.metrics.overdue, 0),
    };
  }
}
