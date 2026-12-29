import { FirestoreRestClient } from '../../../../server/network/dist/store/firestoreRestClient.js';
import type {
  MentorProfileRecord,
  MenteeProfileRecord,
  MentorshipActionItemRecord,
  MentorshipActionPlanRecord,
  MentorshipAuditLogRecord,
  MentorshipFeedbackRecord,
  MentorshipPrivateNoteRecord,
  MentorshipProgrammeApplicationRecord,
  MentorshipProgrammeRecord,
  MentorshipRelationshipRecord,
  MentorshipReportRecord,
  MentorshipRequestRecord,
  MentorshipSessionRecord,
  MentorshipSharedDocumentRecord,
  MentorshipVerificationRecord,
} from '../contracts/types.js';
import { MentorshipError } from '../security/mentorshipSecurity.js';

export interface MentorshipStore {
  getMentorProfile(mentorId: string, idToken?: string): Promise<MentorProfileRecord | null>;
  listPublicMentorProfiles(idToken?: string): Promise<MentorProfileRecord[]>;
  listRegisteredMentorProfiles(idToken: string): Promise<MentorProfileRecord[]>;
  upsertMentorProfile(record: MentorProfileRecord, isNew: boolean, idToken: string): Promise<MentorProfileRecord>;
  updateMentorVerificationFields(
    mentorId: string,
    patch: Pick<MentorProfileRecord, 'verificationStatus' | 'trustFlags'>,
    idToken: string,
  ): Promise<void>;
  updateMentorAggregateStats(
    mentorId: string,
    patch: Partial<Pick<MentorProfileRecord, 'completedSessionsCount' | 'feedbackCount' | 'averageRating'>>,
    idToken: string,
  ): Promise<void>;

  getMenteeProfile(menteeId: string, idToken: string): Promise<MenteeProfileRecord | null>;
  upsertMenteeProfile(record: MenteeProfileRecord, isNew: boolean, idToken: string): Promise<MenteeProfileRecord>;

  getVerificationRecord(recordId: string, idToken: string): Promise<MentorshipVerificationRecord | null>;
  listVerificationRecordsByApplicant(applicantUid: string, idToken: string): Promise<MentorshipVerificationRecord[]>;
  listAllVerificationRecords(idToken: string): Promise<MentorshipVerificationRecord[]>;
  createVerificationRecord(record: MentorshipVerificationRecord, idToken: string): Promise<MentorshipVerificationRecord>;
  updateVerificationRecord(record: MentorshipVerificationRecord, idToken: string): Promise<MentorshipVerificationRecord>;

  getRequest(requestId: string, idToken: string): Promise<MentorshipRequestRecord | null>;
  listRequestsForUser(uid: string, idToken: string): Promise<MentorshipRequestRecord[]>;
  createRequest(record: MentorshipRequestRecord, idToken: string): Promise<MentorshipRequestRecord>;
  updateRequest(record: MentorshipRequestRecord, idToken: string): Promise<MentorshipRequestRecord>;

  getRelationship(relationshipId: string, idToken: string): Promise<MentorshipRelationshipRecord | null>;
  listRelationshipsForUser(uid: string, idToken: string): Promise<MentorshipRelationshipRecord[]>;
  createRelationship(record: MentorshipRelationshipRecord, idToken: string): Promise<MentorshipRelationshipRecord>;
  updateRelationship(record: MentorshipRelationshipRecord, idToken: string): Promise<MentorshipRelationshipRecord>;

  getSession(sessionId: string, idToken: string): Promise<MentorshipSessionRecord | null>;
  listSessionsForUser(uid: string, idToken: string): Promise<MentorshipSessionRecord[]>;
  listSessionsForRelationship(relationshipId: string, idToken: string): Promise<MentorshipSessionRecord[]>;
  createSession(record: MentorshipSessionRecord, idToken: string): Promise<MentorshipSessionRecord>;
  updateSession(record: MentorshipSessionRecord, idToken: string): Promise<MentorshipSessionRecord>;

