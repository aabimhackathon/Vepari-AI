import { randomUUID } from 'node:crypto';
import { ALL_ISO_COUNTRIES } from '../../../../packages/global-registry/dist/index.js';
import { capitalRepository } from '../../../../server/capital/dist/store/capitalRepository.js';
import type {
  BusinessEnquiryRecord,
  BusinessNetworkProfile,
  CapitalReferenceLink,
  CollaborationOpportunityRecord,
  ConnectionHistoryEntry,
  ConnectionRequestRecord,
  DirectMessageRecord,
  IndividualProfile,
  NetworkAuditLogRecord,
  NetworkBlockRecord,
  NetworkCallerContext,
  NetworkConversationRecord,
  NetworkMatchCandidate,
  NetworkMetrics,
  NetworkNotificationHint,
  NetworkReferenceData,
  NetworkReportRecord,
  NetworkVerificationRecord,
  NetworkingEventRecord,
  OrganisationProfile,
  RelationshipNoteRecord,
  TradeListingRecord,
} from '../contracts/types.js';
import {
  NetworkError,
  assertValidId,
  assertVerifiedEmail,
  blockDocId,
  connectionRequestDocId,
  conversationDocId,
  sanitizePlainText,
  sortedPair,
} from '../security/networkSecurity.js';
import {
  getSharedTaxonomyRegistry,
  validateBlockInput,
  validateBusinessProfileInput,
  validateCollaborationInput,
  validateEnquiryCreateInput,
  validateEnquiryStatusInput,
  validateIndividualProfileInput,
  validateMessageInput,
  validateMessageReadInput,
  validateNoteInput,
  validateReportInput,
  validateTradeListingInput,
  validateVerificationInput,
} from '../security/networkValidation.js';
import { filterEventsByScope, getTodayUtcDate } from '../store/networkCatalog.js';
import { networkRepository, type NetworkStore } from '../store/networkRepository.js';

export type NetworkNotificationSink = (hint: NetworkNotificationHint) => void | Promise<void>;

export interface NetworkServiceOptions {
  readonly store?: NetworkStore;
  readonly onNotification?: NetworkNotificationSink;
  readonly clock?: () => Date;
}

const MAX_HISTORY_ENTRIES = 30;

function appendHistory(
  existing: readonly ConnectionHistoryEntry[],
  entry: ConnectionHistoryEntry,
): ConnectionHistoryEntry[] {
  const next = [...existing, entry];
  return next.length > MAX_HISTORY_ENTRIES ? next.slice(next.length - MAX_HISTORY_ENTRIES) : next;
}

export class NetworkService {
  private readonly store: NetworkStore;
  private readonly onNotification?: NetworkNotificationSink;
  private readonly clock: () => Date;

  constructor(options?: NetworkServiceOptions) {
    this.store = options?.store ?? networkRepository;
    this.onNotification = options?.onNotification;
    this.clock = options?.clock ?? (() => new Date());
  }

  private nowIso(): string {
    return this.clock().toISOString();
  }

  private async emitNotification(hint: NetworkNotificationHint): Promise<void> {
    if (!this.onNotification) return;
    try {
      await this.onNotification(hint);
    } catch {
      // Notification hooks must not break committed business state
    }
  }

  private async safeAudit(
    caller: NetworkCallerContext,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
  ): Promise<void> {
    try {
      await this.store.appendAuditLog(
        {
          actorUid: caller.uid,
          action,
          entityType,
          entityId,
          summary: sanitizePlainText(summary, 300),
        },
        caller.idToken,
      );
    } catch {
      // Do not fail user operation if secondary audit append is rate-limited/unavailable
    }
  }

  // --- Public Catalogs & Cross-Phase Reference Data (Phases 01, 05, 08) ---

  listOrganisations(filters?: {
    readonly type?: string;
    readonly countryCode?: string;
    readonly q?: string;
  }): readonly OrganisationProfile[] {
    let rows = this.store.listOrganisations();
    if (filters?.type && filters.type !== 'ALL') {
      const targetType = filters.type.toUpperCase();
      rows = rows.filter((o) => o.organisationType === targetType);
    }
    if (filters?.countryCode && filters.countryCode !== 'ALL') {
      const cc = filters.countryCode.toUpperCase();
      rows = rows.filter((o) => o.countryCode === cc);
    }
    if (filters?.q) {
      const q = sanitizePlainText(filters.q, 120).toLowerCase();
      if (q) {
        rows = rows.filter(
          (o) =>
            o.organisationName.toLowerCase().includes(q) ||
            o.description.toLowerCase().includes(q) ||
            o.industryFocus.some((f) => f.toLowerCase().includes(q)),
        );
      }
    }
    return rows;
  }

  listEvents(scope: 'upcoming' | 'historical' | 'all' = 'upcoming'): readonly NetworkingEventRecord[] {
    const asOfDate = getTodayUtcDate(this.clock());
    return filterEventsByScope(this.store.listEvents(), scope, asOfDate);
  }

  getReferenceData(): NetworkReferenceData {
    const countries = ALL_ISO_COUNTRIES.slice()
      .sort((a, b) => a.commonName.localeCompare(b.commonName))
      .map((c) => ({ alpha2: c.alpha2, name: c.commonName }));

    const taxonomySectors = getSharedTaxonomyRegistry()
      .listAll({ level: 1 })
      .map((node) => ({
        id: node.id,
        code: node.code,
        canonicalName: node.canonicalName,
      }));

    // Read-only Phase 08 capital references (links only — no capital writes or Phase 10 mentorship)
    let capitalReferences: CapitalReferenceLink[] = [];
    try {
      capitalReferences = capitalRepository
        .listOpportunities()
        .filter((opp) => opp.status === 'ACTIVE')
        .slice(0, 6)
        .map((opp) => ({
          opportunityId: opp.opportunityId,
          programmeName: opp.programmeName,
          fundingOrganisation: opp.fundingOrganisation,
          countryCode: opp.countryCode,
          status: opp.status,
          officialInformationUrl: opp.officialInformationUrl,
          routePath: '/app/capital',
        }));
    } catch {
      capitalReferences = [];
    }

    return {
      countries,
      taxonomySectors,
      capitalReferences,
      asOfDate: getTodayUtcDate(this.clock()),
    };
  }

