import { getFirebaseAuth } from '../../lib/firebase/index.ts';

export type ConnectionStatusDto =
  | 'DISCOVERED'
  | 'REQUESTED'
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'REMOVED'
  | 'BLOCKED';

export type VerificationStatusDto = 'UNVERIFIED' | 'SELF_DECLARED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
export type VisibilityDto = 'PUBLIC' | 'CONNECTIONS_ONLY' | 'PRIVATE';
export type EnterpriseSizeDto = 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE' | 'STARTUP';
export type RelationshipGroupDto =
  | 'SUPPLIERS'
  | 'BUYERS'
  | 'CUSTOMERS'
  | 'PARTNERS'
  | 'PEERS'
  | 'PROFESSIONALS'
  | 'INVESTORS'
  | 'OTHER';
export type TradeListingTypeDto = 'OFFERING_SUPPLY' | 'SEEKING_SUPPLY' | 'OFFERING_BUYER' | 'SEEKING_BUYER';
export type TradeStatusDto = 'ACTIVE' | 'CLOSED' | 'EXPIRED';
export type CollaborationCategoryDto =
  | 'CO_FOUNDER'
  | 'PARTNER'
  | 'SUPPLIER'
  | 'BUYER'
  | 'DISTRIBUTOR'
  | 'MANUFACTURER'
  | 'RESEARCH_COLLAB';
export type CollaborationStatusDto = 'ACTIVE' | 'FULFILLED' | 'CLOSED';
export type EnquiryStatusDto = 'OPEN' | 'ACCEPTED' | 'DECLINED' | 'ARCHIVED';
export type ReportTargetDto = 'USER' | 'MESSAGE' | 'LISTING' | 'COLLABORATION' | 'EVENT' | 'ORGANISATION';
export type ReportReasonDto = 'SPAM' | 'IMPERSONATION' | 'HARASSMENT' | 'FRAUD' | 'INACCURATE_INFO' | 'OTHER';

