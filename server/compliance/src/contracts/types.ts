export type ComplianceCategory =
  | 'BUSINESS_REGISTRATION'
  | 'TAX'
  | 'LABOUR_AND_SOCIAL_SECURITY'
  | 'SECTOR_LICENCE'
  | 'FOOD_SAFETY'
  | 'TRADE_IMPORT_EXPORT'
  | 'INTELLECTUAL_PROPERTY'
  | 'CORPORATE_GOVERNANCE'
  | 'ENVIRONMENTAL'
  | 'DATA_AND_PRIVACY'
  | 'OTHER';

export type ComplianceProvenanceType =
  | 'OFFICIAL_FACT'
  | 'USER_DECLARATION'
  | 'ESTIMATE'
  | 'PLATFORM_RECOMMENDATION'
  | 'UNVERIFIED';

export type ComplianceVerificationStatus =
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'NEEDS_REVIEW'
  | 'ARCHIVED';

export type ComplianceRecordStatus = 'ACTIVE' | 'DRAFT' | 'ARCHIVED';

export type ComplianceEntityType =
  | 'ASPIRING_FOUNDER'
  | 'SOLE_PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'PRIVATE_LIMITED'
  | 'PUBLIC_LIMITED'
  | 'OPC'
  | 'COOPERATIVE'
  | 'NON_PROFIT'
  | 'LLC'
  | 'CORPORATION'
  | 'OTHER';

export type ComplianceLifecycleStage =
  | 'PRE_REGISTRATION'
  | 'EARLY_OPERATION'
  | 'GROWTH'
  | 'ESTABLISHED'
  | 'WINDING_DOWN';

export type ComplianceEmployeeBand =
  | 'SOLO'
  | 'MICRO_1_9'
  | 'SMALL_10_49'
  | 'MEDIUM_50_249'
  | 'LARGE_250_PLUS';

export type ComplianceTurnoverBand =
  | 'PRE_REVENUE'
  | 'UNDER_20L'
  | 'BETWEEN_20L_40L'
  | 'BETWEEN_40L_1CR'
  | 'BETWEEN_1CR_5CR'
  | 'BETWEEN_5CR_25CR'
  | 'OVER_25CR'
  | 'OTHER_CURRENCY';

export type ComplianceFrequency =
  | 'ONE_TIME'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'ANNUAL'
  | 'EVENT_BASED'
  | 'RENEWAL_BASED'
  | 'VARIES_BY_AUTHORITY';

export type ComplianceChecklistItemStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'READY_TO_FILE'
  | 'SUBMITTED'
  | 'COMPLETED'
  | 'NOT_APPLICABLE';

export type CompliancePriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type ComplianceDocumentCategory =
  | 'INCORPORATION'
  | 'TAX'
  | 'LICENCE'
  | 'IDENTITY'
  | 'FINANCIAL'
  | 'LABOUR'
  | 'TRADE'
  | 'CONTRACT'
  | 'COMPLIANCE_PROOF'
  | 'OTHER';

export type ComplianceDocumentVisibility = 'PRIVATE' | 'BUSINESS_MEMBERS';

export type ComplianceDocumentStatus =
  | 'DRAFT'
  | 'READY'
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'ARCHIVED';

export type ComplianceRenewalCategory =
  | 'DOCUMENT_EXPIRY'
  | 'LICENCE_RENEWAL'
  | 'REGISTRATION_RENEWAL';

export type ComplianceRenewalStatus =
  | 'UPCOMING'
  | 'DUE_SOON'
  | 'OVERDUE'
  | 'RENEWAL_IN_PROGRESS'
  | 'RENEWED'
  | 'DISMISSED';

export type ComplianceFilingRecordType = 'FILING' | 'APPLICATION';

export type ComplianceFilingStatus =
  | 'DRAFT'
  | 'PREPARING'
  | 'READY_TO_FILE'
  | 'SUBMITTED_BY_USER'
  | 'ACKNOWLEDGED'
  | 'REJECTED'
  | 'CLOSED'
  | 'CANCELLED';

export type AuthorityVerificationStatus =
  | 'UNVERIFIED'
  | 'USER_RECORDED_REF'
  | 'ADMIN_REVIEWED'
  | 'REJECTED';

export type ComplianceDeadlineCategory =
  | 'FILING'
  | 'RENEWAL'
  | 'LICENCE'
  | 'TAX'
  | 'LABOUR'
  | 'GOVERNANCE'
  | 'OTHER';

export type ComplianceDeadlineStatus =
  | 'SCHEDULED'
  | 'DUE_SOON'
  | 'OVERDUE'
  | 'COMPLETED'
  | 'DISMISSED';

