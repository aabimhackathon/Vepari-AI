import { getFirebaseAuth } from '../../lib/firebase/index.ts';
import {
  ComplianceApiError,
  looksLikeHtmlResponse,
  normalizeComplianceClientPath,
  parseComplianceApiResponse,
  requireCompliancePathId,
  type ComplianceApiErrorKind,
} from './complianceResponseParser.ts';

export {
  ComplianceApiError,
  normalizeComplianceClientPath,
  parseComplianceApiResponse,
  requireCompliancePathId,
  type ComplianceApiErrorKind,
};

export interface ComplianceSummaryDto {
  readonly profilesCount: number;
  readonly checklistsCount: number;
  readonly checklistCompletionPercent: number;
  readonly documentsCount: number;
  readonly expiringSoonCount: number;
  readonly overdueDeadlinesCount: number;
  readonly activeFilingsCount: number;
  readonly activeRequirementsCount: number;
  readonly activePortalsCount: number;
  readonly regulatoryChangesCount: number;
  readonly unreadNotificationsCount?: number;
  readonly referralsCount?: number;
  readonly legalDisclaimer: string;
}

export interface ComplianceJurisdictionDirectoryDto {
  readonly registryVersion: string;
  readonly registryVerifiedDate: string;
  readonly totalCountriesSupported: number;
  readonly countries: readonly {
    readonly alpha2: string;
    readonly name: string;
    readonly defaultCurrencyCode: string;
    readonly hasLoadedSubdivisions: boolean;
    readonly subdivisionCount: number;
    readonly subdivisionStandard: string | null;
  }[];
  readonly selectedCountryCode: string;
  readonly subdivisions: readonly {
    readonly code: string;
    readonly name: string;
    readonly category: string;
    readonly effectiveDate: string | null;
  }[];
  readonly expansionNote: string;
}

