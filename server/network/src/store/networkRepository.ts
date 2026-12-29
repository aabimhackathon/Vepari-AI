import { randomUUID } from 'node:crypto';
import type {
  BusinessEnquiryRecord,
  BusinessNetworkProfile,
  CollaborationOpportunityRecord,
  ConnectionRequestRecord,
  DirectMessageRecord,
  IndividualProfile,
  NetworkAuditLogRecord,
  NetworkBlockRecord,
  NetworkConversationRecord,
  NetworkReportRecord,
  NetworkVerificationRecord,
  NetworkingEventRecord,
  OrganisationProfile,
  RelationshipNoteRecord,
  TradeListingRecord,
} from '../contracts/types.js';
import {
  blockDocId,
  connectionRequestDocId,
  conversationDocId,
} from '../security/networkSecurity.js';
import { FirestoreRestClient, type FirestoreCommitWrite } from './firestoreRestClient.js';
import { CURATED_EVENTS, CURATED_ORGANISATIONS } from './networkCatalog.js';

export interface NetworkStore {
  // Curated public catalogs (read-only)
  listOrganisations(): readonly OrganisationProfile[];
  listEvents(): readonly NetworkingEventRecord[];

  // Individual profiles
  getIndividualProfile(userId: string, idToken?: string): Promise<IndividualProfile | null>;
  listPublicIndividualProfiles(idToken?: string): Promise<IndividualProfile[]>;
  saveIndividualProfile(profile: IndividualProfile, isNew: boolean, idToken: string): Promise<IndividualProfile>;

  // Business profiles
  getBusinessProfile(businessId: string, idToken?: string): Promise<BusinessNetworkProfile | null>;
  listPublicBusinessProfiles(idToken?: string): Promise<BusinessNetworkProfile[]>;
  listMyBusinessProfiles(ownerUserId: string, idToken: string): Promise<BusinessNetworkProfile[]>;
  saveBusinessProfile(profile: BusinessNetworkProfile, isNew: boolean, idToken: string): Promise<BusinessNetworkProfile>;
  deleteBusinessProfile(businessId: string, idToken: string): Promise<void>;

  // Connection lifecycle
  getConnectionRequest(uidA: string, uidB: string, idToken: string): Promise<ConnectionRequestRecord | null>;
  getConnectionRequestById(requestId: string, idToken: string): Promise<ConnectionRequestRecord | null>;
  listUserConnectionRequests(userId: string, idToken: string): Promise<ConnectionRequestRecord[]>;
  saveConnectionRequest(
    req: ConnectionRequestRecord,
    isNew: boolean,
    idToken: string,
    extraWrites?: readonly FirestoreCommitWrite[],
  ): Promise<ConnectionRequestRecord>;

  // Blocks
  getBlock(blockerUid: string, blockedUid: string, idToken: string): Promise<NetworkBlockRecord | null>;
  isBlockedEitherWay(uidA: string, uidB: string, idToken: string): Promise<boolean>;
  listUserBlocks(userId: string, idToken: string): Promise<NetworkBlockRecord[]>;
  createBlockWithConnectionUpdate(
    block: NetworkBlockRecord,
    connectionUpdate: ConnectionRequestRecord,
    isNewConnection: boolean,
    idToken: string,
  ): Promise<void>;
  deleteBlock(blockerUid: string, blockedUid: string, connectionUpdate: ConnectionRequestRecord | null, idToken: string): Promise<void>;

  // Conversations & Messages
  getConversation(uidA: string, uidB: string, idToken: string): Promise<NetworkConversationRecord | null>;
  getConversationById(conversationId: string, idToken: string): Promise<NetworkConversationRecord | null>;
  listUserConversations(userId: string, idToken: string): Promise<NetworkConversationRecord[]>;
  listConversationMessages(conversationId: string, idToken: string): Promise<DirectMessageRecord[]>;
  getMessage(conversationId: string, messageId: string, idToken: string): Promise<DirectMessageRecord | null>;
  sendMessageAtomic(
    conversation: NetworkConversationRecord,
    isNewConversation: boolean,
    message: DirectMessageRecord,
    idToken: string,
  ): Promise<{ readonly conversation: NetworkConversationRecord; readonly message: DirectMessageRecord }>;
  markMessageRead(conversationId: string, messageId: string, idToken: string): Promise<string>;

