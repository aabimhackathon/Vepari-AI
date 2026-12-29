import { getFirebaseAuth } from '../../lib/firebase/index.ts';

export type VerificationStatusDto =
  | 'UNVERIFIED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'REVOKED';

export type MentorshipFormatDto =
  | 'VIDEO_CALL'
  | 'AUDIO_CALL'
  | 'IN_PERSON'
  | 'ASYNC_MESSAGE'
  | 'COHORT_WORKSHOP'
  | 'HYBRID';

export type MentorPricingModelDto =
  | 'FREE'
  | 'PRO_BONO'
  | 'PAID_SESSION'
  | 'PAID_PACKAGE'
  | 'INSTITUTIONAL';

export type BusinessStageDto =
  | 'EXPLORING'
  | 'IDEA'
  | 'PRE_LAUNCH'
  | 'EARLY_STAGE'
  | 'GROWTH'
  | 'ESTABLISHED'
  | 'PIVOTING';

export type ActionItemStatusDto =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'UNDER_REVIEW'
  | 'COMPLETED'
  | 'CANCELLED';

export interface TrustFlagsDto {
  readonly identityVerified: boolean;
  readonly credentialsVerified: boolean;
  readonly experienceVerified: boolean;
  readonly institutionAffiliated: boolean;
  readonly backgroundChecked: boolean;
  readonly activeInGoodStanding: boolean;
}

