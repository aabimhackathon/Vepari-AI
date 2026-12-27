import { VepariRoleCode } from '@vepari/auth-contracts';
import {
  BusinessLifecycleStage,
  IndianEntityType,
} from '@vepari/statutory-rules';
import { Timestamp, doc, getDocs, limit, orderBy, query, collection, where } from 'firebase/firestore';
import {
  getDocumentOrNull,
  getFirebaseAuth,
  getFirebaseFirestore,
  runFirestoreTransaction,
  serverNow,
  sha256Hex,
} from '../../lib/firebase/index.ts';

export type MembershipStatus = 'ACTIVE' | 'REVOKED';
export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED';

export interface MembershipSummaryRecord {
  readonly uid: string;
  readonly businessId: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly role: VepariRoleCode;
  readonly status: MembershipStatus;
  readonly updatedAt?: unknown;
}

export interface BusinessMemberRecord {
  readonly uid: string;
  readonly businessId: string;
  readonly role: VepariRoleCode;
  readonly status: MembershipStatus;
  readonly email?: string;
  readonly displayName?: string;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export interface BusinessInviteRecord {
  readonly tokenHash: string;
  readonly businessId: string;
  readonly businessLegalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly invitedEmailLower: string;
  readonly role: VepariRoleCode;
  readonly status: InviteStatus;
  readonly createdBy: string;
  readonly acceptedByUid?: string;
  readonly expiresAtIso: string;
  readonly expiresAt?: Timestamp;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function generateSecureInviteToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashInviteToken(rawToken: string): Promise<string> {
  return sha256Hex(rawToken.trim());
}

export function buildInviteShareUrl(rawToken: string): string {
  if (typeof window === 'undefined') return `/app/join?code=${encodeURIComponent(rawToken)}`;
  return `${window.location.origin}/app/join?code=${encodeURIComponent(rawToken)}`;
}

export async function listMyMemberships(uid: string): Promise<MembershipSummaryRecord[]> {
  if (!VALID_ID_REGEX.test(uid)) return [];
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, 'users', uid, 'memberships'), orderBy('updatedAt', 'desc'), limit(50)),
  );
  return snap.docs.map((d) => d.data() as MembershipSummaryRecord);
}

export async function listBusinessMembers(businessId: string): Promise<BusinessMemberRecord[]> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, 'businesses', businessId, 'members'), limit(100)),
  );
  return snap.docs.map((d) => d.data() as BusinessMemberRecord);
}

export async function listBusinessInvites(businessId: string): Promise<BusinessInviteRecord[]> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, 'businessInvites'),
      where('businessId', '==', businessId),
      limit(50),
    ),
  );
  return snap.docs.map((d) => ({
    ...(d.data() as BusinessInviteRecord),
    tokenHash: d.id,
  }));
}

export async function createBusinessInvite(params: {
  readonly businessId: string;
  readonly businessLegalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly invitedEmail: string;
  readonly role: VepariRoleCode;
  readonly expiryDays?: number;
}): Promise<{ ok: true; rawToken: string; shareUrl: string; tokenHash: string } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to invite members.' };
  }
  if (!VALID_ID_REGEX.test(params.businessId)) {
    return { ok: false, message: 'Invalid business ID.' };
  }
  const emailLower = params.invitedEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(emailLower)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  if (params.role === VepariRoleCode.OWNER) {
    return { ok: false, message: 'Ownership cannot be assigned via invite. Use Ownership Transfer instead.' };
  }

  const rawToken = generateSecureInviteToken();
  const tokenHash = await hashInviteToken(rawToken);
  const days = Math.min(Math.max(params.expiryDays ?? 7, 1), 30);
  const expiresMs = Date.now() + days * 24 * 60 * 60 * 1000;
  const expiresAtIso = new Date(expiresMs).toISOString();
  const expiresAt = Timestamp.fromMillis(expiresMs);
  const now = serverNow();
  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId: params.businessId, emailLower, role: params.role, tokenHash }),
  );

  await runFirestoreTransaction(`businessInvites/${tokenHash}`, async (tx, db) => {
    tx.set(doc(db, 'businessInvites', tokenHash), {
      businessId: params.businessId,
      businessLegalName: params.businessLegalName.trim().slice(0, 200),
      entityType: params.entityType,
      lifecycleStage: params.lifecycleStage,
      invitedEmailLower: emailLower,
      role: params.role,
      status: 'PENDING',
      createdBy: user.uid,
      expiresAtIso,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', params.businessId, 'activityLogs', `inv_${tokenHash.slice(0, 24)}`), {
      businessId: params.businessId,
      actorUid: user.uid,
      action: 'INVITE_CREATED',
      entityType: 'BusinessInvite',
      entityId: tokenHash.slice(0, 24),
      payloadHash,
      createdAt: now,
    });
  });

  return {
    ok: true,
    rawToken,
    tokenHash,
    shareUrl: buildInviteShareUrl(rawToken),
  };
}