  // Relationship Notes (owner private)
  getRelationshipNote(noteId: string, idToken: string): Promise<RelationshipNoteRecord | null>;
  listRelationshipNotes(ownerUserId: string, idToken: string): Promise<RelationshipNoteRecord[]>;
  saveRelationshipNote(note: RelationshipNoteRecord, isNew: boolean, idToken: string): Promise<RelationshipNoteRecord>;
  deleteRelationshipNote(noteId: string, idToken: string): Promise<void>;

  // Enquiries (reuses existing Stage 14 `/networkEnquiries` collection)
  getEnquiry(enquiryId: string, idToken: string): Promise<BusinessEnquiryRecord | null>;
  listUserEnquiries(userId: string, idToken: string): Promise<BusinessEnquiryRecord[]>;
  createEnquiry(enquiry: BusinessEnquiryRecord, idToken: string): Promise<BusinessEnquiryRecord>;
  updateEnquiryStatus(enquiryId: string, status: BusinessEnquiryRecord['status'], idToken: string): Promise<string>;

  // Trade Listings
  getTradeListing(listingId: string, idToken?: string): Promise<TradeListingRecord | null>;
  listTradeListings(idToken?: string): Promise<TradeListingRecord[]>;
  saveTradeListing(listing: TradeListingRecord, isNew: boolean, idToken: string): Promise<TradeListingRecord>;
  deleteTradeListing(listingId: string, idToken: string): Promise<void>;

  // Collaborations
  getCollaboration(opportunityId: string, idToken?: string): Promise<CollaborationOpportunityRecord | null>;
  listCollaborations(idToken?: string): Promise<CollaborationOpportunityRecord[]>;
  saveCollaboration(collab: CollaborationOpportunityRecord, isNew: boolean, idToken: string): Promise<CollaborationOpportunityRecord>;
  deleteCollaboration(opportunityId: string, idToken: string): Promise<void>;

  // Reports, Verifications, Audit Logs
  createReport(report: NetworkReportRecord, idToken: string): Promise<NetworkReportRecord>;
  listMyReports(reporterUid: string, idToken: string): Promise<NetworkReportRecord[]>;
  createVerification(record: NetworkVerificationRecord, idToken: string): Promise<NetworkVerificationRecord>;
  listMyVerifications(applicantUid: string, idToken: string): Promise<NetworkVerificationRecord[]>;
  appendAuditLog(log: Omit<NetworkAuditLogRecord, 'auditId' | 'createdAt'>, idToken: string): Promise<void>;
  listMyAuditLogs(actorUid: string, idToken: string): Promise<NetworkAuditLogRecord[]>;
}

function stripIdMeta<T>(doc: (T & { readonly _id?: string }) | null): T | null {
  if (!doc) return null;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

function stripEnquiryDoc(doc: Record<string, unknown>): BusinessEnquiryRecord {
  const id = String(doc._id ?? doc.enquiryId ?? '');
  return {
    enquiryId: id,
    senderUid: String(doc.senderUid ?? ''),
    senderName: String(doc.senderName ?? ''),
    recipientUid: String(doc.recipientUid ?? ''),
    recipientName: String(doc.recipientName ?? ''),
    subject: String(doc.subject ?? ''),
    message: String(doc.message ?? ''),
    ...(doc.listingId ? { listingId: String(doc.listingId) } : {}),
    status: (doc.status as BusinessEnquiryRecord['status']) ?? 'OPEN',
    createdAt: String(doc.createdAt ?? ''),
    updatedAt: String(doc.updatedAt ?? ''),
  };
}

function mergeByKey<T>(itemsA: readonly T[], itemsB: readonly T[], keyFn: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of itemsA) map.set(keyFn(item), item);
  for (const item of itemsB) map.set(keyFn(item), item);
  return Array.from(map.values());
}

/**
 * Production durable repository backed exclusively by Cloud Firestore REST API v1.
 * Every authenticated read and write forwards the caller's Firebase ID token so
 * firestore.rules enforces access control server-side. No volatile in-memory state.
 */
export class FirestoreRestNetworkRepository implements NetworkStore {
  private readonly client: FirestoreRestClient;

  constructor(client: FirestoreRestClient = new FirestoreRestClient()) {
    this.client = client;
  }

  listOrganisations(): readonly OrganisationProfile[] {
    return CURATED_ORGANISATIONS;
  }