export interface MentorPublicDto {
  readonly mentorId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly headline: string;
  readonly bio: string;
  readonly mentorCategories: readonly string[];
  readonly expertiseAreas: readonly string[];
  readonly industries: readonly string[];
  readonly taxonomyNodeIds: readonly string[];
  readonly languages: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly cityOrRegion: string | null;
  readonly timezone: string;
  readonly yearsExperience: number;
  readonly mentorshipFormats: readonly MentorshipFormatDto[];
  readonly pricingModel: MentorPricingModelDto;
  readonly currencyCode: string;
  readonly sessionFeeMinor: number;
  readonly acceptingMentees: boolean;
  readonly visibility: 'PUBLIC' | 'REGISTERED_ONLY' | 'PRIVATE';
  readonly verificationStatus: VerificationStatusDto;
  readonly trustFlags: TrustFlagsDto;
  readonly completedSessionsCount: number;
  readonly feedbackCount: number;
  readonly averageRating: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorOwnProfileDto extends Omit<MentorPublicDto, 'averageRating' | 'cityOrRegion'> {
  readonly cityOrRegion?: string;
  readonly privateContactEmail?: string;
  readonly privateContactPhone?: string;
  readonly privateLinkedInUrl?: string;
  readonly averageRating?: number;
}

export interface MenteeProfileDto {
  readonly menteeId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly businessStage: BusinessStageDto;
  readonly hasRegisteredBusiness: boolean;
  readonly businessName?: string;
  readonly sectors: readonly string[];
  readonly goals: readonly string[];
  readonly challenges: readonly string[];
  readonly preferredExpertise: readonly string[];
  readonly preferredFormats: readonly MentorshipFormatDto[];
  readonly languages: readonly string[];
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly timezone: string;
  readonly budgetCurrencyCode: string;
  readonly maxBudgetMinor: number;
  readonly edpProgrammeRef?: string;
  readonly visibility: 'PRIVATE' | 'MENTORS_ONLY';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MatchFactorDto {
  readonly factor: string;
  readonly matched: boolean;
  readonly detail: string;
  readonly points: number;
  readonly maxPoints: number;
}

export interface MentorMatchDto {
  readonly mentor: MentorPublicDto;
  readonly deterministicScore: number;
  readonly maxPossibleScore: number;
  readonly matchedFactors: readonly MatchFactorDto[];
  readonly limitations: readonly string[];
  readonly basis: 'DETERMINISTIC_PROFILE_MATCH';
}

export interface VerificationRecordDto {
  readonly recordId: string;
  readonly mentorId: string;
  readonly applicantUid: string;
  readonly requestedDimensions: readonly string[];
  readonly evidenceSummary: string;
  readonly evidenceUrls: readonly string[];
  readonly status: VerificationStatusDto;
  readonly reviewerUid?: string;
  readonly reviewNotes?: string;
  readonly expiresAt?: string;
  readonly history: readonly { readonly status: string; readonly actorUid: string; readonly note: string; readonly at: string }[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipRequestDto {
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly menteeUid: string;
  readonly mentorUid: string;
  readonly objective: string;
  readonly message: string;
  readonly preferredFormat: MentorshipFormatDto;
  readonly preferredLanguages: readonly string[];
  readonly status: string;
  readonly paymentStatus: string;
  readonly quotedCurrencyCode: string;
  readonly quotedFeeMinor: number;
  readonly relationshipId?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipRelationshipDto {
  readonly relationshipId: string;
  readonly requestId: string;
  readonly participantUids: readonly [string, string];
  readonly menteeUid: string;
  readonly mentorUid: string;
  readonly objective: string;
  readonly status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'TERMINATED';
  readonly paymentStatus: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MentorshipSessionDto {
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
  readonly format: MentorshipFormatDto;
  readonly meetingLink?: string;
  readonly providerStatus: 'MANUAL_LINK' | 'REQUIRES_CREDENTIALS';
  readonly status: string;
  readonly attendanceMentor: string;
  readonly attendanceMentee: string;
  readonly paymentStatus: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ActionItemDto {
  readonly itemId: string;
  readonly planId: string;
  readonly relationshipId: string;
  readonly title: string;
  readonly description?: string;
  readonly assignedToUid: string;
  readonly dueDate?: string;
  readonly status: ActionItemStatusDto;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ActionPlanWithMetricsDto {
  readonly plan: {
    readonly planId: string;
    readonly relationshipId: string;
    readonly participantUids: readonly [string, string];
    readonly title: string;
    readonly summary?: string;
    readonly createdAt: string;
  };
  readonly items: readonly ActionItemDto[];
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

export interface ProgrammeDto {
  readonly programmeId: string;
  readonly title: string;
  readonly organiserName: string;
  readonly description: string;
  readonly countryCode: string;
  readonly sectors: readonly string[];
  readonly officialSourceUrl: string;
  readonly verificationStatus: VerificationStatusDto;
  readonly status: 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED';
  readonly applicationDeadline?: string;
  readonly createdAt: string;
}

export interface ProgrammeApplicationDto {
  readonly applicationId: string;
  readonly programmeId: string;
  readonly applicantUid: string;
  readonly statement: string;
  readonly status: string;
  readonly createdAt: string;
}

export interface ReportDto {
  readonly reportId: string;
  readonly reporterUid: string;
  readonly targetType: string;
  readonly targetId: string;
  readonly reason: string;
  readonly details: string;
  readonly status: string;
  readonly reviewerNotes?: string;
  readonly createdAt: string;
}

export interface NoteDto {
  readonly noteId: string;
  readonly relationshipId: string;
  readonly authorUid: string;
  readonly visibility: 'PRIVATE' | 'SHARED';
  readonly title: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface SharedDocumentDto {
  readonly docId: string;
  readonly relationshipId: string;
  readonly uploadedByUid: string;
  readonly title: string;
  readonly externalUrl: string;
  readonly category: string;
  readonly createdAt: string;
}

export interface OverviewMetricsDto {
  readonly activeRelationships: number;
  readonly pendingRequests: number;
  readonly upcomingSessions: number;
  readonly completedSessions: number;
  readonly pendingVerificationCount: number;
  readonly openActionItems: number;
  readonly overdueActionItems: number;
}

export interface AiDraftResultDto {
  readonly liveAiStatus: 'UNAVAILABLE_NOT_CONFIGURED';
  readonly disclosure: string;
  readonly mode: 'DETERMINISTIC_TEMPLATE_HELPER';
  readonly suggestedObjective: string;
  readonly suggestedAgenda: readonly string[];
  readonly preparationChecklist: readonly string[];
}

export interface MentorshipReferenceDto {
  readonly countries: readonly { readonly code: string; readonly name: string }[];
  readonly languages: readonly { readonly code: string; readonly name: string; readonly nativeName: string }[];
  readonly mentorCategories: readonly string[];
  readonly formats: readonly MentorshipFormatDto[];
  readonly pricingModels: readonly MentorPricingModelDto[];
  readonly businessStages: readonly BusinessStageDto[];
  readonly edpProgrammes: readonly { readonly programmeId: string; readonly title: string; readonly countryScope: string; readonly status: string }[];
  readonly capitalLinks: readonly { readonly opportunityId: string; readonly name: string; readonly provider: string; readonly status: string; readonly appRoute: string }[];
  readonly networkOrganisations: readonly { readonly organisationId: string; readonly organisationName: string; readonly organisationType: string; readonly countryCode: string; readonly officialWebsite: string }[];
  readonly providerCapabilities: {
    readonly videoConferencing: string;
    readonly externalCalendarSync: string;
    readonly icsDownload: string;
    readonly paymentProcessing: string;
    readonly generativeAiAssistant: string;
  };
}

export function isSafeExternalHttpsUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function getIdTokenOrThrow(optional = false): Promise<string | null> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    if (optional) return null;
    throw new Error('Sign in with a verified account to perform this action.');
  }
  return user.getIdToken();
}

async function apiFetch<T>(
  path: string,
  options: {
    readonly method?: string;
    readonly body?: unknown;
    readonly optionalAuth?: boolean;
  } = {},
): Promise<T> {
  const token = await getIdTokenOrThrow(options.optionalAuth);
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api/mentorship${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const message = typeof json.message === 'string' ? json.message : `Request failed (${res.status}).`;
    throw new Error(message);
  }
  return json as T;
}

export const mentorshipApi = {
  getReference: () => apiFetch<MentorshipReferenceDto>('/reference', { optionalAuth: true }),
  getOverview: () => apiFetch<OverviewMetricsDto>('/overview'),
  discoverMentors: (params: Record<string, string | boolean | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    }
    const q = qs.toString();
    return apiFetch<{ mentors: MentorPublicDto[] }>(`/mentors${q ? `?${q}` : ''}`, { optionalAuth: true });
  },
  getMyMentorProfile: () => apiFetch<{ profile: MentorOwnProfileDto | null }>('/profiles/mentor/me'),
  saveMyMentorProfile: (payload: Record<string, unknown>) =>
    apiFetch<{ profile: MentorOwnProfileDto }>('/profiles/mentor/me', { method: 'PUT', body: payload }),
  getMyMenteeProfile: () => apiFetch<{ profile: MenteeProfileDto | null }>('/profiles/mentee/me'),
  saveMyMenteeProfile: (payload: Record<string, unknown>) =>
    apiFetch<{ profile: MenteeProfileDto }>('/profiles/mentee/me', { method: 'PUT', body: payload }),
  getRecommendations: () => apiFetch<{ recommendations: MentorMatchDto[] }>('/recommendations'),
  listVerifications: () => apiFetch<{ records: VerificationRecordDto[] }>('/verifications'),
  submitVerification: (payload: Record<string, unknown>) =>
    apiFetch<{ record: VerificationRecordDto }>('/verifications', { method: 'POST', body: payload }),
  reviewVerification: (recordId: string, payload: Record<string, unknown>) =>
    apiFetch<{ record: VerificationRecordDto }>(`/verifications/${encodeURIComponent(recordId)}/review`, {
      method: 'POST',
      body: payload,
    }),
  listRequests: () => apiFetch<{ requests: MentorshipRequestDto[] }>('/requests'),
  createRequest: (payload: Record<string, unknown>) =>
    apiFetch<{ request: MentorshipRequestDto }>('/requests', { method: 'POST', body: payload }),
  transitionRequest: (requestId: string, status: string, note?: string) =>
    apiFetch<{ request: MentorshipRequestDto; relationship?: MentorshipRelationshipDto }>(
      `/requests/${encodeURIComponent(requestId)}/transition`,
      { method: 'POST', body: { status, note } },
    ),
  listRelationships: () => apiFetch<{ relationships: MentorshipRelationshipDto[] }>('/relationships'),
  transitionRelationship: (relationshipId: string, status: string, note?: string) =>
    apiFetch<{ relationship: MentorshipRelationshipDto }>(
      `/relationships/${encodeURIComponent(relationshipId)}/transition`,
      { method: 'POST', body: { status, note } },
    ),
  listSessions: () => apiFetch<{ sessions: MentorshipSessionDto[] }>('/sessions'),
  scheduleSession: (payload: Record<string, unknown>) =>
    apiFetch<{ session: MentorshipSessionDto }>('/sessions', { method: 'POST', body: payload }),
  transitionSession: (sessionId: string, status: string, patch?: Record<string, unknown>) =>
    apiFetch<{ session: MentorshipSessionDto }>(`/sessions/${encodeURIComponent(sessionId)}/status`, {
      method: 'POST',
      body: { status, ...patch },
    }),
  markAttendance: (sessionId: string, attendance: 'ATTENDED' | 'NO_SHOW' | 'UNKNOWN') =>
    apiFetch<{ session: MentorshipSessionDto }>(`/sessions/${encodeURIComponent(sessionId)}/attendance`, {
      method: 'POST',
      body: { attendance },
    }),
  downloadSessionIcs: async (sessionId: string) => {
    const token = await getIdTokenOrThrow();
    const res = await fetch(`/api/mentorship/sessions/${encodeURIComponent(sessionId)}/ics`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Unable to download calendar file.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mentorship-${sessionId}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  listActionPlans: () => apiFetch<{ plans: ActionPlanWithMetricsDto[] }>('/action-plans'),
  createActionPlan: (payload: Record<string, unknown>) =>
    apiFetch<{ plan: ActionPlanWithMetricsDto['plan'] }>('/action-plans', { method: 'POST', body: payload }),
  addActionItem: (planId: string, payload: Record<string, unknown>) =>
    apiFetch<{ item: ActionItemDto }>(`/action-plans/${encodeURIComponent(planId)}/items`, {
      method: 'POST',
      body: payload,
    }),
  updateActionItem: (planId: string, itemId: string, payload: Record<string, unknown>) =>
    apiFetch<{ item: ActionItemDto }>(
      `/action-plans/${encodeURIComponent(planId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: payload },
    ),
  listProgrammes: () => apiFetch<{ programmes: ProgrammeDto[] }>('/programmes', { optionalAuth: true }),
  createProgramme: (payload: Record<string, unknown>) =>
    apiFetch<{ programme: ProgrammeDto }>('/programmes', { method: 'POST', body: payload }),
  applyToProgramme: (programmeId: string, statement: string) =>
    apiFetch<{ application: ProgrammeApplicationDto }>(`/programmes/${encodeURIComponent(programmeId)}/apply`, {
      method: 'POST',
      body: { statement },
    }),
  listProgrammeApplications: () => apiFetch<{ applications: ProgrammeApplicationDto[] }>('/programme-applications'),
  submitFeedback: (payload: Record<string, unknown>) =>
    apiFetch<{ feedback: unknown }>('/feedback', { method: 'POST', body: payload }),
  listReports: () => apiFetch<{ reports: ReportDto[] }>('/reports'),
  submitReport: (payload: Record<string, unknown>) =>
    apiFetch<{ report: ReportDto }>('/reports', { method: 'POST', body: payload }),
  reviewReport: (reportId: string, payload: Record<string, unknown>) =>
    apiFetch<{ report: ReportDto }>(`/reports/${encodeURIComponent(reportId)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  listNotes: () => apiFetch<{ notes: NoteDto[] }>('/notes'),
  createNote: (payload: Record<string, unknown>) =>
    apiFetch<{ note: NoteDto }>('/notes', { method: 'POST', body: payload }),
  deleteNote: (noteId: string) =>
    apiFetch<{ deleted: boolean }>(`/notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' }),
  listDocuments: () => apiFetch<{ documents: SharedDocumentDto[] }>('/documents'),
  addDocument: (payload: Record<string, unknown>) =>
    apiFetch<{ document: SharedDocumentDto }>('/documents', { method: 'POST', body: payload }),
  deleteDocument: (docId: string) =>
    apiFetch<{ deleted: boolean }>(`/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' }),
  draftAgenda: (payload: Record<string, unknown>) =>
    apiFetch<AiDraftResultDto>('/ai-draft-agenda', { method: 'POST', body: payload }),
};