export async function getInvitePreview(rawToken: string): Promise<BusinessInviteRecord | null> {
  const cleaned = rawToken.trim();
  if (!/^[a-f0-9]{32,128}$/i.test(cleaned)) return null;
  const tokenHash = await hashInviteToken(cleaned);
  const record = await getDocumentOrNull<BusinessInviteRecord>(`businessInvites/${tokenHash}`);
  if (!record) return null;
  return { ...record, tokenHash };
}

export async function acceptInviteAtomic(
  rawToken: string,
): Promise<{ ok: true; businessId: string; role: VepariRoleCode } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    return { ok: false, message: 'Sign in with a verified email address to accept this invitation.' };
  }
  const cleaned = rawToken.trim();
  if (!/^[a-f0-9]{32,128}$/i.test(cleaned)) {
    return { ok: false, message: 'Invalid invitation code format.' };
  }
  const tokenHash = await hashInviteToken(cleaned);
  const userEmailLower = user.email.trim().toLowerCase();
  const now = serverNow();

  return runFirestoreTransaction(`businessInvites/${tokenHash}`, async (tx, db) => {
    const inviteRef = doc(db, 'businessInvites', tokenHash);
    const inviteSnap = await tx.get(inviteRef);
    if (!inviteSnap.exists()) {
      return { ok: false as const, message: 'Invitation not found or inaccessible.' };
    }
    const invite = inviteSnap.data() as BusinessInviteRecord;
    if (invite.status !== 'PENDING') {
      return { ok: false as const, message: `This invitation has already been ${invite.status.toLowerCase()}.` };
    }
    if (invite.invitedEmailLower !== userEmailLower) {
      return {
        ok: false as const,
        message: 'This invitation was issued to a different email address.',
      };
    }
    if (new Date(invite.expiresAtIso).getTime() < Date.now()) {
      return { ok: false as const, message: 'This invitation has expired.' };
    }

    const payloadHash = await sha256Hex(
      JSON.stringify({ businessId: invite.businessId, uid: user.uid, role: invite.role, tokenHash }),
    );

    tx.set(doc(db, 'businesses', invite.businessId, 'members', user.uid), {
      uid: user.uid,
      businessId: invite.businessId,
      role: invite.role,
      status: 'ACTIVE',
      inviteTokenHash: tokenHash,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(doc(db, 'users', user.uid, 'memberships', invite.businessId), {
      uid: user.uid,
      businessId: invite.businessId,
      legalName: invite.businessLegalName,
      entityType: invite.entityType,
      lifecycleStage: invite.lifecycleStage,
      role: invite.role,
      status: 'ACTIVE',
      updatedAt: now,
    });

    tx.update(inviteRef, {
      status: 'ACCEPTED',
      acceptedByUid: user.uid,
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', invite.businessId, 'activityLogs', `join_${tokenHash.slice(0, 24)}`), {
      businessId: invite.businessId,
      actorUid: user.uid,
      action: 'MEMBER_JOINED',
      entityType: 'BusinessMember',
      entityId: user.uid,
      payloadHash,
      createdAt: now,
    });

    return { ok: true as const, businessId: invite.businessId, role: invite.role };
  });
}

export async function revokeBusinessInvite(businessId: string, tokenHash: string): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication required.');
  }
  if (!VALID_ID_REGEX.test(businessId) || !/^[a-f0-9]{64}$/.test(tokenHash)) {
    throw new Error('Invalid invite reference.');
  }
  const now = serverNow();
  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId, tokenHash, actorUid: user.uid, action: 'INVITE_REVOKED' }),
  );
  await runFirestoreTransaction(`businessInvites/${tokenHash}`, async (tx, db) => {
    tx.update(doc(db, 'businessInvites', tokenHash), {
      status: 'REVOKED',
      updatedAt: now,
    });
    tx.set(doc(db, 'businesses', businessId, 'activityLogs', `inv_rvk_${tokenHash.slice(0, 24)}`), {
      businessId,
      actorUid: user.uid,
      action: 'INVITE_REVOKED',
      entityType: 'BusinessInvite',
      entityId: tokenHash,
      payloadHash,
      createdAt: now,
    });
  });
}

