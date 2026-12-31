import {
  FirestoreRestClient,
} from '../../../../server/network/dist/store/firestoreRestClient.js';
import type {
  ComplianceAssessmentRecord,
  ComplianceAuditLogRecord,
  ComplianceChecklistItemRecord,
  ComplianceChecklistRecord,
  ComplianceDeadlineRecord,
  ComplianceDocumentAccessLogRecord,
  ComplianceDocumentRecord,
  ComplianceDocumentVersionRecord,
  ComplianceFilingRecord,
  ComplianceInAppNotificationRecord,
  CompliancePortalRecord,
  ComplianceProfileRecord,
  ComplianceProfileVersionRecord,
  ComplianceReferralRecord,
  ComplianceRegulatoryChangeRecord,
  ComplianceRegulatoryChangeReviewRecord,
  ComplianceRenewalRecord,
  ComplianceRequirementRecord,
  ComplianceStorageReconciliationRecord,
  ComplianceUploadSessionRecord,
} from '../contracts/types.js';
import { ComplianceError } from '../security/complianceSecurity.js';

export interface ComplianceStore {
  getProfile(profileId: string, idToken: string): Promise<ComplianceProfileRecord | null>;
  listProfilesByOwner(ownerUid: string, idToken: string): Promise<ComplianceProfileRecord[]>;
  saveProfile(profile: ComplianceProfileRecord, idToken: string, isCreate: boolean): Promise<void>;
  saveProfileVersion?(version: ComplianceProfileVersionRecord, idToken: string): Promise<void>;
  listProfileVersions?(profileId: string, ownerUid: string, idToken: string): Promise<ComplianceProfileVersionRecord[]>;

  listRequirements(countryCode: string | undefined, idToken?: string): Promise<ComplianceRequirementRecord[]>;
  getRequirement(requirementId: string, idToken?: string): Promise<ComplianceRequirementRecord | null>;
  saveRequirement(req: ComplianceRequirementRecord, idToken: string, isCreate: boolean): Promise<void>;

  listPortals(countryCode: string | undefined, idToken?: string): Promise<CompliancePortalRecord[]>;
  savePortal(portal: CompliancePortalRecord, idToken: string, isCreate: boolean): Promise<void>;

  listAssessmentsByOwner(ownerUid: string, idToken: string): Promise<ComplianceAssessmentRecord[]>;
  createAssessment(assessment: ComplianceAssessmentRecord, idToken: string): Promise<void>;

  getChecklist(checklistId: string, idToken: string): Promise<ComplianceChecklistRecord | null>;
  listChecklistsByOwner(ownerUid: string, idToken: string): Promise<ComplianceChecklistRecord[]>;
  saveChecklist(checklist: ComplianceChecklistRecord, idToken: string, isCreate: boolean): Promise<void>;

  getChecklistItem(
    checklistId: string,
    itemId: string,
    idToken: string,
  ): Promise<ComplianceChecklistItemRecord | null>;
  listChecklistItems(checklistId: string, idToken: string): Promise<ComplianceChecklistItemRecord[]>;
  saveChecklistItem(item: ComplianceChecklistItemRecord, idToken: string, isCreate: boolean): Promise<void>;

  getDocument(docId: string, idToken: string): Promise<ComplianceDocumentRecord | null>;
  listDocumentsByOwner(ownerUid: string, idToken: string): Promise<ComplianceDocumentRecord[]>;
  saveDocument(doc: ComplianceDocumentRecord, idToken: string, isCreate: boolean): Promise<void>;
  deleteDocument(docId: string, idToken: string): Promise<void>;
  saveDocumentVersion(version: ComplianceDocumentVersionRecord, idToken: string): Promise<void>;
  listDocumentVersions(docId: string, idToken: string): Promise<ComplianceDocumentVersionRecord[]>;
  appendDocumentAccessLog(log: ComplianceDocumentAccessLogRecord, idToken: string): Promise<void>;
  listDocumentAccessLogs(docId: string, idToken: string): Promise<ComplianceDocumentAccessLogRecord[]>;

  isUserAccountActive?(uid: string, idToken: string): Promise<boolean>;
  isActiveBusinessMember?(businessId: string, uid: string, idToken: string): Promise<boolean>;

  getUploadSession(sessionId: string, idToken: string): Promise<ComplianceUploadSessionRecord | null>;
  saveUploadSession(session: ComplianceUploadSessionRecord, idToken: string, isCreate: boolean): Promise<void>;