export type ComplianceDeadlineRecurrence =
  | 'NONE'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'ANNUAL';

export type RegulatoryChangeSeverity = 'INFO' | 'ACTION_NEEDED' | 'HIGH_IMPACT';

export type RegulatoryChangeReviewStatus =
  | 'NEW'
  | 'UNDER_REVIEW'
  | 'ACKNOWLEDGED'
  | 'NOT_APPLICABLE';

export type ComplianceReferralStatus =
  | 'DRAFT'
  | 'REQUESTED'
  | 'CONNECTED'
  | 'ENGAGED'
  | 'COMPLETED'
  | 'CLOSED';

export type ComplianceReferralSource =
  | 'PHASE_09_NETWORK'
  | 'PHASE_10_MENTORSHIP'
  | 'USER_RECORDED';

export type ComplianceReferralVerificationStatus =
  | 'CURATED_INSTITUTION'
  | 'USER_RECORDED'
  | 'UNVERIFIED';

export interface ComplianceErrorPayload {
  readonly code:
    | 'UNAUTHENTICATED'
    | 'EMAIL_NOT_VERIFIED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'METHOD_NOT_ALLOWED'
    | 'VALIDATION_ERROR'
    | 'CONFLICT'
    | 'RATE_LIMITED'
    | 'ORIGIN_FORBIDDEN'
    | 'STORE_ERROR'
    | 'STORAGE_UNAVAILABLE'
    | 'TICKET_SECRET_UNAVAILABLE'
    | 'PAYLOAD_TOO_LARGE';
  readonly message: string;
  readonly field?: string;
}

export interface ComplianceProfileRecord {
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly businessName: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly subdivisionCode?: string;
  readonly localJurisdiction?: string;
  readonly operatingJurisdictions?: readonly string[];
  readonly entityType: ComplianceEntityType;
  readonly lifecycleStage: ComplianceLifecycleStage;
  readonly sectorCode?: string;
  readonly businessActivity?: string;
  readonly industryLabels?: readonly string[];
  readonly employeeBand: ComplianceEmployeeBand;
  readonly annualTurnoverBand: ComplianceTurnoverBand;
  readonly currencyCode: string;
  readonly flags: readonly string[];
  readonly existingRegistrations?: readonly string[];
  readonly versionNumber?: number;
  readonly provenanceType: ComplianceProvenanceType;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceProfileVersionRecord {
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
    readonly entityType: ComplianceEntityType;
    readonly lifecycleStage: ComplianceLifecycleStage;
    readonly employeeBand: ComplianceEmployeeBand;
    readonly annualTurnoverBand: ComplianceTurnoverBand;
    readonly flags: readonly string[];
    readonly existingRegistrations?: readonly string[];
  };
  readonly createdAt: string;
}

export interface ComplianceRequirementVersionEntry {
  readonly versionNumber: number;
  readonly effectiveDate: string;
  readonly verifiedDate: string;
  readonly summary: string;
}

