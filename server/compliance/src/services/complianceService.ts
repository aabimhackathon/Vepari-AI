import {
  ALL_ISO_COUNTRIES,
  COUNTRY_JURISDICTIONS,
  REGISTRY_DATASET_VERSION,
  REGISTRY_VERIFIED_DATE,
  getSubdivisionsForCountry,
} from '../../../../packages/global-registry/dist/index.js';
import { SUPPORTED_LANGUAGES } from '../../../../packages/i18n-heritage/dist/index.js';
import { edpRepository } from '../../../../server/edp/dist/store/edpRepository.js';
import { capitalRepository } from '../../../../server/capital/dist/store/capitalRepository.js';
import { CURATED_ORGANISATIONS } from '../../../../server/network/dist/store/networkCatalog.js';
import { MENTOR_CATEGORIES } from '../../../../server/mentorship/dist/index.js';
import { OFFICIAL_POLICY_PORTAL_DIRECTORY } from '../../../../server/intelligence/dist/providers/policy/governmentPolicyNormalizer.js';
import {
  COMPLIANCE_LEGAL_DISCLAIMER,
  DOWNLOAD_TICKET_TTL_SECONDS,
  MAX_BINARY_UPLOAD_BYTES,
  MAX_SERVERLESS_PROXY_BYTES,
  MAX_SHARED_RECIPIENTS,
  PRESIGNED_GET_TTL_SECONDS,
  isBinaryStorageProvider,
  type ApplicabilityMatchDetail,
  type ComplianceAiAssistanceResponse,
  type ComplianceAssessedRegulatoryChange,
  type ComplianceAssessmentRecord,
  type ComplianceAuditLogRecord,
  type ComplianceChecklistItemRecord,
  type ComplianceChecklistRecord,
  type ComplianceCleanupStatus,
  type ComplianceCrossPillarContext,
  type ComplianceDeadlineRecord,
  type ComplianceDocumentAccessAction,
  type ComplianceDocumentAccessLogRecord,
  type ComplianceDocumentCategory,
  type ComplianceDocumentRecord,
  type ComplianceDocumentRequirementTemplate,
  type ComplianceDocumentVersionRecord,
  type ComplianceDocumentVisibility,
  type ComplianceDownloadTicket,
  type ComplianceFilingRecord,
  type ComplianceInAppNotificationRecord,
  type ComplianceJurisdictionDirectoryResponse,
  type ComplianceNotificationEvent,
  type CompliancePortalRecord,
  type ComplianceProfileRecord,
  type ComplianceProfileVersionRecord,
  type ComplianceReferralDirectoryResponse,
  type ComplianceReferralRecord,
  type ComplianceRegulatoryChangeRecord,
  type ComplianceRegulatoryChangeReviewRecord,
  type ComplianceRenewalHistoryEntry,
  type ComplianceRenewalRecord,
  type ComplianceRequirementRecord,
  type ComplianceStatusHistoryEntry,
  type ComplianceStorageReconciliationRecord,
  type ComplianceStorageStatus,
  type ComplianceUploadAuthorization,
  type ComplianceUploadSessionRecord,
  type ComplianceWorkspaceSummary,
} from '../contracts/types.js';
import {
  ComplianceError,
  buildComplianceCalendarIcs,
  computeNextRecurrenceDate,
  deriveDeadlineStatus,
  deriveRenewalStatus,
  generateComplianceId,
  getTodayUtcDate,
  type VerifiedFirebaseCaller,
} from '../security/complianceSecurity.js';
import {
  validateAiAssistInput,
  validateChangeReviewInput,
  validateChecklistInput,
  validateChecklistItemCreateInput,
  validateChecklistItemUpdateInput,
  validateChecklistUpdateInput,
  validateDeadlineCreateInput,
  validateDeadlineUpdateInput,
  validateDocumentArchiveInput,
  validateDocumentCreateInput,
  validateDocumentShareInput,
  validateDocumentUpdateInput,
  validateDocumentUploadInput,
  validateDocumentVersionReplaceInput,
  validateDownloadTicketInput,
  validateFilingCreateInput,
  validateFilingUpdateInput,
  validateNotificationUpdateInput,
  validatePortalAdminInput,
  validateProfileInput,
  validateReferralCreateInput,
  validateReferralUpdateInput,
  validateRegulatoryChangeAdminInput,
  validateRenewalCreateInput,
  validateRenewalUpdateInput,
  validateRequirementAdminInput,
  validateUploadSessionAbortInput,
  validateUploadSessionFinalizeInput,
  validateUploadSessionInitInput,
  validateVersionSessionInitInput,
} from '../security/complianceValidation.js';
import {
  buildSafeContentDisposition,
  buildServerControlledObjectPath,
  isPreviewableMimeType,
  validateBinaryBytes,
  validateBinaryUpload,
  validateDeclaredUploadMetadata,
} from '../security/fileSignature.js';
import {
  CURATED_COMPLIANCE_PORTALS,
  CURATED_COMPLIANCE_REQUIREMENTS,
  CURATED_DOCUMENT_REQUIREMENT_TEMPLATES,
  CURATED_PROFESSIONAL_CATEGORIES,
  CURATED_REGULATORY_CHANGES,
} from '../store/complianceCatalog.js';
import { defaultComplianceStore, type ComplianceStore } from '../store/complianceRepository.js';
import {
  DownloadTicketService,
  defaultDownloadTicketService,
  type ComplianceStorageAdapter,
} from '../store/complianceStorageAdapter.js';
import { defaultComplianceStorageAdapter } from '../store/complianceStorageFactory.js';
import {
  evaluateComplianceApplicability,
  evaluateRegulatoryChangeRelevance,
} from './applicabilityService.js';

export type ComplianceNotificationHook = (event: ComplianceNotificationEvent) => void | Promise<void>;

export interface ComplianceServiceOptions {
  readonly store?: ComplianceStore;
  readonly storageAdapter?: ComplianceStorageAdapter;
  readonly ticketService?: DownloadTicketService;
  readonly onNotification?: ComplianceNotificationHook;
  readonly adminUids?: ReadonlySet<string>;
}

function nowIso(): string {
  return new Date().toISOString();
}

export class ComplianceService {
  private readonly store: ComplianceStore;
  private readonly storageAdapter: ComplianceStorageAdapter;
  private readonly ticketService: DownloadTicketService;
  private readonly onNotification?: ComplianceNotificationHook;
  private readonly adminUids: ReadonlySet<string>;

  constructor(options?: ComplianceServiceOptions) {
    this.store = options?.store ?? defaultComplianceStore;
    this.storageAdapter = options?.storageAdapter ?? defaultComplianceStorageAdapter;
    this.ticketService = options?.ticketService ?? defaultDownloadTicketService;
    this.onNotification = options?.onNotification;
    const envAdmins = (process.env.COMPLIANCE_ADMIN_UIDS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    this.adminUids = options?.adminUids ?? new Set(envAdmins);
  }

  isAdmin(caller: VerifiedFirebaseCaller): boolean {
    if (this.adminUids.has(caller.uid)) return true;
    return false;
  }

  private assertAdmin(caller: VerifiedFirebaseCaller): void {
    if (!this.isAdmin(caller)) {
      throw new ComplianceError(
        { code: 'FORBIDDEN', message: 'Administrator privileges are required for canonical compliance registry changes.' },
        403,
      );
    }
  }

  private async emitNotification(
    event: ComplianceNotificationEvent,
    idToken?: string,
    severity: 'INFO' | 'WARNING' | 'CRITICAL' = 'WARNING',
  ): Promise<void> {
    if (this.onNotification) {
      try {
        await this.onNotification(event);
      } catch {
        // Non-blocking Phase 04 notification dispatch
      }
    }
    if (idToken && this.store.saveNotification) {
      try {
        const ts = event.createdAt || nowIso();
        const record: ComplianceInAppNotificationRecord = {
          notificationId: generateComplianceId('ntf'),
          ownerUid: event.recipientUid,
          ...(event.businessId ? { businessId: event.businessId } : {}),
          category: event.category,
          title: event.title.slice(0, 180),
          body: event.body.slice(0, 500),
          relatedEntityId: event.relatedEntityId,
          severity,
          read: false,
          dismissed: false,
          deliveryChannel: 'IN_APP_ONLY',
          createdAt: ts,
          updatedAt: ts,
        };
        await this.store.saveNotification(record, idToken, true);
      } catch {
        // Non-blocking internal notification persistence
      }
    }
  }

  private async recordAudit(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    params: {
      readonly action: string;
      readonly entityType: string;
      readonly entityId: string;
      readonly summary: string;
      readonly businessId?: string;
    },
  ): Promise<void> {
    const log: ComplianceAuditLogRecord = {
      auditId: generateComplianceId('aud'),
      actorUid: caller.uid,
      ...(params.businessId ? { businessId: params.businessId } : {}),
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary.slice(0, 300),
      createdAt: nowIso(),
    };
    await this.store.appendAuditLog(log, idToken);
  }

  private mergeCatalogWithStore<T>(
    curated: readonly T[],
    stored: readonly T[],
    getId: (item: T) => string,
  ): T[] {
    const map = new Map<string, T>();
    for (const item of curated) map.set(getId(item), item);
    for (const item of stored) map.set(getId(item), item);
    return Array.from(map.values());
  }

  async listRequirements(countryCode?: string, idToken?: string): Promise<ComplianceRequirementRecord[]> {
    const stored = await this.store.listRequirements(countryCode, idToken);
    const merged = this.mergeCatalogWithStore(
      CURATED_COMPLIANCE_REQUIREMENTS,
      stored,
      (r) => r.requirementId,
    );
    const normalized = countryCode?.trim().toUpperCase();
    return merged.filter(
      (r) => r.status === 'ACTIVE' && (!normalized || r.countryCode === normalized),
    );
  }

  async listPortals(countryCode?: string, idToken?: string): Promise<CompliancePortalRecord[]> {
    const stored = await this.store.listPortals(countryCode, idToken);
    const merged = this.mergeCatalogWithStore(CURATED_COMPLIANCE_PORTALS, stored, (p) => p.portalId);
    const normalized = countryCode?.trim().toUpperCase();
    return merged.filter(
      (p) => p.status === 'ACTIVE' && (!normalized || p.countryCode === normalized),
    );
  }

  getJurisdictionDirectory(countryCode?: string): ComplianceJurisdictionDirectoryResponse {
    const selected = (countryCode ?? 'IN').trim().toUpperCase();
    const jurisdictionMap = new Map(
      COUNTRY_JURISDICTIONS.map((j) => [j.countryAlpha2, j]),
    );
    const countries = ALL_ISO_COUNTRIES.map((c) => {
      const j = jurisdictionMap.get(c.alpha2);
      return {
        alpha2: c.alpha2,
        name: c.commonName,
        defaultCurrencyCode: c.primaryCurrency ?? 'USD',
        hasLoadedSubdivisions: j?.hasLoadedSubdivisions ?? false,
        subdivisionCount: j?.subdivisionCount ?? 0,
        subdivisionStandard: j?.subdivisionStandard ?? null,
      };
    });
    const subdivisions = getSubdivisionsForCountry(selected).map((s) => ({
      code: s.code,
      name: s.name,
      category: s.category,
      effectiveDate: s.effectiveDate,
    }));
    return {
      registryVersion: REGISTRY_DATASET_VERSION,
      registryVerifiedDate: REGISTRY_VERIFIED_DATE,
      totalCountriesSupported: countries.length,
      countries,
      selectedCountryCode: selected,
      subdivisions,
      expansionNote:
        'All 249 ISO 3166-1 countries/territories from Phase 01 @vepari/global-registry are supported. India currently has full 36 State/UT ISO 3166-2:IN subdivisions and deep curated requirement coverage; US, GB, and SG have baseline curated coverage, and additional country/subdivision packs can be published via the canonical registry without breaking existing profiles.',
    };
  }

  listDocumentCatalog(countryCode?: string): ComplianceDocumentRequirementTemplate[] {
    const normalized = countryCode?.trim().toUpperCase();
    if (!normalized) return [...CURATED_DOCUMENT_REQUIREMENT_TEMPLATES];
    return CURATED_DOCUMENT_REQUIREMENT_TEMPLATES.filter((t) => t.countryCode === normalized);
  }

  async listRegulatoryChanges(
    countryCode?: string,
    idToken?: string,
  ): Promise<ComplianceRegulatoryChangeRecord[]> {
    const stored = await this.store.listRegulatoryChanges(countryCode, idToken);
    const merged = this.mergeCatalogWithStore(
      CURATED_REGULATORY_CHANGES,
      stored,
      (c) => c.changeId,
    );
    const normalized = countryCode?.trim().toUpperCase();
    return merged.filter(
      (c) => c.status === 'ACTIVE' && (!normalized || c.countryCode === normalized),
    );
  }

  async listRegulatoryChangesAssessed(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    countryCode?: string,
    profileId?: string,
  ): Promise<{
    readonly changes: readonly ComplianceAssessedRegulatoryChange[];
    readonly evaluatedProfileId?: string;
    readonly evaluatedProfileName?: string;
    readonly phase03PolicyPortals: typeof OFFICIAL_POLICY_PORTAL_DIRECTORY;
    readonly monitoringFeedDisclosure: string;
  }> {
    const [changes, profiles, reviews] = await Promise.all([
      this.listRegulatoryChanges(countryCode, idToken),
      this.store.listProfilesByOwner(caller.uid, idToken),
      this.store.listChangeReviewsByOwner
        ? this.store.listChangeReviewsByOwner(caller.uid, idToken)
        : Promise.resolve([]),
    ]);

    let selectedProfile: ComplianceProfileRecord | undefined;
    if (profileId) {
      selectedProfile = profiles.find((p) => p.profileId === profileId);
      if (!selectedProfile) {
        throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance profile not found.' }, 404);
      }
    } else if (countryCode) {
      const norm = countryCode.trim().toUpperCase();
      selectedProfile = profiles.find((p) => p.countryCode === norm) ?? profiles[0];
    } else {
      selectedProfile = profiles[0];
    }

    const applicableReqIds = new Set<string>();
    if (selectedProfile) {
      const reqs = await this.listRequirements(selectedProfile.countryCode, idToken);
      const evalRes = evaluateComplianceApplicability(selectedProfile, reqs);
      for (const id of evalRes.matchedRequirementIds) applicableReqIds.add(id);
      for (const id of evalRes.conditionalRequirementIds) applicableReqIds.add(id);
    }

    const reviewByChangeId = new Map(reviews.map((r) => [r.changeId, r]));
    const assessed: ComplianceAssessedRegulatoryChange[] = changes.map((c) => {
      const rel = evaluateRegulatoryChangeRelevance(c, selectedProfile, applicableReqIds);
      const savedReview = reviewByChangeId.get(c.changeId);
      return {
        ...c,
        businessRelevance: rel.businessRelevance,
        relevanceReasons: rel.relevanceReasons,
        reviewStatus: savedReview?.reviewStatus ?? 'NEW',
        ...(savedReview?.impactNotes ? { impactNotes: savedReview.impactNotes } : {}),
        ...(savedReview?.reviewedAt ? { reviewedAt: savedReview.reviewedAt } : {}),
      };
    });

    return {
      changes: assessed,
      ...(selectedProfile
        ? {
            evaluatedProfileId: selectedProfile.profileId,
            evaluatedProfileName: selectedProfile.businessName,
          }
        : {}),
      phase03PolicyPortals: OFFICIAL_POLICY_PORTAL_DIRECTORY,
      monitoringFeedDisclosure:
        'Curated regulatory advisories below are grounded in verified official portals (integrated with Phase 03 Official Policy Portal Directory). Live automated government website scraping/polling and external email/SMS regulatory alert push remain deferred until external integration services are enabled.',
    };
  }

  async saveRegulatoryChangeReview(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    changeId: string,
    rawBody: unknown,
  ): Promise<ComplianceRegulatoryChangeReviewRecord> {
    const input = validateChangeReviewInput(rawBody);
    const allChanges = await this.listRegulatoryChanges(undefined, idToken);
    const targetChange = allChanges.find((c) => c.changeId === changeId);
    if (!targetChange) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Regulatory change advisory not found.' }, 404);
    }
    const existingReviews = this.store.listChangeReviewsByOwner
      ? await this.store.listChangeReviewsByOwner(caller.uid, idToken)
      : [];
    const existing = existingReviews.find((r) => r.changeId === changeId);
    const ts = nowIso();
    const safeUidPart = caller.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'usr';
    const safeChangePart = changeId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28) || 'chg';
    const reviewId = existing?.reviewId ?? `rev_${safeUidPart}_${safeChangePart}`;
    const record: ComplianceRegulatoryChangeReviewRecord = {
      reviewId,
      changeId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      reviewStatus: input.reviewStatus,
      ...(input.impactNotes !== undefined ? { impactNotes: input.impactNotes } : {}),
      reviewedAt: ts,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    if (this.store.saveChangeReview) {
      await this.store.saveChangeReview(record, idToken, !existing);
    }
    await this.recordAudit(caller, idToken, {
      action: 'REVIEW_REGULATORY_CHANGE',
      entityType: 'ComplianceRegulatoryChangeReview',
      entityId: reviewId,
      summary: `Marked regulatory advisory ${changeId} as ${record.reviewStatus}.`,
      businessId: record.businessId,
    });
    return record;
  }