  saveReconciliationJob(job: ComplianceStorageReconciliationRecord, idToken: string, isCreate: boolean): Promise<void>;
  listReconciliationJobsByOwner(ownerUid: string, idToken: string): Promise<ComplianceStorageReconciliationRecord[]>;

  getRenewal(renewalId: string, idToken: string): Promise<ComplianceRenewalRecord | null>;
  listRenewalsByOwner(ownerUid: string, idToken: string): Promise<ComplianceRenewalRecord[]>;
  saveRenewal(renewal: ComplianceRenewalRecord, idToken: string, isCreate: boolean): Promise<void>;

  getFiling(filingId: string, idToken: string): Promise<ComplianceFilingRecord | null>;
  listFilingsByOwner(ownerUid: string, idToken: string): Promise<ComplianceFilingRecord[]>;
  saveFiling(filing: ComplianceFilingRecord, idToken: string, isCreate: boolean): Promise<void>;

  getDeadline(deadlineId: string, idToken: string): Promise<ComplianceDeadlineRecord | null>;
  listDeadlinesByOwner(ownerUid: string, idToken: string): Promise<ComplianceDeadlineRecord[]>;
  saveDeadline(deadline: ComplianceDeadlineRecord, idToken: string, isCreate: boolean): Promise<void>;

  listRegulatoryChanges(countryCode: string | undefined, idToken?: string): Promise<ComplianceRegulatoryChangeRecord[]>;
  saveRegulatoryChange(change: ComplianceRegulatoryChangeRecord, idToken: string, isCreate: boolean): Promise<void>;

  saveChangeReview?(review: ComplianceRegulatoryChangeReviewRecord, idToken: string, isCreate: boolean): Promise<void>;
  listChangeReviewsByOwner?(ownerUid: string, idToken: string): Promise<ComplianceRegulatoryChangeReviewRecord[]>;

  saveNotification?(notification: ComplianceInAppNotificationRecord, idToken: string, isCreate: boolean): Promise<void>;
  getNotification?(notificationId: string, idToken: string): Promise<ComplianceInAppNotificationRecord | null>;
  listNotificationsByOwner?(ownerUid: string, idToken: string): Promise<ComplianceInAppNotificationRecord[]>;

  saveReferral?(referral: ComplianceReferralRecord, idToken: string, isCreate: boolean): Promise<void>;
  getReferral?(referralId: string, idToken: string): Promise<ComplianceReferralRecord | null>;
  listReferralsByOwner?(ownerUid: string, idToken: string): Promise<ComplianceReferralRecord[]>;

