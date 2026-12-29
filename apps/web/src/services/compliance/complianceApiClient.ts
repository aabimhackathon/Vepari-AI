import { getFirebaseAuth } from '../../lib/firebase/index.ts';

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
  readonly legalDisclaimer: string;
}

export interface ComplianceProfileDto {
  readonly profileId: string;
  readonly ownerUid: string;
  readonly businessId?: string;
  readonly businessName: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly entityType: string;
  readonly lifecycleStage: string;
  readonly sectorCode?: string;
  readonly industryLabels?: readonly string[];
  readonly employeeBand: string;
  readonly annualTurnoverBand: string;
  readonly currencyCode: string;
  readonly flags: readonly string[];
  readonly provenanceType: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComplianceRequirementDto {
  readonly requirementId: string;
  readonly title: string;
  readonly category: string;
  readonly countryCode: string;
  readonly jurisdictionScope: string;
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly summary: string;
  readonly frequency: string;
  readonly applicableEntityTypes: readonly string[];
  readonly triggerFlags: readonly string[];
  readonly requiredDocumentHints: readonly string[];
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
  readonly officialUrl: string;
  readonly description: string;
  readonly lastVerifiedDate: string;
  readonly status: string;
}

export interface ApplicabilityMatchDto {
  readonly requirementId: string;
  readonly title: string;
  readonly category: string;
  readonly authorityName: string;
  readonly officialSourceUrl: string;
  readonly applicability: 'LIKELY_APPLICABLE' | 'CONDITIONAL_CHECK_REQUIRED';
  readonly rationale: readonly string[];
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
  readonly summary: string;
  readonly disclaimer: string;
  readonly createdAt: string;
}

export interface ComplianceChecklistDto {
  readonly checklistId: string;
  readonly profileId: string;
  readonly title: string;
  readonly countryCode: string;
  readonly status: string;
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
}

export interface ComplianceDocumentDto {
  readonly docId: string;
  readonly businessId?: string;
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

export interface ComplianceRenewalDto {
  readonly renewalId: string;
  readonly docId?: string;
  readonly title: string;
  readonly expiryDate: string;
  readonly reminderDaysBefore: number;
  readonly status: string;
  readonly notes?: string;
}

export interface ComplianceFilingDto {
  readonly filingId: string;
  readonly title: string;
  readonly authorityName: string;
  readonly portalUrl?: string;
  readonly periodLabel?: string;
  readonly referenceNumber?: string;
  readonly dueDate?: string;
  readonly submittedDate?: string;
  readonly status: string;
  readonly authorityVerificationStatus: string;
  readonly notes?: string;
}

export interface ComplianceDeadlineDto {
  readonly deadlineId: string;
  readonly title: string;
  readonly dueDate: string;
  readonly category: string;
  readonly status: string;
  readonly provenanceType: string;
  readonly notes?: string;
}

export interface ComplianceRegulatoryChangeDto {
  readonly changeId: string;
  readonly title: string;
  readonly countryCode: string;
  readonly authorityName: string;
  readonly category: string;
  readonly summary: string;
  readonly effectiveDate?: string;
  readonly officialSourceUrl: string;
  readonly severity: string;
  readonly verificationStatus: string;
  readonly publishedDate: string;
}

export interface ComplianceCrossPillarDto {
  readonly supportedCountriesCount: number;
  readonly supportedLanguagesCount: number;
  readonly taxonomyAvailable: boolean;
  readonly edpProgrammesCount: number;
  readonly capitalOpportunitiesCount: number;
  readonly networkOrganisationsCount: number;
  readonly mentorshipCategoriesCount: number;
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

async function getIdTokenOrThrow(): Promise<string> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user) {
    throw new Error('Please sign in with a verified account to access Compliance Intelligence.');
  }
  return user.getIdToken();
}

async function requestJson<T>(
  path: string,
  options?: { readonly method?: string; readonly body?: unknown },
): Promise<T> {
  const token = await getIdTokenOrThrow();
  const res = await fetch(`/api/compliance/${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const payload = (await res.json().catch(() => null)) as {
    readonly data?: T;
    readonly error?: { readonly message?: string };
  } | null;

  if (!res.ok || !payload || payload.data === undefined) {
    throw new Error(payload?.error?.message ?? `Compliance API request failed (${res.status}).`);
  }
  return payload.data;
}

export const complianceApiClient = {
  getSummary: (countryCode?: string) =>
    requestJson<ComplianceSummaryDto>(
      countryCode ? `summary?countryCode=${encodeURIComponent(countryCode)}` : 'summary',
    ),
  getCrossPillar: () => requestJson<ComplianceCrossPillarDto>('cross-pillar'),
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
  listProfiles: () => requestJson<ComplianceProfileDto[]>('profiles'),
  saveProfile: (body: Record<string, unknown>) =>
    requestJson<ComplianceProfileDto>('profiles', { method: 'POST', body }),
  runAssessment: (profileId: string) =>
    requestJson<{
      readonly assessment: ComplianceAssessmentDto;
      readonly matches: readonly ApplicabilityMatchDto[];
    }>(`profiles/${encodeURIComponent(profileId)}/assess`, { method: 'POST' }),
  listAssessments: () => requestJson<ComplianceAssessmentDto[]>('assessments'),
  listChecklists: () => requestJson<ComplianceChecklistDto[]>('checklists'),
  createChecklist: (body: Record<string, unknown>) =>
    requestJson<{
      readonly checklist: ComplianceChecklistDto;
      readonly items: readonly ComplianceChecklistItemDto[];
    }>('checklists', { method: 'POST', body }),
  listChecklistItems: (checklistId: string) =>
    requestJson<ComplianceChecklistItemDto[]>(
      `checklists/${encodeURIComponent(checklistId)}/items`,
    ),
  addChecklistItem: (checklistId: string, body: Record<string, unknown>) =>
    requestJson<{
      readonly item: ComplianceChecklistItemDto;
      readonly checklist: ComplianceChecklistDto;
    }>(`checklists/${encodeURIComponent(checklistId)}/items`, { method: 'POST', body }),
  updateChecklistItem: (checklistId: string, itemId: string, body: Record<string, unknown>) =>
    requestJson<{
      readonly item: ComplianceChecklistItemDto;
      readonly checklist: ComplianceChecklistDto;
    }>(
      `checklists/${encodeURIComponent(checklistId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body },
    ),
  getStorageStatus: () => requestJson<ComplianceStorageStatusDto>('storage/status'),
  listDocuments: () => requestJson<ComplianceDocumentDto[]>('documents'),
  createDocument: (body: Record<string, unknown>) =>
    requestJson<ComplianceDocumentDto>('documents', { method: 'POST', body }),
  initUploadSession: (body: Record<string, unknown>) =>
    requestJson<ComplianceUploadAuthorizationDto>('documents/upload-sessions', { method: 'POST', body }),
  initVersionUploadSession: (docId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceUploadAuthorizationDto>(
      `documents/${encodeURIComponent(docId)}/version-sessions`,
      { method: 'POST', body },
    ),
  finalizeUploadSession: (sessionId: string, uploadToken: string) =>
    requestJson<{
      readonly document: ComplianceDocumentDto;
      readonly version: ComplianceDocumentVersionDto;
      readonly idempotent: boolean;
    }>(`documents/upload-sessions/${encodeURIComponent(sessionId)}/finalize`, {
      method: 'POST',
      body: { uploadToken },
    }),
  abortUploadSession: (sessionId: string, reason?: string) =>
    requestJson<{ readonly aborted: boolean }>(
      `documents/upload-sessions/${encodeURIComponent(sessionId)}/abort`,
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
    }>(`documents/${encodeURIComponent(docId)}/versions`, { method: 'POST', body }),
  listDocumentVersions: (docId: string) =>
    requestJson<ComplianceDocumentVersionDto[]>(
      `documents/${encodeURIComponent(docId)}/versions`,
    ),
  listDocumentAccessLogs: (docId: string) =>
    requestJson<ComplianceDocumentAccessLogDto[]>(
      `documents/${encodeURIComponent(docId)}/access-logs`,
    ),
  shareDocument: (docId: string, recipientUid: string) =>
    requestJson<ComplianceDocumentDto>(`documents/${encodeURIComponent(docId)}/share`, {
      method: 'POST',
      body: { recipientUid },
    }),
  revokeDocumentShare: (docId: string, recipientUid: string) =>
    requestJson<ComplianceDocumentDto>(
      `documents/${encodeURIComponent(docId)}/share/${encodeURIComponent(recipientUid)}`,
      { method: 'DELETE' },
    ),
  archiveDocument: (docId: string, reason: string, retentionUntil?: string) =>
    requestJson<ComplianceDocumentDto>(`documents/${encodeURIComponent(docId)}/archive`, {
      method: 'POST',
      body: { reason, ...(retentionUntil ? { retentionUntil } : {}) },
    }),
  issueDownloadTicket: (docId: string, action: 'download' | 'preview', versionNumber?: number) =>
    requestJson<ComplianceDownloadTicketDto>(
      `documents/${encodeURIComponent(docId)}/download-ticket`,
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
    requestJson<{ readonly deleted: boolean }>(`documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    }),
  listRenewals: () => requestJson<ComplianceRenewalDto[]>('renewals'),
  createRenewal: (body: Record<string, unknown>) =>
    requestJson<ComplianceRenewalDto>('renewals', { method: 'POST', body }),
  updateRenewal: (renewalId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceRenewalDto>(`renewals/${encodeURIComponent(renewalId)}`, {
      method: 'PATCH',
      body,
    }),
  listFilings: () => requestJson<ComplianceFilingDto[]>('filings'),
  createFiling: (body: Record<string, unknown>) =>
    requestJson<ComplianceFilingDto>('filings', { method: 'POST', body }),
  updateFiling: (filingId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceFilingDto>(`filings/${encodeURIComponent(filingId)}`, {
      method: 'PATCH',
      body,
    }),
  listDeadlines: () => requestJson<ComplianceDeadlineDto[]>('deadlines'),
  createDeadline: (body: Record<string, unknown>) =>
    requestJson<ComplianceDeadlineDto>('deadlines', { method: 'POST', body }),
  updateDeadline: (deadlineId: string, body: Record<string, unknown>) =>
    requestJson<ComplianceDeadlineDto>(`deadlines/${encodeURIComponent(deadlineId)}`, {
      method: 'PATCH',
      body,
    }),
  askAiHelper: (body: { readonly prompt: string; readonly countryCode?: string }) =>
    requestJson<ComplianceAiAssistDto>('ai-assist', { method: 'POST', body }),
  async downloadCalendarIcs(): Promise<void> {
    const token = await getIdTokenOrThrow();
    const res = await fetch('/api/compliance/calendar.ics', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Could not export compliance calendar (${res.status}).`);
    }
    const blob = await res.blob();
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