  async upsertRequirementAdmin(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceRequirementRecord> {
    this.assertAdmin(caller);
    const input = validateRequirementAdminInput(rawBody);
    const requirementId = input.requirementId ?? generateComplianceId('req');
    const existing = await this.store.getRequirement(requirementId, idToken);
    const ts = nowIso();
    const record: ComplianceRequirementRecord = {
      requirementId,
      title: input.title,
      category: input.category,
      countryCode: input.countryCode,
      jurisdictionScope: input.jurisdictionScope,
      authorityName: input.authorityName,
      officialSourceUrl: input.officialSourceUrl,
      summary: input.summary,
      frequency: input.frequency,
      applicableEntityTypes: input.applicableEntityTypes,
      triggerFlags: input.triggerFlags,
      requiredDocumentHints: input.requiredDocumentHints,
      provenanceType: input.provenanceType,
      verificationStatus: input.verificationStatus,
      lastVerifiedDate: input.lastVerifiedDate,
      status: input.status,
      disclaimer: input.disclaimer,
      createdByUid: existing?.createdByUid ?? caller.uid,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    await this.store.saveRequirement(record, idToken, !existing);
    await this.recordAudit(caller, idToken, {
      action: existing ? 'UPDATE_REQUIREMENT' : 'CREATE_REQUIREMENT',
      entityType: 'ComplianceRequirement',
      entityId: requirementId,
      summary: `${existing ? 'Updated' : 'Published'} compliance requirement: ${record.title}`,
    });
    return record;
  }

  async upsertPortalAdmin(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<CompliancePortalRecord> {
    this.assertAdmin(caller);
    const input = validatePortalAdminInput(rawBody);
    const portalId = input.portalId ?? generateComplianceId('prt');
    const ts = nowIso();
    const record: CompliancePortalRecord = {
      portalId,
      name: input.name,
      authorityName: input.authorityName,
      countryCode: input.countryCode,
      jurisdictionScope: input.jurisdictionScope,
      category: input.category,
      officialUrl: input.officialUrl,
      description: input.description,
      lastVerifiedDate: input.lastVerifiedDate,
      status: input.status,
      createdByUid: caller.uid,
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.savePortal(record, idToken, true);
    await this.recordAudit(caller, idToken, {
      action: 'UPSERT_PORTAL',
      entityType: 'CompliancePortal',
      entityId: portalId,
      summary: `Published verified portal: ${record.name}`,
    });
    return record;
  }

  async upsertRegulatoryChangeAdmin(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceRegulatoryChangeRecord> {
    this.assertAdmin(caller);
    const input = validateRegulatoryChangeAdminInput(rawBody);
    const changeId = input.changeId ?? generateComplianceId('reg');
    const ts = nowIso();
    const record: ComplianceRegulatoryChangeRecord = {
      changeId,
      title: input.title,
      countryCode: input.countryCode,
      authorityName: input.authorityName,
      category: input.category,
      summary: input.summary,
      ...(input.effectiveDate ? { effectiveDate: input.effectiveDate } : {}),
      officialSourceUrl: input.officialSourceUrl,
      severity: input.severity,
      verificationStatus: input.verificationStatus,
      status: input.status,
      publishedDate: input.publishedDate,
      createdByUid: caller.uid,
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveRegulatoryChange(record, idToken, true);
    await this.recordAudit(caller, idToken, {
      action: 'PUBLISH_REGULATORY_CHANGE',
      entityType: 'ComplianceRegulatoryChange',
      entityId: changeId,
      summary: `Published regulatory advisory: ${record.title}`,
    });
    return record;
  }

  async listProfiles(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceProfileRecord[]> {
    return this.store.listProfilesByOwner(caller.uid, idToken);
  }

  async saveProfile(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceProfileRecord> {
    const input = validateProfileInput(rawBody);
    const profileId = input.profileId ?? generateComplianceId('prof');
    const existing = await this.store.getProfile(profileId, idToken);
    if (existing && existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'You cannot modify another user profile.' }, 403);
    }
    const ts = nowIso();
    const nextVersionNumber = (existing?.versionNumber ?? 0) + 1;
    const record: ComplianceProfileRecord = {
      profileId,
      ownerUid: existing?.ownerUid ?? caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      businessName: input.businessName,
      countryCode: input.countryCode,
      jurisdiction: input.jurisdiction,
      ...(input.subdivisionCode ? { subdivisionCode: input.subdivisionCode } : {}),
      ...(input.localJurisdiction ? { localJurisdiction: input.localJurisdiction } : {}),
      ...(input.operatingJurisdictions ? { operatingJurisdictions: input.operatingJurisdictions } : {}),
      entityType: input.entityType,
      lifecycleStage: input.lifecycleStage,
      ...(input.sectorCode ? { sectorCode: input.sectorCode } : {}),
      ...(input.businessActivity ? { businessActivity: input.businessActivity } : {}),
      industryLabels: input.industryLabels,
      employeeBand: input.employeeBand,
      annualTurnoverBand: input.annualTurnoverBand,
      currencyCode: input.currencyCode,
      flags: input.flags,
      ...(input.existingRegistrations ? { existingRegistrations: input.existingRegistrations } : {}),
      versionNumber: nextVersionNumber,
      provenanceType: 'USER_DECLARATION',
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    await this.store.saveProfile(record, idToken, !existing);
    if (this.store.saveProfileVersion) {
      const versionRecord: ComplianceProfileVersionRecord = {
        versionId: generateComplianceId('pver'),
        profileId,
        ownerUid: record.ownerUid,
        ...(record.businessId ? { businessId: record.businessId } : {}),
        versionNumber: nextVersionNumber,
        changeSummary: existing
          ? `Updated profile v${nextVersionNumber} (${record.entityType}, ${record.jurisdiction}, ${record.employeeBand}, ${record.annualTurnoverBand}).`
          : `Initial compliance profile v1 created for ${record.businessName}.`,
        snapshot: {
          businessName: record.businessName,
          countryCode: record.countryCode,
          jurisdiction: record.jurisdiction,
          ...(record.subdivisionCode ? { subdivisionCode: record.subdivisionCode } : {}),
          ...(record.localJurisdiction ? { localJurisdiction: record.localJurisdiction } : {}),
          entityType: record.entityType,
          lifecycleStage: record.lifecycleStage,
          employeeBand: record.employeeBand,
          annualTurnoverBand: record.annualTurnoverBand,
          flags: record.flags,
          ...(record.existingRegistrations ? { existingRegistrations: record.existingRegistrations } : {}),
        },
        createdAt: ts,
      };
      await this.store.saveProfileVersion(versionRecord, idToken);
    }
    await this.recordAudit(caller, idToken, {
      action: existing ? 'UPDATE_PROFILE' : 'CREATE_PROFILE',
      entityType: 'ComplianceProfile',
      entityId: profileId,
      summary: `${existing ? 'Updated' : 'Created'} compliance profile v${nextVersionNumber} for ${record.businessName} (${record.countryCode})`,
      businessId: record.businessId,
    });
    return record;
  }

  async listProfileVersions(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    profileId: string,
  ): Promise<ComplianceProfileVersionRecord[]> {
    const profile = await this.store.getProfile(profileId, idToken);
    if (!profile) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance profile not found.' }, 404);
    }
    if (profile.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to view profile version history.' }, 403);
    }
    if (!this.store.listProfileVersions) return [];
    return this.store.listProfileVersions(profileId, caller.uid, idToken);
  }

  async runApplicabilityAssessment(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    profileId: string,
  ): Promise<{
    readonly assessment: ComplianceAssessmentRecord;
    readonly matches: readonly ApplicabilityMatchDetail[];
    readonly notApplicableMatches: readonly ApplicabilityMatchDetail[];
    readonly missingInformation: readonly string[];
  }> {
    const profile = await this.store.getProfile(profileId, idToken);
    if (!profile) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance profile not found.' }, 404);
    }
    if (profile.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to assess this profile.' }, 403);
    }

    const reqs = await this.listRequirements(profile.countryCode, idToken);
    const result = evaluateComplianceApplicability(profile, reqs);
    const assessment: ComplianceAssessmentRecord = {
      assessmentId: generateComplianceId('asmt'),
      profileId: profile.profileId,
      ownerUid: caller.uid,
      ...(profile.businessId ? { businessId: profile.businessId } : {}),
      countryCode: profile.countryCode,
      engineVersion: result.engineVersion,
      matchedRequirementIds: result.matchedRequirementIds,
      conditionalRequirementIds: result.conditionalRequirementIds,
      notApplicableRequirementIds: result.notApplicableRequirementIds,
      missingInformation: result.missingInformation,
      summary: result.summary,
      disclaimer: result.disclaimer,
      createdAt: nowIso(),
    };
    await this.store.createAssessment(assessment, idToken);
    await this.recordAudit(caller, idToken, {
      action: 'RUN_APPLICABILITY_ASSESSMENT',
      entityType: 'ComplianceAssessment',
      entityId: assessment.assessmentId,
      summary: `Ran applicability assessment on ${profile.businessName}: ${result.matchedRequirementIds.length} likely applicable, ${result.conditionalRequirementIds.length} conditional, ${result.notApplicableRequirementIds.length} not applicable.`,
      businessId: profile.businessId,
    });
    return {
      assessment,
      matches: result.matches,
      notApplicableMatches: result.notApplicableMatches,
      missingInformation: result.missingInformation,
    };
  }

  async listAssessments(
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<ComplianceAssessmentRecord[]> {
    return this.store.listAssessmentsByOwner(caller.uid, idToken);
  }

  async listChecklists(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceChecklistRecord[]> {
    return this.store.listChecklistsByOwner(caller.uid, idToken);
  }

  async createChecklistFromProfile(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<{
    readonly checklist: ComplianceChecklistRecord;
    readonly items: readonly ComplianceChecklistItemRecord[];
  }> {
    const input = validateChecklistInput(rawBody);
    const profile = await this.store.getProfile(input.profileId, idToken);
    if (!profile) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance profile not found.' }, 404);
    }
    if (profile.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to create checklist for this profile.' }, 403);
    }

    const reqs = await this.listRequirements(profile.countryCode, idToken);
    const evaluated = evaluateComplianceApplicability(profile, reqs);
    const selected = evaluated.matches.filter(
      (m) => m.applicability === 'LIKELY_APPLICABLE' || input.includeConditional,
    );

    const checklistId = generateComplianceId('chk');
    const ts = nowIso();
    const checklist: ComplianceChecklistRecord = {
      checklistId,
      profileId: profile.profileId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      title: input.title,
      countryCode: input.countryCode,
      status: 'ACTIVE',
      totalItems: selected.length,
      completedItems: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveChecklist(checklist, idToken, true);

    const items: ComplianceChecklistItemRecord[] = [];
    for (const match of selected) {
      const item: ComplianceChecklistItemRecord = {
        itemId: generateComplianceId('itm'),
        checklistId,
        ownerUid: caller.uid,
        ...(input.businessId ? { businessId: input.businessId } : {}),
        requirementId: match.requirementId,
        title: match.title,
        notes: `${match.applicability === 'LIKELY_APPLICABLE' ? 'Likely applicable' : 'Verify threshold'}. Official portal: ${match.officialSourceUrl}`,
        priority: match.applicability === 'LIKELY_APPLICABLE' ? 'HIGH' : 'MEDIUM',
        status: 'NOT_STARTED',
        ...(match.requiredDocumentHints.length > 0 ? { requiredDocuments: match.requiredDocumentHints } : {}),
        ...(match.dependsOnRequirementIds && match.dependsOnRequirementIds.length > 0
          ? { dependsOnRequirementIds: match.dependsOnRequirementIds }
          : {}),
        ...(match.missingInformation && match.missingInformation.length > 0
          ? { missingInfoHints: match.missingInformation }
          : {}),
        createdAt: ts,
        updatedAt: ts,
      };
      await this.store.saveChecklistItem(item, idToken, true);
      items.push(item);
    }

    await this.recordAudit(caller, idToken, {
      action: 'CREATE_CHECKLIST',
      entityType: 'ComplianceChecklist',
      entityId: checklistId,
      summary: `Created compliance checklist "${checklist.title}" with ${items.length} items.`,
      businessId: checklist.businessId,
    });

    return { checklist, items };
  }

  async updateChecklist(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    checklistId: string,
    rawBody: unknown,
  ): Promise<ComplianceChecklistRecord> {
    const checklist = await this.store.getChecklist(checklistId, idToken);
    if (!checklist) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Checklist not found.' }, 404);
    }
    if (checklist.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this checklist.' }, 403);
    }
    const patch = validateChecklistUpdateInput(rawBody);
    const updated: ComplianceChecklistRecord = {
      ...checklist,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      updatedAt: nowIso(),
    };
    await this.store.saveChecklist(updated, idToken, false);
    await this.recordAudit(caller, idToken, {
      action: updated.status === 'ARCHIVED' ? 'ARCHIVE_CHECKLIST' : 'UPDATE_CHECKLIST',
      entityType: 'ComplianceChecklist',
      entityId: checklistId,
      summary: `Updated checklist "${updated.title}" (status: ${updated.status}).`,
      businessId: updated.businessId,
    });
    return updated;
  }

  async listChecklistItems(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    checklistId: string,
  ): Promise<ComplianceChecklistItemRecord[]> {
    const checklist = await this.store.getChecklist(checklistId, idToken);
    if (!checklist) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Checklist not found.' }, 404);
    }
    if (checklist.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to view this checklist.' }, 403);
    }
    return this.store.listChecklistItems(checklistId, idToken);
  }

  private async recalculateChecklistProgress(
    checklist: ComplianceChecklistRecord,
    idToken: string,
  ): Promise<ComplianceChecklistRecord> {
    const items = await this.store.listChecklistItems(checklist.checklistId, idToken);
    const totalItems = items.length;
    const completedItems = items.filter(
      (i) => i.status === 'COMPLETED' || i.status === 'NOT_APPLICABLE',
    ).length;
    const nextStatus =
      totalItems > 0 && completedItems === totalItems ? 'COMPLETED' : 'ACTIVE';
    const updated: ComplianceChecklistRecord = {
      ...checklist,
      totalItems,
      completedItems,
      status: checklist.status === 'ARCHIVED' ? 'ARCHIVED' : nextStatus,
      updatedAt: nowIso(),
    };
    await this.store.saveChecklist(updated, idToken, false);
    return updated;
  }

  async addChecklistItem(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    checklistId: string,
    rawBody: unknown,
  ): Promise<{ readonly item: ComplianceChecklistItemRecord; readonly checklist: ComplianceChecklistRecord }> {
    const checklist = await this.store.getChecklist(checklistId, idToken);
    if (!checklist) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Checklist not found.' }, 404);
    }
    if (checklist.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this checklist.' }, 403);
    }
    const input = validateChecklistItemCreateInput(rawBody);
    const ts = nowIso();
    const item: ComplianceChecklistItemRecord = {
      itemId: generateComplianceId('itm'),
      checklistId,
      ownerUid: caller.uid,
      ...(checklist.businessId ? { businessId: checklist.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      title: input.title,
      ...(input.notes ? { notes: input.notes } : {}),
      priority: input.priority,
      status: 'NOT_STARTED',
      ...(input.dueDate ? { dueDate: input.dueDate } : {}),
      ...(input.assigneeName ? { assigneeName: input.assigneeName } : {}),
      ...(input.completionEvidence ? { completionEvidence: input.completionEvidence } : {}),
      ...(input.linkedDocId ? { linkedDocId: input.linkedDocId } : {}),
      ...(input.requiredDocuments ? { requiredDocuments: input.requiredDocuments } : {}),
      ...(input.dependsOnRequirementIds ? { dependsOnRequirementIds: input.dependsOnRequirementIds } : {}),
      ...(input.missingInfoHints ? { missingInfoHints: input.missingInfoHints } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveChecklistItem(item, idToken, true);
    const updatedChecklist = await this.recalculateChecklistProgress(checklist, idToken);
    return { item, checklist: updatedChecklist };
  }

  async updateChecklistItem(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    checklistId: string,
    itemId: string,
    rawBody: unknown,
  ): Promise<{ readonly item: ComplianceChecklistItemRecord; readonly checklist: ComplianceChecklistRecord }> {
    const checklist = await this.store.getChecklist(checklistId, idToken);
    if (!checklist) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Checklist not found.' }, 404);
    }
    if (checklist.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this checklist.' }, 403);
    }
    const existing = await this.store.getChecklistItem(checklistId, itemId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Checklist item not found.' }, 404);
    }
    const patch = validateChecklistItemUpdateInput(rawBody);
    const updated: ComplianceChecklistItemRecord = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.assigneeName !== undefined ? { assigneeName: patch.assigneeName } : {}),
      ...(patch.completionEvidence !== undefined ? { completionEvidence: patch.completionEvidence } : {}),
      ...(patch.linkedDocId !== undefined ? { linkedDocId: patch.linkedDocId } : {}),
      updatedAt: nowIso(),
    };
    await this.store.saveChecklistItem(updated, idToken, false);
    const updatedChecklist = await this.recalculateChecklistProgress(checklist, idToken);
    return { item: updated, checklist: updatedChecklist };
  }

  private async assertActiveUserAccount(
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<void> {
    if (this.store.isUserAccountActive) {
      const active = await this.store.isUserAccountActive(caller.uid, idToken);
      if (!active) {
        throw new ComplianceError(
          { code: 'FORBIDDEN', message: 'User account is suspended or pending deletion.' },
          403,
        );
      }
    }
  }

  private async assertActiveBusinessMemberForWrite(
    businessId: string | undefined,
    visibility: ComplianceDocumentVisibility,
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<void> {
    if (visibility === 'BUSINESS_MEMBERS' && !businessId) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'businessId is required for BUSINESS_MEMBERS visibility.', field: 'businessId' },
        400,
      );
    }
    if (businessId && this.store.isActiveBusinessMember) {
      const member = await this.store.isActiveBusinessMember(businessId, caller.uid, idToken);
      if (!member) {
        throw new ComplianceError(
          { code: 'FORBIDDEN', message: 'Caller must be an active member of an operational business.' },
          403,
        );
      }
    }
  }

  private async canReadDocument(
    doc: ComplianceDocumentRecord,
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<boolean> {
    if (this.store.isUserAccountActive) {
      const active = await this.store.isUserAccountActive(caller.uid, idToken);
      if (!active) return false;
    }
    if (doc.ownerUid === caller.uid) return true;
    if (Array.isArray(doc.sharedWithUids) && doc.sharedWithUids.includes(caller.uid)) {
      return true;
    }
    if (
      doc.visibility === 'BUSINESS_MEMBERS' &&
      typeof doc.businessId === 'string' &&
      doc.businessId.length > 0 &&
      this.store.isActiveBusinessMember
    ) {
      return this.store.isActiveBusinessMember(doc.businessId, caller.uid, idToken);
    }
    return false;
  }

  private async rollbackUploadedStorageObject(params: {
    readonly ownerUid: string;
    readonly docId: string;
    readonly sessionId?: string;
    readonly versionNumber: number;
    readonly storageObjectPath: string;
    readonly reason: string;
    readonly idToken: string;
  }): Promise<{ readonly cleanupStatus: ComplianceCleanupStatus; readonly reconciliationJobId?: string }> {
    try {
      await this.storageAdapter.deleteObject({
        objectPath: params.storageObjectPath,
        idToken: params.idToken,
      });
      return { cleanupStatus: 'DELETED' };
    } catch {
      // Compensating delete failed — record durable reconciliation job so orphan object can be swept cleanly.
      const ts = nowIso();
      const job: ComplianceStorageReconciliationRecord = {
        jobId: generateComplianceId('rec'),
        ownerUid: params.ownerUid,
        docId: params.docId,
        ...(params.sessionId ? { sessionId: params.sessionId } : {}),
        versionNumber: params.versionNumber,
        storageObjectPath: params.storageObjectPath,
        reason: params.reason.slice(0, 300),
        status: 'PENDING_CLEANUP',
        createdAt: ts,
        updatedAt: ts,
      };
      try {
        await this.store.saveReconciliationJob(job, params.idToken, true);
      } catch {
        // Never mask original persistence failure if reconciliation persistence also fails.
      }
      return { cleanupStatus: 'RECONCILIATION_REQUIRED', reconciliationJobId: job.jobId };
    }
  }

  private async recordDocumentAccess(
    doc: ComplianceDocumentRecord,
    caller: VerifiedFirebaseCaller,
    idToken: string,
    params: {
      readonly action: ComplianceDocumentAccessAction;
      readonly versionNumber?: number;
      readonly summary: string;
    },
  ): Promise<void> {
    const entry: ComplianceDocumentAccessLogRecord = {
      accessId: generateComplianceId('acc'),
      docId: doc.docId,
      ownerUid: doc.ownerUid,
      actorUid: caller.uid,
      action: params.action,
      ...(params.versionNumber !== undefined ? { versionNumber: params.versionNumber } : {}),
      summary: params.summary.slice(0, 300),
      createdAt: nowIso(),
    };
    await this.store.appendDocumentAccessLog(entry, idToken);
  }

  async getStorageStatus(): Promise<ComplianceStorageStatus> {
    const adapterStatus = await this.storageAdapter.getStatus();
    const ticketSigningConfigured = this.ticketService.isConfigured();
    return {
      ...adapterStatus,
      ticketSigningConfigured,
      maxProxyBytes: MAX_SERVERLESS_PROXY_BYTES,
      directTransferSupported: true,
      notes: ticketSigningConfigured
        ? adapterStatus.notes
        : `${adapterStatus.notes} Signed transfer ticket secret (COMPLIANCE_TICKET_SECRET, >= 32 bytes) is not configured in this runtime.`,
    };
  }

  async listReconciliationJobs(
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<ComplianceStorageReconciliationRecord[]> {
    await this.assertActiveUserAccount(caller, idToken);
    return this.store.listReconciliationJobsByOwner(caller.uid, idToken);
  }

  async listDocuments(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceDocumentRecord[]> {
    await this.assertActiveUserAccount(caller, idToken);
    return this.store.listDocumentsByOwner(caller.uid, idToken);
  }

  async getDocumentMetadata(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (!(await this.canReadDocument(existing, caller, idToken))) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to access this document.' }, 403);
    }
    return existing;
  }

  async createDocument(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const input = validateDocumentCreateInput(rawBody);
    await this.assertActiveBusinessMemberForWrite(input.businessId, input.visibility, caller, idToken);
    const ts = nowIso();
    const docId = generateComplianceId('doc');
    const doc: ComplianceDocumentRecord = {
      docId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      ...(input.checklistId ? { checklistId: input.checklistId } : {}),
      ...(input.checklistItemId ? { checklistItemId: input.checklistItemId } : {}),
      title: input.title,
      category: input.category,
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      ...(input.storageRefUrl ? { storageRefUrl: input.storageRefUrl } : {}),
      storageProvider: 'METADATA_ONLY',
      visibility: input.visibility,
      status: 'ACTIVE',
      ...(input.issuedDate ? { issuedDate: input.issuedDate } : {}),
      ...(input.expiryDate ? { expiryDate: input.expiryDate } : {}),
      ...(input.renewalRequired !== undefined ? { renewalRequired: input.renewalRequired } : {}),
      ...(input.preparationNotes ? { preparationNotes: input.preparationNotes } : {}),
      provenanceType: 'USER_DECLARATION',
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveDocument(doc, idToken, true);
    await this.recordAudit(caller, idToken, {
      action: 'CREATE_DOCUMENT_METADATA',
      entityType: 'ComplianceDocument',
      entityId: docId,
      summary: `Added private document metadata: ${doc.title}`,
      businessId: doc.businessId,
    });
    return doc;
  }

  /**
   * Stage 1 of the Vercel-safe two-stage direct upload protocol (up to 10 MiB).
   * Validates metadata & authorization, persists a PENDING upload session,
   * and returns an HMAC-signed uploadToken + authenticated Firebase Storage REST v0 URL.
   */
  async initUploadSession(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceUploadAuthorization> {
    await this.assertActiveUserAccount(caller, idToken);
    const input = validateUploadSessionInitInput(rawBody);
    await this.assertActiveBusinessMemberForWrite(input.businessId, input.visibility, caller, idToken);
    const declared = validateDeclaredUploadMetadata({
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      maxBytes: MAX_BINARY_UPLOAD_BYTES,
    });

    if (!this.storageAdapter.isConfigured()) {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Document vault storage is not configured in this environment.' },
        503,
      );
    }

    const sessionId = generateComplianceId('upl');
    const docId = generateComplianceId('doc');
    const versionNumber = 1;
    const storageObjectPath = buildServerControlledObjectPath({
      ownerUid: caller.uid,
      docId,
      versionNumber,
      safeFileName: declared.safeFileName,
    });
    // Issue token BEFORE creating session or presigned URL so missing COMPLIANCE_TICKET_SECRET fails closed with 503.
    const { uploadToken, expiresAt, ttlSeconds } = this.ticketService.issueUploadToken({
      sessionId,
      docId,
      versionNumber,
      ownerUid: caller.uid,
      storageObjectPath,
    });
    const presigned = await this.storageAdapter.createPresignedPutUrl({
      objectPath: storageObjectPath,
      contentType: declared.mimeType,
      contentLengthBytes: declared.fileSizeBytes,
      expiresInSeconds: ttlSeconds,
    });

    const metadataPayload = {
      title: input.title,
      category: input.category,
      visibility: input.visibility,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      ...(input.issuedDate ? { issuedDate: input.issuedDate } : {}),
      ...(input.expiryDate ? { expiryDate: input.expiryDate } : {}),
      ...(input.retentionUntil ? { retentionUntil: input.retentionUntil } : {}),
      ...(input.changeNote ? { changeNote: input.changeNote } : {}),
    };

    const ts = nowIso();
    const session: ComplianceUploadSessionRecord = {
      sessionId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      docId,
      operation: 'CREATE',
      versionNumber,
      fileName: declared.safeFileName,
      mimeType: declared.mimeType,
      fileSizeBytes: declared.fileSizeBytes,
      storageObjectPath,
      status: 'PENDING',
      metadataJson: JSON.stringify(metadataPayload),
      expiresAt,
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveUploadSession(session, idToken, true);

    return {
      sessionId,
      docId,
      operation: 'CREATE',
      versionNumber,
      storageObjectPath,
      uploadUrl: presigned.url,
      httpMethod: presigned.httpMethod === 'POST' ? 'POST' : 'PUT',
      authHeaderScheme: presigned.authHeaderScheme,
      requiredHeaders: presigned.requiredHeaders,
      uploadToken,
      maxBytes: MAX_BINARY_UPLOAD_BYTES,
      expiresAt,
      ttlSeconds,
    };
  }

  /**
   * Stage 1 for direct-to-Storage immutable replacement version upload (up to 10 MiB).
   */
  async initVersionUploadSession(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<ComplianceUploadAuthorization> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can replace a version.' }, 403);
    }

    const input = validateVersionSessionInitInput(rawBody);
    const declared = validateDeclaredUploadMetadata({
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      maxBytes: MAX_BINARY_UPLOAD_BYTES,
    });

    if (!this.storageAdapter.isConfigured()) {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Document vault storage is not configured in this environment.' },
        503,
      );
    }

    const sessionId = generateComplianceId('upl');
    const nextVersionNumber = (existing.currentVersion ?? 0) + 1;
    const storageObjectPath = buildServerControlledObjectPath({
      ownerUid: existing.ownerUid,
      docId: existing.docId,
      versionNumber: nextVersionNumber,
      safeFileName: declared.safeFileName,
    });
    const { uploadToken, expiresAt, ttlSeconds } = this.ticketService.issueUploadToken({
      sessionId,
      docId: existing.docId,
      versionNumber: nextVersionNumber,
      ownerUid: caller.uid,
      storageObjectPath,
    });
    const presigned = await this.storageAdapter.createPresignedPutUrl({
      objectPath: storageObjectPath,
      contentType: declared.mimeType,
      contentLengthBytes: declared.fileSizeBytes,
      expiresInSeconds: ttlSeconds,
    });

    const metadataPayload = {
      ...(input.changeNote ? { changeNote: input.changeNote } : {}),
      ...(input.expiryDate ? { expiryDate: input.expiryDate } : {}),
    };

    const ts = nowIso();
    const session: ComplianceUploadSessionRecord = {
      sessionId,
      ownerUid: caller.uid,
      ...(existing.businessId ? { businessId: existing.businessId } : {}),
      docId: existing.docId,
      operation: 'REPLACE_VERSION',
      versionNumber: nextVersionNumber,
      fileName: declared.safeFileName,
      mimeType: declared.mimeType,
      fileSizeBytes: declared.fileSizeBytes,
      storageObjectPath,
      status: 'PENDING',
      metadataJson: JSON.stringify(metadataPayload),
      expiresAt,
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveUploadSession(session, idToken, true);

    return {
      sessionId,
      docId: existing.docId,
      operation: 'REPLACE_VERSION',
      versionNumber: nextVersionNumber,
      storageObjectPath,
      uploadUrl: presigned.url,
      httpMethod: presigned.httpMethod === 'POST' ? 'POST' : 'PUT',
      authHeaderScheme: presigned.authHeaderScheme,
      requiredHeaders: presigned.requiredHeaders,
      uploadToken,
      maxBytes: MAX_BINARY_UPLOAD_BYTES,
      expiresAt,
      ttlSeconds,
    };
  }

  /**
   * Stage 3 of the direct-to-Storage upload protocol.
   * Verifies session ownership, HMAC uploadToken, Storage object existence,
   * exact size/MIME, true binary magic bytes, and server-computed SHA-256.
   * Performs compensating rollback + reconciliation logging if Firestore writes fail.
   * Idempotent if the session is already COMPLETED.
   */
  async finalizeUploadSession(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    sessionId: string,
    rawBody: unknown,
  ): Promise<{
    readonly document: ComplianceDocumentRecord;
    readonly version: ComplianceDocumentVersionRecord;
    readonly idempotent: boolean;
  }> {
    await this.assertActiveUserAccount(caller, idToken);
    const { uploadToken } = validateUploadSessionFinalizeInput(rawBody);
    const session = await this.store.getUploadSession(sessionId, idToken);
    if (!session) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Upload session not found.' }, 404);
    }
    if (session.ownerUid !== caller.uid) {
      throw new ComplianceError(
        { code: 'FORBIDDEN', message: 'Not authorised to finalize this upload session.' },
        403,
      );
    }

    this.ticketService.verifyUploadToken({
      uploadToken,
      expectedSessionId: session.sessionId,
      expectedDocId: session.docId,
      expectedVersionNumber: session.versionNumber,
      expectedOwnerUid: session.ownerUid,
      expectedStorageObjectPath: session.storageObjectPath,
    });

    if (session.status === 'COMPLETED') {
      const existingDoc = await this.store.getDocument(session.docId, idToken);
      const versions = await this.store.listDocumentVersions(session.docId, idToken);
      const existingVersion = versions.find((v) => v.versionNumber === session.versionNumber);
      if (existingDoc && existingVersion) {
        return { document: existingDoc, version: existingVersion, idempotent: true };
      }
      throw new ComplianceError(
        { code: 'CONFLICT', message: 'Upload session was already completed.' },
        409,
      );
    }

    if (session.status === 'FAILED' || session.status === 'EXPIRED') {
      throw new ComplianceError(
        { code: 'CONFLICT', message: `Upload session is ${session.status.toLowerCase()} and cannot be finalized.` },
        409,
      );
    }

    if (Date.now() > Date.parse(session.expiresAt)) {
      const rollback = await this.rollbackUploadedStorageObject({
        ownerUid: caller.uid,
        docId: session.docId,
        sessionId: session.sessionId,
        versionNumber: session.versionNumber,
        storageObjectPath: session.storageObjectPath,
        reason: 'Upload session expired before finalization.',
        idToken,
      });
      await this.store.saveUploadSession(
        {
          ...session,
          status: 'EXPIRED',
          cleanupStatus: rollback.cleanupStatus,
          failureReason: 'Upload session expired before finalization.',
          updatedAt: nowIso(),
        },
        idToken,
        false,
      );
      throw new ComplianceError({ code: 'CONFLICT', message: 'Upload session has expired.' }, 409);
    }

    // Verify staged object exists and inspect metadata before fetching bytes.
    const head = await this.storageAdapter.headObject({
      objectPath: session.storageObjectPath,
      idToken,
    });
    if (!head.exists) {
      await this.store.saveUploadSession(
        {
          ...session,
          status: 'FAILED',
          cleanupStatus: 'NOT_NEEDED',
          failureReason: 'Staged binary object was not found in storage.',
          updatedAt: nowIso(),
        },
        idToken,
        false,
      );
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'Uploaded binary object was not found in storage.' },
        400,
      );
    }

    const markInvalidAndCleanup = async (reason: string, httpStatus: number, code: 'VALIDATION_ERROR' | 'PAYLOAD_TOO_LARGE'): Promise<never> => {
      const rollback = await this.rollbackUploadedStorageObject({
        ownerUid: caller.uid,
        docId: session.docId,
        sessionId: session.sessionId,
        versionNumber: session.versionNumber,
        storageObjectPath: session.storageObjectPath,
        reason,
        idToken,
      });
      await this.store.saveUploadSession(
        {
          ...session,
          status: 'FAILED',
          cleanupStatus: rollback.cleanupStatus,
          failureReason: reason.slice(0, 300),
          updatedAt: nowIso(),
        },
        idToken,
        false,
      );
      throw new ComplianceError({ code, message: reason }, httpStatus);
    };

    if (head.sizeBytes !== undefined) {
      if (head.sizeBytes > MAX_BINARY_UPLOAD_BYTES) {
        await markInvalidAndCleanup(
          `Stored binary object (${head.sizeBytes} bytes) exceeds 10 MB limit.`,
          413,
          'PAYLOAD_TOO_LARGE',
        );
      }
      if (head.sizeBytes !== session.fileSizeBytes) {
        await markInvalidAndCleanup(
          `Uploaded object size (${head.sizeBytes} bytes) does not match declared size (${session.fileSizeBytes} bytes).`,
          400,
          'VALIDATION_ERROR',
        );
      }
    }

    if (head.contentType) {
      const normalizedHeadMime = head.contentType.split(';')[0]?.trim().toLowerCase();
      if (normalizedHeadMime && normalizedHeadMime !== session.mimeType) {
        await markInvalidAndCleanup(
          `Uploaded Content-Type (${normalizedHeadMime}) does not match declared MIME type (${session.mimeType}).`,
          400,
          'VALIDATION_ERROR',
        );
      }
    }

    // Fetch staged bytes directly from Storage (outbound fetch is NOT bound by Vercel's 4.5 MB client body cap)
    // to verify true binary magic bytes and compute server-authoritative SHA-256.
    const storedObj = await this.storageAdapter.getObject({
      objectPath: session.storageObjectPath,
      idToken,
    });
    if (storedObj.bytes.length !== session.fileSizeBytes) {
      await markInvalidAndCleanup(
        `Uploaded binary length (${storedObj.bytes.length} bytes) does not match declared size (${session.fileSizeBytes} bytes).`,
        400,
        'VALIDATION_ERROR',
      );
    }

    let validated;
    try {
      validated = validateBinaryBytes({
        fileName: session.fileName,
        mimeType: session.mimeType,
        bytes: storedObj.bytes,
        maxBytes: MAX_BINARY_UPLOAD_BYTES,
      });
    } catch (err) {
      const reason = err instanceof ComplianceError ? err.payload.message : 'Binary signature validation failed.';
      const status = err instanceof ComplianceError ? err.httpStatus : 400;
      const code = status === 413 ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_ERROR';
      await markInvalidAndCleanup(reason, status, code);
      throw err;
    }

    const parsedMeta = (session.metadataJson ? JSON.parse(session.metadataJson) : {}) as {
      readonly title?: string;
      readonly category?: ComplianceDocumentCategory;
      readonly visibility?: ComplianceDocumentVisibility;
      readonly businessId?: string;
      readonly requirementId?: string;
      readonly issuedDate?: string;
      readonly expiryDate?: string;
      readonly retentionUntil?: string;
      readonly changeNote?: string;
    };

    const ts = nowIso();
    const versionId = generateComplianceId('ver');

    if (session.operation === 'CREATE') {
      const today = getTodayUtcDate();
      const retentionHold = Boolean(parsedMeta.retentionUntil && parsedMeta.retentionUntil > today);
      const document: ComplianceDocumentRecord = {
        docId: session.docId,
        ownerUid: caller.uid,
        ...(parsedMeta.businessId ? { businessId: parsedMeta.businessId } : {}),
        ...(parsedMeta.requirementId ? { requirementId: parsedMeta.requirementId } : {}),
        title: parsedMeta.title ?? validated.safeFileName,
        category: parsedMeta.category ?? 'OTHER',
        fileName: validated.safeFileName,
        mimeType: validated.mimeType,
        fileSizeBytes: validated.fileSizeBytes,
        storageProvider: this.storageAdapter.providerName,
        storageObjectPath: session.storageObjectPath,
        sha256: validated.sha256,
        currentVersion: 1,
        sharedWithUids: [],
        visibility: parsedMeta.visibility ?? 'PRIVATE',
        status: 'ACTIVE',
        ...(parsedMeta.issuedDate ? { issuedDate: parsedMeta.issuedDate } : {}),
        ...(parsedMeta.expiryDate ? { expiryDate: parsedMeta.expiryDate } : {}),
        ...(parsedMeta.retentionUntil ? { retentionUntil: parsedMeta.retentionUntil, retentionHold } : {}),
        provenanceType: 'USER_DECLARATION',
        createdAt: ts,
        updatedAt: ts,
      };
      const version: ComplianceDocumentVersionRecord = {
        versionId,
        docId: session.docId,
        ownerUid: caller.uid,
        versionNumber: 1,
        fileName: validated.safeFileName,
        mimeType: validated.mimeType,
        fileSizeBytes: validated.fileSizeBytes,
        sha256: validated.sha256,
        storageProvider: this.storageAdapter.providerName,
        storageObjectPath: session.storageObjectPath,
        uploadedByUid: caller.uid,
        ...(parsedMeta.changeNote ? { changeNote: parsedMeta.changeNote } : {}),
        createdAt: ts,
      };

      let docCreated = false;
      try {
        await this.store.saveDocument(document, idToken, true);
        docCreated = true;
        await this.store.saveDocumentVersion(version, idToken);
      } catch (persistErr) {
        if (docCreated) {
          try {
            await this.store.deleteDocument(document.docId, idToken);
          } catch {
            // Best-effort cleanup of half-created document metadata
          }
        }
        const rollback = await this.rollbackUploadedStorageObject({
          ownerUid: caller.uid,
          docId: session.docId,
          sessionId: session.sessionId,
          versionNumber: 1,
          storageObjectPath: session.storageObjectPath,
          reason: `Firestore persistence failed after direct upload: ${persistErr instanceof Error ? persistErr.message : 'unknown error'}`,
          idToken,
        });
        try {
          await this.store.saveUploadSession(
            {
              ...session,
              status: 'FAILED',
              cleanupStatus: rollback.cleanupStatus,
              failureReason: 'Firestore metadata persistence failed; storage rollback executed.',
              updatedAt: nowIso(),
            },
            idToken,
            false,
          );
        } catch {
          // Preserve original persistence error
        }
        throw persistErr;
      }

      await this.store.saveUploadSession(
        { ...session, status: 'COMPLETED', cleanupStatus: 'NOT_NEEDED', updatedAt: nowIso() },
        idToken,
        false,
      );
      await this.recordDocumentAccess(document, caller, idToken, {
        action: 'UPLOAD',
        versionNumber: 1,
        summary: `Uploaded v1 via direct transfer (${validated.safeFileName}, ${validated.fileSizeBytes} bytes).`,
      });
      await this.recordAudit(caller, idToken, {
        action: 'UPLOAD_DOCUMENT_BINARY',
        entityType: 'ComplianceDocument',
        entityId: document.docId,
        summary: `Uploaded verified document "${document.title}" (v1).`,
        businessId: document.businessId,
      });

      return { document, version, idempotent: false };
    }

    // REPLACE_VERSION flow — never modify or delete previous versions on failure.
    const existing = await this.store.getDocument(session.docId, idToken);
    if (!existing) {
      await markInvalidAndCleanup('Parent compliance document no longer exists.', 400, 'VALIDATION_ERROR');
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can replace a version.' }, 403);
    }

    const version: ComplianceDocumentVersionRecord = {
      versionId,
      docId: existing.docId,
      ownerUid: existing.ownerUid,
      versionNumber: session.versionNumber,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      sha256: validated.sha256,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: session.storageObjectPath,
      uploadedByUid: caller.uid,
      ...(parsedMeta.changeNote ? { changeNote: parsedMeta.changeNote } : {}),
      createdAt: ts,
    };

    const updatedDoc: ComplianceDocumentRecord = {
      ...existing,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: session.storageObjectPath,
      sha256: validated.sha256,
      currentVersion: session.versionNumber,
      status: existing.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
      ...(parsedMeta.expiryDate !== undefined ? { expiryDate: parsedMeta.expiryDate } : {}),
      updatedAt: ts,
    };

    try {
      await this.store.saveDocumentVersion(version, idToken);
      await this.store.saveDocument(updatedDoc, idToken, false);
    } catch (persistErr) {
      // Delete ONLY the newly uploaded version object; NEVER touch prior versions.
      const rollback = await this.rollbackUploadedStorageObject({
        ownerUid: caller.uid,
        docId: existing.docId,
        sessionId: session.sessionId,
        versionNumber: session.versionNumber,
        storageObjectPath: session.storageObjectPath,
        reason: `Firestore version replacement failed after direct upload: ${persistErr instanceof Error ? persistErr.message : 'unknown error'}`,
        idToken,
      });
      try {
        await this.store.saveUploadSession(
          {
            ...session,
            status: 'FAILED',
            cleanupStatus: rollback.cleanupStatus,
            failureReason: 'Firestore version persistence failed; newly uploaded object rolled back.',
            updatedAt: nowIso(),
          },
          idToken,
          false,
        );
      } catch {
        // Preserve original persistence error
      }
      throw persistErr;
    }

    await this.store.saveUploadSession(
      { ...session, status: 'COMPLETED', cleanupStatus: 'NOT_NEEDED', updatedAt: nowIso() },
      idToken,
      false,
    );
    await this.recordDocumentAccess(updatedDoc, caller, idToken, {
      action: 'REPLACE_VERSION',
      versionNumber: session.versionNumber,
      summary: `Uploaded replacement v${session.versionNumber} via direct transfer (${validated.safeFileName}); prior versions retained.`,
    });
    await this.recordAudit(caller, idToken, {
      action: 'REPLACE_DOCUMENT_VERSION',
      entityType: 'ComplianceDocument',
      entityId: existing.docId,
      summary: `Replaced "${updatedDoc.title}" with version v${session.versionNumber}.`,
      businessId: updatedDoc.businessId,
    });

    return { document: updatedDoc, version, idempotent: false };
  }

  async abortUploadSession(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    sessionId: string,
    rawBody: unknown,
  ): Promise<{ readonly aborted: boolean; readonly session: ComplianceUploadSessionRecord }> {
    await this.assertActiveUserAccount(caller, idToken);
    const { reason } = validateUploadSessionAbortInput(rawBody ?? {});
    const session = await this.store.getUploadSession(sessionId, idToken);
    if (!session) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Upload session not found.' }, 404);
    }
    if (session.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to abort this upload session.' }, 403);
    }
    if (session.status === 'COMPLETED') {
      throw new ComplianceError(
        { code: 'CONFLICT', message: 'Completed upload session cannot be aborted.' },
        409,
      );
    }
    if (session.status === 'FAILED' || session.status === 'EXPIRED') {
      return { aborted: true, session };
    }

    const rollback = await this.rollbackUploadedStorageObject({
      ownerUid: caller.uid,
      docId: session.docId,
      sessionId: session.sessionId,
      versionNumber: session.versionNumber,
      storageObjectPath: session.storageObjectPath,
      reason: `Upload aborted by client: ${reason}`,
      idToken,
    });

    const updatedSession: ComplianceUploadSessionRecord = {
      ...session,
      status: 'FAILED',
      cleanupStatus: rollback.cleanupStatus,
      failureReason: reason.slice(0, 300),
      updatedAt: nowIso(),
    };
    await this.store.saveUploadSession(updatedSession, idToken, false);
    return { aborted: true, session: updatedSession };
  }

  async uploadDocument(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<{
    readonly document: ComplianceDocumentRecord;
    readonly version: ComplianceDocumentVersionRecord;
  }> {
    await this.assertActiveUserAccount(caller, idToken);
    const input = validateDocumentUploadInput(rawBody);
    await this.assertActiveBusinessMemberForWrite(input.businessId, input.visibility, caller, idToken);
    const validated = validateBinaryUpload({
      fileName: input.fileName,
      mimeType: input.mimeType,
      contentBase64: input.contentBase64,
      maxBytes: MAX_SERVERLESS_PROXY_BYTES,
    });

    const docId = generateComplianceId('doc');
    const versionId = generateComplianceId('ver');
    const objectPath = buildServerControlledObjectPath({
      ownerUid: caller.uid,
      docId,
      versionNumber: 1,
      safeFileName: validated.safeFileName,
    });

    // Fail closed BEFORE writing metadata so we never fabricate successful uploads.
    await this.storageAdapter.putObject({
      objectPath,
      contentType: validated.mimeType,
      bytes: validated.bytes,
      idToken,
    });

    const ts = nowIso();
    const today = getTodayUtcDate();
    const retentionHold = Boolean(input.retentionUntil && input.retentionUntil > today);

    const document: ComplianceDocumentRecord = {
      docId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      title: input.title,
      category: input.category,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: objectPath,
      sha256: validated.sha256,
      currentVersion: 1,
      sharedWithUids: [],
      visibility: input.visibility,
      status: 'ACTIVE',
      ...(input.issuedDate ? { issuedDate: input.issuedDate } : {}),
      ...(input.expiryDate ? { expiryDate: input.expiryDate } : {}),
      ...(input.retentionUntil ? { retentionUntil: input.retentionUntil, retentionHold } : {}),
      provenanceType: 'USER_DECLARATION',
      createdAt: ts,
      updatedAt: ts,
    };

    const version: ComplianceDocumentVersionRecord = {
      versionId,
      docId,
      ownerUid: caller.uid,
      versionNumber: 1,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      sha256: validated.sha256,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: objectPath,
      uploadedByUid: caller.uid,
      ...(input.changeNote ? { changeNote: input.changeNote } : {}),
      createdAt: ts,
    };

    let docCreated = false;
    try {
      await this.store.saveDocument(document, idToken, true);
      docCreated = true;
      await this.store.saveDocumentVersion(version, idToken);
    } catch (persistErr) {
      if (docCreated) {
        try {
          await this.store.deleteDocument(docId, idToken);
        } catch {
          // Best-effort cleanup of half-created document metadata
        }
      }
      await this.rollbackUploadedStorageObject({
        ownerUid: caller.uid,
        docId,
        versionNumber: 1,
        storageObjectPath: objectPath,
        reason: `Firestore metadata save failed after upload: ${persistErr instanceof Error ? persistErr.message : 'unknown error'}`,
        idToken,
      });
      throw persistErr;
    }

    await this.recordDocumentAccess(document, caller, idToken, {
      action: 'UPLOAD',
      versionNumber: 1,
      summary: `Uploaded v1 (${validated.safeFileName}, ${validated.fileSizeBytes} bytes).`,
    });
    await this.recordAudit(caller, idToken, {
      action: 'UPLOAD_DOCUMENT_BINARY',
      entityType: 'ComplianceDocument',
      entityId: docId,
      summary: `Uploaded encrypted-in-transit document "${document.title}" (v1).`,
      businessId: document.businessId,
    });

    return { document, version };
  }

  async replaceDocumentVersion(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<{
    readonly document: ComplianceDocumentRecord;
    readonly version: ComplianceDocumentVersionRecord;
  }> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can replace a version.' }, 403);
    }

    const input = validateDocumentVersionReplaceInput(rawBody);
    const validated = validateBinaryUpload({
      fileName: input.fileName,
      mimeType: input.mimeType,
      contentBase64: input.contentBase64,
      maxBytes: MAX_SERVERLESS_PROXY_BYTES,
    });

    const nextVersionNumber = (existing.currentVersion ?? 0) + 1;
    const versionId = generateComplianceId('ver');
    const objectPath = buildServerControlledObjectPath({
      ownerUid: existing.ownerUid,
      docId: existing.docId,
      versionNumber: nextVersionNumber,
      safeFileName: validated.safeFileName,
    });

    // Store new version at a distinct immutable object path (never overwrite history).
    await this.storageAdapter.putObject({
      objectPath,
      contentType: validated.mimeType,
      bytes: validated.bytes,
      idToken,
    });

    const ts = nowIso();
    const version: ComplianceDocumentVersionRecord = {
      versionId,
      docId: existing.docId,
      ownerUid: existing.ownerUid,
      versionNumber: nextVersionNumber,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      sha256: validated.sha256,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: objectPath,
      uploadedByUid: caller.uid,
      ...(input.changeNote ? { changeNote: input.changeNote } : {}),
      createdAt: ts,
    };

    const updatedDoc: ComplianceDocumentRecord = {
      ...existing,
      fileName: validated.safeFileName,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      storageProvider: this.storageAdapter.providerName,
      storageObjectPath: objectPath,
      sha256: validated.sha256,
      currentVersion: nextVersionNumber,
      status: existing.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
      ...(input.expiryDate !== undefined ? { expiryDate: input.expiryDate } : {}),
      updatedAt: ts,
    };

    try {
      await this.store.saveDocumentVersion(version, idToken);
      await this.store.saveDocument(updatedDoc, idToken, false);
    } catch (persistErr) {
      // Delete ONLY the newly uploaded version object; NEVER touch prior versions.
      await this.rollbackUploadedStorageObject({
        ownerUid: existing.ownerUid,
        docId: existing.docId,
        versionNumber: nextVersionNumber,
        storageObjectPath: objectPath,
        reason: `Firestore version replacement failed after upload: ${persistErr instanceof Error ? persistErr.message : 'unknown error'}`,
        idToken,
      });
      throw persistErr;
    }

    await this.recordDocumentAccess(updatedDoc, caller, idToken, {
      action: 'REPLACE_VERSION',
      versionNumber: nextVersionNumber,
      summary: `Uploaded replacement v${nextVersionNumber} (${validated.safeFileName}); prior versions retained.`,
    });
    await this.recordAudit(caller, idToken, {
      action: 'REPLACE_DOCUMENT_VERSION',
      entityType: 'ComplianceDocument',
      entityId: docId,
      summary: `Replaced "${updatedDoc.title}" with version v${nextVersionNumber}.`,
      businessId: updatedDoc.businessId,
    });

    return { document: updatedDoc, version };
  }

  async listDocumentVersions(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
  ): Promise<ComplianceDocumentVersionRecord[]> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (!(await this.canReadDocument(existing, caller, idToken))) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to view document versions.' }, 403);
    }
    return this.store.listDocumentVersions(docId, idToken);
  }

  private async resolveDocumentVersionTarget(
    doc: ComplianceDocumentRecord,
    idToken: string,
    requestedVersion?: number,
  ): Promise<{
    readonly versionNumber: number;
    readonly fileName: string;
    readonly mimeType: string;
    readonly fileSizeBytes: number;
    readonly sha256?: string;
    readonly storageObjectPath: string;
  }> {
    if (requestedVersion !== undefined) {
      const versions = await this.store.listDocumentVersions(doc.docId, idToken);
      const match = versions.find((v) => v.versionNumber === requestedVersion);
      if (!match) {
        throw new ComplianceError(
          { code: 'NOT_FOUND', message: `Document version v${requestedVersion} was not found.` },
          404,
        );
      }
      return {
        versionNumber: match.versionNumber,
        fileName: match.fileName,
        mimeType: match.mimeType,
        fileSizeBytes: match.fileSizeBytes,
        sha256: match.sha256,
        storageObjectPath: match.storageObjectPath,
      };
    }

    if (!doc.storageObjectPath || !isBinaryStorageProvider(doc.storageProvider)) {
      throw new ComplianceError(
        {
          code: 'NOT_FOUND',
          message: 'This vault entry contains metadata only and has no stored binary file.',
        },
        404,
      );
    }
    return {
      versionNumber: doc.currentVersion ?? 1,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      fileSizeBytes: doc.fileSizeBytes,
      ...(doc.sha256 ? { sha256: doc.sha256 } : {}),
      storageObjectPath: doc.storageObjectPath,
    };
  }

  async issueDocumentDownloadTicket(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<ComplianceDownloadTicket> {
    await this.assertActiveUserAccount(caller, idToken);
    const doc = await this.store.getDocument(docId, idToken);
    if (!doc) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (!(await this.canReadDocument(doc, caller, idToken))) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to access this document.' }, 403);
    }
    const input = validateDownloadTicketInput(rawBody);
    const target = await this.resolveDocumentVersionTarget(doc, idToken, input.versionNumber);
    if (input.action === 'preview' && !isPreviewableMimeType(target.mimeType)) {
      throw new ComplianceError(
        {
          code: 'VALIDATION_ERROR',
          message: `Inline preview is not supported for ${target.mimeType}. Use download instead.`,
        },
        400,
      );
    }

    const isS3PresignedProvider = this.storageAdapter.providerName === 'BACKBLAZE_B2_S3';
    if (isS3PresignedProvider && !this.storageAdapter.isConfigured()) {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Document vault storage is not configured in this environment.' },
        503,
      );
    }

    const transferMode: 'PROXY' | 'DIRECT_STORAGE' =
      isS3PresignedProvider || target.fileSizeBytes > MAX_SERVERLESS_PROXY_BYTES
        ? 'DIRECT_STORAGE'
        : 'PROXY';
    const ticketTtlSeconds = isS3PresignedProvider
      ? PRESIGNED_GET_TTL_SECONDS
      : DOWNLOAD_TICKET_TTL_SECONDS;
    let directStorageUrl: string | undefined;
    let directAuthScheme: 'PRESIGNED' | 'Firebase' | undefined;
    if (this.storageAdapter.isConfigured()) {
      const presigned = await this.storageAdapter.createPresignedGetUrl({
        objectPath: target.storageObjectPath,
        expiresInSeconds: ticketTtlSeconds,
        responseContentDisposition: buildSafeContentDisposition(
          input.action === 'preview' ? 'inline' : 'attachment',
          target.fileName,
        ),
        responseContentType: target.mimeType,
      });
      directStorageUrl = presigned.url;
      directAuthScheme = presigned.authHeaderScheme;
    }

    const ticket = this.ticketService.issueTicket({
      docId: doc.docId,
      versionNumber: target.versionNumber,
      recipientUid: caller.uid,
      action: input.action,
      ttlSeconds: ticketTtlSeconds,
      transferMode,
      ...(directStorageUrl ? { directStorageUrl } : {}),
      ...(directAuthScheme ? { directAuthScheme } : {}),
      fileName: target.fileName,
      mimeType: target.mimeType,
      fileSizeBytes: target.fileSizeBytes,
      ...(target.sha256 ? { sha256: target.sha256 } : {}),
    });

    await this.recordDocumentAccess(doc, caller, idToken, {
      action: 'ISSUE_TICKET',
      versionNumber: target.versionNumber,
      summary: `Issued short-lived ${input.action} ticket (${transferMode}) for v${target.versionNumber}.`,
    });

    return ticket;
  }

  async fetchDocumentBinary(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    options: {
      readonly mode: 'download' | 'preview';
      readonly versionNumber?: number;
      readonly ticket?: string;
    },
  ): Promise<{
    readonly bytes: Buffer;
    readonly contentType: string;
    readonly contentDisposition: string;
    readonly versionNumber: number;
    readonly fileName: string;
  }> {
    await this.assertActiveUserAccount(caller, idToken);
    let resolvedVersion = options.versionNumber;
    if (options.ticket) {
      const claims = this.ticketService.verifyTicket({
        ticket: options.ticket,
        expectedDocId: docId,
        expectedVersionNumber: options.versionNumber,
        expectedRecipientUid: caller.uid,
        expectedAction: options.mode,
      });
      resolvedVersion = claims.versionNumber;
    }

    const doc = await this.store.getDocument(docId, idToken);
    if (!doc) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (!(await this.canReadDocument(doc, caller, idToken))) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to access this document.' }, 403);
    }

    const target = await this.resolveDocumentVersionTarget(doc, idToken, resolvedVersion);
    if (options.mode === 'preview' && !isPreviewableMimeType(target.mimeType)) {
      throw new ComplianceError(
        {
          code: 'VALIDATION_ERROR',
          message: `Inline preview is not supported for ${target.mimeType}. Download the file instead.`,
        },
        400,
      );
    }

    if (target.fileSizeBytes > MAX_SERVERLESS_PROXY_BYTES) {
      throw new ComplianceError(
        {
          code: 'PAYLOAD_TOO_LARGE',
          message:
            'Document exceeds the 3 MB serverless proxy ceiling. Request a download ticket and use DIRECT_STORAGE authenticated transfer.',
        },
        413,
      );
    }

    const obj = await this.storageAdapter.getObject({
      objectPath: target.storageObjectPath,
      idToken,
    });

    await this.recordDocumentAccess(doc, caller, idToken, {
      action: options.mode === 'preview' ? 'PREVIEW' : 'DOWNLOAD',
      versionNumber: target.versionNumber,
      summary: `${options.mode === 'preview' ? 'Previewed' : 'Downloaded'} v${target.versionNumber} (${target.fileName}).`,
    });

    return {
      bytes: obj.bytes,
      contentType: target.mimeType,
      contentDisposition: buildSafeContentDisposition(
        options.mode === 'preview' ? 'inline' : 'attachment',
        target.fileName,
      ),
      versionNumber: target.versionNumber,
      fileName: target.fileName,
    };
  }