  appendAuditLog(log: ComplianceAuditLogRecord, idToken: string): Promise<void>;
  listAuditLogsByActor(actorUid: string, idToken: string): Promise<ComplianceAuditLogRecord[]>;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function stripInternalId<T>(doc: T | null): T | null {
  if (!doc || typeof doc !== 'object') return null;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

function mapStoreError(err: unknown, fallbackMessage: string): never {
  if (err instanceof ComplianceError) throw err;
  const message = err instanceof Error ? err.message : fallbackMessage;
  const errObj = typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : null;
  const status =
    typeof errObj?.httpStatus === 'number'
      ? errObj.httpStatus
      : typeof errObj?.status === 'number'
        ? errObj.status
        : undefined;
  if (status === 401 || /UNAUTHENTICATED|\b401\b/i.test(message)) {
    throw new ComplianceError(
      { code: 'UNAUTHENTICATED', message: 'Authentication token was rejected by the database.' },
      401,
    );
  }
  if (status === 403 || /PERMISSION_DENIED|insufficient permissions|security rules|\b403\b/i.test(message)) {
    throw new ComplianceError({ code: 'FORBIDDEN', message: 'Access denied by database security rules.' }, 403);
  }
  if (status === 409 || /ALREADY_EXISTS|conflict|\b409\b/i.test(message)) {
    throw new ComplianceError({ code: 'CONFLICT', message: 'Compliance record already exists.' }, 409);
  }
  throw new ComplianceError({ code: 'STORE_ERROR', message: fallbackMessage }, 502);
}

/**
 * Durable Firestore REST repository targeting the named database
 * `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`.
 * Never falls back to volatile in-memory storage.
 */
export class FirestoreRestComplianceRepository implements ComplianceStore {
  private readonly client: FirestoreRestClient;

  constructor(options?: {
    readonly projectId?: string;
    readonly databaseId?: string;
    readonly emulatorHost?: string;
    readonly fetcher?: typeof fetch;
  }) {
    this.client = new FirestoreRestClient(options);
  }

  async getProfile(profileId: string, idToken: string): Promise<ComplianceProfileRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceProfileRecord>(
        `complianceProfiles/${profileId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance profile.');
    }
  }

  async listProfilesByOwner(ownerUid: string, idToken: string): Promise<ComplianceProfileRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceProfileRecord>(
        '',
        'complianceProfiles',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance profiles.');
    }
  }

  async saveProfile(profile: ComplianceProfileRecord, idToken: string, isCreate: boolean): Promise<void> {
    try {
      const data = stripUndefined(profile as unknown as Record<string, unknown>);
      await this.client.commitWrites(
        [
          {
            path: `complianceProfiles/${profile.profileId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            currentDocument: { exists: !isCreate },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance profile.');
    }
  }

  async saveProfileVersion(
    version: ComplianceProfileVersionRecord,
    idToken: string,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceProfileVersions/${version.versionId}`,
            data: stripUndefined(version as unknown as Record<string, unknown>),
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance profile version snapshot.');
    }
  }

  async listProfileVersions(
    profileId: string,
    ownerUid: string,
    idToken: string,
  ): Promise<ComplianceProfileVersionRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceProfileVersionRecord>(
        '',
        'complianceProfileVersions',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows
        .map((r) => stripInternalId(r)!)
        .filter((v) => v.profileId === profileId)
        .sort((a, b) => b.versionNumber - a.versionNumber);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance profile versions.');
    }
  }

  async listRequirements(countryCode: string | undefined, idToken?: string): Promise<ComplianceRequirementRecord[]> {
    try {
      const filter = countryCode
        ? { field: 'countryCode', op: 'EQUAL' as const, value: countryCode.toUpperCase() }
        : { field: 'status', op: 'EQUAL' as const, value: 'ACTIVE' };
      const rows = await this.client.queryCollection<ComplianceRequirementRecord>(
        '',
        'complianceRequirements',
        { filter, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch {
      return [];
    }
  }

  async getRequirement(requirementId: string, idToken?: string): Promise<ComplianceRequirementRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceRequirementRecord>(
        `complianceRequirements/${requirementId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch {
      return null;
    }
  }

  async saveRequirement(
    req: ComplianceRequirementRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceRequirements/${req.requirementId}`,
            data: stripUndefined(req as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            currentDocument: { exists: !isCreate },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance requirement.');
    }
  }

  async listPortals(countryCode: string | undefined, idToken?: string): Promise<CompliancePortalRecord[]> {
    try {
      const filter = countryCode
        ? { field: 'countryCode', op: 'EQUAL' as const, value: countryCode.toUpperCase() }
        : { field: 'status', op: 'EQUAL' as const, value: 'ACTIVE' };
      const rows = await this.client.queryCollection<CompliancePortalRecord>(
        '',
        'compliancePortals',
        { filter, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch {
      return [];
    }
  }

  async savePortal(portal: CompliancePortalRecord, idToken: string, isCreate: boolean): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `compliancePortals/${portal.portalId}`,
            data: stripUndefined(portal as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            currentDocument: { exists: !isCreate },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save government portal record.');
    }
  }

  async listAssessmentsByOwner(ownerUid: string, idToken: string): Promise<ComplianceAssessmentRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceAssessmentRecord>(
        '',
        'complianceAssessments',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance assessments.');
    }
  }

  async createAssessment(assessment: ComplianceAssessmentRecord, idToken: string): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceAssessments/${assessment.assessmentId}`,
            data: stripUndefined(assessment as unknown as Record<string, unknown>),
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to persist compliance assessment.');
    }
  }

  async getChecklist(checklistId: string, idToken: string): Promise<ComplianceChecklistRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceChecklistRecord>(
        `complianceChecklists/${checklistId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance checklist.');
    }
  }

  async listChecklistsByOwner(ownerUid: string, idToken: string): Promise<ComplianceChecklistRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceChecklistRecord>(
        '',
        'complianceChecklists',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance checklists.');
    }
  }

  async saveChecklist(
    checklist: ComplianceChecklistRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceChecklists/${checklist.checklistId}`,
            data: stripUndefined(checklist as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: ['title', 'status', 'totalItems', 'completedItems', 'updatedAt'] }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance checklist.');
    }
  }

  async getChecklistItem(
    checklistId: string,
    itemId: string,
    idToken: string,
  ): Promise<ComplianceChecklistItemRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceChecklistItemRecord>(
        `complianceChecklists/${checklistId}/items/${itemId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read checklist item.');
    }
  }

  async listChecklistItems(
    checklistId: string,
    idToken: string,
  ): Promise<ComplianceChecklistItemRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceChecklistItemRecord>(
        `complianceChecklists/${checklistId}`,
        'items',
        { limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list checklist items.');
    }
  }

  async saveChecklistItem(
    item: ComplianceChecklistItemRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      const data = stripUndefined(item as unknown as Record<string, unknown>);
      const mutableKeys = [
        'title',
        'notes',
        'priority',
        'status',
        'dueDate',
        'assigneeName',
        'completionEvidence',
        'linkedDocId',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceChecklists/${item.checklistId}/items/${item.itemId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save checklist item.');
    }
  }

  async getDocument(docId: string, idToken: string): Promise<ComplianceDocumentRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceDocumentRecord>(
        `complianceDocuments/${docId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read document metadata.');
    }
  }

  async listDocumentsByOwner(ownerUid: string, idToken: string): Promise<ComplianceDocumentRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceDocumentRecord>(
        '',
        'complianceDocuments',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance documents.');
    }
  }

