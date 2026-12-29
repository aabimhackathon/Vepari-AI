export type NetworkErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_PARAMETER'
  | 'RATE_LIMIT_EXCEEDED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export interface NetworkErrorPayload {
  readonly code: NetworkErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export type ConnectionStatus =
  | 'DISCOVERED'
  | 'REQUESTED'
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'REMOVED'
  | 'BLOCKED';

export type VerificationScopeStatus =
  | 'UNVERIFIED'
  | 'SELF_DECLARED'
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED';

export type ProfileVisibility = 'PUBLIC' | 'CONNECTIONS_ONLY' | 'PRIVATE';

export type EnterpriseSize = 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE' | 'STARTUP';

export type RelationshipGroupCategory =
  | 'SUPPLIERS'
  | 'BUYERS'
  | 'CUSTOMERS'
  | 'PARTNERS'
  | 'PEERS'
  | 'PROFESSIONALS'
  | 'INVESTORS'
  | 'OTHER';

export type TradeListingType =
  | 'OFFERING_SUPPLY'
  | 'SEEKING_SUPPLY'
  | 'OFFERING_BUYER'
  | 'SEEKING_BUYER';

export type TradeListingStatus = 'ACTIVE' | 'CLOSED' | 'EXPIRED';

export type CollaborationCategory =
  | 'CO_FOUNDER'
  | 'PARTNER'
  | 'SUPPLIER'
  | 'BUYER'
  | 'DISTRIBUTOR'
  | 'MANUFACTURER'
  | 'RESEARCH_COLLAB';

export type CollaborationStatus = 'ACTIVE' | 'FULFILLED' | 'CLOSED';

export type OrganisationType =
  | 'CHAMBER_OF_COMMERCE'
  | 'TRADE_ASSOCIATION'
  | 'INCUBATOR'
  | 'ACCELERATOR'
  | 'UNIVERSITY'
  | 'RESEARCH_INSTITUTION'
  | 'INDUSTRY_BODY';

export type NetworkSourceType = 'OFFICIAL_PORTAL' | 'USER_SUBMITTED' | 'CURATED_PUBLIC_DIRECTORY';

export type NetworkReportTargetType =
  | 'USER'
  | 'MESSAGE'
  | 'LISTING'
  | 'COLLABORATION'
  | 'EVENT'
  | 'ORGANISATION';

export type NetworkReportReason =
  | 'SPAM'
  | 'IMPERSONATION'
  | 'HARASSMENT'
  | 'FRAUD'
  | 'INACCURATE_INFO'
  | 'OTHER';

export type NetworkReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type NetworkEnquiryStatus = 'OPEN' | 'ACCEPTED' | 'DECLINED' | 'ARCHIVED';