  getActionPlan(planId: string, idToken: string): Promise<MentorshipActionPlanRecord | null>;
  listActionPlansForUser(uid: string, idToken: string): Promise<MentorshipActionPlanRecord[]>;
  createActionPlan(record: MentorshipActionPlanRecord, idToken: string): Promise<MentorshipActionPlanRecord>;
  listActionItems(planId: string, idToken: string): Promise<MentorshipActionItemRecord[]>;
  getActionItem(planId: string, itemId: string, idToken: string): Promise<MentorshipActionItemRecord | null>;
  createActionItem(record: MentorshipActionItemRecord, idToken: string): Promise<MentorshipActionItemRecord>;
  updateActionItem(record: MentorshipActionItemRecord, idToken: string): Promise<MentorshipActionItemRecord>;

  getProgramme(programmeId: string, idToken?: string): Promise<MentorshipProgrammeRecord | null>;
  listActiveProgrammes(idToken?: string): Promise<MentorshipProgrammeRecord[]>;
  listAllProgrammes(idToken: string): Promise<MentorshipProgrammeRecord[]>;
  createProgramme(record: MentorshipProgrammeRecord, idToken: string): Promise<MentorshipProgrammeRecord>;
  updateProgramme(record: MentorshipProgrammeRecord, idToken: string): Promise<MentorshipProgrammeRecord>;

  getProgrammeApplication(applicationId: string, idToken: string): Promise<MentorshipProgrammeApplicationRecord | null>;
  listProgrammeApplicationsForUser(uid: string, idToken: string): Promise<MentorshipProgrammeApplicationRecord[]>;
  createProgrammeApplication(record: MentorshipProgrammeApplicationRecord, idToken: string): Promise<MentorshipProgrammeApplicationRecord>;
  updateProgrammeApplication(record: MentorshipProgrammeApplicationRecord, idToken: string): Promise<MentorshipProgrammeApplicationRecord>;

  getFeedback(feedbackId: string, idToken: string): Promise<MentorshipFeedbackRecord | null>;
  listFeedbackForRecipient(recipientUid: string, idToken: string): Promise<MentorshipFeedbackRecord[]>;
  createFeedback(record: MentorshipFeedbackRecord, idToken: string): Promise<MentorshipFeedbackRecord>;

  getReport(reportId: string, idToken: string): Promise<MentorshipReportRecord | null>;
  listReportsByReporter(uid: string, idToken: string): Promise<MentorshipReportRecord[]>;
  listAllReports(idToken: string): Promise<MentorshipReportRecord[]>;
  createReport(record: MentorshipReportRecord, idToken: string): Promise<MentorshipReportRecord>;
  updateReport(record: MentorshipReportRecord, idToken: string): Promise<MentorshipReportRecord>;

  getNote(noteId: string, idToken: string): Promise<MentorshipPrivateNoteRecord | null>;
  listNotesForUser(uid: string, idToken: string): Promise<MentorshipPrivateNoteRecord[]>;
  createNote(record: MentorshipPrivateNoteRecord, idToken: string): Promise<MentorshipPrivateNoteRecord>;
  updateNote(record: MentorshipPrivateNoteRecord, idToken: string): Promise<MentorshipPrivateNoteRecord>;
  deleteNote(noteId: string, idToken: string): Promise<void>;

  getSharedDocument(docId: string, idToken: string): Promise<MentorshipSharedDocumentRecord | null>;
  listSharedDocumentsForUser(uid: string, idToken: string): Promise<MentorshipSharedDocumentRecord[]>;
  createSharedDocument(record: MentorshipSharedDocumentRecord, idToken: string): Promise<MentorshipSharedDocumentRecord>;
  deleteSharedDocument(docId: string, idToken: string): Promise<void>;

  appendAuditLog(entry: MentorshipAuditLogRecord, idToken: string): Promise<void>;
  listAuditLogsForActor(uid: string, idToken: string): Promise<MentorshipAuditLogRecord[]>;
}

function stripMeta<T>(doc: (T & { _id?: string }) | null): T | null {
  if (!doc) return null;
  const copy = { ...doc };
  delete copy._id;
  return copy as T;
}