  async saveDocument(doc: ComplianceDocumentRecord, idToken: string, isCreate: boolean): Promise<void> {
    try {
      const data = stripUndefined(doc as unknown as Record<string, unknown>);
      const mutableKeys = [
        'title',
        'category',
        'fileName',
        'mimeType',
        'fileSizeBytes',
        'storageRefUrl',
        'storageProvider',
        'storageObjectPath',
        'sha256',
        'currentVersion',
        'sharedWithUids',
        'visibility',
        'status',
        'issuedDate',
        'expiryDate',
        'checklistId',
        'checklistItemId',
        'renewalRequired',
        'preparationNotes',
        'retentionUntil',
        'retentionHold',
        'archivedAt',
        'archiveReason',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceDocuments/${doc.docId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save document metadata.');
    }
  }

  async deleteDocument(docId: string, idToken: string): Promise<void> {
    try {
      await this.client.commitWrites(
        [{ path: `complianceDocuments/${docId}`, delete: true }],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to delete document metadata.');
    }
  }

  async saveDocumentVersion(version: ComplianceDocumentVersionRecord, idToken: string): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceDocuments/${version.docId}/versions/${version.versionId}`,
            data: stripUndefined(version as unknown as Record<string, unknown>),
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to persist document version metadata.');
    }
  }

  async listDocumentVersions(docId: string, idToken: string): Promise<ComplianceDocumentVersionRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceDocumentVersionRecord>(
        `complianceDocuments/${docId}`,
        'versions',
        { limit: 200, idToken },
      );
      return rows
        .map((r) => stripInternalId(r)!)
        .sort((a, b) => b.versionNumber - a.versionNumber);
    } catch (err) {
      mapStoreError(err, 'Failed to list document versions.');
    }
  }

  async appendDocumentAccessLog(log: ComplianceDocumentAccessLogRecord, idToken: string): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceDocuments/${log.docId}/accessLogs/${log.accessId}`,
            data: stripUndefined(log as unknown as Record<string, unknown>),
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to append document access log.');
    }
  }

  async listDocumentAccessLogs(docId: string, idToken: string): Promise<ComplianceDocumentAccessLogRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceDocumentAccessLogRecord>(
        `complianceDocuments/${docId}`,
        'accessLogs',
        { limit: 200, idToken },
      );
      return rows
        .map((r) => stripInternalId(r)!)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    } catch (err) {
      mapStoreError(err, 'Failed to list document access logs.');
    }
  }

  async isUserAccountActive(uid: string, idToken: string): Promise<boolean> {
    try {
      const userDoc = await this.client.getDoc<{ readonly accountStatus?: string }>(
        `users/${uid}`,
        idToken,
      );
      if (!userDoc) return true;
      return userDoc.accountStatus === 'ACTIVE';
    } catch {
      return false;
    }
  }

  async isActiveBusinessMember(businessId: string, uid: string, idToken: string): Promise<boolean> {
    if (!businessId || !uid) return false;
    try {
      const business = await this.client.getDoc<{ readonly lifecycleStage?: string }>(
        `businesses/${businessId}`,
        idToken,
      );
      if (!business || business.lifecycleStage === 'PAUSED_CLOSED') {
        return false;
      }
      const member = await this.client.getDoc<{ readonly status?: string }>(
        `businesses/${businessId}/members/${uid}`,
        idToken,
      );
      return Boolean(member && member.status === 'ACTIVE');
    } catch {
      return false;
    }
  }

  async getUploadSession(sessionId: string, idToken: string): Promise<ComplianceUploadSessionRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceUploadSessionRecord>(
        `complianceUploadSessions/${sessionId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read upload session.');
    }
  }

  async saveUploadSession(
    session: ComplianceUploadSessionRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceUploadSessions/${session.sessionId}`,
            data: stripUndefined(session as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: ['status', 'cleanupStatus', 'failureReason', 'updatedAt'] }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save upload session.');
    }
  }

  async saveReconciliationJob(
    job: ComplianceStorageReconciliationRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceStorageReconciliation/${job.jobId}`,
            data: stripUndefined(job as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: ['status', 'resolutionNote', 'updatedAt'] }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save storage reconciliation job.');
    }
  }

  async listReconciliationJobsByOwner(
    ownerUid: string,
    idToken: string,
  ): Promise<ComplianceStorageReconciliationRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceStorageReconciliationRecord>(
        '',
        'complianceStorageReconciliation',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list storage reconciliation jobs.');
    }
  }

  async getRenewal(renewalId: string, idToken: string): Promise<ComplianceRenewalRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceRenewalRecord>(
        `complianceRenewals/${renewalId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read renewal record.');
    }
  }

  async listRenewalsByOwner(ownerUid: string, idToken: string): Promise<ComplianceRenewalRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceRenewalRecord>(
        '',
        'complianceRenewals',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list renewals.');
    }
  }

  async saveRenewal(renewal: ComplianceRenewalRecord, idToken: string, isCreate: boolean): Promise<void> {
    try {
      const data = stripUndefined(renewal as unknown as Record<string, unknown>);
      const mutableKeys = [
        'category',
        'title',
        'expiryDate',
        'reminderDaysBefore',
        'reminderScheduleDays',
        'checklistSteps',
        'renewalHistory',
        'lastRenewedAt',
        'status',
        'notes',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceRenewals/${renewal.renewalId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save renewal record.');
    }
  }

  async getFiling(filingId: string, idToken: string): Promise<ComplianceFilingRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceFilingRecord>(
        `complianceFilings/${filingId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance filing.');
    }
  }

  async listFilingsByOwner(ownerUid: string, idToken: string): Promise<ComplianceFilingRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceFilingRecord>(
        '',
        'complianceFilings',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance filings.');
    }
  }

  async saveFiling(filing: ComplianceFilingRecord, idToken: string, isCreate: boolean): Promise<void> {
    try {
      const data = stripUndefined(filing as unknown as Record<string, unknown>);
      const mutableKeys = [
        'recordType',
        'filingCategory',
        'title',
        'portalUrl',
        'periodLabel',
        'referenceNumber',
        'dueDate',
        'submittedDate',
        'followUpDate',
        'expectedResponseDate',
        'requiredDocuments',
        'linkedDocIds',
        'status',
        'authorityVerificationStatus',
        'remarks',
        'rejectionReason',
        'statusHistory',
        'notes',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceFilings/${filing.filingId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance filing.');
    }
  }

  async getDeadline(deadlineId: string, idToken: string): Promise<ComplianceDeadlineRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceDeadlineRecord>(
        `complianceDeadlines/${deadlineId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance deadline.');
    }
  }

  async listDeadlinesByOwner(ownerUid: string, idToken: string): Promise<ComplianceDeadlineRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceDeadlineRecord>(
        '',
        'complianceDeadlines',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance deadlines.');
    }
  }

  async saveDeadline(
    deadline: ComplianceDeadlineRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      const data = stripUndefined(deadline as unknown as Record<string, unknown>);
      const mutableKeys = [
        'title',
        'dueDate',
        'category',
        'priority',
        'recurrence',
        'reminderDaysBefore',
        'completedAt',
        'status',
        'notes',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceDeadlines/${deadline.deadlineId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance deadline.');
    }
  }

  async listRegulatoryChanges(
    countryCode: string | undefined,
    idToken?: string,
  ): Promise<ComplianceRegulatoryChangeRecord[]> {
    try {
      const filter = countryCode
        ? { field: 'countryCode', op: 'EQUAL' as const, value: countryCode.toUpperCase() }
        : { field: 'status', op: 'EQUAL' as const, value: 'ACTIVE' };
      const rows = await this.client.queryCollection<ComplianceRegulatoryChangeRecord>(
        '',
        'complianceRegulatoryChanges',
        { filter, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch {
      return [];
    }
  }

  async saveRegulatoryChange(
    change: ComplianceRegulatoryChangeRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceRegulatoryChanges/${change.changeId}`,
            data: stripUndefined(change as unknown as Record<string, unknown>),
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            currentDocument: { exists: !isCreate },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save regulatory change record.');
    }
  }

  async saveChangeReview(
    review: ComplianceRegulatoryChangeReviewRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      const data = stripUndefined(review as unknown as Record<string, unknown>);
      const mutableKeys = ['reviewStatus', 'impactNotes', 'reviewedAt', 'updatedAt'].filter(
        (k) => k === 'updatedAt' || k in data,
      );
      await this.client.commitWrites(
        [
          {
            path: `complianceChangeReviews/${review.reviewId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save regulatory change review.');
    }
  }

  async listChangeReviewsByOwner(
    ownerUid: string,
    idToken: string,
  ): Promise<ComplianceRegulatoryChangeReviewRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceRegulatoryChangeReviewRecord>(
        '',
        'complianceChangeReviews',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list regulatory change reviews.');
    }
  }

  async saveNotification(
    notification: ComplianceInAppNotificationRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      const data = stripUndefined(notification as unknown as Record<string, unknown>);
      await this.client.commitWrites(
        [
          {
            path: `complianceNotifications/${notification.notificationId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: ['read', 'dismissed', 'updatedAt'] }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance notification.');
    }
  }

  async getNotification(
    notificationId: string,
    idToken: string,
  ): Promise<ComplianceInAppNotificationRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceInAppNotificationRecord>(
        `complianceNotifications/${notificationId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance notification.');
    }
  }

  async listNotificationsByOwner(
    ownerUid: string,
    idToken: string,
  ): Promise<ComplianceInAppNotificationRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceInAppNotificationRecord>(
        '',
        'complianceNotifications',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows
        .map((r) => stripInternalId(r)!)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance notifications.');
    }
  }

  async saveReferral(
    referral: ComplianceReferralRecord,
    idToken: string,
    isCreate: boolean,
  ): Promise<void> {
    try {
      const data = stripUndefined(referral as unknown as Record<string, unknown>);
      const mutableKeys = [
        'organisationName',
        'status',
        'followUpDate',
        'notes',
        'statusHistory',
        'updatedAt',
      ].filter((k) => k === 'updatedAt' || k in data);
      await this.client.commitWrites(
        [
          {
            path: `complianceReferrals/${referral.referralId}`,
            data,
            serverTimestampFields: isCreate ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            ...(isCreate
              ? { currentDocument: { exists: false } }
              : { updateMaskFields: mutableKeys }),
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to save compliance referral.');
    }
  }

  async getReferral(referralId: string, idToken: string): Promise<ComplianceReferralRecord | null> {
    try {
      const doc = await this.client.getDoc<ComplianceReferralRecord>(
        `complianceReferrals/${referralId}`,
        idToken,
      );
      return stripInternalId(doc);
    } catch (err) {
      mapStoreError(err, 'Failed to read compliance referral.');
    }
  }

  async listReferralsByOwner(ownerUid: string, idToken: string): Promise<ComplianceReferralRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceReferralRecord>(
        '',
        'complianceReferrals',
        { filter: { field: 'ownerUid', op: 'EQUAL', value: ownerUid }, limit: 200, idToken },
      );
      return rows
        .map((r) => stripInternalId(r)!)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance referrals.');
    }
  }

  async appendAuditLog(log: ComplianceAuditLogRecord, idToken: string): Promise<void> {
    try {
      await this.client.commitWrites(
        [
          {
            path: `complianceAuditLogs/${log.auditId}`,
            data: stripUndefined(log as unknown as Record<string, unknown>),
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    } catch (err) {
      mapStoreError(err, 'Failed to append compliance audit log.');
    }
  }

  async listAuditLogsByActor(actorUid: string, idToken: string): Promise<ComplianceAuditLogRecord[]> {
    try {
      const rows = await this.client.queryCollection<ComplianceAuditLogRecord>(
        '',
        'complianceAuditLogs',
        { filter: { field: 'actorUid', op: 'EQUAL', value: actorUid }, limit: 100, idToken },
      );
      return rows.map((r) => stripInternalId(r)!);
    } catch (err) {
      mapStoreError(err, 'Failed to list compliance audit logs.');
    }
  }
}

export const defaultComplianceStore: ComplianceStore = new FirestoreRestComplianceRepository();