  listEvents(): readonly NetworkingEventRecord[] {
    return CURATED_EVENTS;
  }

  async getIndividualProfile(userId: string, idToken?: string): Promise<IndividualProfile | null> {
    const doc = await this.client.getDoc<IndividualProfile>(`networkIndividualProfiles/${userId}`, idToken);
    return stripIdMeta(doc);
  }

  async listPublicIndividualProfiles(idToken?: string): Promise<IndividualProfile[]> {
    const rows = await this.client.queryCollection<IndividualProfile>('', 'networkIndividualProfiles', {
      filter: { field: 'visibility', op: 'EQUAL', value: 'PUBLIC' },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!);
  }

  async saveIndividualProfile(
    profile: IndividualProfile,
    isNew: boolean,
    idToken: string,
  ): Promise<IndividualProfile> {
    const serverTimestampFields = isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'];
    const data: Record<string, unknown> = { ...profile };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : [
          'fullName',
          'professionalDesignation',
          'professionalSummary',
          'countryCode',
          'jurisdiction',
          'cityOrRegion',
          'languages',
          'skills',
          'industryExpertise',
          'networkingObjectives',
          'visibility',
          'allowDirectMessages',
        ];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkIndividualProfiles/${profile.userId}`,
          data,
          serverTimestampFields,
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
      ],
      idToken,
    );
    return {
      ...profile,
      createdAt: isNew ? commitTime : profile.createdAt,
      updatedAt: commitTime,
    };
  }

  async getBusinessProfile(businessId: string, idToken?: string): Promise<BusinessNetworkProfile | null> {
    const doc = await this.client.getDoc<BusinessNetworkProfile>(`networkBusinessProfiles/${businessId}`, idToken);
    return stripIdMeta(doc);
  }

  async listPublicBusinessProfiles(idToken?: string): Promise<BusinessNetworkProfile[]> {
    const rows = await this.client.queryCollection<BusinessNetworkProfile>('', 'networkBusinessProfiles', {
      filter: { field: 'visibility', op: 'EQUAL', value: 'PUBLIC' },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!);
  }

  async listMyBusinessProfiles(ownerUserId: string, idToken: string): Promise<BusinessNetworkProfile[]> {
    const rows = await this.client.queryCollection<BusinessNetworkProfile>('', 'networkBusinessProfiles', {
      filter: { field: 'ownerUserId', op: 'EQUAL', value: ownerUserId },
      limit: 50,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!);
  }

  async saveBusinessProfile(
    profile: BusinessNetworkProfile,
    isNew: boolean,
    idToken: string,
  ): Promise<BusinessNetworkProfile> {
    const data: Record<string, unknown> = { ...profile };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : [
          'businessName',
          'description',
          'industry',
          ...(profile.taxonomyNodeId ? ['taxonomyNodeId'] : []),
          'businessActivities',
          'countryCode',
          'jurisdiction',
          'enterpriseSize',
          'businessStage',
          ...(profile.websiteUrl ? ['websiteUrl'] : []),
          'partnershipInterests',
          'buyerRequirements',
          'supplierRequirements',
          'visibility',
        ];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkBusinessProfiles/${profile.businessId}`,
          data,
          serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
      ],
      idToken,
    );
    return { ...profile, createdAt: isNew ? commitTime : profile.createdAt, updatedAt: commitTime };
  }

  async deleteBusinessProfile(businessId: string, idToken: string): Promise<void> {
    await this.client.commitWrites(
      [{ path: `networkBusinessProfiles/${businessId}`, delete: true, currentDocument: { exists: true } }],
      idToken,
    );
  }

  async getConnectionRequest(uidA: string, uidB: string, idToken: string): Promise<ConnectionRequestRecord | null> {
    return this.getConnectionRequestById(connectionRequestDocId(uidA, uidB), idToken);
  }

  async getConnectionRequestById(requestId: string, idToken: string): Promise<ConnectionRequestRecord | null> {
    const doc = await this.client.getDoc<ConnectionRequestRecord>(`networkConnectionRequests/${requestId}`, idToken);
    return stripIdMeta(doc);
  }

  async listUserConnectionRequests(userId: string, idToken: string): Promise<ConnectionRequestRecord[]> {
    const rows = await this.client.queryCollection<ConnectionRequestRecord>('', 'networkConnectionRequests', {
      filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: userId },
      limit: 150,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveConnectionRequest(
    req: ConnectionRequestRecord,
    isNew: boolean,
    idToken: string,
    extraWrites?: readonly FirestoreCommitWrite[],
  ): Promise<ConnectionRequestRecord> {
    const data: Record<string, unknown> = { ...req };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : [
          'senderUserId',
          'recipientUserId',
          ...(req.blockedByUserId !== undefined ? ['blockedByUserId'] : []),
          'status',
          'personalMessage',
          'history',
        ];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkConnectionRequests/${req.requestId}`,
          data,
          serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
        ...(extraWrites ?? []),
      ],
      idToken,
    );
    return { ...req, createdAt: isNew ? commitTime : req.createdAt, updatedAt: commitTime };
  }

  async getBlock(blockerUid: string, blockedUid: string, idToken: string): Promise<NetworkBlockRecord | null> {
    const doc = await this.client.getDoc<NetworkBlockRecord>(`networkBlocks/${blockDocId(blockerUid, blockedUid)}`, idToken);
    return stripIdMeta(doc);
  }

  async isBlockedEitherWay(uidA: string, uidB: string, idToken: string): Promise<boolean> {
    const [b1, b2] = await Promise.all([
      this.getBlock(uidA, uidB, idToken),
      this.getBlock(uidB, uidA, idToken),
    ]);
    return Boolean(b1 || b2);
  }

  async listUserBlocks(userId: string, idToken: string): Promise<NetworkBlockRecord[]> {
    const rows = await this.client.queryCollection<NetworkBlockRecord>('', 'networkBlocks', {
      filter: { field: 'blockerUid', op: 'EQUAL', value: userId },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createBlockWithConnectionUpdate(
    block: NetworkBlockRecord,
    connectionUpdate: ConnectionRequestRecord,
    isNewConnection: boolean,
    idToken: string,
  ): Promise<void> {
    const blockData: Record<string, unknown> = { ...block };
    delete blockData.createdAt;
    const connData: Record<string, unknown> = { ...connectionUpdate };
    if (isNewConnection) {
      delete connData.createdAt;
      delete connData.updatedAt;
    } else {
      delete connData.updatedAt;
    }
    const writes: FirestoreCommitWrite[] = [
      {
        path: `networkBlocks/${block.blockId}`,
        data: blockData,
        serverTimestampFields: ['createdAt'],
        currentDocument: { exists: false },
      },
      {
        path: `networkConnectionRequests/${connectionUpdate.requestId}`,
        data: connData,
        serverTimestampFields: isNewConnection ? ['createdAt', 'updatedAt'] : ['updatedAt'],
        updateMaskFields: isNewConnection
          ? undefined
          : ['senderUserId', 'recipientUserId', 'blockedByUserId', 'status', 'personalMessage', 'history'],
        currentDocument: { exists: !isNewConnection },
      },
    ];
    await this.client.commitWrites(writes, idToken);
  }

  async deleteBlock(
    blockerUid: string,
    blockedUid: string,
    connectionUpdate: ConnectionRequestRecord | null,
    idToken: string,
  ): Promise<void> {
    const writes: FirestoreCommitWrite[] = [
      {
        path: `networkBlocks/${blockDocId(blockerUid, blockedUid)}`,
        delete: true,
        currentDocument: { exists: true },
      },
    ];
    if (connectionUpdate) {
      const connData: Record<string, unknown> = { ...connectionUpdate };
      delete connData.updatedAt;
      writes.push({
        path: `networkConnectionRequests/${connectionUpdate.requestId}`,
        data: connData,
        serverTimestampFields: ['updatedAt'],
        updateMaskFields: ['senderUserId', 'recipientUserId', 'blockedByUserId', 'status', 'personalMessage', 'history'],
        currentDocument: { exists: true },
      });
    }
    await this.client.commitWrites(writes, idToken);
  }

  async getConversation(uidA: string, uidB: string, idToken: string): Promise<NetworkConversationRecord | null> {
    return this.getConversationById(conversationDocId(uidA, uidB), idToken);
  }

  async getConversationById(conversationId: string, idToken: string): Promise<NetworkConversationRecord | null> {
    const doc = await this.client.getDoc<NetworkConversationRecord>(`networkConversations/${conversationId}`, idToken);
    return stripIdMeta(doc);
  }

  async listUserConversations(userId: string, idToken: string): Promise<NetworkConversationRecord[]> {
    const rows = await this.client.queryCollection<NetworkConversationRecord>('', 'networkConversations', {
      filter: { field: 'participantUids', op: 'ARRAY_CONTAINS', value: userId },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listConversationMessages(conversationId: string, idToken: string): Promise<DirectMessageRecord[]> {
    const rows = await this.client.queryCollection<DirectMessageRecord>(
      `networkConversations/${conversationId}`,
      'messages',
      { limit: 150, idToken },
    );
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  }

  async getMessage(conversationId: string, messageId: string, idToken: string): Promise<DirectMessageRecord | null> {
    const doc = await this.client.getDoc<DirectMessageRecord>(
      `networkConversations/${conversationId}/messages/${messageId}`,
      idToken,
    );
    return stripIdMeta(doc);
  }

  async sendMessageAtomic(
    conversation: NetworkConversationRecord,
    isNewConversation: boolean,
    message: DirectMessageRecord,
    idToken: string,
  ): Promise<{ readonly conversation: NetworkConversationRecord; readonly message: DirectMessageRecord }> {
    const convData: Record<string, unknown> = {
      ...conversation,
      lastMessagePreview: message.messageText.slice(0, 140),
    };
    if (isNewConversation) {
      delete convData.createdAt;
      delete convData.updatedAt;
      delete convData.lastMessageAt;
    } else {
      delete convData.updatedAt;
      delete convData.lastMessageAt;
    }
    const msgData: Record<string, unknown> = { ...message };
    delete msgData.sentAt;
    delete msgData.readAt;

    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkConversations/${conversation.conversationId}`,
          data: convData,
          serverTimestampFields: isNewConversation
            ? ['createdAt', 'updatedAt', 'lastMessageAt']
            : ['updatedAt', 'lastMessageAt'],
          updateMaskFields: isNewConversation ? undefined : ['lastMessagePreview'],
          currentDocument: { exists: !isNewConversation },
        },
        {
          path: `networkConversations/${conversation.conversationId}/messages/${message.messageId}`,
          data: msgData,
          serverTimestampFields: ['sentAt'],
          currentDocument: { exists: false },
        },
      ],
      idToken,
    );
    return {
      conversation: {
        ...conversation,
        lastMessagePreview: message.messageText.slice(0, 140),
        lastMessageAt: commitTime,
        createdAt: isNewConversation ? commitTime : conversation.createdAt,
        updatedAt: commitTime,
      },
      message: { ...message, sentAt: commitTime },
    };
  }

  async markMessageRead(conversationId: string, messageId: string, idToken: string): Promise<string> {
    return this.client.commitWrites(
      [
        {
          path: `networkConversations/${conversationId}/messages/${messageId}`,
          data: { read: true },
          updateMaskFields: ['read'],
          serverTimestampFields: ['readAt'],
          currentDocument: { exists: true },
        },
      ],
      idToken,
    );
  }

  async getRelationshipNote(noteId: string, idToken: string): Promise<RelationshipNoteRecord | null> {
    const doc = await this.client.getDoc<RelationshipNoteRecord>(`networkRelationshipNotes/${noteId}`, idToken);
    return stripIdMeta(doc);
  }

  async listRelationshipNotes(ownerUserId: string, idToken: string): Promise<RelationshipNoteRecord[]> {
    const rows = await this.client.queryCollection<RelationshipNoteRecord>('', 'networkRelationshipNotes', {
      filter: { field: 'ownerUserId', op: 'EQUAL', value: ownerUserId },
      limit: 150,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveRelationshipNote(
    note: RelationshipNoteRecord,
    isNew: boolean,
    idToken: string,
  ): Promise<RelationshipNoteRecord> {
    const data: Record<string, unknown> = { ...note };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : ['groupCategory', 'privateNotes', ...(note.followUpDate ? ['followUpDate'] : [])];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkRelationshipNotes/${note.noteId}`,
          data,
          serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
      ],
      idToken,
    );
    return { ...note, createdAt: isNew ? commitTime : note.createdAt, updatedAt: commitTime };
  }

  async deleteRelationshipNote(noteId: string, idToken: string): Promise<void> {
    await this.client.commitWrites(
      [{ path: `networkRelationshipNotes/${noteId}`, delete: true, currentDocument: { exists: true } }],
      idToken,
    );
  }

  async getEnquiry(enquiryId: string, idToken: string): Promise<BusinessEnquiryRecord | null> {
    const doc = await this.client.getDoc<Record<string, unknown>>(`networkEnquiries/${enquiryId}`, idToken);
    return doc ? stripEnquiryDoc(doc) : null;
  }

  async listUserEnquiries(userId: string, idToken: string): Promise<BusinessEnquiryRecord[]> {
    const [sent, received] = await Promise.all([
      this.client.queryCollection<Record<string, unknown>>('', 'networkEnquiries', {
        filter: { field: 'senderUid', op: 'EQUAL', value: userId },
        limit: 100,
        idToken,
      }),
      this.client.queryCollection<Record<string, unknown>>('', 'networkEnquiries', {
        filter: { field: 'recipientUid', op: 'EQUAL', value: userId },
        limit: 100,
        idToken,
      }),
    ]);
    const merged = mergeByKey(
      sent.map(stripEnquiryDoc),
      received.map(stripEnquiryDoc),
      (e) => e.enquiryId,
    );
    return merged.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createEnquiry(enquiry: BusinessEnquiryRecord, idToken: string): Promise<BusinessEnquiryRecord> {
    // Store fields matching existing Stage 14 `/networkEnquiries` schema verbatim
    const data: Record<string, unknown> = {
      senderUid: enquiry.senderUid,
      senderName: enquiry.senderName,
      recipientUid: enquiry.recipientUid,
      recipientName: enquiry.recipientName,
      subject: enquiry.subject,
      message: enquiry.message,
      ...(enquiry.listingId ? { listingId: enquiry.listingId } : {}),
      status: 'OPEN',
    };
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkEnquiries/${enquiry.enquiryId}`,
          data,
          serverTimestampFields: ['createdAt', 'updatedAt'],
          currentDocument: { exists: false },
        },
      ],
      idToken,
    );
    return { ...enquiry, status: 'OPEN', createdAt: commitTime, updatedAt: commitTime };
  }

  async updateEnquiryStatus(
    enquiryId: string,
    status: BusinessEnquiryRecord['status'],
    idToken: string,
  ): Promise<string> {
    return this.client.commitWrites(
      [
        {
          path: `networkEnquiries/${enquiryId}`,
          data: { status },
          updateMaskFields: ['status'],
          serverTimestampFields: ['updatedAt'],
          currentDocument: { exists: true },
        },
      ],
      idToken,
    );
  }

  async getTradeListing(listingId: string, idToken?: string): Promise<TradeListingRecord | null> {
    const doc = await this.client.getDoc<TradeListingRecord>(`networkTradeListings/${listingId}`, idToken);
    return stripIdMeta(doc);
  }

  async listTradeListings(idToken?: string): Promise<TradeListingRecord[]> {
    const rows = await this.client.queryCollection<TradeListingRecord>('', 'networkTradeListings', {
      filter: { field: 'status', op: 'EQUAL', value: 'ACTIVE' },
      limit: 150,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveTradeListing(listing: TradeListingRecord, isNew: boolean, idToken: string): Promise<TradeListingRecord> {
    const data: Record<string, unknown> = { ...listing };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : [
          'listingType',
          'title',
          'description',
          'industry',
          ...(listing.taxonomyNodeId ? ['taxonomyNodeId'] : []),
          'countryCode',
          'quantityDetails',
          'status',
        ];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkTradeListings/${listing.listingId}`,
          data,
          serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
      ],
      idToken,
    );
    return { ...listing, createdAt: isNew ? commitTime : listing.createdAt, updatedAt: commitTime };
  }

  async deleteTradeListing(listingId: string, idToken: string): Promise<void> {
    await this.client.commitWrites(
      [{ path: `networkTradeListings/${listingId}`, delete: true, currentDocument: { exists: true } }],
      idToken,
    );
  }

  async getCollaboration(opportunityId: string, idToken?: string): Promise<CollaborationOpportunityRecord | null> {
    const doc = await this.client.getDoc<CollaborationOpportunityRecord>(
      `networkCollaborations/${opportunityId}`,
      idToken,
    );
    return stripIdMeta(doc);
  }

  async listCollaborations(idToken?: string): Promise<CollaborationOpportunityRecord[]> {
    const rows = await this.client.queryCollection<CollaborationOpportunityRecord>('', 'networkCollaborations', {
      filter: { field: 'status', op: 'EQUAL', value: 'ACTIVE' },
      limit: 150,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveCollaboration(
    collab: CollaborationOpportunityRecord,
    isNew: boolean,
    idToken: string,
  ): Promise<CollaborationOpportunityRecord> {
    const data: Record<string, unknown> = { ...collab };
    if (isNew) {
      delete data.createdAt;
      delete data.updatedAt;
    } else {
      delete data.updatedAt;
    }
    const updateMaskFields = isNew
      ? undefined
      : [
          'title',
          'description',
          'category',
          'countryCode',
          'industry',
          ...(collab.taxonomyNodeId ? ['taxonomyNodeId'] : []),
          'requiredCapabilities',
          'status',
        ];
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkCollaborations/${collab.opportunityId}`,
          data,
          serverTimestampFields: isNew ? ['createdAt', 'updatedAt'] : ['updatedAt'],
          updateMaskFields,
          currentDocument: { exists: !isNew },
        },
      ],
      idToken,
    );
    return { ...collab, createdAt: isNew ? commitTime : collab.createdAt, updatedAt: commitTime };
  }

  async deleteCollaboration(opportunityId: string, idToken: string): Promise<void> {
    await this.client.commitWrites(
      [{ path: `networkCollaborations/${opportunityId}`, delete: true, currentDocument: { exists: true } }],
      idToken,
    );
  }

  async createReport(report: NetworkReportRecord, idToken: string): Promise<NetworkReportRecord> {
    const data: Record<string, unknown> = { ...report, status: 'OPEN' };
    delete data.createdAt;
    delete data.updatedAt;
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkReports/${report.reportId}`,
          data,
          serverTimestampFields: ['createdAt', 'updatedAt'],
          currentDocument: { exists: false },
        },
      ],
      idToken,
    );
    return { ...report, status: 'OPEN', createdAt: commitTime, updatedAt: commitTime };
  }

  async listMyReports(reporterUid: string, idToken: string): Promise<NetworkReportRecord[]> {
    const rows = await this.client.queryCollection<NetworkReportRecord>('', 'networkReports', {
      filter: { field: 'reporterUid', op: 'EQUAL', value: reporterUid },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createVerification(record: NetworkVerificationRecord, idToken: string): Promise<NetworkVerificationRecord> {
    const data: Record<string, unknown> = { ...record, status: 'PENDING' };
    delete data.createdAt;
    delete data.updatedAt;
    const commitTime = await this.client.commitWrites(
      [
        {
          path: `networkVerificationRecords/${record.recordId}`,
          data,
          serverTimestampFields: ['createdAt', 'updatedAt'],
          currentDocument: { exists: false },
        },
      ],
      idToken,
    );
    return { ...record, status: 'PENDING', createdAt: commitTime, updatedAt: commitTime };
  }

  async listMyVerifications(applicantUid: string, idToken: string): Promise<NetworkVerificationRecord[]> {
    const rows = await this.client.queryCollection<NetworkVerificationRecord>('', 'networkVerificationRecords', {
      filter: { field: 'applicantUid', op: 'EQUAL', value: applicantUid },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async appendAuditLog(log: Omit<NetworkAuditLogRecord, 'auditId' | 'createdAt'>, idToken: string): Promise<void> {
    const auditId = `aud_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
    await this.client.commitWrites(
      [
        {
          path: `networkAuditLogs/${auditId}`,
          data: {
            auditId,
            actorUid: log.actorUid,
            action: log.action.slice(0, 80),
            entityType: log.entityType.slice(0, 64),
            entityId: log.entityId.slice(0, 128),
            summary: log.summary.slice(0, 300),
          },
          serverTimestampFields: ['createdAt'],
          currentDocument: { exists: false },
        },
      ],
      idToken,
    );
  }

  async listMyAuditLogs(actorUid: string, idToken: string): Promise<NetworkAuditLogRecord[]> {
    const rows = await this.client.queryCollection<NetworkAuditLogRecord>('', 'networkAuditLogs', {
      filter: { field: 'actorUid', op: 'EQUAL', value: actorUid },
      limit: 100,
      idToken,
    });
    return rows.map((r) => stripIdMeta(r)!).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export const networkRepository: NetworkStore = new FirestoreRestNetworkRepository();