function wrapRestError(err: unknown): never {
  if (err instanceof MentorshipError) throw err;
  const httpStatus = (err as { httpStatus?: number }).httpStatus;
  const payload = (err as { payload?: { code?: string; message?: string } }).payload;
  if (httpStatus && payload?.message) {
    const code =
      payload.code === 'UNAUTHORIZED' ||
      payload.code === 'FORBIDDEN' ||
      payload.code === 'NOT_FOUND' ||
      payload.code === 'CONFLICT' ||
      payload.code === 'INVALID_PARAMETER'
        ? payload.code
        : 'INTERNAL_ERROR';
    throw new MentorshipError({ code, message: payload.message }, httpStatus);
  }
  const msg = err instanceof Error ? err.message : 'Unexpected Firestore error.';
  throw new MentorshipError({ code: 'INTERNAL_ERROR', message: msg }, 502);
}

/**
 * Durable Cloud Firestore REST API v1 repository for Phase 10 Mentorship Pillar.
 * Targets named database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` directly
 * with zero volatile in-memory Map fallback and single-field queries only.
 */
export class FirestoreRestMentorshipRepository implements MentorshipStore {
  private readonly client: FirestoreRestClient;

  constructor(options?: {
    readonly projectId?: string;
    readonly databaseId?: string;
    readonly emulatorHost?: string;
    readonly fetcher?: typeof fetch;
  }) {
    this.client = new FirestoreRestClient(options);
  }