export interface IndividualProfileDto {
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
  readonly visibility: VisibilityDto;
  readonly verificationStatus: VerificationStatusDto;
  readonly allowDirectMessages: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface BusinessProfileDto {
  readonly businessId: string;
  readonly ownerUserId: string;
  readonly businessName: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly businessActivities: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly enterpriseSize: EnterpriseSizeDto;
  readonly businessStage: string;
  readonly websiteUrl?: string;
  readonly partnershipInterests: readonly string[];
  readonly buyerRequirements: readonly string[];
  readonly supplierRequirements: readonly string[];
  readonly visibility: VisibilityDto;
  readonly verificationStatus: VerificationStatusDto;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OrganisationDto {
  readonly organisationId: string;
  readonly organisationName: string;
  readonly organisationType: string;
  readonly description: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industryFocus: readonly string[];
  readonly officialWebsite: string;
  readonly sourceUrl: string;
  readonly sourceType: string;
  readonly verificationStatus: VerificationStatusDto;
  readonly lastVerifiedDate: string;
  readonly publicContactInfo: string | null;
  readonly updatedAt: string;
}

export interface EventDto {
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
  readonly sourceType: string;
  readonly verificationStatus: VerificationStatusDto;
  readonly lastVerifiedDate: string;
}

export interface ConnectionRecordDto {
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly senderUserId: string;
  readonly recipientUserId: string;
  readonly blockedByUserId?: string;
  readonly status: ConnectionStatusDto;
  readonly personalMessage: string;
  readonly history: ReadonlyArray<{ readonly status: ConnectionStatusDto; readonly actorUid: string; readonly at: string; readonly note?: string }>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface BlockRecordDto {
  readonly blockId: string;
  readonly blockerUid: string;
  readonly blockedUid: string;
  readonly reason: string;
  readonly createdAt: string;
}

export interface ConnectionsOverviewDto {
  readonly all: readonly ConnectionRecordDto[];
  readonly active: readonly ConnectionRecordDto[];
  readonly incomingPending: readonly ConnectionRecordDto[];
  readonly outgoingPending: readonly ConnectionRecordDto[];
  readonly history: readonly ConnectionRecordDto[];
  readonly blocked: readonly BlockRecordDto[];
}

export interface MatchCandidateDto {
  readonly userId: string;
  readonly fullName: string;
  readonly professionalDesignation: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industryExpertise: readonly string[];
  readonly verificationStatus: VerificationStatusDto;
  readonly score: number;
  readonly reasons: readonly string[];
}

export interface ConversationDto {
  readonly conversationId: string;
  readonly participantUids: readonly [string, string];
  readonly connectionRequestId: string;
  readonly lastMessagePreview?: string;
  readonly lastMessageAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MessageDto {
  readonly messageId: string;
  readonly conversationId: string;
  readonly senderUserId: string;
  readonly recipientUserId: string;
  readonly messageText: string;
  readonly sentAt: string;
  readonly read: boolean;
  readonly readAt?: string;
}

export interface NoteDto {
  readonly noteId: string;
  readonly ownerUserId: string;
  readonly targetUserId: string;
  readonly groupCategory: RelationshipGroupDto;
  readonly privateNotes: string;
  readonly followUpDate?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EnquiryDto {
  readonly enquiryId: string;
  readonly senderUid: string;
  readonly senderName: string;
  readonly recipientUid: string;
  readonly recipientName: string;
  readonly subject: string;
  readonly message: string;
  readonly listingId?: string;
  readonly status: EnquiryStatusDto;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TradeListingDto {
  readonly listingId: string;
  readonly publisherUserId: string;
  readonly listingType: TradeListingTypeDto;
  readonly title: string;
  readonly description: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly countryCode: string;
  readonly quantityDetails: string;
  readonly status: TradeStatusDto;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CollaborationDto {
  readonly opportunityId: string;
  readonly ownerUserId: string;
  readonly title: string;
  readonly description: string;
  readonly category: CollaborationCategoryDto;
  readonly countryCode: string;
  readonly industry: string;
  readonly taxonomyNodeId?: string;
  readonly requiredCapabilities: readonly string[];
  readonly status: CollaborationStatusDto;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NetworkMetricsDto {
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

export interface ReferenceDataDto {
  readonly countries: ReadonlyArray<{ readonly alpha2: string; readonly name: string }>;
  readonly taxonomySectors: ReadonlyArray<{ readonly id: string; readonly code: string; readonly canonicalName: string }>;
  readonly capitalReferences: ReadonlyArray<{
    readonly opportunityId: string;
    readonly programmeName: string;
    readonly fundingOrganisation: string;
    readonly countryCode: string;
    readonly status: string;
    readonly officialInformationUrl: string;
    readonly routePath: string;
  }>;
  readonly asOfDate: string;
}

export interface DiscoverResultDto {
  readonly individuals: readonly IndividualProfileDto[];
  readonly businesses: readonly BusinessProfileDto[];
  readonly organisations: readonly OrganisationDto[];
}

export function isSafeExternalHttpsUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && Boolean(u.hostname);
  } catch {
    return false;
  }
}

async function getIdTokenOrNull(): Promise<string | null> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

async function requestJson<T>(
  path: string,
  options?: {
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly body?: unknown;
    readonly authMode?: 'required' | 'optional' | 'none';
  },
): Promise<T> {
  const authMode = options?.authMode ?? 'required';
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authMode !== 'none') {
    const token = await getIdTokenOrNull();
    if (!token) {
      if (authMode === 'required') {
        throw new Error('Please sign in with a verified email account to use this feature.');
      }
    } else {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`/api/network${path}`, {
    method: options?.method ?? 'GET',
    headers,
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    const message =
      (typeof errObj?.message === 'string' && errObj.message) ||
      (typeof data.message === 'string' && data.message) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const networkApiClient = {
  // Public / Reference
  async getOrganisations(filters?: { type?: string; countryCode?: string; q?: string }): Promise<readonly OrganisationDto[]> {
    const params = new URLSearchParams();
    if (filters?.type) params.set('type', filters.type);
    if (filters?.countryCode) params.set('countryCode', filters.countryCode);
    if (filters?.q) params.set('q', filters.q);
    const qs = params.toString();
    const data = await requestJson<{ organisations: readonly OrganisationDto[] }>(`/organisations${qs ? `?${qs}` : ''}`, { authMode: 'none' });
    return data.organisations ?? [];
  },

  async getEvents(scope: 'upcoming' | 'historical' | 'all' = 'upcoming'): Promise<readonly EventDto[]> {
    const data = await requestJson<{ events: readonly EventDto[] }>(`/events?scope=${encodeURIComponent(scope)}`, { authMode: 'none' });
    return data.events ?? [];
  },

  async getReferenceData(): Promise<ReferenceDataDto> {
    return requestJson<ReferenceDataDto>('/reference-data', { authMode: 'none' });
  },

  async discover(filters?: { q?: string; industry?: string; countryCode?: string; type?: string }): Promise<DiscoverResultDto> {
    const params = new URLSearchParams();
    if (filters?.q) params.set('q', filters.q);
    if (filters?.industry) params.set('industry', filters.industry);
    if (filters?.countryCode) params.set('countryCode', filters.countryCode);
    if (filters?.type) params.set('type', filters.type);
    const qs = params.toString();
    return requestJson<DiscoverResultDto>(`/discover${qs ? `?${qs}` : ''}`, { authMode: 'optional' });
  },

  async getMetrics(): Promise<NetworkMetricsDto> {
    const data = await requestJson<{ metrics: NetworkMetricsDto }>('/metrics', { authMode: 'optional' });
    return data.metrics;
  },

  async getTradeListings(filters?: { countryCode?: string; listingType?: string; q?: string }): Promise<readonly TradeListingDto[]> {
    const params = new URLSearchParams();
    if (filters?.countryCode) params.set('countryCode', filters.countryCode);
    if (filters?.listingType) params.set('listingType', filters.listingType);
    if (filters?.q) params.set('q', filters.q);
    const qs = params.toString();
    const data = await requestJson<{ listings: readonly TradeListingDto[] }>(`/trade${qs ? `?${qs}` : ''}`, { authMode: 'optional' });
    return data.listings ?? [];
  },

  async getCollaborations(filters?: { countryCode?: string; category?: string }): Promise<readonly CollaborationDto[]> {
    const params = new URLSearchParams();
    if (filters?.countryCode) params.set('countryCode', filters.countryCode);
    if (filters?.category) params.set('category', filters.category);
    const qs = params.toString();
    const data = await requestJson<{ opportunities: readonly CollaborationDto[] }>(`/collaborations${qs ? `?${qs}` : ''}`, { authMode: 'optional' });
    return data.opportunities ?? [];
  },

  // Individual Profile
  async getProfile(): Promise<IndividualProfileDto | null> {
    const data = await requestJson<{ profile: IndividualProfileDto | null }>('/profile');
    return data.profile ?? null;
  },

  async saveProfile(payload: {
    fullName: string;
    professionalDesignation: string;
    professionalSummary: string;
    countryCode: string;
    jurisdiction: string;
    cityOrRegion: string;
    languages: readonly string[];
    skills: readonly string[];
    industryExpertise: readonly string[];
    networkingObjectives: readonly string[];
    visibility: VisibilityDto;
    allowDirectMessages: boolean;
  }): Promise<IndividualProfileDto> {
    const data = await requestJson<{ profile: IndividualProfileDto }>('/profile', { method: 'POST', body: payload });
    return data.profile;
  },

  // Business Profiles CRUD
  async getMyBusinessProfiles(): Promise<readonly BusinessProfileDto[]> {
    const data = await requestJson<{ businessProfiles: readonly BusinessProfileDto[] }>('/business-profiles');
    return data.businessProfiles ?? [];
  },

  async createBusinessProfile(payload: Record<string, unknown>): Promise<BusinessProfileDto> {
    const data = await requestJson<{ businessProfile: BusinessProfileDto }>('/business-profiles', { method: 'POST', body: payload });
    return data.businessProfile;
  },

  async updateBusinessProfile(businessId: string, payload: Record<string, unknown>): Promise<BusinessProfileDto> {
    const data = await requestJson<{ businessProfile: BusinessProfileDto }>(`/business-profiles/${encodeURIComponent(businessId)}`, { method: 'PUT', body: payload });
    return data.businessProfile;
  },

  async deleteBusinessProfile(businessId: string): Promise<void> {
    await requestJson(`/business-profiles/${encodeURIComponent(businessId)}`, { method: 'DELETE' });
  },

  // Matches
  async getMatches(): Promise<readonly MatchCandidateDto[]> {
    const data = await requestJson<{ matches: readonly MatchCandidateDto[] }>('/matches');
    return data.matches ?? [];
  },

  // Connections Lifecycle
  async getConnections(): Promise<ConnectionsOverviewDto> {
    return requestJson<ConnectionsOverviewDto>('/connections');
  },

  async sendConnectionRequest(recipientUserId: string, personalMessage: string): Promise<ConnectionRecordDto> {
    const data = await requestJson<{ request: ConnectionRecordDto }>('/connections/request', {
      method: 'POST',
      body: { recipientUserId, personalMessage },
    });
    return data.request;
  },

  async acceptConnectionRequest(requestId: string): Promise<ConnectionRecordDto> {
    const data = await requestJson<{ request: ConnectionRecordDto }>('/connections/accept', {
      method: 'POST',
      body: { requestId },
    });
    return data.request;
  },

  async declineConnectionRequest(requestId: string): Promise<ConnectionRecordDto> {
    const data = await requestJson<{ request: ConnectionRecordDto }>('/connections/decline', {
      method: 'POST',
      body: { requestId },
    });
    return data.request;
  },

  async withdrawConnectionRequest(requestId: string): Promise<ConnectionRecordDto> {
    const data = await requestJson<{ request: ConnectionRecordDto }>('/connections/withdraw', {
      method: 'POST',
      body: { requestId },
    });
    return data.request;
  },

  async removeConnection(requestId: string): Promise<ConnectionRecordDto> {
    const data = await requestJson<{ request: ConnectionRecordDto }>('/connections/remove', {
      method: 'POST',
      body: { requestId },
    });
    return data.request;
  },

  async blockUser(blockedUid: string, reason: string): Promise<BlockRecordDto> {
    const data = await requestJson<{ block: BlockRecordDto }>('/connections/block', {
      method: 'POST',
      body: { blockedUid, reason },
    });
    return data.block;
  },

  async unblockUser(targetUserId: string): Promise<void> {
    await requestJson('/connections/unblock', { method: 'POST', body: { targetUserId } });
  },

  // Conversations & Messaging
  async getConversations(): Promise<readonly ConversationDto[]> {
    const data = await requestJson<{ conversations: readonly ConversationDto[] }>('/conversations');
    return data.conversations ?? [];
  },

  async getMessages(conversationId: string): Promise<readonly MessageDto[]> {
    const data = await requestJson<{ messages: readonly MessageDto[] }>(`/messages?conversationId=${encodeURIComponent(conversationId)}`);
    return data.messages ?? [];
  },

  async sendMessage(recipientUserId: string, messageText: string): Promise<{ conversation: ConversationDto; message: MessageDto }> {
    return requestJson<{ conversation: ConversationDto; message: MessageDto }>('/messages', {
      method: 'POST',
      body: { recipientUserId, messageText },
    });
  },

  async markMessageRead(conversationId: string, messageId: string): Promise<void> {
    await requestJson('/messages/read', { method: 'PATCH', body: { conversationId, messageId } });
  },

  // Notes CRUD
  async getNotes(): Promise<readonly NoteDto[]> {
    const data = await requestJson<{ notes: readonly NoteDto[] }>('/notes');
    return data.notes ?? [];
  },

  async createNote(payload: { targetUserId: string; groupCategory: RelationshipGroupDto; privateNotes: string; followUpDate?: string }): Promise<NoteDto> {
    const data = await requestJson<{ note: NoteDto }>('/notes', { method: 'POST', body: payload });
    return data.note;
  },

  async updateNote(noteId: string, payload: { groupCategory: RelationshipGroupDto; privateNotes: string; followUpDate?: string }): Promise<NoteDto> {
    const data = await requestJson<{ note: NoteDto }>(`/notes/${encodeURIComponent(noteId)}`, { method: 'PUT', body: payload });
    return data.note;
  },

  async deleteNote(noteId: string): Promise<void> {
    await requestJson(`/notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' });
  },

  // Enquiries CRUD
  async getEnquiries(): Promise<readonly EnquiryDto[]> {
    const data = await requestJson<{ enquiries: readonly EnquiryDto[] }>('/enquiries');
    return data.enquiries ?? [];
  },

  async createEnquiry(payload: { recipientUid: string; recipientName: string; senderName: string; subject: string; message: string; listingId?: string }): Promise<EnquiryDto> {
    const data = await requestJson<{ enquiry: EnquiryDto }>('/enquiries', { method: 'POST', body: payload });
    return data.enquiry;
  },

  async updateEnquiryStatus(enquiryId: string, status: EnquiryStatusDto): Promise<EnquiryDto> {
    const data = await requestJson<{ enquiry: EnquiryDto }>(`/enquiries/${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      body: { status },
    });
    return data.enquiry;
  },

  // Trade Listings Write CRUD
  async createTradeListing(payload: Record<string, unknown>): Promise<TradeListingDto> {
    const data = await requestJson<{ listing: TradeListingDto }>('/trade', { method: 'POST', body: payload });
    return data.listing;
  },

  async updateTradeListing(listingId: string, payload: Record<string, unknown>): Promise<TradeListingDto> {
    const data = await requestJson<{ listing: TradeListingDto }>(`/trade/${encodeURIComponent(listingId)}`, { method: 'PUT', body: payload });
    return data.listing;
  },

  async deleteTradeListing(listingId: string): Promise<void> {
    await requestJson(`/trade/${encodeURIComponent(listingId)}`, { method: 'DELETE' });
  },

  // Collaborations Write CRUD
  async createCollaboration(payload: Record<string, unknown>): Promise<CollaborationDto> {
    const data = await requestJson<{ opportunity: CollaborationDto }>('/collaborations', { method: 'POST', body: payload });
    return data.opportunity;
  },

  async updateCollaboration(opportunityId: string, payload: Record<string, unknown>): Promise<CollaborationDto> {
    const data = await requestJson<{ opportunity: CollaborationDto }>(`/collaborations/${encodeURIComponent(opportunityId)}`, { method: 'PUT', body: payload });
    return data.opportunity;
  },

  async deleteCollaboration(opportunityId: string): Promise<void> {
    await requestJson(`/collaborations/${encodeURIComponent(opportunityId)}`, { method: 'DELETE' });
  },

  // Reports
  async submitReport(payload: { targetType: ReportTargetDto; targetId: string; reason: ReportReasonDto; details: string }): Promise<void> {
    await requestJson('/reports', { method: 'POST', body: payload });
  },
};
