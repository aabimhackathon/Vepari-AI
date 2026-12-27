import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ACTORS,
  BIZ_A,
  BIZ_B,
  PAST_TS,
  SHA256_SAMPLE,
  createVepariTestEnv,
  dbFor,
  seedCoreWorld,
} from './helpers.mjs';

let testEnv;

test.before(async () => {
  testEnv = await createVepariTestEnv();
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedCoreWorld(testEnv);
});

test.after(async () => {
  if (testEnv) await testEnv.cleanup();
});

const TOKEN_HASH_VALID = '1'.repeat(64);
const TOKEN_HASH_EXPIRED = '2'.repeat(64);
const FUTURE_TS = Timestamp.fromMillis(Date.now() + 3 * 24 * 60 * 60 * 1000);
const EXPIRED_TS = Timestamp.fromMillis(Date.now() - 60 * 60 * 1000);

// A. Membership reverse-index sync & privilege escalation prevention
test('Stage14-A. membership reverse-index blocks fake writes, CO_FOUNDER escalation, and revoked access', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const coFounderDb = dbFor(testEnv, ACTORS.coFounderA);
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);

  // CO_FOUNDER cannot inject a fake membership summary into outsider's reverse index
  await assertFails(
    setDoc(doc(coFounderDb, 'users', ACTORS.outsider.uid, 'memberships', BIZ_A), {
      uid: ACTORS.outsider.uid,
      businessId: BIZ_A,
      legalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      role: 'OWNER',
      status: 'ACTIVE',
      updatedAt: serverTimestamp(),
    }),
  );

  // OWNER cannot write a mismatched role into a member's reverse index without matching members doc
  await assertFails(
    setDoc(doc(ownerDb, 'users', ACTORS.salesA.uid, 'memberships', BIZ_A), {
      uid: ACTORS.salesA.uid,
      businessId: BIZ_A,
      legalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      role: 'FINANCE_MGR',
      status: 'ACTIVE',
      updatedAt: serverTimestamp(),
    }),
  );

  // CO_FOUNDER cannot add an OWNER member directly
  await assertFails(
    setDoc(doc(coFounderDb, 'businesses', BIZ_A, 'members', ACTORS.outsider.uid), {
      uid: ACTORS.outsider.uid,
      businessId: BIZ_A,
      role: 'OWNER',
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // OWNER cannot self-revoke
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'members', ACTORS.ownerA.uid), {
      status: 'REVOKED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Atomic role update + reverse-index sync by OWNER succeeds
  const batch = writeBatch(ownerDb);
  batch.update(doc(ownerDb, 'businesses', BIZ_A, 'members', ACTORS.salesA.uid), {
    role: 'FINANCE_MGR',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(ownerDb, 'users', ACTORS.salesA.uid, 'memberships', BIZ_A), {
    uid: ACTORS.salesA.uid,
    businessId: BIZ_A,
    legalName: 'Alpha Heritage Traders',
    entityType: 'PRIVATE_LIMITED',
    lifecycleStage: 'OPERATING',
    role: 'FINANCE_MGR',
    status: 'ACTIVE',
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());

  // Outsider cannot read Biz A memberships or list Biz A members
  await assertFails(getDocs(collection(outsiderDb, 'businesses', BIZ_A, 'members')));
});

// B. Hashed business invitations — expiry, email matching, role safety, list protection
test('Stage14-B. businessInvites enforces hashed ID, expiry Timestamp, email match, and list authorization', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);
  const ownerBDb = dbFor(testEnv, ACTORS.ownerB);

  // Seed one valid and one expired invite
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'businessInvites', TOKEN_HASH_VALID), {
      businessId: BIZ_A,
      businessLegalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      invitedEmailLower: ACTORS.outsider.email.toLowerCase(),
      role: 'MENTOR',
      status: 'PENDING',
      createdBy: ACTORS.ownerA.uid,
      expiresAtIso: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      expiresAt: FUTURE_TS,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businessInvites', TOKEN_HASH_EXPIRED), {
      businessId: BIZ_A,
      businessLegalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      invitedEmailLower: ACTORS.outsider.email.toLowerCase(),
      role: 'MENTOR',
      status: 'PENDING',
      createdBy: ACTORS.ownerA.uid,
      expiresAtIso: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      expiresAt: EXPIRED_TS,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
  });

  // Unauthorized list blocked
  await assertFails(
    getDocs(query(collection(outsiderDb, 'businessInvites'), where('businessId', '==', BIZ_A))),
  );

  // Wrong email cannot read valid invite
  await assertFails(getDoc(doc(ownerBDb, 'businessInvites', TOKEN_HASH_VALID)));

  // Expired invite cannot be accepted atomically
  const expBatch = writeBatch(outsiderDb);
  expBatch.update(doc(outsiderDb, 'businessInvites', TOKEN_HASH_EXPIRED), {
    status: 'ACCEPTED',
    acceptedByUid: ACTORS.outsider.uid,
    updatedAt: serverTimestamp(),
  });
  expBatch.set(doc(outsiderDb, 'businesses', BIZ_A, 'members', ACTORS.outsider.uid), {
    uid: ACTORS.outsider.uid,
    businessId: BIZ_A,
    role: 'MENTOR',
    status: 'ACTIVE',
    inviteTokenHash: TOKEN_HASH_EXPIRED,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertFails(expBatch.commit());

  // Creating invite without expiresAt Timestamp fails
  await assertFails(
    setDoc(doc(ownerDb, 'businessInvites', '3'.repeat(64)), {
      businessId: BIZ_A,
      businessLegalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      invitedEmailLower: 'new@demo.vepari.test',
      role: 'SALES_STAFF',
      status: 'PENDING',
      createdBy: ACTORS.ownerA.uid,
      expiresAtIso: new Date(Date.now() + 86400000).toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // Outsider cannot write standalone activityLogs before joining
  await assertFails(
    setDoc(doc(outsiderDb, 'businesses', BIZ_A, 'activityLogs', `join_${TOKEN_HASH_VALID.slice(0, 24)}`), {
      businessId: BIZ_A,
      actorUid: ACTORS.outsider.uid,
      action: 'MEMBER_JOINED',
      entityType: 'BusinessMember',
      entityId: ACTORS.outsider.uid,
      payloadHash: SHA256_SAMPLE,
      createdAt: serverTimestamp(),
    }),
  );

  // Valid invite accepted atomically succeeds with synced membership and MEMBER_JOINED activity log
  const okBatch = writeBatch(outsiderDb);
  okBatch.update(doc(outsiderDb, 'businessInvites', TOKEN_HASH_VALID), {
    status: 'ACCEPTED',
    acceptedByUid: ACTORS.outsider.uid,
    updatedAt: serverTimestamp(),
  });
  okBatch.set(doc(outsiderDb, 'businesses', BIZ_A, 'members', ACTORS.outsider.uid), {
    uid: ACTORS.outsider.uid,
    businessId: BIZ_A,
    role: 'MENTOR',
    status: 'ACTIVE',
    inviteTokenHash: TOKEN_HASH_VALID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  okBatch.set(doc(outsiderDb, 'users', ACTORS.outsider.uid, 'memberships', BIZ_A), {
    uid: ACTORS.outsider.uid,
    businessId: BIZ_A,
    legalName: 'Alpha Heritage Traders',
    entityType: 'PRIVATE_LIMITED',
    lifecycleStage: 'OPERATING',
    role: 'MENTOR',
    status: 'ACTIVE',
    updatedAt: serverTimestamp(),
  });
  okBatch.set(doc(outsiderDb, 'businesses', BIZ_A, 'activityLogs', `join_${TOKEN_HASH_VALID.slice(0, 24)}`), {
    businessId: BIZ_A,
    actorUid: ACTORS.outsider.uid,
    action: 'MEMBER_JOINED',
    entityType: 'BusinessMember',
    entityId: ACTORS.outsider.uid,
    payloadHash: SHA256_SAMPLE,
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(okBatch.commit());
});

// C. Paperwork Vault documents — get AND list enforce sharedWithRoles for restricted roles
test('Stage14-C. documents get and list enforce sharedWithRoles parity for restricted roles', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'businesses', BIZ_A, 'documents', 'doc-private'), {
      businessId: BIZ_A,
      title: 'Private Shareholder Agreement',
      category: 'AGREEMENT',
      status: 'VALID',
      version: 1,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'documents', 'doc-shared'), {
      businessId: BIZ_A,
      title: 'Shared GST Certificate',
      category: 'COMPLIANCE',
      status: 'VALID',
      version: 1,
      sharedWithRoles: ['SUPPORT_AGENT'],
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
  });

  const supportDb = dbFor(testEnv, ACTORS.supportA);
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);

  // Restricted role cannot get private doc or run unfiltered list
  await assertFails(getDoc(doc(supportDb, 'businesses', BIZ_A, 'documents', 'doc-private')));
  await assertFails(getDocs(collection(supportDb, 'businesses', BIZ_A, 'documents')));

  // Restricted role CAN get shared doc and run filtered list
  await assertSucceeds(getDoc(doc(supportDb, 'businesses', BIZ_A, 'documents', 'doc-shared')));
  await assertSucceeds(
    getDocs(
      query(
        collection(supportDb, 'businesses', BIZ_A, 'documents'),
        where('sharedWithRoles', 'array-contains', 'SUPPORT_AGENT'),
      ),
    ),
  );

  // OWNER can list all docs
  await assertSucceeds(getDocs(collection(ownerDb, 'businesses', BIZ_A, 'documents')));

  // Invalid role code inside sharedWithRoles denied
  await assertFails(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'documents', 'doc-bad-role'), {
      businessId: BIZ_A,
      title: 'Bad Role Doc',
      category: 'OTHER',
      sharedWithRoles: ['SUPER_ADMIN'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

// D. Capital Pillar — private applications & admin-curated opportunities
test('Stage14-D. Capital fundingApplications validate schema and publicFundingOpportunities block non-admin writes', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const ownerBDb = dbFor(testEnv, ACTORS.ownerB);
  const adminDb = dbFor(testEnv, ACTORS.contentPublisher);

  // Non-admin cannot create public funding opportunity
  await assertFails(
    setDoc(doc(ownerDb, 'publicFundingOpportunities', 'opp-fake'), {
      id: 'opp-fake',
      title: 'Fake Grant',
      provider: 'Unknown',
      type: 'GRANT',
      status: 'PUBLISHED',
      summary: 'Unauthorized grant submission test.',
      minAmountPaise: 10000,
      maxAmountPaise: 50000,
      eligibleEntities: ['PRIVATE_LIMITED'],
      requiresUdyam: false,
      requiresPositiveProfit: false,
      updatedAt: serverTimestamp(),
    }),
  );

  // CONTENT_PUBLISHER can create valid opportunity
  await assertSucceeds(
    setDoc(doc(adminDb, 'publicFundingOpportunities', 'opp-mudra'), {
      id: 'opp-mudra',
      title: 'PM MUDRA Shishu Loan',
      provider: 'Government of India',
      type: 'GOVT_SCHEME',
      status: 'PUBLISHED',
      summary: 'Indicative micro-enterprise working capital loan scheme.',
      minAmountPaise: 1000000,
      maxAmountPaise: 5000000,
      eligibleEntities: ['SOLE_PROPRIETORSHIP', 'PRIVATE_LIMITED'],
      requiresUdyam: true,
      requiresPositiveProfit: false,
      officialUrl: 'https://www.mudra.org.in/',
      updatedAt: serverTimestamp(),
    }),
  );

  // Invalid negative requestedAmountPaise rejected
  await assertFails(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'fundingApplications', 'app-bad'), {
      businessId: BIZ_A,
      title: 'Invalid Loan',
      provider: 'SBI',
      type: 'BANK_LOAN',
      requestedAmountPaise: -100,
      stage: 'DRAFT',
      updatedAt: serverTimestamp(),
    }),
  );

  // Valid application succeeds and is isolated from Biz B
  await assertSucceeds(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'fundingApplications', 'app-1'), {
      businessId: BIZ_A,
      title: 'Working Capital Line',
      provider: 'SIDBI',
      type: 'BANK_LOAN',
      requestedAmountPaise: 25000000,
      stage: 'DRAFT',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'fundingApplications', 'app-1')));
});

// E. Network Pillar — opt-in directory privacy & enquiry-backed connections
test('Stage14-E. Network blocks unilateral connections and protects private directory profiles & enquiries', async () => {
  const ownerADb = dbFor(testEnv, ACTORS.ownerA);
  const ownerBDb = dbFor(testEnv, ACTORS.ownerB);
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);

  // Private profile hidden from others
  await assertSucceeds(
    setDoc(doc(ownerADb, 'publicDirectoryProfiles', 'prof-priv'), {
      ownerUid: ACTORS.ownerA.uid,
      businessName: 'Alpha Heritage Traders',
      sector: 'Retail',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      summary: 'Private opt-out profile.',
      skillsOrOfferings: ['Distribution'],
      visibility: 'PRIVATE',
      verificationStatus: 'UNVERIFIED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(getDoc(doc(ownerBDb, 'publicDirectoryProfiles', 'prof-priv')));

  // Unilateral networkConnection creation without accepted enquiry fails
  await assertFails(
    setDoc(doc(ownerADb, 'networkConnections', 'conn-forged'), {
      enquiryId: 'enq-nonexistent',
      participantUids: [ACTORS.ownerA.uid, ACTORS.ownerB.uid].sort(),
      participantNames: ['Owner A', 'Owner B'],
      context: 'Forged connection',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // Enquiry created by A to B is invisible to outsider
  await assertSucceeds(
    setDoc(doc(ownerADb, 'networkEnquiries', 'enq-1'), {
      senderUid: ACTORS.ownerA.uid,
      senderName: 'Owner A',
      recipientUid: ACTORS.ownerB.uid,
      recipientName: 'Owner B',
      subject: 'Wholesale supply partnership',
      message: 'Would like to discuss distribution terms in Tamil Nadu.',
      status: 'OPEN',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(getDoc(doc(outsiderDb, 'networkEnquiries', 'enq-1')));

  // Sender cannot self-accept own enquiry
  await assertFails(
    updateDoc(doc(ownerADb, 'networkEnquiries', 'enq-1'), {
      status: 'ACCEPTED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Recipient atomically accepts enquiry and creates mutual connection
  const acceptBatch = writeBatch(ownerBDb);
  acceptBatch.update(doc(ownerBDb, 'networkEnquiries', 'enq-1'), {
    status: 'ACCEPTED',
    updatedAt: serverTimestamp(),
  });
  acceptBatch.set(doc(ownerBDb, 'networkConnections', 'conn-enq-1'), {
    enquiryId: 'enq-1',
    participantUids: [ACTORS.ownerA.uid, ACTORS.ownerB.uid].sort(),
    participantNames: ['Owner A', 'Owner B'],
    context: 'Wholesale supply partnership',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(acceptBatch.commit());
});

// F. Mentorship Pillar — approval gating & booking immutability
test('Stage14-F. Mentorship enforces PENDING_REVIEW applications and immutable completed/cancelled bookings', async () => {
  const mentorDb = dbFor(testEnv, ACTORS.outsider);
  const founderDb = dbFor(testEnv, ACTORS.ownerA);
  const bystanderDb = dbFor(testEnv, ACTORS.ownerB);

  // Self-approving mentor profile rejected
  await assertFails(
    setDoc(doc(mentorDb, 'publicMentors', ACTORS.outsider.uid), {
      uid: ACTORS.outsider.uid,
      displayName: 'Mentor Demo',
      headline: 'Finance Advisor',
      expertise: ['GST'],
      languages: ['English'],
      city: 'Pune',
      experienceYears: 10,
      bio: 'Helping MSMEs with GST and working capital.',
      status: 'APPROVED',
      verified: true,
      updatedAt: serverTimestamp(),
    }),
  );

  // Valid PENDING_REVIEW application succeeds
  await assertSucceeds(
    setDoc(doc(mentorDb, 'publicMentors', ACTORS.outsider.uid), {
      uid: ACTORS.outsider.uid,
      displayName: 'Mentor Demo',
      headline: 'Finance Advisor',
      expertise: ['GST'],
      languages: ['English'],
      city: 'Pune',
      experienceYears: 10,
      bio: 'Helping MSMEs with GST and working capital.',
      status: 'PENDING_REVIEW',
      verified: false,
      updatedAt: serverTimestamp(),
    }),
  );

  // Booking created by founder
  await assertSucceeds(
    setDoc(doc(founderDb, 'mentorshipBookings', 'mbk-1'), {
      founderUid: ACTORS.ownerA.uid,
      founderName: 'Owner A',
      mentorUid: ACTORS.outsider.uid,
      mentorName: 'Mentor Demo',
      topic: 'Cash flow planning',
      scheduledStartIso: '2026-12-30T10:00:00.000Z',
      durationMinutes: 45,
      status: 'REQUESTED',
      sessionNotes: '',
      actionItems: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // Bystander cannot read booking
  await assertFails(getDoc(doc(bystanderDb, 'mentorshipBookings', 'mbk-1')));

  // Founder cannot self-confirm booking
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-1'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Mentor confirms then completes; founder cannot reopen COMPLETED booking
  await assertSucceeds(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-1'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-1'), {
      status: 'COMPLETED',
      sessionNotes: 'Reviewed monthly cash conversion cycle.',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-1'), {
      status: 'REQUESTED',
      updatedAt: serverTimestamp(),
    }),
  );
});

// G. Lifecycle Plans — docId allowlist & tenant isolation
test('Stage14-G. lifecyclePlans restrict docIds to explore/establish/grow and isolate across companies', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const ownerBDb = dbFor(testEnv, ACTORS.ownerB);

  await assertFails(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'lifecyclePlans', 'arbitrary'), {
      businessId: BIZ_A,
      updatedAt: serverTimestamp(),
    }),
  );

  await assertSucceeds(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'lifecyclePlans', 'explore'), {
      businessId: BIZ_A,
      ideaTitle: 'Spice Export Unit',
      fixedMonthlyPaise: 5000000,
      unitPricePaise: 25000,
      unitVariableCostPaise: 15000,
      updatedAt: serverTimestamp(),
    }),
  );

  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'lifecyclePlans', 'explore')));
  assert.ok(SHA256_SAMPLE.length === 64);
});

// Stage 19B — Complete mentorship booking state-machine, role-based note editing & audit log tests
test('Stage19B-1. mentorshipBookings enforces strict mentor-only confirmation/completion, sequential transitions, and CANCELLED immutability', async () => {
  const mentorDb = dbFor(testEnv, ACTORS.outsider);
  const founderDb = dbFor(testEnv, ACTORS.ownerA);
  const bystanderDb = dbFor(testEnv, ACTORS.ownerB);

  const seedBooking = async (id) => {
    await assertSucceeds(
      setDoc(doc(founderDb, 'mentorshipBookings', id), {
        founderUid: ACTORS.ownerA.uid,
        founderName: 'Owner A',
        mentorUid: ACTORS.outsider.uid,
        mentorName: 'Mentor Demo',
        topic: 'Working capital planning',
        scheduledStartIso: '2026-12-30T10:00:00.000Z',
        durationMinutes: 45,
        status: 'REQUESTED',
        sessionNotes: '',
        actionItems: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  };

  // Path 1: REQUESTED -> CONFIRMED -> COMPLETED
  await seedBooking('mbk-flow');
  await assertFails(getDoc(doc(bystanderDb, 'mentorshipBookings', 'mbk-flow')));
  await assertFails(
    updateDoc(doc(bystanderDb, 'mentorshipBookings', 'mbk-flow'), {
      sessionNotes: 'Intrusion attempt',
      updatedAt: serverTimestamp(),
    }),
  );

  // Founder cannot confirm or complete directly from REQUESTED
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'COMPLETED',
      updatedAt: serverTimestamp(),
    }),
  );
  // Mentor cannot skip CONFIRMED straight to COMPLETED
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'COMPLETED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Both founder and mentor can prep agenda notes while REQUESTED
  await assertSucceeds(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      sessionNotes: 'Preparing Q3 cash ledger summary.',
      actionItems: ['Share trial balance'],
      updatedAt: serverTimestamp(),
    }),
  );

  // Mentor confirms; founder still cannot mark COMPLETED
  await assertSucceeds(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'COMPLETED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Founder can update prep notes while CONFIRMED
  await assertSucceeds(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      actionItems: ['Share trial balance', 'Bring GST summary'],
      updatedAt: serverTimestamp(),
    }),
  );

  // Mentor marks COMPLETED with final wrap-up notes
  await assertSucceeds(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'COMPLETED',
      sessionNotes: 'Final mentor review complete.',
      updatedAt: serverTimestamp(),
    }),
  );

  // COMPLETED: mentor can finalize notes, founder cannot edit notes, nobody can reopen or cancel
  await assertSucceeds(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      sessionNotes: 'Final mentor review complete with follow-up.',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      sessionNotes: 'Founder overwrite attempt.',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-flow'), {
      actionItems: ['Tampered item'],
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-flow'), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Path 2: Cancellation immutability & no simultaneous note tampering
  await seedBooking('mbk-cancel');
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-cancel'), {
      status: 'CANCELLED',
      sessionNotes: 'Sneaking note edit into cancel',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-cancel'), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    }),
  );
  // Cancelled bookings are strictly immutable for both founder and mentor
  await assertFails(
    updateDoc(doc(founderDb, 'mentorshipBookings', 'mbk-cancel'), {
      sessionNotes: 'Post-cancel note edit by founder',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-cancel'), {
      sessionNotes: 'Post-cancel note edit by mentor',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-cancel'), {
      actionItems: ['Post-cancel item'],
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(mentorDb, 'mentorshipBookings', 'mbk-cancel'), {
      status: 'CONFIRMED',
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Stage19B-2. Atomic audit logs for invite revocation & business settings update, plus deleteField profile clearing', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const inviteHash = '9'.repeat(64);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'businessInvites', inviteHash), {
      businessId: BIZ_A,
      businessLegalName: 'Alpha Heritage Traders',
      entityType: 'PRIVATE_LIMITED',
      lifecycleStage: 'OPERATING',
      invitedEmailLower: 'temp@demo.vepari.test',
      role: 'SALES_STAFF',
      status: 'PENDING',
      createdBy: ACTORS.ownerA.uid,
      expiresAtIso: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      expiresAt: FUTURE_TS,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
  });

  // Revoke invite + atomic INVITE_REVOKED activity log succeeds
  const revBatch = writeBatch(ownerDb);
  revBatch.update(doc(ownerDb, 'businessInvites', inviteHash), {
    status: 'REVOKED',
    updatedAt: serverTimestamp(),
  });
  revBatch.set(doc(ownerDb, 'businesses', BIZ_A, 'activityLogs', `inv_rvk_${inviteHash.slice(0, 24)}`), {
    businessId: BIZ_A,
    actorUid: ACTORS.ownerA.uid,
    action: 'INVITE_REVOKED',
    entityType: 'BusinessInvite',
    entityId: inviteHash,
    payloadHash: SHA256_SAMPLE,
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(revBatch.commit());

  // Business settings update + atomic BUSINESS_SETTINGS_UPDATED activity log succeeds
  const setBatch = writeBatch(ownerDb);
  setBatch.update(doc(ownerDb, 'businesses', BIZ_A), {
    legalName: 'Alpha Heritage Traders Ltd',
    entityType: 'PRIVATE_LIMITED',
    lifecycleStage: 'OPERATING',
    fiscalStartMonth: 4,
    updatedAt: serverTimestamp(),
  });
  setBatch.set(doc(ownerDb, 'businesses', BIZ_A, 'activityLogs', 'set_stage19b'), {
    businessId: BIZ_A,
    actorUid: ACTORS.ownerA.uid,
    action: 'BUSINESS_SETTINGS_UPDATED',
    entityType: 'Business',
    entityId: BIZ_A,
    payloadHash: SHA256_SAMPLE,
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(setBatch.commit());

  // Clearing optional sector/city/stateCode via deleteField() passes schema rules
  await assertSucceeds(
    setDoc(
      doc(ownerDb, 'businesses', BIZ_A, 'profile', 'memory'),
      {
        businessId: BIZ_A,
        udyamStatus: 'SELF_DECLARED',
        sector: 'Textiles',
        city: 'Coimbatore',
        stateCode: '33',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ),
  );
  await assertSucceeds(
    setDoc(
      doc(ownerDb, 'businesses', BIZ_A, 'profile', 'memory'),
      {
        businessId: BIZ_A,
        udyamStatus: 'SELF_DECLARED',
        sector: deleteField(),
        city: deleteField(),
        stateCode: deleteField(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ),
  );
});