export interface ComplianceRequirementRecord {
  readonly requirementId: string;
  readonly title: string;
  readonly category: ComplianceCategory;
  readonly countryCode: string;
  readonly jurisdictionScope: string;
  readonly stateCodes?: readonly string[];
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly summary: string;
  readonly frequency: ComplianceFrequency;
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
  readonly versionHistory?: readonly ComplianceRequirementVersionEntry[];
  readonly provenanceType: ComplianceProvenanceType;
  readonly verificationStatus: ComplianceVerificationStatus;
  readonly lastVerifiedDate: string;
  readonly status: ComplianceRecordStatus;
  readonly disclaimer: string;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CompliancePortalRecord {
  readonly portalId: string;
  readonly name: string;
  readonly authorityName: string;
  readonly countryCode: string;
  readonly jurisdictionScope: string;
  readonly category: ComplianceCategory;
  readonly purpose?: string;
  readonly applicableBusinessCategories?: readonly string[];
  readonly prerequisites?: readonly string[];
  readonly relatedRequirementIds?: readonly string[];
  readonly officialUrl: string;
  readonly description: string;
  readonly provenanceType?: ComplianceProvenanceType;
  readonly verificationStatus?: ComplianceVerificationStatus;
  readonly lastVerifiedDate: string;
  readonly status: ComplianceRecordStatus;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ApplicabilityMatchDetail {
  readonly requirementId: string;
  readonly title: string;
  readonly category: ComplianceCategory;
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly applicability: 'LIKELY_APPLICABLE' | 'CONDITIONAL_CHECK_REQUIRED' | 'NOT_APPLICABLE';
  readonly rationale: readonly string[];
  readonly triggeredByInputs?: readonly string[];
  readonly missingInformation?: readonly string[];
  readonly deadlineRule?: string;
  readonly renewalRule?: string;
  readonly dependsOnRequirementIds?: readonly string[];
  readonly provenanceType: ComplianceProvenanceType;
  readonly verificationStatus: ComplianceVerificationStatus;
  readonly lastVerifiedDate: string;
  readonly requiredDocumentHints: readonly string[];
}

export interface ComplianceAssessmentRecord {
  readonly assessmentId: string;
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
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

export interface ComplianceChecklistRecord {
  readonly checklistId: string;
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly title: string;
  readonly countryCode: string;
  readonly status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  readonly totalItems: number;
  readonly completedItems: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceChecklistItemRecord {
  readonly itemId: string;
  readonly checklistId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly requirementId?: string;
  readonly title: string;
  readonly notes?: string;
  readonly priority: CompliancePriority;
  readonly status: ComplianceChecklistItemStatus;
  readonly dueDate?: string;
  readonly assigneeName?: string;
  readonly completionEvidence?: string;
  readonly linkedDocId?: string;
  readonly requiredDocuments?: readonly string[];
  readonly dependsOnRequirementIds?: readonly string[];
  readonly missingInfoHints?: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ComplianceStorageProvider =
  | 'BACKBLAZE_B2_S3'
  | 'FIREBASE_STORAGE_REST'
  | 'METADATA_ONLY';

export type ComplianceBinaryStorageProvider = 'BACKBLAZE_B2_S3' | 'FIREBASE_STORAGE_REST';

export function isBinaryStorageProvider(
  provider: ComplianceStorageProvider | string | undefined,
): provider is ComplianceBinaryStorageProvider {
  return provider === 'BACKBLAZE_B2_S3' || provider === 'FIREBASE_STORAGE_REST';
}

export type ComplianceDocumentAccessAction =
  | 'UPLOAD'
  | 'REPLACE_VERSION'
  | 'DOWNLOAD'
  | 'PREVIEW'
  | 'ISSUE_TICKET'
  | 'SHARE'
  | 'REVOKE_SHARE'
  | 'ARCHIVE'
  | 'DELETE';

export interface ComplianceDocumentRecord {
  readonly docId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly requirementId?: string;
  readonly checklistId?: string;
  readonly checklistItemId?: string;
  readonly title: string;
  readonly category: ComplianceDocumentCategory;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly storageRefUrl?: string;
  readonly storageProvider?: ComplianceStorageProvider;
  readonly storageObjectPath?: string;
  readonly sha256?: string;
  readonly currentVersion?: number;
  readonly sharedWithUids?: readonly string[];
  readonly visibility: ComplianceDocumentVisibility;
  readonly status: ComplianceDocumentStatus;
  readonly issuedDate?: string;
  readonly expiryDate?: string;
  readonly renewalRequired?: boolean;
  readonly preparationNotes?: string;
  readonly retentionUntil?: string;
  readonly retentionHold?: boolean;
  readonly archivedAt?: string;
  readonly archiveReason?: string;
  readonly provenanceType: ComplianceProvenanceType;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceDocumentRequirementTemplate {
  readonly templateId: string;
  readonly title: string;
  readonly category: ComplianceDocumentCategory;
  readonly countryCode: string;
  readonly applicableRequirementIds: readonly string[];
  readonly preparationInstructions: readonly string[];
  readonly templateOutline: readonly string[];
  readonly renewalGuidance: string;
  readonly officialSourceUrl: string;
  readonly provenanceType: ComplianceProvenanceType;
  readonly verificationStatus: ComplianceVerificationStatus;
  readonly lastVerifiedDate: string;
}

export interface ComplianceDocumentVersionRecord {
  readonly versionId: string;
  readonly docId: string;
  readonly ownerUid: string;
  readonly versionNumber: number;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly sha256: string;
  readonly storageProvider: ComplianceBinaryStorageProvider;
  readonly storageObjectPath: string;
  readonly uploadedByUid: string;
  readonly changeNote?: string;
  readonly createdAt: string;
}

export interface ComplianceDocumentAccessLogRecord {
  readonly accessId: string;
  readonly docId: string;
  readonly ownerUid: string;
  readonly actorUid: string;
  readonly action: ComplianceDocumentAccessAction;
  readonly versionNumber?: number;
  readonly summary: string;
  readonly createdAt: string;
}

export type ComplianceUploadSessionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';

export type ComplianceCleanupStatus = 'NOT_NEEDED' | 'DELETED' | 'RECONCILIATION_REQUIRED';

export interface ComplianceUploadSessionRecord {
  readonly sessionId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly docId: string;
  readonly operation: 'CREATE' | 'REPLACE_VERSION';
  readonly versionNumber: number;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly storageObjectPath: string;
  readonly status: ComplianceUploadSessionStatus;
  readonly cleanupStatus?: ComplianceCleanupStatus;
  readonly failureReason?: string;
  readonly metadataJson?: string;
  readonly expiresAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceUploadAuthorization {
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

export interface ComplianceStorageReconciliationRecord {
  readonly jobId: string;
  readonly ownerUid: string;
  readonly docId: string;
  readonly sessionId?: string;
  readonly versionNumber: number;
  readonly storageObjectPath: string;
  readonly reason: string;
  readonly status: 'PENDING_CLEANUP' | 'RESOLVED';
  readonly resolutionNote?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceStorageStatus {
  readonly provider: ComplianceBinaryStorageProvider;
  readonly providerKey?: 'b2' | 'firebase';
  readonly bucket: string;
  readonly bucketConfigured?: boolean;
  readonly endpoint?: string;
  readonly endpointConfigured?: boolean;
  readonly region?: string;
  readonly credentialsConfigured?: boolean;
  readonly configured: boolean;
  readonly liveProbeStatus:
    | 'ACCESSIBLE'
    | 'LOCKED_RULES_OR_AUTH'
    | 'BUCKET_NOT_PROVISIONED'
    | 'NOT_CONFIGURED'
    | 'AUTH_FAILED'
    | 'UNREACHABLE'
    | 'UNCHECKED';
  readonly connectivityStatus?:
    | 'CONNECTED'
    | 'NOT_CONFIGURED'
    | 'AUTH_FAILED'
    | 'BUCKET_NOT_FOUND'
    | 'UNREACHABLE'
    | 'UNCHECKED';
  readonly authMode: 'SERVER_S3_PRESIGNED' | 'CALLER_FIREBASE_ID_TOKEN';
  readonly maxUploadBytes: number;
  readonly maxProxyBytes?: number;
  readonly directTransferSupported?: boolean;
  readonly ticketSigningConfigured?: boolean;
  readonly previewableMimeTypes: readonly string[];
  readonly notes: string;
}

export interface ComplianceDownloadTicket {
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

export interface ComplianceRenewalHistoryEntry {
  readonly renewedAt: string;
  readonly previousExpiryDate: string;
  readonly nextExpiryDate: string;
  readonly note?: string;
}

export interface ComplianceRenewalRecord {
  readonly renewalId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly docId?: string;
  readonly requirementId?: string;
  readonly category?: ComplianceRenewalCategory;
  readonly title: string;
  readonly expiryDate: string;
  readonly reminderDaysBefore: number;
  readonly reminderScheduleDays?: readonly number[];
  readonly checklistSteps?: readonly string[];
  readonly renewalHistory?: readonly ComplianceRenewalHistoryEntry[];
  readonly lastRenewedAt?: string;
  readonly status: ComplianceRenewalStatus;
  readonly notes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceStatusHistoryEntry {
  readonly status: string;
  readonly changedAt: string;
  readonly actorUid: string;
  readonly note?: string;
}

export interface ComplianceFilingRecord {
  readonly filingId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly requirementId?: string;
  readonly recordType?: ComplianceFilingRecordType;
  readonly filingCategory?: ComplianceCategory;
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
  readonly status: ComplianceFilingStatus;
  readonly authorityVerificationStatus: AuthorityVerificationStatus;
  readonly remarks?: string;
  readonly rejectionReason?: string;
  readonly statusHistory?: readonly ComplianceStatusHistoryEntry[];
  readonly notes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceDeadlineRecord {
  readonly deadlineId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly requirementId?: string;
  readonly linkedFilingId?: string;
  readonly linkedRenewalId?: string;
  readonly title: string;
  readonly dueDate: string;
  readonly category: ComplianceDeadlineCategory;
  readonly priority?: CompliancePriority;
  readonly recurrence?: ComplianceDeadlineRecurrence;
  readonly reminderDaysBefore?: number;
  readonly completedAt?: string;
  readonly status: ComplianceDeadlineStatus;
  readonly provenanceType: ComplianceProvenanceType;
  readonly notes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceRegulatoryChangeRecord {
  readonly changeId: string;
  readonly title: string;
  readonly countryCode: string;
  readonly authorityName: string;
  readonly category: ComplianceCategory;
  readonly summary: string;
  readonly impactSummary?: string;
  readonly affectedJurisdictions?: readonly string[];
  readonly affectedIndustries?: readonly string[];
  readonly affectedRequirementIds?: readonly string[];
  readonly effectiveDate?: string;
  readonly officialSourceUrl: string;
  readonly severity: RegulatoryChangeSeverity;
  readonly provenanceType?: ComplianceProvenanceType;
  readonly sourceType?: 'OFFICIAL_PORTAL' | 'UNVERIFIED_REPORT';
  readonly verificationStatus: ComplianceVerificationStatus;
  readonly status: ComplianceRecordStatus;
  readonly publishedDate: string;
  readonly versionHistory?: readonly ComplianceRequirementVersionEntry[];
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceRegulatoryChangeReviewRecord {
  readonly reviewId: string;
  readonly changeId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly reviewStatus: RegulatoryChangeReviewStatus;
  readonly impactNotes?: string;
  readonly reviewedAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceAssessedRegulatoryChange extends ComplianceRegulatoryChangeRecord {
  readonly businessRelevance: 'HIGH' | 'MEDIUM' | 'LOW' | 'GENERAL';
  readonly relevanceReasons: readonly string[];
  readonly reviewStatus: RegulatoryChangeReviewStatus;
  readonly impactNotes?: string;
  readonly reviewedAt?: string;
}

export interface ComplianceInAppNotificationRecord {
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

export interface ComplianceReferralRecord {
  readonly referralId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly category: string;
  readonly contactName: string;
  readonly organisationName?: string;
  readonly connectionSource: ComplianceReferralSource;
  readonly connectionRefId?: string;
  readonly verificationStatus: ComplianceReferralVerificationStatus;
  readonly status: ComplianceReferralStatus;
  readonly relatedRequirementIds?: readonly string[];
  readonly followUpDate?: string;
  readonly notes?: string;
  readonly statusHistory?: readonly ComplianceStatusHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceProfessionalCategory {
  readonly categoryId: string;
  readonly name: string;
  readonly scope: string;
  readonly relevantComplianceCategories: readonly ComplianceCategory[];
  readonly whenToConsult: string;
  readonly verificationDisclosure: string;
}

export interface ComplianceReferralDirectoryResponse {
  readonly externalVerificationStatus: 'DEFERRED_NOT_CONFIGURED';
  readonly disclosure: string;
  readonly professionalCategories: readonly ComplianceProfessionalCategory[];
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

export interface ComplianceJurisdictionDirectoryResponse {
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

export interface ComplianceAuditLogRecord {
  readonly auditId: string;
  readonly actorUid: string;
  readonly businessId?: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly summary: string;
  readonly createdAt: string;
}

export interface ComplianceNotificationEvent {
  readonly recipientUid: string;
  readonly businessId?: string;
  readonly category: 'COMPLIANCE_DEADLINE' | 'COMPLIANCE_RENEWAL' | 'COMPLIANCE_FILING' | 'REGULATORY_CHANGE';
  readonly title: string;
  readonly body: string;
  readonly relatedEntityId: string;
  readonly createdAt: string;
}

export interface ComplianceAiAssistanceResponse {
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
    readonly pillar: 'NETWORK' | 'MENTORSHIP' | 'CAPITAL' | 'EDP' | 'PAPERWORK';
  }[];
}

export interface ComplianceCrossPillarContext {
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

export interface ComplianceWorkspaceSummary {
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

export const COMPLIANCE_LEGAL_DISCLAIMER =
  'VEPARI AI provides structured compliance awareness, document organisation, and links to official government portals. It does NOT provide legal advice, tax advice, statutory audit, or legal compliance certification. Always confirm current requirements, fees, and filing deadlines directly with the relevant authority or a qualified professional.';

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/csv',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export const MAX_DOCUMENT_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB metadata ceiling
export const MAX_BINARY_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB strict binary upload limit (direct-to-Storage)
export const MAX_SERVERLESS_PROXY_BYTES = 3 * 1024 * 1024; // 3 MiB ceiling for legacy serverless JSON/proxy transfer (fits Vercel 4.5 MB cap)

export const PREVIEWABLE_DOCUMENT_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_SHARED_RECIPIENTS = 25;
export const DOWNLOAD_TICKET_TTL_SECONDS = 300; // 5 minutes (legacy proxy tickets)
export const PRESIGNED_GET_TTL_SECONDS = 60; // 60 seconds (short-lived S3/B2 presigned GET URLs)
export const UPLOAD_SESSION_TTL_SECONDS = 600; // 10 minutes
export const MIN_TICKET_SECRET_BYTES = 32;
