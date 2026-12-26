import { collection, doc, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  runFirestoreTransaction,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';

export type DirectoryVisibility = 'PRIVATE' | 'PUBLIC';
export type ListingKind = 'CO_FOUNDER' | 'SUPPLIER' | 'BUYER' | 'PARTNER' | 'DISTRIBUTOR';
export type NetworkEnquiryStatus = 'OPEN' | 'ACCEPTED' | 'DECLINED' | 'ARCHIVED';

export interface PublicDirectoryProfileRecord {
  readonly id: string;
  readonly ownerUid: string;
  readonly businessName: string;
  readonly sector: string;
  readonly city: string;
  readonly state: string;
  readonly summary: string;
  readonly skillsOrOfferings: readonly string[];
  readonly visibility: DirectoryVisibility;
  readonly verificationStatus: 'UNVERIFIED' | 'VERIFIED';
  readonly updatedAt?: unknown;
}

export interface NetworkListingRecord {
  readonly id: string;
  readonly ownerUid: string;
  readonly businessName: string;
  readonly kind: ListingKind;
  readonly title: string;
  readonly sector: string;
  readonly city: string;
  readonly details: string;
  readonly tags: readonly string[];
  readonly status: 'ACTIVE' | 'PAUSED';
  readonly updatedAt?: unknown;
}

export interface NetworkEnquiryRecord {
  readonly id: string;
  readonly senderUid: string;
  readonly senderName: string;
  readonly recipientUid: string;
  readonly recipientName: string;
  readonly subject: string;
  readonly message: string;
  readonly listingId?: string;
  readonly status: NetworkEnquiryStatus;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export interface NetworkConnectionRecord {
  readonly id: string;
  readonly enquiryId: string;
  readonly participantUids: readonly string[];
  readonly participantNames: readonly string[];
  readonly context: string;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export function computeListingMatchScore(
  listing: NetworkListingRecord,
  mySector?: string,
  myCity?: string,
): number {
  let score = 0;
  const s = (mySector ?? '').trim().toLowerCase();
  const c = (myCity ?? '').trim().toLowerCase();
  if (s && (listing.sector.toLowerCase().includes(s) || listing.tags.some((t) => t.toLowerCase().includes(s)))) {
    score += 60;
  }
  if (c && listing.city.toLowerCase().includes(c)) {
    score += 40;
  }
  return score;
}

export async function listPublicDirectoryProfiles(): Promise<PublicDirectoryProfileRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, 'publicDirectoryProfiles'), where('visibility', '==', 'PUBLIC'), limit(50)),
  );
  return snap.docs.map((d) => ({ ...(d.data() as PublicDirectoryProfileRecord), id: d.id }));
}

export async function saveMyDirectoryProfile(input: {
  readonly profileId: string;
  readonly businessName: string;
  readonly sector: string;
  readonly city: string;
  readonly state: string;
  readonly summary: string;
  readonly skillsOrOfferings: readonly string[];
  readonly visibility: DirectoryVisibility;
}): Promise<void> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) throw new Error('Verified sign-in required.');
  await setDocumentSafe(`publicDirectoryProfiles/${input.profileId}`, {
    ownerUid: user.uid,
    businessName: input.businessName.trim().slice(0, 140),
    sector: input.sector.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    state: input.state.trim().slice(0, 80),
    summary: input.summary.trim().slice(0, 600),
    skillsOrOfferings: input.skillsOrOfferings.map((s) => s.trim()).filter(Boolean).slice(0, 12),
    visibility: input.visibility,
    verificationStatus: 'UNVERIFIED',
    updatedAt: serverNow(),
  });
}

export async function listActiveNetworkListings(): Promise<NetworkListingRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, 'networkListings'),
      where('status', '==', 'ACTIVE'),
      orderBy('updatedAt', 'desc'),
      limit(50),
    ),
  );
  return snap.docs.map((d) => ({ ...(d.data() as NetworkListingRecord), id: d.id }));
}

export async function createNetworkListing(input: {
  readonly businessName: string;
  readonly kind: ListingKind;
  readonly title: string;
  readonly sector: string;
  readonly city: string;
  readonly details: string;
  readonly tags: readonly string[];
}): Promise<string> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) throw new Error('Verified sign-in required.');
  const id = `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  await setDocumentSafe(`networkListings/${id}`, {
    ownerUid: user.uid,
    businessName: input.businessName.trim().slice(0, 140),
    kind: input.kind,
    title: input.title.trim().slice(0, 160),
    sector: input.sector.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    details: input.details.trim().slice(0, 1000),
    tags: input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 10),
    status: 'ACTIVE',
    updatedAt: serverNow(),
  });
  return id;
}

export async function sendNetworkEnquiry(input: {
  readonly recipientUid: string;
  readonly recipientName: string;
  readonly senderName: string;
  readonly subject: string;
  readonly message: string;
  readonly listingId?: string;
}): Promise<string> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) throw new Error('Verified sign-in required.');
  if (input.recipientUid === user.uid) throw new Error('Cannot send an enquiry to yourself.');
  const id = `nenq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = serverNow();
  await setDocumentSafe(`networkEnquiries/${id}`, {
    senderUid: user.uid,
    senderName: input.senderName.trim().slice(0, 120),
    recipientUid: input.recipientUid,
    recipientName: input.recipientName.trim().slice(0, 120),
    subject: input.subject.trim().slice(0, 180),
    message: input.message.trim().slice(0, 1200),
    ...(input.listingId ? { listingId: input.listingId } : {}),
    status: 'OPEN',
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function listMyNetworkEnquiries(uid: string): Promise<NetworkEnquiryRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const [sent, received] = await Promise.all([
    getDocs(query(collection(db, 'networkEnquiries'), where('senderUid', '==', uid), limit(30))),
    getDocs(query(collection(db, 'networkEnquiries'), where('recipientUid', '==', uid), limit(30))),
  ]);
  const map = new Map<string, NetworkEnquiryRecord>();
  for (const d of [...sent.docs, ...received.docs]) {
    map.set(d.id, { ...(d.data() as NetworkEnquiryRecord), id: d.id });
  }
  return Array.from(map.values());
}

export async function respondNetworkEnquiry(
  enquiry: NetworkEnquiryRecord,
  status: NetworkEnquiryStatus,
): Promise<void> {
  if (status === 'ACCEPTED') {
    const connId = `conn_${[enquiry.senderUid, enquiry.recipientUid].sort().join('_').slice(0, 80)}`;
    const now = serverNow();
    await runFirestoreTransaction(`networkEnquiries/${enquiry.id}`, async (tx, db) => {
      const enqRef = doc(db, 'networkEnquiries', enquiry.id);
      tx.update(enqRef, {
        status: 'ACCEPTED',
        updatedAt: now,
      });
      tx.set(doc(db, 'networkConnections', connId), {
        enquiryId: enquiry.id,
        participantUids: [enquiry.senderUid, enquiry.recipientUid].sort(),
        participantNames: [enquiry.senderName, enquiry.recipientName],
        context: enquiry.subject.trim().slice(0, 200),
        createdAt: now,
        updatedAt: now,
      });
    });
    return;
  }
  await updateDocumentSafe(`networkEnquiries/${enquiry.id}`, {
    status,
    updatedAt: serverNow(),
  });
}

export async function listMyNetworkConnections(uid: string): Promise<NetworkConnectionRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, 'networkConnections'), where('participantUids', 'array-contains', uid), limit(50)),
  );
  return snap.docs.map((d) => ({ ...(d.data() as NetworkConnectionRecord), id: d.id }));
}