export interface ComplianceProfileDto {
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly businessName: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly subdivisionCode?: string;
  readonly localJurisdiction?: string;
  readonly operatingJurisdictions?: readonly string[];
  readonly entityType: string;
  readonly lifecycleStage: string;
  readonly sectorCode?: string;
  readonly businessActivity?: string;
  readonly industryLabels?: readonly string[];
  readonly employeeBand: string;
  readonly annualTurnoverBand: string;
  readonly currencyCode: string;
  readonly flags: readonly string[];
  readonly existingRegistrations?: readonly string[];
  readonly versionNumber?: number;
  readonly provenanceType: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceProfileVersionDto {
  readonly versionId: string;
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly versionNumber: number;
  readonly changeSummary: string;
  readonly snapshot: {
    readonly businessName: string;
    readonly countryCode: string;
    readonly jurisdiction: string;
    readonly subdivisionCode?: string;
    readonly localJurisdiction?: string;
    readonly entityType: string;
    readonly lifecycleStage: string;
    readonly employeeBand: string;
    readonly annualTurnoverBand: string;
    readonly flags: readonly string[];
    readonly existingRegistrations?: readonly string[];
  };
  readonly createdAt: string;
}

export interface ComplianceRequirementVersionEntryDto {
  readonly versionNumber: number;
  readonly effectiveDate: string;
  readonly verifiedDate: string;
  readonly summary: string;
}

export interface ComplianceRequirementDto {
  readonly requirementId: string;
  readonly title: string;
  readonly category: string;
  readonly countryCode: string;
  readonly jurisdictionScope: string;
  readonly stateCodes?: readonly string[];
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly summary: string;
  readonly frequency: string;
  readonly deadlineRule?: string;
  readonly renewalRule?: string;
  readonly penaltyGuidance?: string;
  readonly penaltyProvenance?: 'OFFICIAL_FACT' | 'UNAVAILABLE';
  readonly applicableEntityTypes: readonly string[];
  readonly triggerFlags: readonly string[];
  readonly requiredDocumentHints: readonly string[];
  readonly dependsOnRequirementIds?: readonly string[];
  readonly effectiveDate?: string;
  readonly versionNumber?: number;
  readonly versionHistory?: readonly ComplianceRequirementVersionEntryDto[];
  readonly provenanceType: string;
  readonly verificationStatus: string;
  readonly lastVerifiedDate: string;
  readonly status: string;
  readonly disclaimer: string;
}

export interface CompliancePortalDto {
  readonly portalId: string;
  readonly name: string;
  readonly authorityName: string;
  readonly countryCode: string;
  readonly jurisdictionScope: string;
  readonly category: string;
  readonly purpose?: string;
  readonly applicableBusinessCategories?: readonly string[];
  readonly prerequisites?: readonly string[];
  readonly relatedRequirementIds?: readonly string[];
  readonly officialUrl: string;
  readonly description: string;
  readonly provenanceType?: string;
  readonly verificationStatus?: string;
  readonly lastVerifiedDate: string;
  readonly status: string;
}

export interface ApplicabilityMatchDto {
  readonly requirementId: string;
  readonly title: string;
  readonly category: string;
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly applicability: 'LIKELY_APPLICABLE' | 'CONDITIONAL_CHECK_REQUIRED' | 'NOT_APPLICABLE';
  readonly rationale: readonly string[];
  readonly triggeredByInputs?: readonly string[];
  readonly missingInformation?: readonly string[];
  readonly deadlineRule?: string;
  readonly renewalRule?: string;
  readonly dependsOnRequirementIds?: readonly string[];
  readonly provenanceType: string;
  readonly verificationStatus: string;
  readonly lastVerifiedDate: string;
  readonly requiredDocumentHints: readonly string[];
}

export interface ComplianceAssessmentDto {
  readonly assessmentId: string;
  readonly profileId: string;
  readonly countryCode: string;
  readonly engineVersion: string;
  readonly matchedRequirementIds: readonly string[];
  readonly conditionalRequirementIds: readonly string[];
  readonly notApplicableRequirementIds?: readonly string[];
  readonly missingInformation?: readonly string[];
  readonly summary: string;
  readonly disclaimer: string;
  readonly createdAt: string;
}

export interface ComplianceChecklistDto {
  readonly checklistId: string;
  readonly profileId: string;
  readonly title: string;
  readonly countryCode: string;
  readonly status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  readonly totalItems: number;
  readonly completedItems: number;
  readonly updatedAt: string;
}

export interface ComplianceChecklistItemDto {
  readonly itemId: string;
  readonly checklistId: string;
  readonly requirementId?: string;
  readonly title: string;
  readonly notes?: string;
  readonly priority: 'HIGH' | 'MEDIUM' | 'LOW';
  readonly status: string;
  readonly dueDate?: string;
  readonly assigneeName?: string;
  readonly completionEvidence?: string;
  readonly linkedDocId?: string;
  readonly requiredDocuments?: readonly string[];
  readonly dependsOnRequirementIds?: readonly string[];
  readonly missingInfoHints?: readonly string[];
}

export interface ComplianceDocumentRequirementTemplateDto {
  readonly templateId: string;
  readonly title: string;
  readonly category: string;
  readonly countryCode: string;
  readonly applicableRequirementIds: readonly string[];
  readonly preparationInstructions: readonly string[];
  readonly templateOutline: readonly string[];
  readonly renewalGuidance: string;
  readonly officialSourceUrl: string;
  readonly provenanceType: string;
  readonly verificationStatus: string;
  readonly lastVerifiedDate: string;
}

export interface ComplianceDocumentDto {
  readonly docId: string;
  readonly businessId?: string;
  readonly requirementId?: string;
  readonly checklistId?: string;
  readonly checklistItemId?: string;
  readonly title: string;
  readonly category: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly storageRefUrl?: string;
  readonly storageProvider?: 'BACKBLAZE_B2_S3' | 'FIREBASE_STORAGE_REST' | 'METADATA_ONLY';
  readonly storageObjectPath?: string;
  readonly sha256?: string;
  readonly currentVersion?: number;
  readonly sharedWithUids?: readonly string[];
  readonly visibility: 'PRIVATE' | 'BUSINESS_MEMBERS';
  readonly status: string;
  readonly issuedDate?: string;
  readonly expiryDate?: string;
  readonly renewalRequired?: boolean;
  readonly preparationNotes?: string;
  readonly retentionUntil?: string;
  readonly retentionHold?: boolean;
  readonly archivedAt?: string;
  readonly archiveReason?: string;
  readonly provenanceType: string;
  readonly updatedAt: string;
}

export interface ComplianceDocumentVersionDto {
  readonly versionId: string;
  readonly docId: string;
  readonly versionNumber: number;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly sha256: string;
  readonly uploadedByUid: string;
  readonly changeNote?: string;
  readonly createdAt: string;
}

export interface ComplianceDocumentAccessLogDto {
  readonly accessId: string;
  readonly docId: string;
  readonly actorUid: string;
  readonly action: string;
  readonly versionNumber?: number;
  readonly summary: string;
  readonly createdAt: string;
}

export interface ComplianceStorageStatusDto {
  readonly provider: string;
  readonly providerKey?: 'b2' | 'firebase';
  readonly bucket: string;
  readonly bucketConfigured?: boolean;
  readonly endpoint?: string;
  readonly endpointConfigured?: boolean;
  readonly region?: string;
  readonly credentialsConfigured?: boolean;
  readonly configured: boolean;
  readonly connectivityStatus?: string;
  readonly liveProbeStatus: string;
  readonly authMode: string;
  readonly maxUploadBytes: number;
  readonly maxProxyBytes?: number;
  readonly directTransferSupported?: boolean;
  readonly ticketSigningConfigured?: boolean;
  readonly previewableMimeTypes: readonly string[];
  readonly notes: string;
}

export interface ComplianceUploadAuthorizationDto {
  readonly sessionId: string;
  readonly docId: string;
  readonly operation: 'CREATE' | 'REPLACE_VERSION';
  readonly versionNumber: number;
  readonly storageObjectPath: string;
  readonly uploadUrl: string;
  readonly httpMethod: 'PUT' | 'POST';
  readonly authHeaderScheme: 'PRESIGNED' | 'Firebase';
  readonly requiredHeaders: Readonly<Record<string, string>>;
  readonly uploadToken: string;
  readonly maxBytes: number;
  readonly expiresAt: string;
  readonly ttlSeconds: number;
}

export interface ComplianceDownloadTicketDto {
  readonly ticket: string;
  readonly url: string;
  readonly docId: string;
  readonly versionNumber: number;
  readonly action: 'download' | 'preview';
  readonly expiresAt: string;
  readonly ttlSeconds: number;
  readonly transferMode?: 'PROXY' | 'DIRECT_STORAGE';
  readonly directStorageUrl?: string;
  readonly directAuthScheme?: 'PRESIGNED' | 'Firebase';
  readonly fileName?: string;
  readonly mimeType?: string;
  readonly fileSizeBytes?: number;
  readonly sha256?: string;
}

export interface ComplianceRenewalHistoryEntryDto {
  readonly renewedAt: string;
  readonly previousExpiryDate: string;
  readonly nextExpiryDate: string;
  readonly note?: string;
}

export interface ComplianceRenewalDto {
  readonly renewalId: string;
  readonly docId?: string;
  readonly requirementId?: string;
  readonly category?: 'DOCUMENT_EXPIRY' | 'LICENCE_RENEWAL' | 'REGISTRATION_RENEWAL';
  readonly title: string;
  readonly expiryDate: string;
  readonly reminderDaysBefore: number;
  readonly reminderScheduleDays?: readonly number[];
  readonly checklistSteps?: readonly string[];
  readonly renewalHistory?: readonly ComplianceRenewalHistoryEntryDto[];
  readonly lastRenewedAt?: string;
  readonly status: string;
  readonly notes?: string;
}

export interface ComplianceStatusHistoryEntryDto {
  readonly status: string;
  readonly changedAt: string;
  readonly actorUid: string;
  readonly note?: string;
}

export interface ComplianceFilingDto {
  readonly filingId: string;
  readonly requirementId?: string;
  readonly recordType?: 'FILING' | 'APPLICATION';
  readonly filingCategory?: string;
  readonly title: string;
  readonly authorityName: string;
  readonly portalUrl?: string;
  readonly periodLabel?: string;
  readonly referenceNumber?: string;
  readonly dueDate?: string;
  readonly submittedDate?: string;
  readonly followUpDate?: string;
  readonly expectedResponseDate?: string;
  readonly requiredDocuments?: readonly string[];
  readonly linkedDocIds?: readonly string[];
  readonly status: string;
  readonly authorityVerificationStatus: string;
  readonly remarks?: string;
  readonly rejectionReason?: string;
  readonly statusHistory?: readonly ComplianceStatusHistoryEntryDto[];
  readonly notes?: string;
}

export interface ComplianceDeadlineDto {
  readonly deadlineId: string;
  readonly requirementId?: string;
  readonly linkedFilingId?: string;
  readonly linkedRenewalId?: string;
  readonly title: string;
  readonly dueDate: string;
  readonly category: string;
  readonly priority?: 'HIGH' | 'MEDIUM' | 'LOW';
  readonly recurrence?: 'NONE' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';
  readonly reminderDaysBefore?: number;
  readonly completedAt?: string;
  readonly status: string;
  readonly provenanceType: string;
  readonly notes?: string;
  readonly nextRecurringDeadline?: ComplianceDeadlineDto;
}

export interface ComplianceRegulatoryChangeDto {
  readonly changeId: string;
  readonly title: string;
  readonly countryCode: string;
  readonly authorityName: string;
  readonly category: string;
  readonly summary: string;
  readonly impactSummary?: string;
  readonly affectedJurisdictions?: readonly string[];
  readonly affectedIndustries?: readonly string[];
  readonly affectedRequirementIds?: readonly string[];
  readonly effectiveDate?: string;
  readonly officialSourceUrl: string;
  readonly severity: string;
  readonly provenanceType?: string;
  readonly sourceType?: 'OFFICIAL_PORTAL' | 'UNVERIFIED_REPORT';
  readonly verificationStatus: string;
  readonly publishedDate: string;
}

export interface ComplianceAssessedRegulatoryChangeDto extends ComplianceRegulatoryChangeDto {
  readonly businessRelevance: 'HIGH' | 'MEDIUM' | 'LOW' | 'GENERAL';
  readonly relevanceReasons: readonly string[];
  readonly reviewStatus: 'NEW' | 'UNDER_REVIEW' | 'ACKNOWLEDGED' | 'NOT_APPLICABLE';
  readonly impactNotes?: string;
  readonly reviewedAt?: string;
}

export interface ComplianceAssessedChangesResponseDto {
  readonly changes: readonly ComplianceAssessedRegulatoryChangeDto[];
  readonly evaluatedProfileId?: string;
  readonly evaluatedProfileName?: string;
  readonly phase03PolicyPortals: readonly {
    readonly code: string;
    readonly authorityName: string;
    readonly ministryOrBody: string;
    readonly jurisdiction: string;
    readonly officialPortalUrl: string;
    readonly topic: string;
    readonly description: string;
  }[];
  readonly monitoringFeedDisclosure: string;
}

export interface ComplianceRegulatoryChangeReviewDto {
  readonly reviewId: string;
  readonly changeId: string;
  readonly reviewStatus: 'NEW' | 'UNDER_REVIEW' | 'ACKNOWLEDGED' | 'NOT_APPLICABLE';
  readonly impactNotes?: string;
  readonly reviewedAt: string;
}

export interface ComplianceInAppNotificationDto {
  readonly notificationId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly category: 'COMPLIANCE_DEADLINE' | 'COMPLIANCE_RENEWAL' | 'COMPLIANCE_FILING' | 'REGULATORY_CHANGE';
  readonly title: string;
  readonly body: string;
  readonly relatedEntityId: string;
  readonly severity: 'INFO' | 'WARNING' | 'CRITICAL';
  readonly read: boolean;
  readonly dismissed: boolean;
  readonly deliveryChannel: 'IN_APP_ONLY';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceReferralDirectoryDto {
  readonly externalVerificationStatus: 'DEFERRED_NOT_CONFIGURED';
  readonly disclosure: string;
  readonly professionalCategories: readonly {
    readonly categoryId: string;
    readonly name: string;
    readonly scope: string;
    readonly relevantComplianceCategories: readonly string[];
    readonly whenToConsult: string;
    readonly verificationDisclosure: string;
  }[];
  readonly curatedNetworkOrganisations: readonly {
    readonly organisationId: string;
    readonly organisationName: string;
    readonly organisationType: string;
    readonly countryCode: string;
    readonly jurisdiction: string;
    readonly officialWebsite: string;
    readonly verificationStatus: string;
    readonly lastVerifiedDate: string;
  }[];
  readonly mentorshipCategories: readonly {
    readonly id: string;
    readonly label: string;
    readonly href: string;
  }[];
}

export interface ComplianceReferralDto {
  readonly referralId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly category: string;
  readonly contactName: string;
  readonly organisationName?: string;
  readonly connectionSource: 'PHASE_09_NETWORK' | 'PHASE_10_MENTORSHIP' | 'USER_RECORDED';
  readonly connectionRefId?: string;
  readonly verificationStatus: 'CURATED_INSTITUTION' | 'USER_RECORDED' | 'UNVERIFIED';
  readonly status: 'DRAFT' | 'REQUESTED' | 'CONNECTED' | 'ENGAGED' | 'COMPLETED' | 'CLOSED';
  readonly relatedRequirementIds?: readonly string[];
  readonly followUpDate?: string;
  readonly notes?: string;
  readonly statusHistory?: readonly ComplianceStatusHistoryEntryDto[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceCrossPillarDto {
  readonly supportedCountriesCount: number;
  readonly supportedLanguagesCount: number;
  readonly taxonomyAvailable: boolean;
  readonly edpProgrammesCount: number;
  readonly capitalOpportunitiesCount: number;
  readonly networkOrganisationsCount: number;
  readonly mentorshipCategoriesCount: number;
  readonly phase03PolicyPortalsCount?: number;
  readonly monitoringFeedDisclosure?: string;
  readonly links: readonly {
    readonly label: string;
    readonly href: string;
    readonly pillar: string;
    readonly summary: string;
  }[];
}

export interface ComplianceAiAssistDto {
  readonly mode: 'DETERMINISTIC_PREPARATION_HELPER';
  readonly liveGenerativeAiStatus: 'UNAVAILABLE_NOT_CONFIGURED';
  readonly statusMessage: string;
  readonly promptReceived: string;
  readonly disclaimer: string;
  readonly profileContextUsed?: {
    readonly profileId: string;
    readonly businessName: string;
    readonly countryCode: string;
    readonly jurisdiction: string;
    readonly entityType: string;
  };
  readonly applicabilityExplanations?: readonly {
    readonly requirementId: string;
    readonly title: string;
    readonly applicability: string;
    readonly plainLanguageExplanation: string;
    readonly deadlineRule?: string;
    readonly officialSourceUrl: string;
  }[];
  readonly missingBusinessInformation?: readonly string[];
  readonly filingProcessSummary?: readonly string[];
  readonly deadlineGuidance?: readonly string[];
  readonly verifiedVsUnverifiedNotice?: string;
  readonly preparationSteps: readonly string[];
  readonly documentChecklistHints: readonly string[];
  readonly officialReferences: readonly {
    readonly title: string;
    readonly authorityName: string;
    readonly officialSourceUrl: string;
  }[];
  readonly professionalHelpLinks: readonly {
    readonly label: string;
    readonly href: string;
    readonly pillar: string;
  }[];
}

const requirePathId = requireCompliancePathId;
const looksLikeHtml = looksLikeHtmlResponse;

async function getIdTokenOrThrow(): Promise<string> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user) {
    throw new ComplianceApiError({
      message: 'Please sign in with a verified account to access Compliance Intelligence.',
      status: 401,
      code: 'UNAUTHENTICATED',
      endpoint: '/api/compliance',
      kind: 'AUTH',
    });
  }
  return user.getIdToken();
}

async function requestJson<T>(
  path: string,
  options?: { readonly method?: string; readonly body?: unknown },
): Promise<T> {
  const token = await getIdTokenOrThrow();
  const normalizedPath = normalizeComplianceClientPath(path);
  const endpoint = `/api/compliance/${normalizedPath}`;
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: options?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch (err) {
    throw new ComplianceApiError({
      message:
        err instanceof Error && err.message
          ? `Network error contacting Compliance API (${endpoint}): ${err.message}`
          : `Network error contacting Compliance API (${endpoint}).`,
      status: 0,
      code: 'NETWORK_ERROR',
      endpoint,
      kind: 'NETWORK',
    });
  }

  return parseComplianceApiResponse<T>(res, endpoint);
}

export const complianceApiClient = {
  getSummary: (countryCode?: string) =>
    requestJson<ComplianceSummaryDto>(
      countryCode ? `summary?countryCode=${encodeURIComponent(countryCode)}` : 'summary',
    ),
  getCrossPillar: () => requestJson<ComplianceCrossPillarDto>('cross-pillar'),
  getJurisdictions: (countryCode?: string) =>
    requestJson<ComplianceJurisdictionDirectoryDto>(
      countryCode ? `jurisdictions?countryCode=${encodeURIComponent(countryCode)}` : 'jurisdictions',
    ),
  listDocumentCatalog: (countryCode?: string) =>
    requestJson<ComplianceDocumentRequirementTemplateDto[]>(
      countryCode ? `document-catalog?countryCode=${encodeURIComponent(countryCode)}` : 'document-catalog',
    ),
  listRequirements: (countryCode?: string) =>
    requestJson<ComplianceRequirementDto[]>(
      countryCode ? `requirements?countryCode=${encodeURIComponent(countryCode)}` : 'requirements',
    ),
  listPortals: (countryCode?: string) =>
    requestJson<CompliancePortalDto[]>(
      countryCode ? `portals?countryCode=${encodeURIComponent(countryCode)}` : 'portals',
    ),
  listRegulatoryChanges: (countryCode?: string) =>
    requestJson<ComplianceRegulatoryChangeDto[]>(
      countryCode
        ? `regulatory-changes?countryCode=${encodeURIComponent(countryCode)}`
        : 'regulatory-changes',
    ),
  listRegulatoryChangesAssessed: (countryCode?: string, profileId?: string) => {
    const params = new URLSearchParams();
    if (countryCode) params.set('countryCode', countryCode);
    if (profileId) params.set('profileId', profileId);
    const qs = params.toString();
    return requestJson<ComplianceAssessedChangesResponseDto>(
      qs ? `regulatory-changes/assessed?${qs}` : 'regulatory-changes/assessed',
    );
  },
  saveRegulatoryChangeReview: (changeId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceRegulatoryChangeReviewDto>(
      `regulatory-changes/${requirePathId(changeId, 'changeId')}/review`,
      { method: 'POST', body },
    ),
  listProfiles: () => requestJson<ComplianceProfileDto[]>('profiles'),
  saveProfile: (body: Record<string, unknown>) =>
    requestJson<ComplianceProfileDto>('profiles', { method: 'POST', body }),
  listProfileVersions: (profileId: string) =>
    requestJson<ComplianceProfileVersionDto[]>(
      `profiles/${requirePathId(profileId, 'profileId')}/versions`,
    ),
  runAssessment: (profileId: string) =>
    requestJson<{
      readonly assessment: ComplianceAssessmentDto;
      readonly matches: readonly ApplicabilityMatchDto[];
      readonly notApplicableMatches: readonly ApplicabilityMatchDto[];
      readonly missingInformation: readonly string[];
    }>(`profiles/${requirePathId(profileId, 'profileId')}/assess`, { method: 'POST' }),
  listAssessments: () => requestJson<ComplianceAssessmentDto[]>('assessments'),
  listChecklists: () => requestJson<ComplianceChecklistDto[]>('checklists'),
  createChecklist: (body: Record<string, unknown>) =>
    requestJson<{
      readonly checklist: ComplianceChecklistDto;
      readonly items: readonly ComplianceChecklistItemDto[];
    }>('checklists', { method: 'POST', body }),
  updateChecklist: (checklistId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceChecklistDto>(`checklists/${requirePathId(checklistId, 'checklistId')}`, {
      method: 'PATCH',
      body,
    }),
  listChecklistItems: (checklistId: string) =>
    requestJson<ComplianceChecklistItemDto[]>(
      `checklists/${requirePathId(checklistId, 'checklistId')}/items`,
    ),
  addChecklistItem: (checklistId: string, body: Record<string, unknown>) =>
    requestJson<{
      readonly item: ComplianceChecklistItemDto;
      readonly checklist: ComplianceChecklistDto;
    }>(`checklists/${requirePathId(checklistId, 'checklistId')}/items`, { method: 'POST', body }),
  updateChecklistItem: (checklistId: string, itemId: string, body: Record<string, unknown>) =>
    requestJson<{
      readonly item: ComplianceChecklistItemDto;
      readonly checklist: ComplianceChecklistDto;
    }>(
      `checklists/${requirePathId(checklistId, 'checklistId')}/items/${requirePathId(itemId, 'itemId')}`,
      { method: 'PATCH', body },
    ),
  getStorageStatus: () => requestJson<ComplianceStorageStatusDto>('storage/status'),
  listDocuments: () => requestJson<ComplianceDocumentDto[]>('documents'),
  createDocument: (body: Record<string, unknown>) =>
    requestJson<ComplianceDocumentDto>('documents', { method: 'POST', body }),
  updateDocument: (docId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceDocumentDto>(`documents/${requirePathId(docId, 'docId')}`, {
      method: 'PATCH',
      body,
    }),
  initUploadSession: (body: Record<string, unknown>) =>
    requestJson<ComplianceUploadAuthorizationDto>('documents/upload-sessions', { method: 'POST', body }),
  initVersionUploadSession: (docId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceUploadAuthorizationDto>(
      `documents/${requirePathId(docId, 'docId')}/version-sessions`,
      { method: 'POST', body },
    ),
  finalizeUploadSession: (sessionId: string, uploadToken: string) =>
    requestJson<{
      readonly document: ComplianceDocumentDto;
      readonly version: ComplianceDocumentVersionDto;
      readonly idempotent: boolean;
    }>(`documents/upload-sessions/${requirePathId(sessionId, 'sessionId')}/finalize`, {
      method: 'POST',
      body: { uploadToken },
    }),
  abortUploadSession: (sessionId: string, reason?: string) =>
    requestJson<{ readonly aborted: boolean }>(
      `documents/upload-sessions/${requirePathId(sessionId, 'sessionId')}/abort`,
      { method: 'POST', body: reason ? { reason } : {} },
    ),
  async uploadDocumentDirect(
    file: File,
    meta: {
      readonly title: string;
      readonly category: string;
      readonly mimeType: string;
      readonly visibility?: 'PRIVATE' | 'BUSINESS_MEMBERS';
      readonly businessId?: string;
      readonly requirementId?: string;
      readonly issuedDate?: string;
      readonly expiryDate?: string;
      readonly retentionUntil?: string;
      readonly changeNote?: string;
    },
  ): Promise<{
    readonly document: ComplianceDocumentDto;
    readonly version: ComplianceDocumentVersionDto;
  }> {
    const auth = await complianceApiClient.initUploadSession({
      ...meta,
      fileName: file.name,
      fileSizeBytes: file.size,
    });
    const uploadHeaders: Record<string, string> = { ...auth.requiredHeaders };
    if (auth.authHeaderScheme !== 'PRESIGNED') {
      const token = await getIdTokenOrThrow();
      uploadHeaders.Authorization = `${auth.authHeaderScheme} ${token}`;
    }
    try {
      const uploadRes = await fetch(auth.uploadUrl, {
        method: auth.httpMethod,
        headers: uploadHeaders,
        body: file,
      });
      if (!uploadRes.ok) {
        throw new Error(`Direct storage upload failed (HTTP ${uploadRes.status}).`);
      }
    } catch (err) {
      await complianceApiClient
        .abortUploadSession(
          auth.sessionId,
          err instanceof Error ? err.message : 'Direct storage upload failed.',
        )
        .catch(() => undefined);
      throw err;
    }
    const finalized = await complianceApiClient.finalizeUploadSession(auth.sessionId, auth.uploadToken);
    return { document: finalized.document, version: finalized.version };
  },
  async replaceDocumentVersionDirect(
    docId: string,
    file: File,
    meta: {
      readonly mimeType: string;
      readonly changeNote?: string;
      readonly expiryDate?: string;
    },
  ): Promise<{
    readonly document: ComplianceDocumentDto;
    readonly version: ComplianceDocumentVersionDto;
  }> {
    const auth = await complianceApiClient.initVersionUploadSession(docId, {
      ...meta,
      fileName: file.name,
      fileSizeBytes: file.size,
    });
    const uploadHeaders: Record<string, string> = { ...auth.requiredHeaders };
    if (auth.authHeaderScheme !== 'PRESIGNED') {
      const token = await getIdTokenOrThrow();
      uploadHeaders.Authorization = `${auth.authHeaderScheme} ${token}`;
    }
    try {
      const uploadRes = await fetch(auth.uploadUrl, {
        method: auth.httpMethod,
        headers: uploadHeaders,
        body: file,
      });
      if (!uploadRes.ok) {
        throw new Error(`Direct storage version upload failed (HTTP ${uploadRes.status}).`);
      }
    } catch (err) {
      await complianceApiClient
        .abortUploadSession(
          auth.sessionId,
          err instanceof Error ? err.message : 'Direct storage version upload failed.',
        )
        .catch(() => undefined);
      throw err;
    }
    const finalized = await complianceApiClient.finalizeUploadSession(auth.sessionId, auth.uploadToken);
    return { document: finalized.document, version: finalized.version };
  },
  uploadDocument: (body: Record<string, unknown>) =>
    requestJson<{
      readonly document: ComplianceDocumentDto;
      readonly version: ComplianceDocumentVersionDto;
    }>('documents/upload', { method: 'POST', body }),
  replaceDocumentVersion: (docId: string, body: Record<string, unknown>) =>
    requestJson<{
      readonly document: ComplianceDocumentDto;
      readonly version: ComplianceDocumentVersionDto;
    }>(`documents/${requirePathId(docId, 'docId')}/versions`, { method: 'POST', body }),
  listDocumentVersions: (docId: string) =>
    requestJson<ComplianceDocumentVersionDto[]>(
      `documents/${requirePathId(docId, 'docId')}/versions`,
    ),
  listDocumentAccessLogs: (docId: string) =>
    requestJson<ComplianceDocumentAccessLogDto[]>(
      `documents/${requirePathId(docId, 'docId')}/access-logs`,
    ),
  shareDocument: (docId: string, recipientUid: string) =>
    requestJson<ComplianceDocumentDto>(`documents/${requirePathId(docId, 'docId')}/share`, {
      method: 'POST',
      body: { recipientUid },
    }),
  revokeDocumentShare: (docId: string, recipientUid: string) =>
    requestJson<ComplianceDocumentDto>(
      `documents/${requirePathId(docId, 'docId')}/share/${requirePathId(recipientUid, 'recipientUid')}`,
      { method: 'DELETE' },
    ),
  archiveDocument: (docId: string, reason: string, retentionUntil?: string) =>
    requestJson<ComplianceDocumentDto>(`documents/${requirePathId(docId, 'docId')}/archive`, {
      method: 'POST',
      body: { reason, ...(retentionUntil ? { retentionUntil } : {}) },
    }),
  issueDownloadTicket: (docId: string, action: 'download' | 'preview', versionNumber?: number) =>
    requestJson<ComplianceDownloadTicketDto>(
      `documents/${requirePathId(docId, 'docId')}/download-ticket`,
      { method: 'POST', body: { action, ...(versionNumber ? { versionNumber } : {}) } },
    ),
  async fetchDocumentBlob(
    docId: string,
    mode: 'download' | 'preview',
    versionNumber?: number,
  ): Promise<{ readonly blob: Blob; readonly contentType: string; readonly fileName: string }> {
    const token = await getIdTokenOrThrow();
    const ticket = await complianceApiClient.issueDownloadTicket(docId, mode, versionNumber);

    if (ticket.transferMode === 'DIRECT_STORAGE' && ticket.directStorageUrl) {
      const directHeaders: Record<string, string> = {};
      if (ticket.directAuthScheme === 'Firebase') {
        directHeaders.Authorization = `Firebase ${token}`;
      }
      const directRes = await fetch(
        ticket.directStorageUrl,
        Object.keys(directHeaders).length > 0 ? { headers: directHeaders } : undefined,
      );
      if (!directRes.ok) {
        throw new Error(`Direct document ${mode} failed (HTTP ${directRes.status}).`);
      }
      const buffer = await directRes.arrayBuffer();
      if (ticket.sha256 && typeof crypto !== 'undefined' && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', buffer);
        const actualHex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        if (actualHex !== ticket.sha256) {
          throw new Error('Downloaded document failed SHA-256 integrity verification.');
        }
      }
      const contentType =
        ticket.mimeType ?? directRes.headers.get('content-type') ?? 'application/octet-stream';
      const blob = new Blob([buffer], { type: contentType });
      return {
        blob,
        contentType,
        fileName: ticket.fileName ?? `document-${docId}`,
      };
    }

    const res = await fetch(ticket.url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        readonly error?: { readonly message?: string };
      } | null;
      throw new Error(errBody?.error?.message ?? `Document ${mode} failed (${res.status}).`);
    }
    const blob = await res.blob();
    const contentType = res.headers.get('content-type') ?? ticket.mimeType ?? blob.type ?? 'application/octet-stream';
    const disposition = res.headers.get('content-disposition') ?? '';
    const match = disposition.match(/filename="([^"]+)"/i);
    const fileName = match?.[1] ?? ticket.fileName ?? `document-${docId}`;
    return { blob, contentType, fileName };
  },
  deleteDocument: (docId: string) =>
    requestJson<{ readonly deleted: boolean }>(`documents/${requirePathId(docId, 'docId')}`, {
      method: 'DELETE',
    }),
  listRenewals: () => requestJson<ComplianceRenewalDto[]>('renewals'),
  createRenewal: (body: Record<string, unknown>) =>
    requestJson<ComplianceRenewalDto>('renewals', { method: 'POST', body }),
  updateRenewal: (renewalId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceRenewalDto>(`renewals/${requirePathId(renewalId, 'renewalId')}`, {
      method: 'PATCH',
      body,
    }),
  listFilings: () => requestJson<ComplianceFilingDto[]>('filings'),
  createFiling: (body: Record<string, unknown>) =>
    requestJson<ComplianceFilingDto>('filings', { method: 'POST', body }),
  updateFiling: (filingId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceFilingDto>(`filings/${requirePathId(filingId, 'filingId')}`, {
      method: 'PATCH',
      body,
    }),
  listDeadlines: () => requestJson<ComplianceDeadlineDto[]>('deadlines'),
  createDeadline: (body: Record<string, unknown>) =>
    requestJson<ComplianceDeadlineDto>('deadlines', { method: 'POST', body }),
  updateDeadline: (deadlineId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceDeadlineDto>(`deadlines/${requirePathId(deadlineId, 'deadlineId')}`, {
      method: 'PATCH',
      body,
    }),
  listNotifications: () => requestJson<ComplianceInAppNotificationDto[]>('notifications'),
  updateNotification: (notificationId: string, body: { readonly read?: boolean; readonly dismissed?: boolean }) =>
    requestJson<ComplianceInAppNotificationDto>(`notifications/${requirePathId(notificationId, 'notificationId')}`, {
      method: 'PATCH',
      body,
    }),
  getReferralDirectory: () => requestJson<ComplianceReferralDirectoryDto>('referrals/directory'),
  listReferrals: () => requestJson<ComplianceReferralDto[]>('referrals'),
  createReferral: (body: Record<string, unknown>) =>
    requestJson<ComplianceReferralDto>('referrals', { method: 'POST', body }),
  updateReferral: (referralId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceReferralDto>(`referrals/${requirePathId(referralId, 'referralId')}`, {
      method: 'PATCH',
      body,
    }),
  askAiHelper: (body: { readonly prompt: string; readonly countryCode?: string; readonly profileId?: string }) =>
    requestJson<ComplianceAiAssistDto>('ai-assist', { method: 'POST', body }),
  async downloadCalendarIcs(): Promise<void> {
    const token = await getIdTokenOrThrow();
    const endpoint = '/api/compliance/calendar.ics';
    const res = await fetch(endpoint, {
      headers: {
        Accept: 'text/calendar, application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const contentType = res.headers.get('content-type') ?? '';
    const bodyText = await res.text();
    if (!res.ok) {
      let serverMsg: string | undefined;
      try {
        const parsed = JSON.parse(bodyText) as { readonly error?: { readonly message?: string } };
        serverMsg = parsed.error?.message;
      } catch {
        // Not JSON
      }
      throw new ComplianceApiError({
        message: serverMsg ?? `Could not export compliance calendar (${endpoint}, HTTP ${res.status}).`,
        status: res.status,
        code: res.status === 401 || res.status === 403 ? 'AUTH_ERROR' : 'EXPORT_ERROR',
        endpoint,
        kind: res.status === 401 || res.status === 403 ? 'AUTH' : res.status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR',
      });
    }
    if (looksLikeHtml(contentType, bodyText) || !bodyText.includes('BEGIN:VCALENDAR')) {
      throw new ComplianceApiError({
        message: `Compliance calendar export (${endpoint}) returned unexpected content instead of an iCalendar (.ics) file.`,
        status: res.status,
        code: 'INVALID_ICS_RESPONSE',
        endpoint,
        kind: looksLikeHtml(contentType, bodyText) ? 'HTML_RESPONSE' : 'INVALID_JSON',
      });
    }
    const blob = new Blob([bodyText], { type: 'text/calendar; charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vepari-compliance-calendar.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