export async function updateMemberRoleAndSync(params: {
  readonly businessId: string;
  readonly targetUid: string;
  readonly nextRole: VepariRoleCode;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication required.' };
  }
  if (params.nextRole === VepariRoleCode.OWNER) {
    return { ok: false, message: 'Use Ownership Transfer to assign OWNER.' };
  }
  const now = serverNow();
  const payloadHash = await sha256Hex(JSON.stringify(params));

  await runFirestoreTransaction(`businesses/${params.businessId}/members/${params.targetUid}`, async (tx, db) => {
    tx.update(doc(db, 'businesses', params.businessId, 'members', params.targetUid), {
      role: params.nextRole,
      updatedAt: now,
    });
    tx.set(
      doc(db, 'users', params.targetUid, 'memberships', params.businessId),
      {
        uid: params.targetUid,
        businessId: params.businessId,
        legalName: params.legalName,
        entityType: params.entityType,
        lifecycleStage: params.lifecycleStage,
        role: params.nextRole,
        status: 'ACTIVE',
        updatedAt: now,
      },
      { merge: true },
    );
    tx.set(doc(db, 'businesses', params.businessId, 'activityLogs', `role_${Date.now()}`), {
      businessId: params.businessId,
      actorUid: user.uid,
      action: 'MEMBER_ROLE_UPDATED',
      entityType: 'BusinessMember',
      entityId: params.targetUid,
      payloadHash,
      createdAt: now,
    });
  });

  return { ok: true };
}

export async function revokeBusinessMember(params: {
  readonly businessId: string;
  readonly targetUid: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly currentRole: VepariRoleCode;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) return { ok: false, message: 'Verified authentication required.' };
  if (params.targetUid === user.uid) return { ok: false, message: 'You cannot revoke your own membership.' };

  const now = serverNow();
  const payloadHash = await sha256Hex(JSON.stringify(params));

  await runFirestoreTransaction(`businesses/${params.businessId}/members/${params.targetUid}`, async (tx, db) => {
    tx.update(doc(db, 'businesses', params.businessId, 'members', params.targetUid), {
      status: 'REVOKED',
      updatedAt: now,
    });
    tx.set(
      doc(db, 'users', params.targetUid, 'memberships', params.businessId),
      {
        uid: params.targetUid,
        businessId: params.businessId,
        legalName: params.legalName,
        entityType: params.entityType,
        lifecycleStage: params.lifecycleStage,
        role: params.currentRole,
        status: 'REVOKED',
        updatedAt: now,
      },
      { merge: true },
    );
    tx.set(doc(db, 'businesses', params.businessId, 'activityLogs', `rvk_${Date.now()}`), {
      businessId: params.businessId,
      actorUid: user.uid,
      action: 'MEMBER_REVOKED',
      entityType: 'BusinessMember',
      entityId: params.targetUid,
      payloadHash,
      createdAt: now,
    });
  });

  return { ok: true };
}