  // --- Individual Profiles ---

  async getMyProfile(caller: NetworkCallerContext): Promise<IndividualProfile | null> {
    assertVerifiedEmail(caller);
    return this.store.getIndividualProfile(caller.uid, caller.idToken);
  }

  async upsertIndividualProfile(caller: NetworkCallerContext, rawBody: unknown): Promise<IndividualProfile> {
    assertVerifiedEmail(caller);
    const input = validateIndividualProfileInput(rawBody);
    const existing = await this.store.getIndividualProfile(caller.uid, caller.idToken);
    const now = this.nowIso();

    const record: IndividualProfile = {
      profileId: caller.uid,
      userId: caller.uid,
      fullName: input.fullName,
      professionalDesignation: input.professionalDesignation,
      professionalSummary: input.professionalSummary,
      countryCode: input.countryCode,
      jurisdiction: input.jurisdiction,
      cityOrRegion: input.cityOrRegion,
      languages: input.languages,
      skills: input.skills,
      industryExpertise: input.industryExpertise,
      networkingObjectives: input.networkingObjectives,
      visibility: input.visibility,
      // Users can never self-assign VERIFIED status; preserve existing if already set
      verificationStatus: existing ? existing.verificationStatus : 'SELF_DECLARED',
      allowDirectMessages: input.allowDirectMessages,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    const saved = await this.store.saveIndividualProfile(record, !existing, caller.idToken);
    await this.safeAudit(
      caller,
      existing ? 'PROFILE_UPDATED' : 'PROFILE_CREATED',
      'INDIVIDUAL_PROFILE',
      caller.uid,
      `${existing ? 'Updated' : 'Created'} individual networking profile.`,
    );
    return saved;
  }

  // --- Business Profiles CRUD ---

  async listMyBusinessProfiles(caller: NetworkCallerContext): Promise<BusinessNetworkProfile[]> {
    assertVerifiedEmail(caller);
    return this.store.listMyBusinessProfiles(caller.uid, caller.idToken);
  }

  async createBusinessProfile(caller: NetworkCallerContext, rawBody: unknown): Promise<BusinessNetworkProfile> {
    assertVerifiedEmail(caller);
    const input = validateBusinessProfileInput(rawBody);
    const businessId = `biz_${randomUUID().replace(/-/g, '').slice(0, 18)}`;
    const now = this.nowIso();

    const record: BusinessNetworkProfile = {
      businessId,
      ownerUserId: caller.uid,
      ...input,
      verificationStatus: 'SELF_DECLARED',
      createdAt: now,
      updatedAt: now,
    };

    const saved = await this.store.saveBusinessProfile(record, true, caller.idToken);
    await this.safeAudit(
      caller,
      'BUSINESS_PROFILE_CREATED',
      'BUSINESS_PROFILE',
      businessId,
      `Created business profile: ${saved.businessName}.`,
    );
    return saved;
  }

  async updateBusinessProfile(
    caller: NetworkCallerContext,
    rawBusinessId: string,
    rawBody: unknown,
  ): Promise<BusinessNetworkProfile> {
    assertVerifiedEmail(caller);
    const businessId = assertValidId(rawBusinessId, 'businessId');
    const existing = await this.store.getBusinessProfile(businessId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Business profile not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the owner can update this business profile.' }, 403);
    }
    const input = validateBusinessProfileInput(rawBody);
    const updated: BusinessNetworkProfile = {
      ...existing,
      ...input,
      businessId: existing.businessId,
      ownerUserId: existing.ownerUserId,
      verificationStatus: existing.verificationStatus,
      createdAt: existing.createdAt,
      updatedAt: this.nowIso(),
    };
    const saved = await this.store.saveBusinessProfile(updated, false, caller.idToken);
    await this.safeAudit(
      caller,
      'BUSINESS_PROFILE_UPDATED',
      'BUSINESS_PROFILE',
      businessId,
      `Updated business profile: ${saved.businessName}.`,
    );
    return saved;
  }

  async deleteBusinessProfile(caller: NetworkCallerContext, rawBusinessId: string): Promise<void> {
    assertVerifiedEmail(caller);
    const businessId = assertValidId(rawBusinessId, 'businessId');
    const existing = await this.store.getBusinessProfile(businessId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Business profile not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the owner can delete this business profile.' }, 403);
    }
    await this.store.deleteBusinessProfile(businessId, caller.idToken);
    await this.safeAudit(
      caller,
      'BUSINESS_PROFILE_DELETED',
      'BUSINESS_PROFILE',
      businessId,
      'Deleted business profile.',
    );
  }

  // --- Discovery ---

  async discover(
    caller: NetworkCallerContext | null,
    filters?: {
      readonly q?: string;
      readonly countryCode?: string;
      readonly industry?: string;
      readonly type?: 'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'ORGANISATION';
    },
  ): Promise<{
    readonly individuals: readonly IndividualProfile[];
    readonly businesses: readonly BusinessNetworkProfile[];
    readonly organisations: readonly OrganisationProfile[];
  }> {
    const idToken = caller?.idToken;
    const typeFilter = filters?.type ?? 'ALL';
    const q = sanitizePlainText(filters?.q ?? '', 120).toLowerCase();
    const cc = filters?.countryCode && filters.countryCode !== 'ALL' ? filters.countryCode.toUpperCase() : null;
    const industry = sanitizePlainText(filters?.industry ?? '', 120).toLowerCase();

    const [rawIndividuals, rawBusinesses, blocks] = await Promise.all([
      typeFilter === 'ALL' || typeFilter === 'INDIVIDUAL'
        ? this.store.listPublicIndividualProfiles(idToken)
        : Promise.resolve([]),
      typeFilter === 'ALL' || typeFilter === 'BUSINESS'
        ? this.store.listPublicBusinessProfiles(idToken)
        : Promise.resolve([]),
      caller && caller.emailVerified
        ? this.store.listUserBlocks(caller.uid, caller.idToken)
        : Promise.resolve([]),
    ]);

    const blockedSet = new Set(blocks.map((b) => b.blockedUid));

    const individuals = rawIndividuals.filter((p) => {
      if (caller && p.userId === caller.uid) return false;
      if (blockedSet.has(p.userId)) return false;
      if (cc && p.countryCode !== cc) return false;
      if (industry && !p.industryExpertise.some((i) => i.toLowerCase().includes(industry))) return false;
      if (q) {
        const hay = [
          p.fullName,
          p.professionalDesignation,
          p.professionalSummary,
          p.cityOrRegion,
          p.jurisdiction,
          ...p.skills,
          ...p.industryExpertise,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const businesses = rawBusinesses.filter((b) => {
      if (blockedSet.has(b.ownerUserId)) return false;
      if (cc && b.countryCode !== cc) return false;
      if (industry && !b.industry.toLowerCase().includes(industry)) return false;
      if (q) {
        const hay = [
          b.businessName,
          b.description,
          b.industry,
          b.jurisdiction,
          ...b.businessActivities,
          ...b.partnershipInterests,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const organisations =
      typeFilter === 'ALL' || typeFilter === 'ORGANISATION'
        ? this.listOrganisations({
            ...(cc ? { countryCode: cc } : {}),
            ...(q ? { q } : {}),
          }).filter(
            (o) => !industry || o.industryFocus.some((f) => f.toLowerCase().includes(industry)),
          )
        : [];

    return { individuals, businesses, organisations };
  }

  // --- Honest Explainable Matching (Verified Bonus ONLY When Verified) ---

  async matchConnections(caller: NetworkCallerContext): Promise<readonly NetworkMatchCandidate[]> {
    assertVerifiedEmail(caller);
    const [me, allProfiles, blocks, requests] = await Promise.all([
      this.store.getIndividualProfile(caller.uid, caller.idToken),
      this.store.listPublicIndividualProfiles(caller.idToken),
      this.store.listUserBlocks(caller.uid, caller.idToken),
      this.store.listUserConnectionRequests(caller.uid, caller.idToken),
    ]);

    if (!me) return [];

    const blockedSet = new Set(blocks.map((b) => b.blockedUid));
    const connectedSet = new Set(
      requests
        .filter((r) => r.status === 'ACCEPTED' || r.status === 'BLOCKED')
        .map((r) => (r.senderUserId === caller.uid ? r.recipientUserId : r.senderUserId)),
    );

    const myIndustries = new Set(me.industryExpertise.map((i) => i.toLowerCase()));
    const myObjectives = new Set(me.networkingObjectives.map((o) => o.toLowerCase()));
    const mySkills = new Set(me.skills.map((s) => s.toLowerCase()));

    const candidates: NetworkMatchCandidate[] = [];
    for (const candidate of allProfiles) {
      if (candidate.userId === caller.uid) continue;
      if (blockedSet.has(candidate.userId) || connectedSet.has(candidate.userId)) continue;

      let score = 0;
      const reasons: string[] = [];

      const sharedIndustries = candidate.industryExpertise.filter((i) => myIndustries.has(i.toLowerCase()));
      if (sharedIndustries.length > 0) {
        score += Math.min(35, sharedIndustries.length * 15);
        reasons.push(`Shared industry focus: ${sharedIndustries.slice(0, 2).join(', ')}`);
      }

      const sharedObjectives = candidate.networkingObjectives.filter((o) => myObjectives.has(o.toLowerCase()));
      if (sharedObjectives.length > 0) {
        score += Math.min(25, sharedObjectives.length * 12);
        reasons.push(`Aligned objectives: ${sharedObjectives.slice(0, 2).join(', ')}`);
      }

      const complementarySkills = candidate.skills.filter((s) => !mySkills.has(s.toLowerCase()));
      if (complementarySkills.length > 0 && mySkills.size > 0) {
        score += 10;
        reasons.push(`Complementary capabilities: ${complementarySkills.slice(0, 2).join(', ')}`);
      }

      if (candidate.countryCode === me.countryCode) {
        score += 15;
        reasons.push(`Same country (${candidate.countryCode})`);
      }

      // Honest verification bonus strictly when verified by administrator
      if (candidate.verificationStatus === 'VERIFIED') {
        score += 10;
        reasons.push('Verified profile');
      }

      if (score > 0) {
        candidates.push({
          userId: candidate.userId,
          fullName: candidate.fullName,
          professionalDesignation: candidate.professionalDesignation,
          countryCode: candidate.countryCode,
          jurisdiction: candidate.jurisdiction,
          industryExpertise: candidate.industryExpertise,
          verificationStatus: candidate.verificationStatus,
          score: Math.min(100, score),
          reasons,
        });
      }
    }

    return candidates.sort((a, b) => b.score - a.score).slice(0, 25);
  }

  // --- Full Connection Lifecycle ---

  async listConnections(caller: NetworkCallerContext): Promise<{
    readonly all: readonly ConnectionRequestRecord[];
    readonly active: readonly ConnectionRequestRecord[];
    readonly incomingPending: readonly ConnectionRequestRecord[];
    readonly outgoingPending: readonly ConnectionRequestRecord[];
    readonly history: readonly ConnectionRequestRecord[];
    readonly blocked: readonly NetworkBlockRecord[];
  }> {
    assertVerifiedEmail(caller);
    const [all, blocked] = await Promise.all([
      this.store.listUserConnectionRequests(caller.uid, caller.idToken),
      this.store.listUserBlocks(caller.uid, caller.idToken),
    ]);
    return {
      all,
      active: all.filter((r) => r.status === 'ACCEPTED'),
      incomingPending: all.filter(
        (r) => (r.status === 'REQUESTED' || r.status === 'PENDING') && r.recipientUserId === caller.uid,
      ),
      outgoingPending: all.filter(
        (r) => (r.status === 'REQUESTED' || r.status === 'PENDING') && r.senderUserId === caller.uid,
      ),
      history: all.filter((r) => r.status === 'DECLINED' || r.status === 'WITHDRAWN' || r.status === 'REMOVED'),
      blocked,
    };
  }

  async requestConnection(
    caller: NetworkCallerContext,
    rawRecipientUserId: string,
    rawPersonalMessage: unknown,
  ): Promise<ConnectionRequestRecord> {
    assertVerifiedEmail(caller);
    const recipientUserId = assertValidId(rawRecipientUserId, 'recipientUserId');
    if (recipientUserId === caller.uid) {
      throw new NetworkError({ code: 'INVALID_PARAMETER', message: 'Cannot connect with yourself.' }, 400);
    }
    const personalMessage = sanitizePlainText(rawPersonalMessage ?? '', 500);
    const blocked = await this.store.isBlockedEitherWay(caller.uid, recipientUserId, caller.idToken);
    if (blocked) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Connection requests are blocked between these users.' },
        403,
      );
    }

    const requestId = connectionRequestDocId(caller.uid, recipientUserId);
    const existing = await this.store.getConnectionRequestById(requestId, caller.idToken);
    const now = this.nowIso();

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new NetworkError({ code: 'CONFLICT', message: 'You are already connected with this user.' }, 409);
      }
      if (existing.status === 'REQUESTED' || existing.status === 'PENDING') {
        throw new NetworkError({ code: 'CONFLICT', message: 'A connection request is already pending.' }, 409);
      }
      if (existing.status === 'BLOCKED') {
        throw new NetworkError({ code: 'FORBIDDEN', message: 'Connection is blocked.' }, 403);
      }
    }

    const record: ConnectionRequestRecord = {
      requestId,
      participantUids: sortedPair(caller.uid, recipientUserId),
      senderUserId: caller.uid,
      recipientUserId,
      status: 'REQUESTED',
      personalMessage,
      history: appendHistory(existing?.history ?? [], {
        status: 'REQUESTED',
        actorUid: caller.uid,
        at: now,
        ...(personalMessage ? { note: personalMessage.slice(0, 120) } : {}),
      }),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    const saved = await this.store.saveConnectionRequest(record, !existing, caller.idToken);
    await this.safeAudit(
      caller,
      'CONNECTION_REQUESTED',
      'CONNECTION',
      requestId,
      `Sent connection request to ${recipientUserId}.`,
    );
    await this.emitNotification({
      type: 'CONNECTION_REQUESTED',
      recipientUid: recipientUserId,
      actorUid: caller.uid,
      entityId: requestId,
      title: 'New connection request',
      summary: 'A founder sent you a networking connection request.',
      routePath: '/app/network?tab=connections',
      createdAt: saved.updatedAt,
    });
    return saved;
  }

  async acceptConnection(caller: NetworkCallerContext, rawRequestId: string): Promise<ConnectionRequestRecord> {
    assertVerifiedEmail(caller);
    const requestId = assertValidId(rawRequestId, 'requestId');
    const existing = await this.store.getConnectionRequestById(requestId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Connection request not found.' }, 404);
    }
    if (existing.recipientUserId !== caller.uid) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Only the recipient can accept this connection request.' },
        403,
      );
    }
    if (existing.status !== 'REQUESTED' && existing.status !== 'PENDING') {
      throw new NetworkError(
        { code: 'CONFLICT', message: `Cannot accept request in status ${existing.status}.` },
        409,
      );
    }
    const blocked = await this.store.isBlockedEitherWay(
      existing.senderUserId,
      existing.recipientUserId,
      caller.idToken,
    );
    if (blocked) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Connection is blocked.' }, 403);
    }

    const updated: ConnectionRequestRecord = {
      ...existing,
      status: 'ACCEPTED',
      history: appendHistory(existing.history, {
        status: 'ACCEPTED',
        actorUid: caller.uid,
        at: this.nowIso(),
      }),
      updatedAt: this.nowIso(),
    };
    const saved = await this.store.saveConnectionRequest(updated, false, caller.idToken);
    await this.safeAudit(caller, 'CONNECTION_ACCEPTED', 'CONNECTION', requestId, 'Accepted connection request.');
    await this.emitNotification({
      type: 'CONNECTION_ACCEPTED',
      recipientUid: existing.senderUserId,
      actorUid: caller.uid,
      entityId: requestId,
      title: 'Connection accepted',
      summary: 'Your connection request was accepted.',
      routePath: '/app/network?tab=connections',
      createdAt: saved.updatedAt,
    });
    return saved;
  }

  async declineConnection(caller: NetworkCallerContext, rawRequestId: string): Promise<ConnectionRequestRecord> {
    assertVerifiedEmail(caller);
    const requestId = assertValidId(rawRequestId, 'requestId');
    const existing = await this.store.getConnectionRequestById(requestId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Connection request not found.' }, 404);
    }
    if (existing.recipientUserId !== caller.uid) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Only the recipient can decline this connection request.' },
        403,
      );
    }
    if (existing.status !== 'REQUESTED' && existing.status !== 'PENDING') {
      throw new NetworkError(
        { code: 'CONFLICT', message: `Cannot decline request in status ${existing.status}.` },
        409,
      );
    }

    const updated: ConnectionRequestRecord = {
      ...existing,
      status: 'DECLINED',
      history: appendHistory(existing.history, {
        status: 'DECLINED',
        actorUid: caller.uid,
        at: this.nowIso(),
      }),
      updatedAt: this.nowIso(),
    };
    const saved = await this.store.saveConnectionRequest(updated, false, caller.idToken);
    await this.safeAudit(caller, 'CONNECTION_DECLINED', 'CONNECTION', requestId, 'Declined connection request.');
    await this.emitNotification({
      type: 'CONNECTION_DECLINED',
      recipientUid: existing.senderUserId,
      actorUid: caller.uid,
      entityId: requestId,
      title: 'Connection declined',
      summary: 'A connection request was declined.',
      routePath: '/app/network?tab=connections',
      createdAt: saved.updatedAt,
    });
    return saved;
  }

  async withdrawConnection(caller: NetworkCallerContext, rawRequestId: string): Promise<ConnectionRequestRecord> {
    assertVerifiedEmail(caller);
    const requestId = assertValidId(rawRequestId, 'requestId');
    const existing = await this.store.getConnectionRequestById(requestId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Connection request not found.' }, 404);
    }
    if (existing.senderUserId !== caller.uid) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Only the sender can withdraw this connection request.' },
        403,
      );
    }
    if (existing.status !== 'REQUESTED' && existing.status !== 'PENDING') {
      throw new NetworkError(
        { code: 'CONFLICT', message: `Cannot withdraw request in status ${existing.status}.` },
        409,
      );
    }