export interface IndividualProfile {
  readonly profileId: string;
  readonly userId: string;
  readonly fullName: string;
  readonly professionalDesignation: string;
  readonly professionalSummary: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly cityOrRegion: string;
  readonly languages: readonly string[];
  readonly skills: readonly string[];
  readonly industryExpertise: readonly string[];
  readonly networkingObjectives: readonly string[];
  readonly visibility: ProfileVisibility;
  readonly verificationStatus: VerificationScopeStatus;
  readonly allowDirectMessages: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface BusinessNetworkProfile {
  readonly businessId: string;
  readonly ownerUserId: string;
  readonly businessName: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly businessActivities: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly enterpriseSize: EnterpriseSize;
  readonly businessStage: string;
  readonly websiteUrl?: string;
  readonly partnershipInterests: readonly string[];
  readonly buyerRequirements: readonly string[];
  readonly supplierRequirements: readonly string[];
  readonly visibility: ProfileVisibility;
  readonly verificationStatus: VerificationScopeStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OrganisationProfile {
  readonly organisationId: string;
  readonly organisationName: string;
  readonly organisationType: OrganisationType;
  readonly description: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industryFocus: readonly string[];
  readonly officialWebsite: string;
  readonly sourceUrl: string;
  readonly sourceType: NetworkSourceType;
  readonly verificationStatus: VerificationScopeStatus;
  readonly lastVerifiedDate: string;
  readonly publicContactInfo: string | null;
  readonly updatedAt: string;
}

export interface ConnectionHistoryEntry {
  readonly status: ConnectionStatus;
  readonly actorUid: string;
  readonly at: string;
  readonly note?: string;
}

export interface ConnectionRequestRecord {
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly senderUserId: string;
  readonly recipientUserId: string;
  readonly blockedByUserId?: string;
  readonly status: ConnectionStatus;
  readonly personalMessage: string;
  readonly history: readonly ConnectionHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkBlockRecord {
  readonly blockId: string;
  readonly blockerUid: string;
  readonly blockedUid: string;
  readonly reason: string;
  readonly createdAt: string;
}

export interface RelationshipNoteRecord {
  readonly noteId: string;
  readonly ownerUserId: string;
  readonly targetUserId: string;
  readonly groupCategory: RelationshipGroupCategory;
  readonly privateNotes: string;
  readonly followUpDate?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkConversationRecord {
  readonly conversationId: string;
  readonly participantUids: readonly [string, string];
  readonly connectionRequestId: string;
  readonly lastMessagePreview?: string;
  readonly lastMessageAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DirectMessageRecord {
  readonly messageId: string;
  readonly conversationId: string;
  readonly senderUserId: string;
  readonly recipientUserId: string;
  readonly messageText: string;
  readonly sentAt: string;
  readonly read: boolean;
  readonly readAt?: string;
}

export interface TradeListingRecord {
  readonly listingId: string;
  readonly publisherUserId: string;
  readonly listingType: TradeListingType;
  readonly title: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly countryCode: string;
  readonly quantityDetails: string;
  readonly status: TradeListingStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Reuses the existing Stage 14 `/networkEnquiries/{enquiryId}` collection schema verbatim.
 */
export interface BusinessEnquiryRecord {
  readonly enquiryId: string;
  readonly senderUid: string;
  readonly senderName: string;
  readonly recipientUid: string;
  readonly recipientName: string;
  readonly subject: string;
  readonly message: string;
  readonly listingId?: string;
  readonly status: NetworkEnquiryStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkingEventRecord {
  readonly eventId: string;
  readonly title: string;
  readonly organiser: string;
  readonly location: string;
  readonly countryCode: string;
  readonly eventDate: string;
  readonly format: 'VIRTUAL' | 'IN_PERSON' | 'HYBRID';
  readonly industry: string;
  readonly description: string;
  readonly registrationUrl: string;
  readonly sourceUrl: string;
  readonly sourceType: NetworkSourceType;
  readonly verificationStatus: VerificationScopeStatus;
  readonly lastVerifiedDate: string;
}

export interface CollaborationOpportunityRecord {
  readonly opportunityId: string;
  readonly ownerUserId: string;
  readonly title: string;
  readonly description: string;
  readonly category: CollaborationCategory;
  readonly countryCode: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly requiredCapabilities: readonly string[];
  readonly status: CollaborationStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkReportRecord {
  readonly reportId: string;
  readonly reporterUid: string;
  readonly targetType: NetworkReportTargetType;
  readonly targetId: string;
  readonly reason: NetworkReportReason;
  readonly details: string;
  readonly status: NetworkReportStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkVerificationRecord {
  readonly recordId: string;
  readonly applicantUid: string;
  readonly entityType: 'INDIVIDUAL' | 'BUSINESS' | 'ORGANISATION';
  readonly entityId: string;
  readonly evidenceSummary: string;
  readonly officialWebsiteUrl?: string;
  readonly status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkAuditLogRecord {
  readonly auditId: string;
  readonly actorUid: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly summary: string;
  readonly createdAt: string;
}

export interface NetworkNotificationHint {
  readonly type:
    | 'CONNECTION_REQUESTED'
    | 'CONNECTION_ACCEPTED'
    | 'CONNECTION_DECLINED'
    | 'MESSAGE_RECEIVED'
    | 'ENQUIRY_RECEIVED'
    | 'REPORT_SUBMITTED';
  readonly recipientUid: string;
  readonly actorUid: string;
  readonly entityId: string;
  readonly title: string;
  readonly summary: string;
  readonly routePath: string;
  readonly createdAt: string;
}

export interface NetworkMatchCandidate {
  readonly userId: string;
  readonly fullName: string;
  readonly professionalDesignation: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industryExpertise: readonly string[];
  readonly verificationStatus: VerificationScopeStatus;
  readonly score: number;
  readonly reasons: readonly string[];
}

export interface NetworkMetrics {
  readonly totalConnections: number;
  readonly pendingRequests: number;
  readonly sentRequests: number;
  readonly unreadMessages: number;
  readonly activeTradeListings: number;
  readonly activeCollaborations: number;
  readonly openEnquiries: number;
  readonly partnerOrganisations: number;
  readonly upcomingEvents: number;
  readonly blockedUsers: number;
}

export interface CapitalReferenceLink {
  readonly opportunityId: string;
  readonly programmeName: string;
  readonly fundingOrganisation: string;
  readonly countryCode: string;
  readonly status: string;
  readonly officialInformationUrl: string;
  readonly routePath: string;
}

export interface NetworkReferenceData {
  readonly countries: ReadonlyArray<{ readonly alpha2: string; readonly name: string }>;
  readonly taxonomySectors: ReadonlyArray<{ readonly id: string; readonly code: string; readonly canonicalName: string }>;
  readonly capitalReferences: readonly CapitalReferenceLink[];
  readonly asOfDate: string;
}

export interface NetworkCallerContext {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly idToken: string;
}