  private async run<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      wrapRestError(err);
    }
  }

  async getMentorProfile(mentorId: string, idToken?: string): Promise<MentorProfileRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorProfileRecord>(`mentorshipMentorProfiles/${mentorId}`, idToken)),
    );
  }

  async listPublicMentorProfiles(idToken?: string): Promise<MentorProfileRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorProfileRecord>('', 'mentorshipMentorProfiles', {
        filter: { field: 'visibility', op: 'EQUAL', value: 'PUBLIC' },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async listRegisteredMentorProfiles(idToken: string): Promise<MentorProfileRecord[]> {
    return this.run(async () => {
      const [pub, reg] = await Promise.all([
        this.client.queryCollection<MentorProfileRecord>('', 'mentorshipMentorProfiles', {
          filter: { field: 'visibility', op: 'EQUAL', value: 'PUBLIC' },
          limit: 100,
          idToken,
        }),
        this.client.queryCollection<MentorProfileRecord>('', 'mentorshipMentorProfiles', {
          filter: { field: 'visibility', op: 'EQUAL', value: 'REGISTERED_ONLY' },
          limit: 100,
          idToken,
        }),
      ]);
      const byId = new Map<string, MentorProfileRecord>();
      for (const item of [...pub, ...reg]) {
        const clean = stripMeta(item)!;
        byId.set(clean.mentorId, clean);
      }
      return Array.from(byId.values());
    });
  }

  async upsertMentorProfile(record: MentorProfileRecord, isNew: boolean, idToken: string): Promise<MentorProfileRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      const updateMaskFields = isNew
        ? undefined
        : Object.keys(record).filter(
            (k) =>
              ![
                'mentorId',
                'userId',
                'createdAt',
                'updatedAt',
                'verificationStatus',
                'trustFlags',
                'completedSessionsCount',
                'feedbackCount',
                'averageRating',
              ].includes(k),
          );
      const serverTimestampFields = isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'];
      if (isNew) {
        await this.client.commitWrites(
          [
            {
              path: `mentorshipMentorProfiles/${record.mentorId}`,
              data,
              serverTimestampFields,
              currentDocument: { exists: false },
            },
          ],
          idToken,
        );
      } else {
        await this.client.commitWrites(
          [
            {
              path: `mentorshipMentorProfiles/${record.mentorId}`,
              data,
              updateMaskFields,
              serverTimestampFields,
            },
          ],
          idToken,
        );
      }
      const saved = await this.getMentorProfile(record.mentorId, idToken);
      return saved ?? record;
    });
  }

  async updateMentorVerificationFields(
    mentorId: string,
    patch: Pick<MentorProfileRecord, 'verificationStatus' | 'trustFlags'>,
    idToken: string,
  ): Promise<void> {
    return this.run(async () => {
      await this.client.commitWrites(
        [
          {
            path: `mentorshipMentorProfiles/${mentorId}`,
            data: { verificationStatus: patch.verificationStatus, trustFlags: patch.trustFlags },
            updateMaskFields: ['verificationStatus', 'trustFlags'],
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
    });
  }

  async updateMentorAggregateStats(
    mentorId: string,
    patch: Partial<Pick<MentorProfileRecord, 'completedSessionsCount' | 'feedbackCount' | 'averageRating'>>,
    idToken: string,
  ): Promise<void> {
    return this.run(async () => {
      const data: Record<string, unknown> = {};
      const mask: string[] = [];
      if (patch.completedSessionsCount !== undefined) {
        data.completedSessionsCount = patch.completedSessionsCount;
        mask.push('completedSessionsCount');
      }
      if (patch.feedbackCount !== undefined) {
        data.feedbackCount = patch.feedbackCount;
        mask.push('feedbackCount');
      }
      if (patch.averageRating !== undefined) {
        data.averageRating = patch.averageRating;
        mask.push('averageRating');
      }
      if (mask.length === 0) return;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipMentorProfiles/${mentorId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
    });
  }

  async getMenteeProfile(menteeId: string, idToken: string): Promise<MenteeProfileRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MenteeProfileRecord>(`mentorshipMenteeProfiles/${menteeId}`, idToken)),
    );
  }

  async upsertMenteeProfile(record: MenteeProfileRecord, isNew: boolean, idToken: string): Promise<MenteeProfileRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipMenteeProfiles/${record.menteeId}`,
            data,
            updateMaskFields: isNew
              ? undefined
              : Object.keys(record).filter((k) => !['menteeId', 'userId', 'createdAt', 'updatedAt'].includes(k)),
            serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
            currentDocument: isNew ? { exists: false } : undefined,
          },
        ],
        idToken,
      );
      return (await this.getMenteeProfile(record.menteeId, idToken)) ?? record;
    });
  }

  async getVerificationRecord(recordId: string, idToken: string): Promise<MentorshipVerificationRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipVerificationRecord>(`mentorshipVerificationRecords/${recordId}`, idToken)),
    );
  }

  async listVerificationRecordsByApplicant(applicantUid: string, idToken: string): Promise<MentorshipVerificationRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipVerificationRecord>('', 'mentorshipVerificationRecords', {
        filter: { field: 'applicantUid', op: 'EQUAL', value: applicantUid },
        limit: 50,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async listAllVerificationRecords(idToken: string): Promise<MentorshipVerificationRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipVerificationRecord>('', 'mentorshipVerificationRecords', {
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createVerificationRecord(record: MentorshipVerificationRecord, idToken: string): Promise<MentorshipVerificationRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipVerificationRecords/${record.recordId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getVerificationRecord(record.recordId, idToken)) ?? record;
    });
  }

  async updateVerificationRecord(record: MentorshipVerificationRecord, idToken: string): Promise<MentorshipVerificationRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = {
        status: record.status,
        reviewerUid: record.reviewerUid,
        reviewNotes: record.reviewNotes,
        expiresAt: record.expiresAt,
        history: record.history,
      };
      const mask = Object.keys(data).filter((k) => data[k] !== undefined);
      await this.client.commitWrites(
        [
          {
            path: `mentorshipVerificationRecords/${record.recordId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getVerificationRecord(record.recordId, idToken)) ?? record;
    });
  }

  async getRequest(requestId: string, idToken: string): Promise<MentorshipRequestRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipRequestRecord>(`mentorshipRequests/${requestId}`, idToken)),
    );
  }

  async listRequestsForUser(uid: string, idToken: string): Promise<MentorshipRequestRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipRequestRecord>('', 'mentorshipRequests', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createRequest(record: MentorshipRequestRecord, idToken: string): Promise<MentorshipRequestRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipRequests/${record.requestId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getRequest(record.requestId, idToken)) ?? record;
    });
  }

  async updateRequest(record: MentorshipRequestRecord, idToken: string): Promise<MentorshipRequestRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = {
        status: record.status,
        relationshipId: record.relationshipId,
        statusHistory: record.statusHistory,
        objective: record.objective,
        message: record.message,
      };
      const mask = Object.keys(data).filter((k) => data[k] !== undefined);
      await this.client.commitWrites(
        [
          {
            path: `mentorshipRequests/${record.requestId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getRequest(record.requestId, idToken)) ?? record;
    });
  }

  async getRelationship(relationshipId: string, idToken: string): Promise<MentorshipRelationshipRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipRelationshipRecord>(`mentorshipRelationships/${relationshipId}`, idToken)),
    );
  }

  async listRelationshipsForUser(uid: string, idToken: string): Promise<MentorshipRelationshipRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipRelationshipRecord>('', 'mentorshipRelationships', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createRelationship(record: MentorshipRelationshipRecord, idToken: string): Promise<MentorshipRelationshipRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipRelationships/${record.relationshipId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getRelationship(record.relationshipId, idToken)) ?? record;
    });
  }

  async updateRelationship(record: MentorshipRelationshipRecord, idToken: string): Promise<MentorshipRelationshipRecord> {
    return this.run(async () => {
      await this.client.commitWrites(
        [
          {
            path: `mentorshipRelationships/${record.relationshipId}`,
            data: { status: record.status, statusHistory: record.statusHistory },
            updateMaskFields: ['status', 'statusHistory'],
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getRelationship(record.relationshipId, idToken)) ?? record;
    });
  }

  async getSession(sessionId: string, idToken: string): Promise<MentorshipSessionRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipSessionRecord>(`mentorshipSessions/${sessionId}`, idToken)),
    );
  }

  async listSessionsForUser(uid: string, idToken: string): Promise<MentorshipSessionRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipSessionRecord>('', 'mentorshipSessions', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async listSessionsForRelationship(relationshipId: string, idToken: string): Promise<MentorshipSessionRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipSessionRecord>('', 'mentorshipSessions', {
        filter: { field: 'relationshipId', op: 'EQUAL', value: relationshipId },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createSession(record: MentorshipSessionRecord, idToken: string): Promise<MentorshipSessionRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipSessions/${record.sessionId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getSession(record.sessionId, idToken)) ?? record;
    });
  }

  async updateSession(record: MentorshipSessionRecord, idToken: string): Promise<MentorshipSessionRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      const mask = Object.keys(data).filter(
        (k) => !['sessionId', 'relationshipId', 'participantUids', 'mentorUid', 'menteeUid', 'paymentStatus'].includes(k),
      );
      await this.client.commitWrites(
        [
          {
            path: `mentorshipSessions/${record.sessionId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getSession(record.sessionId, idToken)) ?? record;
    });
  }

  async getActionPlan(planId: string, idToken: string): Promise<MentorshipActionPlanRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipActionPlanRecord>(`mentorshipActionPlans/${planId}`, idToken)),
    );
  }

  async listActionPlansForUser(uid: string, idToken: string): Promise<MentorshipActionPlanRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipActionPlanRecord>('', 'mentorshipActionPlans', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createActionPlan(record: MentorshipActionPlanRecord, idToken: string): Promise<MentorshipActionPlanRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipActionPlans/${record.planId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getActionPlan(record.planId, idToken)) ?? record;
    });
  }

  async listActionItems(planId: string, idToken: string): Promise<MentorshipActionItemRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipActionItemRecord>(
        `mentorshipActionPlans/${planId}`,
        'items',
        { limit: 100, idToken },
      );
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async getActionItem(planId: string, itemId: string, idToken: string): Promise<MentorshipActionItemRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipActionItemRecord>(`mentorshipActionPlans/${planId}/items/${itemId}`, idToken)),
    );
  }

  async createActionItem(record: MentorshipActionItemRecord, idToken: string): Promise<MentorshipActionItemRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipActionPlans/${record.planId}/items/${record.itemId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getActionItem(record.planId, record.itemId, idToken)) ?? record;
    });
  }

  async updateActionItem(record: MentorshipActionItemRecord, idToken: string): Promise<MentorshipActionItemRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = {
        title: record.title,
        description: record.description,
        assignedToUid: record.assignedToUid,
        dueDate: record.dueDate,
        status: record.status,
      };
      const mask = Object.keys(data).filter((k) => data[k] !== undefined);
      await this.client.commitWrites(
        [
          {
            path: `mentorshipActionPlans/${record.planId}/items/${record.itemId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getActionItem(record.planId, record.itemId, idToken)) ?? record;
    });
  }

  async getProgramme(programmeId: string, idToken?: string): Promise<MentorshipProgrammeRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipProgrammeRecord>(`mentorshipProgrammes/${programmeId}`, idToken)),
    );
  }

  async listActiveProgrammes(idToken?: string): Promise<MentorshipProgrammeRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipProgrammeRecord>('', 'mentorshipProgrammes', {
        filter: { field: 'status', op: 'EQUAL', value: 'ACTIVE' },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async listAllProgrammes(idToken: string): Promise<MentorshipProgrammeRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipProgrammeRecord>('', 'mentorshipProgrammes', {
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createProgramme(record: MentorshipProgrammeRecord, idToken: string): Promise<MentorshipProgrammeRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipProgrammes/${record.programmeId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getProgramme(record.programmeId, idToken)) ?? record;
    });
  }

  async updateProgramme(record: MentorshipProgrammeRecord, idToken: string): Promise<MentorshipProgrammeRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      const mask = Object.keys(data).filter((k) => !['programmeId', 'createdByUid'].includes(k));
      await this.client.commitWrites(
        [
          {
            path: `mentorshipProgrammes/${record.programmeId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getProgramme(record.programmeId, idToken)) ?? record;
    });
  }

  async getProgrammeApplication(applicationId: string, idToken: string): Promise<MentorshipProgrammeApplicationRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipProgrammeApplicationRecord>(`mentorshipProgrammeApplications/${applicationId}`, idToken)),
    );
  }

  async listProgrammeApplicationsForUser(uid: string, idToken: string): Promise<MentorshipProgrammeApplicationRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipProgrammeApplicationRecord>(
        '',
        'mentorshipProgrammeApplications',
        { filter: { field: 'applicantUid', op: 'EQUAL', value: uid }, limit: 100, idToken },
      );
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createProgrammeApplication(
    record: MentorshipProgrammeApplicationRecord,
    idToken: string,
  ): Promise<MentorshipProgrammeApplicationRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipProgrammeApplications/${record.applicationId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getProgrammeApplication(record.applicationId, idToken)) ?? record;
    });
  }

  async updateProgrammeApplication(
    record: MentorshipProgrammeApplicationRecord,
    idToken: string,
  ): Promise<MentorshipProgrammeApplicationRecord> {
    return this.run(async () => {
      await this.client.commitWrites(
        [
          {
            path: `mentorshipProgrammeApplications/${record.applicationId}`,
            data: { status: record.status },
            updateMaskFields: ['status'],
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getProgrammeApplication(record.applicationId, idToken)) ?? record;
    });
  }

  async getFeedback(feedbackId: string, idToken: string): Promise<MentorshipFeedbackRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipFeedbackRecord>(`mentorshipFeedback/${feedbackId}`, idToken)),
    );
  }

  async listFeedbackForRecipient(recipientUid: string, idToken: string): Promise<MentorshipFeedbackRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipFeedbackRecord>('', 'mentorshipFeedback', {
        filter: { field: 'recipientUid', op: 'EQUAL', value: recipientUid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createFeedback(record: MentorshipFeedbackRecord, idToken: string): Promise<MentorshipFeedbackRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipFeedback/${record.feedbackId}`,
            data,
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getFeedback(record.feedbackId, idToken)) ?? record;
    });
  }

  async getReport(reportId: string, idToken: string): Promise<MentorshipReportRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipReportRecord>(`mentorshipReports/${reportId}`, idToken)),
    );
  }

  async listReportsByReporter(uid: string, idToken: string): Promise<MentorshipReportRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipReportRecord>('', 'mentorshipReports', {
        filter: { field: 'reporterUid', op: 'EQUAL', value: uid },
        limit: 50,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async listAllReports(idToken: string): Promise<MentorshipReportRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipReportRecord>('', 'mentorshipReports', {
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createReport(record: MentorshipReportRecord, idToken: string): Promise<MentorshipReportRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipReports/${record.reportId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getReport(record.reportId, idToken)) ?? record;
    });
  }

  async updateReport(record: MentorshipReportRecord, idToken: string): Promise<MentorshipReportRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = {
        status: record.status,
        reviewerNotes: record.reviewerNotes,
      };
      const mask = Object.keys(data).filter((k) => data[k] !== undefined);
      await this.client.commitWrites(
        [
          {
            path: `mentorshipReports/${record.reportId}`,
            data,
            updateMaskFields: mask,
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getReport(record.reportId, idToken)) ?? record;
    });
  }

  async getNote(noteId: string, idToken: string): Promise<MentorshipPrivateNoteRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipPrivateNoteRecord>(`mentorshipPrivateNotes/${noteId}`, idToken)),
    );
  }

  async listNotesForUser(uid: string, idToken: string): Promise<MentorshipPrivateNoteRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipPrivateNoteRecord>('', 'mentorshipPrivateNotes', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!).filter((n) => n.authorUid === uid || n.visibility === 'SHARED');
    });
  }

  async createNote(record: MentorshipPrivateNoteRecord, idToken: string): Promise<MentorshipPrivateNoteRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      delete data.updatedAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipPrivateNotes/${record.noteId}`,
            data,
            serverTimestampFields: ['createdAt', 'updatedAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getNote(record.noteId, idToken)) ?? record;
    });
  }

  async updateNote(record: MentorshipPrivateNoteRecord, idToken: string): Promise<MentorshipPrivateNoteRecord> {
    return this.run(async () => {
      await this.client.commitWrites(
        [
          {
            path: `mentorshipPrivateNotes/${record.noteId}`,
            data: { visibility: record.visibility, title: record.title, content: record.content },
            updateMaskFields: ['visibility', 'title', 'content'],
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
      return (await this.getNote(record.noteId, idToken)) ?? record;
    });
  }

  async deleteNote(noteId: string, idToken: string): Promise<void> {
    return this.run(async () => {
      await this.client.commitWrites([{ path: `mentorshipPrivateNotes/${noteId}`, delete: true }], idToken);
    });
  }

  async getSharedDocument(docId: string, idToken: string): Promise<MentorshipSharedDocumentRecord | null> {
    return this.run(async () =>
      stripMeta(await this.client.getDoc<MentorshipSharedDocumentRecord>(`mentorshipSharedDocuments/${docId}`, idToken)),
    );
  }

  async listSharedDocumentsForUser(uid: string, idToken: string): Promise<MentorshipSharedDocumentRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipSharedDocumentRecord>('', 'mentorshipSharedDocuments', {
        filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }

  async createSharedDocument(record: MentorshipSharedDocumentRecord, idToken: string): Promise<MentorshipSharedDocumentRecord> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...record };
      delete data.createdAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipSharedDocuments/${record.docId}`,
            data,
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
      return (await this.getSharedDocument(record.docId, idToken)) ?? record;
    });
  }

  async deleteSharedDocument(docId: string, idToken: string): Promise<void> {
    return this.run(async () => {
      await this.client.commitWrites([{ path: `mentorshipSharedDocuments/${docId}`, delete: true }], idToken);
    });
  }

  async appendAuditLog(entry: MentorshipAuditLogRecord, idToken: string): Promise<void> {
    return this.run(async () => {
      const data: Record<string, unknown> = { ...entry };
      delete data.createdAt;
      await this.client.commitWrites(
        [
          {
            path: `mentorshipAuditLogs/${entry.auditId}`,
            data,
            serverTimestampFields: ['createdAt'],
            currentDocument: { exists: false },
          },
        ],
        idToken,
      );
    });
  }

  async listAuditLogsForActor(uid: string, idToken: string): Promise<MentorshipAuditLogRecord[]> {
    return this.run(async () => {
      const rows = await this.client.queryCollection<MentorshipAuditLogRecord>('', 'mentorshipAuditLogs', {
        filter: { field: 'actorUid', op: 'EQUAL', value: uid },
        limit: 100,
        idToken,
      });
      return rows.map((r) => stripMeta(r)!);
    });
  }
}

export const defaultMentorshipStore = new FirestoreRestMentorshipRepository();