export async function updateBusinessSettingsAndSync(params: {
  readonly businessId: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly fiscalStartMonth: number;
  readonly currentRole: VepariRoleCode;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) return { ok: false, message: 'Verified authentication required.' };

  const cleanName = params.legalName.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
  if (cleanName.length < 2 || cleanName.length > 200) {
    return { ok: false, message: 'Legal name must be between 2 and 200 characters.' };
  }
  const now = serverNow();
  const action =
    params.lifecycleStage === BusinessLifecycleStage.PAUSED_CLOSED
      ? 'BUSINESS_ARCHIVED'
      : 'BUSINESS_SETTINGS_UPDATED';
  const payloadHash = await sha256Hex(
    JSON.stringify({
      businessId: params.businessId,
      legalName: cleanName,
      entityType: params.entityType,
      lifecycleStage: params.lifecycleStage,
      fiscalStartMonth: params.fiscalStartMonth,
      actorUid: user.uid,
      action,
    }),
  );

  await runFirestoreTransaction(`businesses/${params.businessId}`, async (tx, db) => {
    tx.update(doc(db, 'businesses', params.businessId), {
      legalName: cleanName,
      entityType: params.entityType,
      lifecycleStage: params.lifecycleStage,
      fiscalStartMonth: params.fiscalStartMonth,
      updatedAt: now,
    });
    tx.set(
      doc(db, 'users', user.uid, 'memberships', params.businessId),
      {
        uid: user.uid,
        businessId: params.businessId,
        legalName: cleanName,
        entityType: params.entityType,
        lifecycleStage: params.lifecycleStage,
        role: params.currentRole,
        status: 'ACTIVE',
        updatedAt: now,
      },
      { merge: true },
    );
    tx.set(doc(db, 'businesses', params.businessId, 'activityLogs', `set_${Date.now()}`), {
      businessId: params.businessId,
      actorUid: user.uid,
      action,
      entityType: 'Business',
      entityId: params.businessId,
      payloadHash,
      createdAt: now,
    });
  });

  return { ok: true };
}

export async function transferOwnershipAtomic(params: {
  readonly businessId: string;
  readonly newOwnerUid: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) return { ok: false, message: 'Verified authentication required.' };
  if (params.newOwnerUid === user.uid) {
    return { ok: false, message: 'You are already the owner of this business.' };
  }

  const now = serverNow();
  const payloadHash = await sha256Hex(JSON.stringify(params));

  return runFirestoreTransaction(`businesses/${params.businessId}`, async (tx, db) => {
    const bizRef = doc(db, 'businesses', params.businessId);
    const targetMemberRef = doc(db, 'businesses', params.businessId, 'members', params.newOwnerUid);
    const [bizSnap, targetSnap] = await Promise.all([tx.get(bizRef), tx.get(targetMemberRef)]);
    if (!bizSnap.exists()) return { ok: false as const, message: 'Business not found.' };
    if (bizSnap.data().ownerUid !== user.uid) {
      return { ok: false as const, message: 'Only the current OWNER can transfer ownership.' };
    }
    if (!targetSnap.exists() || targetSnap.data().status !== 'ACTIVE') {
      return { ok: false as const, message: 'Target user must be an active member first.' };
    }

    tx.update(bizRef, { ownerUid: params.newOwnerUid, updatedAt: now });
    tx.update(targetMemberRef, { role: VepariRoleCode.OWNER, updatedAt: now });
    tx.update(doc(db, 'businesses', params.businessId, 'members', user.uid), {
      role: VepariRoleCode.CO_FOUNDER,
      updatedAt: now,
    });
    tx.set(doc(db, 'users', params.newOwnerUid, 'memberships', params.businessId), {
      uid: params.newOwnerUid,
      businessId: params.businessId,
      legalName: params.legalName,
      entityType: params.entityType,
      lifecycleStage: params.lifecycleStage,
      role: VepariRoleCode.OWNER,
      status: 'ACTIVE',
      updatedAt: now,
    });
    tx.set(doc(db, 'users', user.uid, 'memberships', params.businessId), {
      uid: user.uid,
      businessId: params.businessId,
      legalName: params.legalName,
      entityType: params.entityType,
      lifecycleStage: params.lifecycleStage,
      role: VepariRoleCode.CO_FOUNDER,
      status: 'ACTIVE',
      updatedAt: now,
    });
    tx.set(doc(db, 'businesses', params.businessId, 'activityLogs', `own_${Date.now()}`), {
      businessId: params.businessId,
      actorUid: user.uid,
      action: 'OWNERSHIP_TRANSFERRED',
      entityType: 'Business',
      entityId: params.newOwnerUid,
      payloadHash,
      createdAt: now,
    });
    return { ok: true as const };
  });
}