  async shareDocument(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can share this document.' }, 403);
    }
    const { recipientUid } = validateDocumentShareInput(rawBody);
    const current = Array.isArray(existing.sharedWithUids) ? [...existing.sharedWithUids] : [];
    if (recipientUid === existing.ownerUid) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: 'Document owner already has full access.', field: 'recipientUid' },
        400,
      );
    }
    if (!current.includes(recipientUid)) {
      if (current.length >= MAX_SHARED_RECIPIENTS) {
        throw new ComplianceError(
          {
            code: 'VALIDATION_ERROR',
            message: `Maximum of ${MAX_SHARED_RECIPIENTS} authorised recipients reached.`,
          },
          400,
        );
      }
      current.push(recipientUid);
    }
    const updated: ComplianceDocumentRecord = {
      ...existing,
      sharedWithUids: current,
      updatedAt: nowIso(),
    };
    await this.store.saveDocument(updated, idToken, false);
    await this.recordDocumentAccess(updated, caller, idToken, {
      action: 'SHARE',
      versionNumber: updated.currentVersion,
      summary: `Granted private read access to recipient ${recipientUid}.`,
    });
    return updated;
  }

  async revokeDocumentShare(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    recipientUid: string,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can revoke sharing.' }, 403);
    }
    const current = Array.isArray(existing.sharedWithUids) ? existing.sharedWithUids : [];
    const next = current.filter((uid) => uid !== recipientUid);
    const updated: ComplianceDocumentRecord = {
      ...existing,
      sharedWithUids: next,
      updatedAt: nowIso(),
    };
    await this.store.saveDocument(updated, idToken, false);
    await this.recordDocumentAccess(updated, caller, idToken, {
      action: 'REVOKE_SHARE',
      versionNumber: updated.currentVersion,
      summary: `Revoked private read access for recipient ${recipientUid}.`,
    });
    return updated;
  }

  async archiveDocument(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can archive this document.' }, 403);
    }
    const input = validateDocumentArchiveInput(rawBody);
    const ts = nowIso();
    const today = getTodayUtcDate();
    const nextRetentionUntil = input.retentionUntil ?? existing.retentionUntil;
    const retentionHold = Boolean(nextRetentionUntil && nextRetentionUntil > today);

    const updated: ComplianceDocumentRecord = {
      ...existing,
      status: 'ARCHIVED',
      archivedAt: ts,
      archiveReason: input.reason,
      ...(nextRetentionUntil ? { retentionUntil: nextRetentionUntil, retentionHold } : {}),
      updatedAt: ts,
    };
    await this.store.saveDocument(updated, idToken, false);
    await this.recordDocumentAccess(updated, caller, idToken, {
      action: 'ARCHIVE',
      versionNumber: updated.currentVersion,
      summary: `Archived document (${input.reason}). Historical versions retained.`,
    });
    await this.recordAudit(caller, idToken, {
      action: 'ARCHIVE_DOCUMENT',
      entityType: 'ComplianceDocument',
      entityId: docId,
      summary: `Archived document "${updated.title}".`,
      businessId: updated.businessId,
    });
    return updated;
  }

  async listDocumentAccessLogs(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
  ): Promise<ComplianceDocumentAccessLogRecord[]> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can view access history.' }, 403);
    }
    return this.store.listDocumentAccessLogs(docId, idToken);
  }

  async updateDocument(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    docId: string,
    rawBody: unknown,
  ): Promise<ComplianceDocumentRecord> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document metadata not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can update this record.' }, 403);
    }
    const patch = validateDocumentUpdateInput(rawBody);
    const nextVisibility = patch.visibility ?? existing.visibility;
    if (nextVisibility === 'BUSINESS_MEMBERS') {
      await this.assertActiveBusinessMemberForWrite(existing.businessId, nextVisibility, caller, idToken);
    }
    const updated: ComplianceDocumentRecord = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.storageRefUrl !== undefined ? { storageRefUrl: patch.storageRefUrl } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.issuedDate !== undefined ? { issuedDate: patch.issuedDate } : {}),
      ...(patch.expiryDate !== undefined ? { expiryDate: patch.expiryDate } : {}),
      ...(patch.checklistId !== undefined ? { checklistId: patch.checklistId } : {}),
      ...(patch.checklistItemId !== undefined ? { checklistItemId: patch.checklistItemId } : {}),
      ...(patch.renewalRequired !== undefined ? { renewalRequired: patch.renewalRequired } : {}),
      ...(patch.preparationNotes !== undefined ? { preparationNotes: patch.preparationNotes } : {}),
      updatedAt: nowIso(),
    };
    await this.store.saveDocument(updated, idToken, false);
    return updated;
  }

  async deleteDocument(caller: VerifiedFirebaseCaller, idToken: string, docId: string): Promise<void> {
    await this.assertActiveUserAccount(caller, idToken);
    const existing = await this.store.getDocument(docId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Document metadata not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Only the document owner can delete this record.' }, 403);
    }
    const today = getTodayUtcDate();
    if (existing.retentionHold === true || (existing.retentionUntil && existing.retentionUntil > today)) {
      throw new ComplianceError(
        {
          code: 'CONFLICT',
          message: existing.retentionUntil
            ? `Document is under retention hold until ${existing.retentionUntil} and cannot be deleted yet.`
            : 'Document is under active retention hold and cannot be deleted.',
        },
        409,
      );
    }

    // Remove stored version objects only after retention policy check passes.
    if (isBinaryStorageProvider(existing.storageProvider)) {
      const versions = await this.store.listDocumentVersions(docId, idToken);
      for (const v of versions) {
        await this.storageAdapter.deleteObject({ objectPath: v.storageObjectPath, idToken });
      }
      if (versions.length === 0 && existing.storageObjectPath) {
        await this.storageAdapter.deleteObject({ objectPath: existing.storageObjectPath, idToken });
      }
    }

    await this.recordDocumentAccess(existing, caller, idToken, {
      action: 'DELETE',
      versionNumber: existing.currentVersion,
      summary: `Deleted document "${existing.title}" after retention policy check.`,
    });
    await this.store.deleteDocument(docId, idToken);
    await this.recordAudit(caller, idToken, {
      action: 'DELETE_DOCUMENT_METADATA',
      entityType: 'ComplianceDocument',
      entityId: docId,
      summary: `Removed document: ${existing.title}`,
      businessId: existing.businessId,
    });
  }

  async listRenewals(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceRenewalRecord[]> {
    const rows = await this.store.listRenewalsByOwner(caller.uid, idToken);
    const today = getTodayUtcDate();
    return rows.map((r) => ({ ...r, status: deriveRenewalStatus(r, today) }));
  }

  async createRenewal(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceRenewalRecord> {
    const input = validateRenewalCreateInput(rawBody);
    const ts = nowIso();
    const renewalId = generateComplianceId('ren');
    const initialStatus = deriveRenewalStatus({
      expiryDate: input.expiryDate,
      reminderDaysBefore: input.reminderDaysBefore,
      status: 'UPCOMING',
    });
    const renewal: ComplianceRenewalRecord = {
      renewalId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.docId ? { docId: input.docId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      category: input.category,
      title: input.title,
      expiryDate: input.expiryDate,
      reminderDaysBefore: input.reminderDaysBefore,
      reminderScheduleDays: input.reminderScheduleDays,
      ...(input.checklistSteps ? { checklistSteps: input.checklistSteps } : {}),
      renewalHistory: [],
      status: initialStatus,
      ...(input.notes ? { notes: input.notes } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveRenewal(renewal, idToken, true);
    if (initialStatus === 'DUE_SOON' || initialStatus === 'OVERDUE') {
      await this.emitNotification(
        {
          recipientUid: caller.uid,
          businessId: renewal.businessId,
          category: 'COMPLIANCE_RENEWAL',
          title: `Renewal ${initialStatus === 'OVERDUE' ? 'overdue' : 'due soon'}: ${renewal.title}`,
          body: `Target expiry date is ${renewal.expiryDate}. Confirm renewal terms on the official portal.`,
          relatedEntityId: renewalId,
          createdAt: ts,
        },
        idToken,
        initialStatus === 'OVERDUE' ? 'CRITICAL' : 'WARNING',
      );
    }
    return renewal;
  }

  async updateRenewal(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    renewalId: string,
    rawBody: unknown,
  ): Promise<ComplianceRenewalRecord> {
    const existing = await this.store.getRenewal(renewalId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Renewal record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this renewal.' }, 403);
    }
    const patch = validateRenewalUpdateInput(rawBody);
    const ts = nowIso();
    const existingHistory: ComplianceRenewalHistoryEntry[] = Array.isArray(existing.renewalHistory)
      ? [...existing.renewalHistory]
      : [];
    let lastRenewedAt = existing.lastRenewedAt;
    if (patch.status === 'RENEWED' && existing.status !== 'RENEWED') {
      lastRenewedAt = ts;
      existingHistory.push({
        renewedAt: ts,
        previousExpiryDate: existing.expiryDate,
        nextExpiryDate: patch.expiryDate ?? existing.expiryDate,
        ...(patch.renewalNote ? { note: patch.renewalNote } : {}),
      });
    }
    const updated: ComplianceRenewalRecord = {
      ...existing,
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.expiryDate !== undefined ? { expiryDate: patch.expiryDate } : {}),
      ...(patch.reminderDaysBefore !== undefined ? { reminderDaysBefore: patch.reminderDaysBefore } : {}),
      ...(patch.reminderScheduleDays !== undefined ? { reminderScheduleDays: patch.reminderScheduleDays } : {}),
      ...(patch.checklistSteps !== undefined ? { checklistSteps: patch.checklistSteps } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      renewalHistory: existingHistory,
      ...(lastRenewedAt ? { lastRenewedAt } : {}),
      updatedAt: ts,
    };
    await this.store.saveRenewal(updated, idToken, false);
    if (patch.status === 'RENEWED' && existing.status !== 'RENEWED') {
      await this.emitNotification(
        {
          recipientUid: caller.uid,
          businessId: updated.businessId,
          category: 'COMPLIANCE_RENEWAL',
          title: `Renewal completed: ${updated.title}`,
          body: `Recorded renewal history. Next tracked expiry date: ${updated.expiryDate}.`,
          relatedEntityId: renewalId,
          createdAt: ts,
        },
        idToken,
        'INFO',
      );
    }
    return updated;
  }

  async listFilings(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceFilingRecord[]> {
    return this.store.listFilingsByOwner(caller.uid, idToken);
  }

  async createFiling(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceFilingRecord> {
    const input = validateFilingCreateInput(rawBody);
    const ts = nowIso();
    const filingId = generateComplianceId('fil');
    const initialHistory: ComplianceStatusHistoryEntry[] = [
      {
        status: input.status,
        changedAt: ts,
        actorUid: caller.uid,
        note: `Created ${input.recordType.toLowerCase()} tracker record.`,
      },
    ];
    const filing: ComplianceFilingRecord = {
      filingId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      recordType: input.recordType,
      ...(input.filingCategory ? { filingCategory: input.filingCategory } : {}),
      title: input.title,
      authorityName: input.authorityName,
      ...(input.portalUrl ? { portalUrl: input.portalUrl } : {}),
      ...(input.periodLabel ? { periodLabel: input.periodLabel } : {}),
      ...(input.referenceNumber ? { referenceNumber: input.referenceNumber } : {}),
      ...(input.dueDate ? { dueDate: input.dueDate } : {}),
      ...(input.submittedDate ? { submittedDate: input.submittedDate } : {}),
      ...(input.followUpDate ? { followUpDate: input.followUpDate } : {}),
      ...(input.expectedResponseDate ? { expectedResponseDate: input.expectedResponseDate } : {}),
      ...(input.requiredDocuments ? { requiredDocuments: input.requiredDocuments } : {}),
      ...(input.linkedDocIds ? { linkedDocIds: input.linkedDocIds } : {}),
      status: input.status,
      authorityVerificationStatus: input.referenceNumber ? 'USER_RECORDED_REF' : 'UNVERIFIED',
      ...(input.remarks ? { remarks: input.remarks } : {}),
      ...(input.rejectionReason ? { rejectionReason: input.rejectionReason } : {}),
      statusHistory: initialHistory,
      ...(input.notes ? { notes: input.notes } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveFiling(filing, idToken, true);
    await this.recordAudit(caller, idToken, {
      action: 'CREATE_FILING',
      entityType: 'ComplianceFiling',
      entityId: filingId,
      summary: `Created ${filing.recordType?.toLowerCase() ?? 'filing'} tracker entry: ${filing.title}`,
      businessId: filing.businessId,
    });
    return filing;
  }

  async updateFiling(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    filingId: string,
    rawBody: unknown,
  ): Promise<ComplianceFilingRecord> {
    const existing = await this.store.getFiling(filingId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance filing not found.' }, 404);
    }
    const admin = this.isAdmin(caller);
    if (existing.ownerUid !== caller.uid && !admin) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this filing.' }, 403);
    }
    const patch = validateFilingUpdateInput(rawBody, admin);
    const ts = nowIso();
    const nextRef = patch.referenceNumber !== undefined ? patch.referenceNumber : existing.referenceNumber;
    const nextAuthVerification =
      admin && patch.authorityVerificationStatus
        ? patch.authorityVerificationStatus
        : existing.authorityVerificationStatus === 'ADMIN_REVIEWED'
          ? 'ADMIN_REVIEWED'
          : nextRef
            ? 'USER_RECORDED_REF'
            : 'UNVERIFIED';

    const history: ComplianceStatusHistoryEntry[] = Array.isArray(existing.statusHistory)
      ? [...existing.statusHistory]
      : [];
    if (patch.status !== undefined && patch.status !== existing.status) {
      history.push({
        status: patch.status,
        changedAt: ts,
        actorUid: caller.uid,
        ...(patch.statusNote
          ? { note: patch.statusNote }
          : patch.status === 'REJECTED' && patch.rejectionReason
            ? { note: `Rejected: ${patch.rejectionReason}` }
            : {}),
      });
    }

    const updated: ComplianceFilingRecord = {
      ...existing,
      ...(patch.recordType !== undefined ? { recordType: patch.recordType } : {}),
      ...(patch.filingCategory !== undefined ? { filingCategory: patch.filingCategory } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.portalUrl !== undefined ? { portalUrl: patch.portalUrl } : {}),
      ...(patch.periodLabel !== undefined ? { periodLabel: patch.periodLabel } : {}),
      ...(patch.referenceNumber !== undefined ? { referenceNumber: patch.referenceNumber } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.submittedDate !== undefined ? { submittedDate: patch.submittedDate } : {}),
      ...(patch.followUpDate !== undefined ? { followUpDate: patch.followUpDate } : {}),
      ...(patch.expectedResponseDate !== undefined ? { expectedResponseDate: patch.expectedResponseDate } : {}),
      ...(patch.requiredDocuments !== undefined ? { requiredDocuments: patch.requiredDocuments } : {}),
      ...(patch.linkedDocIds !== undefined ? { linkedDocIds: patch.linkedDocIds } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      authorityVerificationStatus: nextAuthVerification,
      ...(patch.remarks !== undefined ? { remarks: patch.remarks } : {}),
      ...(patch.rejectionReason !== undefined ? { rejectionReason: patch.rejectionReason } : {}),
      statusHistory: history,
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt: ts,
    };
    await this.store.saveFiling(updated, idToken, false);
    if (
      updated.status === 'SUBMITTED_BY_USER' ||
      updated.status === 'ACKNOWLEDGED' ||
      updated.status === 'REJECTED'
    ) {
      await this.emitNotification(
        {
          recipientUid: caller.uid,
          businessId: updated.businessId,
          category: 'COMPLIANCE_FILING',
          title:
            updated.status === 'REJECTED'
              ? `Filing marked rejected: ${updated.title}`
              : updated.status === 'ACKNOWLEDGED'
                ? `Filing acknowledged: ${updated.title}`
                : `Filing marked submitted: ${updated.title}`,
          body:
            updated.status === 'REJECTED'
              ? `Rejection recorded${updated.rejectionReason ? `: ${updated.rejectionReason}` : ''}. Review remarks and re-file on the official portal.`
              : 'Status recorded by user. Keep the official acknowledgement receipt in your vault.',
          relatedEntityId: filingId,
          createdAt: updated.updatedAt,
        },
        idToken,
        updated.status === 'REJECTED' ? 'CRITICAL' : 'INFO',
      );
    }
    return updated;
  }

  async listDeadlines(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceDeadlineRecord[]> {
    const rows = await this.store.listDeadlinesByOwner(caller.uid, idToken);
    const today = getTodayUtcDate();
    return rows.map((d) => ({ ...d, status: deriveDeadlineStatus(d, today) }));
  }

  async createDeadline(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceDeadlineRecord> {
    const input = validateDeadlineCreateInput(rawBody);
    const ts = nowIso();
    const deadlineId = generateComplianceId('ddl');
    const computedStatus = deriveDeadlineStatus({ dueDate: input.dueDate, status: 'SCHEDULED' });
    const deadline: ComplianceDeadlineRecord = {
      deadlineId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      ...(input.requirementId ? { requirementId: input.requirementId } : {}),
      ...(input.linkedFilingId ? { linkedFilingId: input.linkedFilingId } : {}),
      ...(input.linkedRenewalId ? { linkedRenewalId: input.linkedRenewalId } : {}),
      title: input.title,
      dueDate: input.dueDate,
      category: input.category,
      priority: input.priority,
      recurrence: input.recurrence,
      ...(input.reminderDaysBefore !== undefined ? { reminderDaysBefore: input.reminderDaysBefore } : {}),
      status: computedStatus,
      provenanceType: 'USER_DECLARATION',
      ...(input.notes ? { notes: input.notes } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    await this.store.saveDeadline(deadline, idToken, true);
    if (computedStatus === 'OVERDUE' || computedStatus === 'DUE_SOON') {
      await this.emitNotification(
        {
          recipientUid: caller.uid,
          businessId: deadline.businessId,
          category: 'COMPLIANCE_DEADLINE',
          title: `Compliance deadline ${computedStatus === 'OVERDUE' ? 'overdue' : 'due soon'}: ${deadline.title}`,
          body: `Target date: ${deadline.dueDate}. Verify statutory requirements directly with the authority.`,
          relatedEntityId: deadlineId,
          createdAt: ts,
        },
        idToken,
        computedStatus === 'OVERDUE' ? 'CRITICAL' : 'WARNING',
      );
    }
    return deadline;
  }

  async updateDeadline(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    deadlineId: string,
    rawBody: unknown,
  ): Promise<ComplianceDeadlineRecord & { readonly nextRecurringDeadline?: ComplianceDeadlineRecord }> {
    const existing = await this.store.getDeadline(deadlineId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance deadline not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this deadline.' }, 403);
    }
    const patch = validateDeadlineUpdateInput(rawBody);
    const ts = nowIso();
    const isCompletingNow = patch.status === 'COMPLETED' && existing.status !== 'COMPLETED';
    const effectiveRecurrence = patch.recurrence ?? existing.recurrence ?? 'NONE';
    const updated: ComplianceDeadlineRecord = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.recurrence !== undefined ? { recurrence: patch.recurrence } : {}),
      ...(patch.reminderDaysBefore !== undefined ? { reminderDaysBefore: patch.reminderDaysBefore } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(isCompletingNow ? { completedAt: ts } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt: ts,
    };
    await this.store.saveDeadline(updated, idToken, false);

    let nextRecurringDeadline: ComplianceDeadlineRecord | undefined;
    if (isCompletingNow && effectiveRecurrence !== 'NONE') {
      const nextDueDate = computeNextRecurrenceDate(updated.dueDate, effectiveRecurrence);
      if (nextDueDate) {
        const nextStatus = deriveDeadlineStatus({ dueDate: nextDueDate, status: 'SCHEDULED' });
        nextRecurringDeadline = {
          deadlineId: generateComplianceId('ddl'),
          ownerUid: caller.uid,
          ...(updated.businessId ? { businessId: updated.businessId } : {}),
          ...(updated.requirementId ? { requirementId: updated.requirementId } : {}),
          title: updated.title,
          dueDate: nextDueDate,
          category: updated.category,
          priority: updated.priority ?? 'MEDIUM',
          recurrence: effectiveRecurrence,
          ...(updated.reminderDaysBefore !== undefined ? { reminderDaysBefore: updated.reminderDaysBefore } : {}),
          status: nextStatus,
          provenanceType: updated.provenanceType,
          ...(updated.notes ? { notes: updated.notes } : {}),
          createdAt: ts,
          updatedAt: ts,
        };
        await this.store.saveDeadline(nextRecurringDeadline, idToken, true);
        await this.emitNotification(
          {
            recipientUid: caller.uid,
            businessId: updated.businessId,
            category: 'COMPLIANCE_DEADLINE',
            title: `Next recurring deadline scheduled: ${updated.title}`,
            body: `Completed ${updated.dueDate}. Next ${effectiveRecurrence.toLowerCase()} occurrence scheduled for ${nextDueDate}.`,
            relatedEntityId: nextRecurringDeadline.deadlineId,
            createdAt: ts,
          },
          idToken,
          'INFO',
        );
      }
    }

    return nextRecurringDeadline ? { ...updated, nextRecurringDeadline } : updated;
  }

  async exportCalendarIcs(caller: VerifiedFirebaseCaller, idToken: string): Promise<string> {
    const [deadlines, renewals] = await Promise.all([
      this.listDeadlines(caller, idToken),
      this.listRenewals(caller, idToken),
    ]);
    return buildComplianceCalendarIcs(deadlines, renewals, {
      calendarName: 'VEPARI AI Compliance Calendar',
    });
  }

  async listNotifications(
    caller: VerifiedFirebaseCaller,
    idToken: string,
  ): Promise<ComplianceInAppNotificationRecord[]> {
    if (!this.store.listNotificationsByOwner) return [];
    return this.store.listNotificationsByOwner(caller.uid, idToken);
  }

  async updateNotification(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    notificationId: string,
    rawBody: unknown,
  ): Promise<ComplianceInAppNotificationRecord> {
    if (!this.store.getNotification || !this.store.saveNotification) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Notification store unavailable.' }, 404);
    }
    const existing = await this.store.getNotification(notificationId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance notification not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this notification.' }, 403);
    }
    const patch = validateNotificationUpdateInput(rawBody);
    const updated: ComplianceInAppNotificationRecord = {
      ...existing,
      ...(patch.read !== undefined ? { read: patch.read } : {}),
      ...(patch.dismissed !== undefined ? { dismissed: patch.dismissed } : {}),
      updatedAt: nowIso(),
    };
    await this.store.saveNotification(updated, idToken, false);
    return updated;
  }

  getReferralDirectory(): ComplianceReferralDirectoryResponse {
    return {
      externalVerificationStatus: 'DEFERRED_NOT_CONFIGURED',
      disclosure:
        'VEPARI AI does not fabricate individual Chartered Accountants, Company Secretaries, or lawyers, nor claim third-party professional credential verification. Below are structured professional categories, real curated institutions from Phase 09 Network, and Phase 10 Mentorship pathways. External professional verification APIs are deferred.',
      professionalCategories: CURATED_PROFESSIONAL_CATEGORIES,
      curatedNetworkOrganisations: CURATED_ORGANISATIONS.map((org) => ({
        organisationId: org.organisationId,
        organisationName: org.organisationName,
        organisationType: org.organisationType,
        countryCode: org.countryCode,
        jurisdiction: org.jurisdiction,
        officialWebsite: org.officialWebsite,
        verificationStatus: org.verificationStatus,
        lastVerifiedDate: org.lastVerifiedDate,
      })),
      mentorshipCategories: MENTOR_CATEGORIES.map((cat) => ({
        id: cat,
        label: cat
          .replace(/_/g, ' ')
          .toLowerCase()
          .replace(/\b\w/g, (ch) => ch.toUpperCase()),
        href: `/app/mentorship?category=${encodeURIComponent(cat)}`,
      })),
    };
  }

  async listReferrals(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceReferralRecord[]> {
    if (!this.store.listReferralsByOwner) return [];
    return this.store.listReferralsByOwner(caller.uid, idToken);
  }

  async createReferral(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    rawBody: unknown,
  ): Promise<ComplianceReferralRecord> {
    const input = validateReferralCreateInput(rawBody);
    const ts = nowIso();
    const referralId = generateComplianceId('ref');
    const referral: ComplianceReferralRecord = {
      referralId,
      ownerUid: caller.uid,
      ...(input.businessId ? { businessId: input.businessId } : {}),
      category: input.category,
      contactName: input.contactName,
      ...(input.organisationName ? { organisationName: input.organisationName } : {}),
      connectionSource: input.connectionSource,
      ...(input.connectionRefId ? { connectionRefId: input.connectionRefId } : {}),
      verificationStatus: input.verificationStatus,
      status: input.status,
      ...(input.relatedRequirementIds ? { relatedRequirementIds: input.relatedRequirementIds } : {}),
      ...(input.followUpDate ? { followUpDate: input.followUpDate } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      statusHistory: [
        {
          status: input.status,
          changedAt: ts,
          actorUid: caller.uid,
          note: `Recorded ${input.connectionSource.toLowerCase().replace(/_/g, ' ')} compliance connection.`,
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    };
    if (this.store.saveReferral) {
      await this.store.saveReferral(referral, idToken, true);
    }
    await this.recordAudit(caller, idToken, {
      action: 'CREATE_REFERRAL',
      entityType: 'ComplianceReferral',
      entityId: referralId,
      summary: `Created compliance professional referral record for ${referral.contactName} (${referral.category}).`,
      businessId: referral.businessId,
    });
    return referral;
  }

  async updateReferral(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    referralId: string,
    rawBody: unknown,
  ): Promise<ComplianceReferralRecord> {
    if (!this.store.getReferral || !this.store.saveReferral) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Referral store unavailable.' }, 404);
    }
    const existing = await this.store.getReferral(referralId, idToken);
    if (!existing) {
      throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance referral record not found.' }, 404);
    }
    if (existing.ownerUid !== caller.uid) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to modify this referral.' }, 403);
    }
    const patch = validateReferralUpdateInput(rawBody);
    const ts = nowIso();
    const history: ComplianceStatusHistoryEntry[] = Array.isArray(existing.statusHistory)
      ? [...existing.statusHistory]
      : [];
    if (patch.status !== undefined && patch.status !== existing.status) {
      history.push({
        status: patch.status,
        changedAt: ts,
        actorUid: caller.uid,
        ...(patch.statusNote ? { note: patch.statusNote } : {}),
      });
    }
    const updated: ComplianceReferralRecord = {
      ...existing,
      ...(patch.organisationName !== undefined ? { organisationName: patch.organisationName } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.followUpDate !== undefined ? { followUpDate: patch.followUpDate } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      statusHistory: history,
      updatedAt: ts,
    };
    await this.store.saveReferral(updated, idToken, false);
    return updated;
  }

  async listAuditLogs(caller: VerifiedFirebaseCaller, idToken: string): Promise<ComplianceAuditLogRecord[]> {
    return this.store.listAuditLogsByActor(caller.uid, idToken);
  }

  getCrossPillarContext(): ComplianceCrossPillarContext {
    let edpProgrammesCount = 0;
    let capitalOpportunitiesCount = 0;
    try {
      edpProgrammesCount = edpRepository.listProgrammes().length;
    } catch {
      edpProgrammesCount = 0;
    }
    try {
      capitalOpportunitiesCount = capitalRepository.listOpportunities().length;
    } catch {
      capitalOpportunitiesCount = 0;
    }

    return {
      supportedCountriesCount: ALL_ISO_COUNTRIES.length,
      supportedLanguagesCount: SUPPORTED_LANGUAGES.length,
      taxonomyAvailable: true,
      edpProgrammesCount,
      capitalOpportunitiesCount,
      networkOrganisationsCount: CURATED_ORGANISATIONS.length,
      mentorshipCategoriesCount: MENTOR_CATEGORIES.length,
      phase03PolicyPortalsCount: OFFICIAL_POLICY_PORTAL_DIRECTORY.length,
      monitoringFeedDisclosure:
        'Phase 03 Official Policy Portal Directory is linked for official portal references. Automated live external regulatory feed polling and email/SMS delivery are deferred.',
      links: [
        {
          label: 'Legacy Paperwork Vault',
          href: '/app/paperwork',
          pillar: 'PAPERWORK',
          summary: 'Access your existing Phase 03/04 business paperwork records alongside this hub.',
        },
        {
          label: 'Connect with Ecosystem Organisations & Peers',
          href: '/app/network',
          pillar: 'NETWORK',
          summary: `Browse ${CURATED_ORGANISATIONS.length} curated chambers, institutions, and verified business peers.`,
        },
        {
          label: 'Find Compliance & Business Mentors',
          href: '/app/mentorship',
          pillar: 'MENTORSHIP',
          summary: `Explore mentorship across ${MENTOR_CATEGORIES.length} structured categories including governance and operations.`,
        },
        {
          label: 'Capital Readiness & Funding Schemes',
          href: '/app/capital',
          pillar: 'CAPITAL',
          summary: `Review ${capitalOpportunitiesCount} funding opportunities whose applications require clean compliance records.`,
        },
        {
          label: 'EDP Training & Readiness',
          href: '/app/edp',
          pillar: 'EDP',
          summary: `Explore ${edpProgrammesCount} entrepreneurship development programmes supporting business formalisation.`,
        },
      ],
    };
  }

  async getAiPreparationAssistance(
    idToken: string | undefined,
    rawBody: unknown,
    caller?: VerifiedFirebaseCaller,
  ): Promise<ComplianceAiAssistanceResponse> {
    const input = validateAiAssistInput(rawBody);

    let profileContext: ComplianceProfileRecord | undefined;
    if (input.profileId && caller && idToken) {
      const profile = await this.store.getProfile(input.profileId, idToken);
      if (!profile) {
        throw new ComplianceError({ code: 'NOT_FOUND', message: 'Compliance profile not found.' }, 404);
      }
      if (profile.ownerUid !== caller.uid) {
        throw new ComplianceError({ code: 'FORBIDDEN', message: 'Not authorised to use another user profile.' }, 403);
      }
      profileContext = profile;
    }

    const effectiveCountry = profileContext?.countryCode ?? input.countryCode;
    const reqs = await this.listRequirements(effectiveCountry, idToken);
    const lowerPrompt = input.prompt.toLowerCase();

    const matched = reqs.filter((r) => {
      const hay = `${r.title} ${r.category} ${r.authorityName} ${r.summary} ${r.deadlineRule ?? ''}`.toLowerCase();
      return lowerPrompt
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .some((word) => hay.includes(word));
    });

    const applicabilityEval = profileContext
      ? evaluateComplianceApplicability(profileContext, reqs)
      : undefined;

    const refs = (matched.length > 0 ? matched : reqs).slice(0, 5);
    const documentChecklistHints = Array.from(
      new Set(refs.flatMap((r) => r.requiredDocumentHints)),
    ).slice(0, 10);

    const applicabilityExplanations = applicabilityEval
      ? applicabilityEval.matches.slice(0, 6).map((m) => ({
          requirementId: m.requirementId,
          title: m.title,
          applicability: m.applicability,
          plainLanguageExplanation: m.rationale.join(' '),
          ...(m.deadlineRule ? { deadlineRule: m.deadlineRule } : {}),
          officialSourceUrl: m.officialSourceUrl,
        }))
      : refs.map((r) => ({
          requirementId: r.requirementId,
          title: r.title,
          applicability: 'VERIFICATION_REQUIRED',
          plainLanguageExplanation: r.summary,
          ...(r.deadlineRule ? { deadlineRule: r.deadlineRule } : {}),
          officialSourceUrl: r.officialSourceUrl,
        }));

    const missingBusinessInformation = applicabilityEval
      ? applicabilityEval.missingInformation
      : [
          'No business compliance profile was selected; select a saved profile to tailor applicability explanations and detect missing jurisdiction or registration details.',
        ];

    const filingProcessSummary = [
      '1. Confirm applicability and prerequisites using your saved Business Profile and the official government portal references below.',
      '2. Assemble required supporting documents and record metadata in the Compliance Document Vault.',
      '3. Complete and submit the statutory application or return directly on the official government portal (VEPARI AI never submits forms to government portals on your behalf).',
      '4. Record the acknowledgement/reference number, submission date, and follow-up dates in the Filings & Applications Tracker and add recurring deadlines to the Compliance Calendar.',
    ];

    const deadlineGuidance = refs
      .filter((r) => r.deadlineRule || r.renewalRule)
      .map(
        (r) =>
          `${r.title}: ${r.deadlineRule ?? 'Check official portal for exact due dates.'}${r.renewalRule ? ` Renewal: ${r.renewalRule}` : ''}`,
      );

    return {
      mode: 'DETERMINISTIC_PREPARATION_HELPER',
      liveGenerativeAiStatus: 'UNAVAILABLE_NOT_CONFIGURED',
      statusMessage:
        'Live generative AI compliance chat is not configured in this environment. Below is a deterministic, profile-aware preparation guide grounded exclusively in VEPARI AI verified official portal references.',
      promptReceived: input.prompt,
      disclaimer: COMPLIANCE_LEGAL_DISCLAIMER,
      ...(profileContext
        ? {
            profileContextUsed: {
              profileId: profileContext.profileId,
              businessName: profileContext.businessName,
              countryCode: profileContext.countryCode,
              jurisdiction: profileContext.jurisdiction,
              entityType: profileContext.entityType,
            },
          }
        : {}),
      applicabilityExplanations,
      missingBusinessInformation,
      filingProcessSummary,
      deadlineGuidance:
        deadlineGuidance.length > 0
          ? deadlineGuidance
          : ['Confirm exact filing and renewal due dates directly on the official authority portals listed below.'],
      verifiedVsUnverifiedNotice:
        'Official portal URLs and requirement summaries below are curated from official government websites. Statutory penalty amounts, exact live fee schedules, and real-time circular amendments are marked UNAVAILABLE and must be verified on the official portal or with a licensed professional.',
      preparationSteps: [
        'Confirm your exact business entity structure, jurisdiction/subdivision, and turnover/headcount bands in Business Profile.',
        'Open the official government portal references below to verify current rules, active forms, fees, and statutory due dates.',
        'Organise required supporting document metadata inside your Private Document Vault before filing.',
        'Track your submission reference number in Filings & Applications and consult a qualified professional before relying on legal interpretations.',
      ],
      documentChecklistHints,
      officialReferences: refs.map((r) => ({
        title: r.title,
        authorityName: r.authorityName,
        officialSourceUrl: r.officialSourceUrl,
      })),
      professionalHelpLinks: [
        { label: 'Network: Trade Bodies & Service Providers', href: '/app/network', pillar: 'NETWORK' },
        { label: 'Mentorship: Governance & Strategy Mentors', href: '/app/mentorship', pillar: 'MENTORSHIP' },
        { label: 'Legacy Paperwork Vault', href: '/app/paperwork', pillar: 'PAPERWORK' },
        { label: 'Capital Pillar Readiness', href: '/app/capital', pillar: 'CAPITAL' },
      ],
    };
  }

  async getWorkspaceSummary(
    caller: VerifiedFirebaseCaller,
    idToken: string,
    countryCode?: string,
  ): Promise<ComplianceWorkspaceSummary> {
    const [
      profiles,
      checklists,
      documents,
      renewals,
      filings,
      deadlines,
      requirements,
      portals,
      changes,
      notifications,
      referrals,
    ] = await Promise.all([
      this.listProfiles(caller, idToken),
      this.listChecklists(caller, idToken),
      this.listDocuments(caller, idToken),
      this.listRenewals(caller, idToken),
      this.listFilings(caller, idToken),
      this.listDeadlines(caller, idToken),
      this.listRequirements(countryCode, idToken),
      this.listPortals(countryCode, idToken),
      this.listRegulatoryChanges(countryCode, idToken),
      this.listNotifications(caller, idToken),
      this.listReferrals(caller, idToken),
    ]);

    const activeChecklists = checklists.filter((c) => c.status !== 'ARCHIVED');
    const totalItems = activeChecklists.reduce((acc, c) => acc + c.totalItems, 0);
    const completedItems = activeChecklists.reduce((acc, c) => acc + c.completedItems, 0);
    const checklistCompletionPercent =
      totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

    return {
      profilesCount: profiles.length,
      checklistsCount: checklists.length,
      checklistCompletionPercent,
      documentsCount: documents.length,
      expiringSoonCount: renewals.filter((r) => r.status === 'DUE_SOON' || r.status === 'OVERDUE').length,
      overdueDeadlinesCount: deadlines.filter((d) => d.status === 'OVERDUE').length,
      activeFilingsCount: filings.filter(
        (f) => f.status !== 'CLOSED' && f.status !== 'CANCELLED',
      ).length,
      activeRequirementsCount: requirements.length,
      activePortalsCount: portals.length,
      regulatoryChangesCount: changes.length,
      unreadNotificationsCount: notifications.filter((n) => !n.read && !n.dismissed).length,
      referralsCount: referrals.length,
      legalDisclaimer: COMPLIANCE_LEGAL_DISCLAIMER,
    };
  }
}

export const complianceService = new ComplianceService();