    const updated: ConnectionRequestRecord = {
      ...existing,
      status: 'WITHDRAWN',
      history: appendHistory(existing.history, {
        status: 'WITHDRAWN',
        actorUid: caller.uid,
        at: this.nowIso(),
      }),
      updatedAt: this.nowIso(),
    };
    const saved = await this.store.saveConnectionRequest(updated, false, caller.idToken);
    await this.safeAudit(caller, 'CONNECTION_WITHDRAWN', 'CONNECTION', requestId, 'Withdrew connection request.');
    return saved;
  }

  async removeConnection(caller: NetworkCallerContext, rawRequestId: string): Promise<ConnectionRequestRecord> {
    assertVerifiedEmail(caller);
    const requestId = assertValidId(rawRequestId, 'requestId');
    const existing = await this.store.getConnectionRequestById(requestId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Connection not found.' }, 404);
    }
    if (!existing.participantUids.includes(caller.uid)) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only connection participants can remove it.' }, 403);
    }
    if (existing.status !== 'ACCEPTED') {
      throw new NetworkError(
        { code: 'CONFLICT', message: `Only accepted connections can be removed (current: ${existing.status}).` },
        409,
      );
    }

    const updated: ConnectionRequestRecord = {
      ...existing,
      status: 'REMOVED',
      history: appendHistory(existing.history, {
        status: 'REMOVED',
        actorUid: caller.uid,
        at: this.nowIso(),
      }),
      updatedAt: this.nowIso(),
    };
    const saved = await this.store.saveConnectionRequest(updated, false, caller.idToken);
    await this.safeAudit(caller, 'CONNECTION_REMOVED', 'CONNECTION', requestId, 'Removed accepted connection.');
    return saved;
  }

  async blockUser(caller: NetworkCallerContext, rawBody: unknown): Promise<NetworkBlockRecord> {
    assertVerifiedEmail(caller);
    const { blockedUid, reason } = validateBlockInput(rawBody);
    if (blockedUid === caller.uid) {
      throw new NetworkError({ code: 'INVALID_PARAMETER', message: 'Cannot block yourself.' }, 400);
    }
    const existingBlock = await this.store.getBlock(caller.uid, blockedUid, caller.idToken);
    if (existingBlock) {
      throw new NetworkError({ code: 'CONFLICT', message: 'User is already blocked.' }, 409);
    }

    const now = this.nowIso();
    const block: NetworkBlockRecord = {
      blockId: blockDocId(caller.uid, blockedUid),
      blockerUid: caller.uid,
      blockedUid,
      reason,
      createdAt: now,
    };

    const requestId = connectionRequestDocId(caller.uid, blockedUid);
    const existingConn = await this.store.getConnectionRequestById(requestId, caller.idToken);
    const updatedConn: ConnectionRequestRecord = {
      requestId,
      participantUids: sortedPair(caller.uid, blockedUid),
      senderUserId: existingConn?.senderUserId ?? caller.uid,
      recipientUserId: existingConn?.recipientUserId ?? blockedUid,
      blockedByUserId: caller.uid,
      status: 'BLOCKED',
      personalMessage: existingConn?.personalMessage ?? '',
      history: appendHistory(existingConn?.history ?? [], {
        status: 'BLOCKED',
        actorUid: caller.uid,
        at: now,
        ...(reason ? { note: reason.slice(0, 120) } : {}),
      }),
      createdAt: existingConn?.createdAt ?? now,
      updatedAt: now,
    };

    await this.store.createBlockWithConnectionUpdate(block, updatedConn, !existingConn, caller.idToken);
    await this.safeAudit(caller, 'USER_BLOCKED', 'BLOCK', block.blockId, `Blocked user ${blockedUid}.`);
    return block;
  }

  async unblockUser(caller: NetworkCallerContext, rawBlockedUid: string): Promise<void> {
    assertVerifiedEmail(caller);
    const blockedUid = assertValidId(rawBlockedUid, 'blockedUid');
    const existingBlock = await this.store.getBlock(caller.uid, blockedUid, caller.idToken);
    if (!existingBlock) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Block record not found.' }, 404);
    }
    if (existingBlock.blockerUid !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the blocker can remove a block.' }, 403);
    }

    const requestId = connectionRequestDocId(caller.uid, blockedUid);
    const existingConn = await this.store.getConnectionRequestById(requestId, caller.idToken);
    const connectionUpdate: ConnectionRequestRecord | null =
      existingConn && existingConn.status === 'BLOCKED' && existingConn.blockedByUserId === caller.uid
        ? {
            ...existingConn,
            // Preserve valid blockedByUserId field so firestore.rules validation succeeds
            status: 'REMOVED',
            history: appendHistory(existingConn.history, {
              status: 'REMOVED',
              actorUid: caller.uid,
              at: this.nowIso(),
              note: 'Unblocked',
            }),
            updatedAt: this.nowIso(),
          }
        : null;

    await this.store.deleteBlock(caller.uid, blockedUid, connectionUpdate, caller.idToken);
    await this.safeAudit(caller, 'USER_UNBLOCKED', 'BLOCK', existingBlock.blockId, `Unblocked user ${blockedUid}.`);
  }

  // --- Secure Direct Messaging (Connected + Unblocked + Recipient Prefs + Read Receipts) ---

  async listConversations(caller: NetworkCallerContext): Promise<readonly NetworkConversationRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listUserConversations(caller.uid, caller.idToken);
  }

  async listConversationMessages(
    caller: NetworkCallerContext,
    rawConversationId: string,
  ): Promise<readonly DirectMessageRecord[]> {
    assertVerifiedEmail(caller);
    const conversationId = assertValidId(rawConversationId, 'conversationId');
    const conv = await this.store.getConversationById(conversationId, caller.idToken);
    if (!conv) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Conversation not found.' }, 404);
    }
    if (!conv.participantUids.includes(caller.uid)) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'You are not a participant in this conversation.' },
        403,
      );
    }
    return this.store.listConversationMessages(conversationId, caller.idToken);
  }

  async sendMessage(
    caller: NetworkCallerContext,
    rawBody: unknown,
  ): Promise<{ readonly conversation: NetworkConversationRecord; readonly message: DirectMessageRecord }> {
    assertVerifiedEmail(caller);
    const { recipientUserId, messageText } = validateMessageInput(rawBody);
    if (recipientUserId === caller.uid) {
      throw new NetworkError({ code: 'INVALID_PARAMETER', message: 'Cannot send a direct message to yourself.' }, 400);
    }

    const [blocked, conn, recipientProfile, existingConv] = await Promise.all([
      this.store.isBlockedEitherWay(caller.uid, recipientUserId, caller.idToken),
      this.store.getConnectionRequest(caller.uid, recipientUserId, caller.idToken),
      this.store.getIndividualProfile(recipientUserId, caller.idToken),
      this.store.getConversation(caller.uid, recipientUserId, caller.idToken),
    ]);

    if (blocked) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Direct messaging is blocked between these users.' },
        403,
      );
    }
    if (!conn || conn.status !== 'ACCEPTED') {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Direct messages can only be sent to accepted connections.' },
        403,
      );
    }
    if (recipientProfile && recipientProfile.allowDirectMessages === false) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'This user has disabled direct messages.' },
        403,
      );
    }

    const now = this.nowIso();
    const convId = conversationDocId(caller.uid, recipientUserId);
    const conversation: NetworkConversationRecord = existingConv ?? {
      conversationId: convId,
      participantUids: sortedPair(caller.uid, recipientUserId),
      connectionRequestId: conn.requestId,
      createdAt: now,
      updatedAt: now,
    };
    const message: DirectMessageRecord = {
      messageId: `msg_${randomUUID().replace(/-/g, '').slice(0, 20)}`,
      conversationId: convId,
      senderUserId: caller.uid,
      recipientUserId,
      messageText,
      sentAt: now,
      read: false,
    };

    const result = await this.store.sendMessageAtomic(conversation, !existingConv, message, caller.idToken);
    await this.emitNotification({
      type: 'MESSAGE_RECEIVED',
      recipientUid: recipientUserId,
      actorUid: caller.uid,
      entityId: message.messageId,
      title: 'New direct message',
      summary: 'You received a new direct message from a connection.',
      routePath: '/app/network?tab=messages',
      createdAt: result.message.sentAt,
    });
    return result;
  }

  async markMessageRead(caller: NetworkCallerContext, rawBody: unknown): Promise<{ readonly readAt: string }> {
    assertVerifiedEmail(caller);
    const { conversationId, messageId } = validateMessageReadInput(rawBody);
    const msg = await this.store.getMessage(conversationId, messageId, caller.idToken);
    if (!msg) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Message not found.' }, 404);
    }
    if (msg.recipientUserId !== caller.uid) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Only the recipient can mark a message as read.' },
        403,
      );
    }
    if (msg.read) {
      return { readAt: msg.readAt ?? this.nowIso() };
    }
    const readAt = await this.store.markMessageRead(conversationId, messageId, caller.idToken);
    return { readAt };
  }

  // --- Relationship Notes (Owner-Private) ---

  async listRelationshipNotes(caller: NetworkCallerContext): Promise<readonly RelationshipNoteRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listRelationshipNotes(caller.uid, caller.idToken);
  }

  async createRelationshipNote(caller: NetworkCallerContext, rawBody: unknown): Promise<RelationshipNoteRecord> {
    assertVerifiedEmail(caller);
    const input = validateNoteInput(rawBody, false);
    const now = this.nowIso();
    const record: RelationshipNoteRecord = {
      noteId: `note_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      ownerUserId: caller.uid,
      targetUserId: input.targetUserId!,
      groupCategory: input.groupCategory,
      privateNotes: input.privateNotes,
      ...(input.followUpDate ? { followUpDate: input.followUpDate } : {}),
      createdAt: now,
      updatedAt: now,
    };
    return this.store.saveRelationshipNote(record, true, caller.idToken);
  }

  async updateRelationshipNote(
    caller: NetworkCallerContext,
    rawNoteId: string,
    rawBody: unknown,
  ): Promise<RelationshipNoteRecord> {
    assertVerifiedEmail(caller);
    const noteId = assertValidId(rawNoteId, 'noteId');
    const existing = await this.store.getRelationshipNote(noteId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Relationship note not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the note owner can update this note.' }, 403);
    }
    const input = validateNoteInput(rawBody, true);
    const updated: RelationshipNoteRecord = {
      ...existing,
      groupCategory: input.groupCategory,
      privateNotes: input.privateNotes,
      ...(input.followUpDate ? { followUpDate: input.followUpDate } : {}),
      updatedAt: this.nowIso(),
    };
    return this.store.saveRelationshipNote(updated, false, caller.idToken);
  }

  async deleteRelationshipNote(caller: NetworkCallerContext, rawNoteId: string): Promise<void> {
    assertVerifiedEmail(caller);
    const noteId = assertValidId(rawNoteId, 'noteId');
    const existing = await this.store.getRelationshipNote(noteId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Relationship note not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the note owner can delete this note.' }, 403);
    }
    await this.store.deleteRelationshipNote(noteId, caller.idToken);
  }

  // --- Business Enquiries (Reusing existing `/networkEnquiries` collection) ---

  async listEnquiries(caller: NetworkCallerContext): Promise<readonly BusinessEnquiryRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listUserEnquiries(caller.uid, caller.idToken);
  }

  async createEnquiry(caller: NetworkCallerContext, rawBody: unknown): Promise<BusinessEnquiryRecord> {
    assertVerifiedEmail(caller);
    const input = validateEnquiryCreateInput(rawBody);
    if (input.recipientUid === caller.uid) {
      throw new NetworkError({ code: 'INVALID_PARAMETER', message: 'Cannot send an enquiry to yourself.' }, 400);
    }
    const blocked = await this.store.isBlockedEitherWay(caller.uid, input.recipientUid, caller.idToken);
    if (blocked) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Enquiries are blocked between these users.' }, 403);
    }
    const now = this.nowIso();
    const enquiry: BusinessEnquiryRecord = {
      enquiryId: `enq_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      senderUid: caller.uid,
      senderName: input.senderName,
      recipientUid: input.recipientUid,
      recipientName: input.recipientName,
      subject: input.subject,
      message: input.message,
      ...(input.listingId ? { listingId: input.listingId } : {}),
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.createEnquiry(enquiry, caller.idToken);
    await this.emitNotification({
      type: 'ENQUIRY_RECEIVED',
      recipientUid: input.recipientUid,
      actorUid: caller.uid,
      entityId: saved.enquiryId,
      title: 'New business enquiry',
      summary: sanitizePlainText(input.subject, 120),
      routePath: '/app/network?tab=trade',
      createdAt: saved.createdAt,
    });
    return saved;
  }

  async updateEnquiryStatus(
    caller: NetworkCallerContext,
    rawEnquiryId: string,
    rawBody: unknown,
  ): Promise<BusinessEnquiryRecord> {
    assertVerifiedEmail(caller);
    const enquiryId = assertValidId(rawEnquiryId, 'enquiryId');
    const nextStatus = validateEnquiryStatusInput(rawBody);
    const existing = await this.store.getEnquiry(enquiryId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Enquiry not found.' }, 404);
    }
    const isSender = existing.senderUid === caller.uid;
    const isRecipient = existing.recipientUid === caller.uid;
    if (!isSender && !isRecipient) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only enquiry participants can update status.' }, 403);
    }
    if ((nextStatus === 'ACCEPTED' || nextStatus === 'DECLINED') && (!isRecipient || existing.status !== 'OPEN')) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Only the recipient can accept or decline an open enquiry.' },
        403,
      );
    }
    const updatedAt = await this.store.updateEnquiryStatus(enquiryId, nextStatus, caller.idToken);
    return { ...existing, status: nextStatus, updatedAt };
  }

  // --- Trade Listings CRUD ---

  async listTradeListings(
    caller: NetworkCallerContext | null,
    filters?: { readonly countryCode?: string; readonly listingType?: string; readonly q?: string },
  ): Promise<readonly TradeListingRecord[]> {
    let rows = await this.store.listTradeListings(caller?.idToken);
    if (filters?.countryCode && filters.countryCode !== 'ALL') {
      const cc = filters.countryCode.toUpperCase();
      rows = rows.filter((l) => l.countryCode === cc);
    }
    if (filters?.listingType && filters.listingType !== 'ALL') {
      const t = filters.listingType.toUpperCase();
      rows = rows.filter((l) => l.listingType === t);
    }
    if (filters?.q) {
      const q = sanitizePlainText(filters.q, 120).toLowerCase();
      if (q) {
        rows = rows.filter(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            l.description.toLowerCase().includes(q) ||
            l.industry.toLowerCase().includes(q),
        );
      }
    }
    return rows;
  }

  async createTradeListing(caller: NetworkCallerContext, rawBody: unknown): Promise<TradeListingRecord> {
    assertVerifiedEmail(caller);
    const input = validateTradeListingInput(rawBody, false);
    const now = this.nowIso();
    const listing: TradeListingRecord = {
      listingId: `trd_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      publisherUserId: caller.uid,
      listingType: input.listingType,
      title: input.title,
      description: input.description,
      industry: input.industry,
      ...(input.taxonomyNodeId ? { taxonomyNodeId: input.taxonomyNodeId } : {}),
      countryCode: input.countryCode,
      quantityDetails: input.quantityDetails,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.saveTradeListing(listing, true, caller.idToken);
    await this.safeAudit(caller, 'TRADE_LISTING_CREATED', 'TRADE_LISTING', saved.listingId, saved.title);
    return saved;
  }

  async updateTradeListing(
    caller: NetworkCallerContext,
    rawListingId: string,
    rawBody: unknown,
  ): Promise<TradeListingRecord> {
    assertVerifiedEmail(caller);
    const listingId = assertValidId(rawListingId, 'listingId');
    const existing = await this.store.getTradeListing(listingId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Trade listing not found.' }, 404);
    }
    if (existing.publisherUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the publisher can update this listing.' }, 403);
    }
    const input = validateTradeListingInput(rawBody, true);
    const updated: TradeListingRecord = {
      ...existing,
      listingType: input.listingType,
      title: input.title,
      description: input.description,
      industry: input.industry,
      ...(input.taxonomyNodeId ? { taxonomyNodeId: input.taxonomyNodeId } : {}),
      countryCode: input.countryCode,
      quantityDetails: input.quantityDetails,
      status: input.status ?? existing.status,
      updatedAt: this.nowIso(),
    };
    return this.store.saveTradeListing(updated, false, caller.idToken);
  }

  async deleteTradeListing(caller: NetworkCallerContext, rawListingId: string): Promise<void> {
    assertVerifiedEmail(caller);
    const listingId = assertValidId(rawListingId, 'listingId');
    const existing = await this.store.getTradeListing(listingId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Trade listing not found.' }, 404);
    }
    if (existing.publisherUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the publisher can delete this listing.' }, 403);
    }
    await this.store.deleteTradeListing(listingId, caller.idToken);
    await this.safeAudit(caller, 'TRADE_LISTING_DELETED', 'TRADE_LISTING', listingId, 'Deleted trade listing.');
  }

  // --- Collaborations CRUD ---

  async listCollaborations(
    caller: NetworkCallerContext | null,
    filters?: { readonly countryCode?: string; readonly category?: string },
  ): Promise<readonly CollaborationOpportunityRecord[]> {
    let rows = await this.store.listCollaborations(caller?.idToken);
    if (filters?.countryCode && filters.countryCode !== 'ALL') {
      const cc = filters.countryCode.toUpperCase();
      rows = rows.filter((c) => c.countryCode === cc);
    }
    if (filters?.category && filters.category !== 'ALL') {
      const cat = filters.category.toUpperCase();
      rows = rows.filter((c) => c.category === cat);
    }
    return rows;
  }

  async createCollaboration(
    caller: NetworkCallerContext,
    rawBody: unknown,
  ): Promise<CollaborationOpportunityRecord> {
    assertVerifiedEmail(caller);
    const input = validateCollaborationInput(rawBody, false);
    const now = this.nowIso();
    const record: CollaborationOpportunityRecord = {
      opportunityId: `col_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      ownerUserId: caller.uid,
      title: input.title,
      description: input.description,
      category: input.category,
      countryCode: input.countryCode,
      industry: input.industry,
      ...(input.taxonomyNodeId ? { taxonomyNodeId: input.taxonomyNodeId } : {}),
      requiredCapabilities: input.requiredCapabilities,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.saveCollaboration(record, true, caller.idToken);
    await this.safeAudit(caller, 'COLLABORATION_CREATED', 'COLLABORATION', saved.opportunityId, saved.title);
    return saved;
  }

  async updateCollaboration(
    caller: NetworkCallerContext,
    rawOpportunityId: string,
    rawBody: unknown,
  ): Promise<CollaborationOpportunityRecord> {
    assertVerifiedEmail(caller);
    const opportunityId = assertValidId(rawOpportunityId, 'opportunityId');
    const existing = await this.store.getCollaboration(opportunityId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Collaboration opportunity not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the owner can update this opportunity.' }, 403);
    }
    const input = validateCollaborationInput(rawBody, true);
    const updated: CollaborationOpportunityRecord = {
      ...existing,
      title: input.title,
      description: input.description,
      category: input.category,
      countryCode: input.countryCode,
      industry: input.industry,
      ...(input.taxonomyNodeId ? { taxonomyNodeId: input.taxonomyNodeId } : {}),
      requiredCapabilities: input.requiredCapabilities,
      status: input.status ?? existing.status,
      updatedAt: this.nowIso(),
    };
    return this.store.saveCollaboration(updated, false, caller.idToken);
  }

  async deleteCollaboration(caller: NetworkCallerContext, rawOpportunityId: string): Promise<void> {
    assertVerifiedEmail(caller);
    const opportunityId = assertValidId(rawOpportunityId, 'opportunityId');
    const existing = await this.store.getCollaboration(opportunityId, caller.idToken);
    if (!existing) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Collaboration opportunity not found.' }, 404);
    }
    if (existing.ownerUserId !== caller.uid) {
      throw new NetworkError({ code: 'FORBIDDEN', message: 'Only the owner can delete this opportunity.' }, 403);
    }
    await this.store.deleteCollaboration(opportunityId, caller.idToken);
    await this.safeAudit(caller, 'COLLABORATION_DELETED', 'COLLABORATION', opportunityId, 'Deleted collaboration.');
  }

  // --- Reports, Verifications, Audit Logs ---

  async submitReport(caller: NetworkCallerContext, rawBody: unknown): Promise<NetworkReportRecord> {
    assertVerifiedEmail(caller);
    const input = validateReportInput(rawBody);
    const now = this.nowIso();
    const record: NetworkReportRecord = {
      reportId: `rpt_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      reporterUid: caller.uid,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.createReport(record, caller.idToken);
    await this.safeAudit(
      caller,
      'REPORT_SUBMITTED',
      input.targetType,
      input.targetId,
      `Submitted moderation report (${input.reason}).`,
    );
    return saved;
  }

  async listMyReports(caller: NetworkCallerContext): Promise<readonly NetworkReportRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listMyReports(caller.uid, caller.idToken);
  }

  async submitVerification(caller: NetworkCallerContext, rawBody: unknown): Promise<NetworkVerificationRecord> {
    assertVerifiedEmail(caller);
    const input = validateVerificationInput(rawBody);
    const now = this.nowIso();
    const record: NetworkVerificationRecord = {
      recordId: `ver_${randomUUID().replace(/-/g, '').slice(0, 18)}`,
      applicantUid: caller.uid,
      entityType: input.entityType,
      entityId: input.entityId,
      evidenceSummary: input.evidenceSummary,
      ...(input.officialWebsiteUrl ? { officialWebsiteUrl: input.officialWebsiteUrl } : {}),
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await this.store.createVerification(record, caller.idToken);
    await this.safeAudit(
      caller,
      'VERIFICATION_SUBMITTED',
      input.entityType,
      input.entityId,
      'Submitted verification evidence for review.',
    );
    return saved;
  }

  async listMyVerifications(caller: NetworkCallerContext): Promise<readonly NetworkVerificationRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listMyVerifications(caller.uid, caller.idToken);
  }

  async listMyAuditLogs(caller: NetworkCallerContext): Promise<readonly NetworkAuditLogRecord[]> {
    assertVerifiedEmail(caller);
    return this.store.listMyAuditLogs(caller.uid, caller.idToken);
  }

  // --- Exact Real Metrics (Zero Fabricated Offsets) ---

  async getMetrics(caller: NetworkCallerContext | null): Promise<NetworkMetrics> {
    const partnerOrganisations = this.store.listOrganisations().length;
    const upcomingEvents = this.listEvents('upcoming').length;

    const [tradeListings, collaborations] = await Promise.all([
      this.store.listTradeListings(caller?.idToken),
      this.store.listCollaborations(caller?.idToken),
    ]);

    const activeTradeListings = tradeListings.filter((l) => l.status === 'ACTIVE').length;
    const activeCollaborations = collaborations.filter((c) => c.status === 'ACTIVE').length;

    if (!caller || !caller.emailVerified) {
      return {
        totalConnections: 0,
        pendingRequests: 0,
        sentRequests: 0,
        unreadMessages: 0,
        activeTradeListings,
        activeCollaborations,
        openEnquiries: 0,
        partnerOrganisations,
        upcomingEvents,
        blockedUsers: 0,
      };
    }

    const [requests, conversations, enquiries, blocks] = await Promise.all([
      this.store.listUserConnectionRequests(caller.uid, caller.idToken),
      this.store.listUserConversations(caller.uid, caller.idToken),
      this.store.listUserEnquiries(caller.uid, caller.idToken),
      this.store.listUserBlocks(caller.uid, caller.idToken),
    ]);

    let unreadMessages = 0;
    for (const conv of conversations.slice(0, 20)) {
      const msgs = await this.store.listConversationMessages(conv.conversationId, caller.idToken);
      unreadMessages += msgs.filter((m) => m.recipientUserId === caller.uid && !m.read).length;
    }

    return {
      totalConnections: requests.filter((r) => r.status === 'ACCEPTED').length,
      pendingRequests: requests.filter(
        (r) => (r.status === 'REQUESTED' || r.status === 'PENDING') && r.recipientUserId === caller.uid,
      ).length,
      sentRequests: requests.filter(
        (r) => (r.status === 'REQUESTED' || r.status === 'PENDING') && r.senderUserId === caller.uid,
      ).length,
      unreadMessages,
      activeTradeListings,
      activeCollaborations,
      openEnquiries: enquiries.filter((e) => e.status === 'OPEN').length,
      partnerOrganisations,
      upcomingEvents,
      blockedUsers: blocks.length,
    };
  }
}

export const networkService = new NetworkService();
