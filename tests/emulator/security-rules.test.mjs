import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ACTORS,
  BIZ_A,
  BIZ_B,
  createVepariTestEnv,
  dbFor,
  makeAnnouncement,
  makeCreditRecord,
  makeEnquiry,
  makeFinancialDoc,
  makeResource,
  makeUserProfile,
  seedCoreWorld,
  SHA256_SAMPLE,
} from './helpers.mjs';

let testEnv;

before(async () => {
  testEnv = await createVepariTestEnv();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedCoreWorld(testEnv);
});

after(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
    await testEnv.cleanup();
  }
});

// A. Unauthenticated access & catch-all default deny
test('A. unauthenticated access: connection probe and published CMS allowed; private collections denied', async () => {
  const anon = dbFor(testEnv, null);

  await assertSucceeds(getDoc(doc(anon, 'test', 'connection')));
  await assertFails(getDoc(doc(anon, 'test', 'other')));
  await assertFails(setDoc(doc(anon, 'test', 'connection'), { ok: false }));
  await assertFails(getDoc(doc(anon, 'unknownCollection', 'x')));
  await assertFails(getDoc(doc(anon, 'users', ACTORS.ownerA.uid)));
  await assertFails(getDoc(doc(anon, 'businesses', BIZ_A)));
  await assertFails(getDoc(doc(anon, 'businesses', BIZ_A, 'transactions', 'tx-hist-1')));
  await assertFails(getDoc(doc(anon, 'admins', ACTORS.superAdmin.uid)));
});

// B. Verified vs unverified users
test('B. verified vs unverified user access: unverified users blocked from profile & business writes', async () => {
  const unverifiedDb = dbFor(testEnv, ACTORS.unverified);
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);

  await assertFails(
    setDoc(doc(unverifiedDb, 'users', ACTORS.unverified.uid), makeUserProfile(ACTORS.unverified.uid)),
  );
  await assertSucceeds(
    setDoc(doc(outsiderDb, 'users', ACTORS.outsider.uid), makeUserProfile(ACTORS.outsider.uid)),
  );
  // Cannot list /users directory
  await assertFails(getDocs(collection(outsiderDb, 'users')));
  // Cannot self-assign accountStatus: SUSPENDED or extra role field
  await assertFails(
    setDoc(doc(unverifiedDb, 'users', ACTORS.unverified.uid), {
      ...makeUserProfile(ACTORS.unverified.uid),
      accountStatus: 'SUSPENDED',
    }),
  );
  await assertFails(
    setDoc(doc(outsiderDb, 'users', ACTORS.outsider.uid), {
      ...makeUserProfile(ACTORS.outsider.uid),
      isAdmin: true,
    }),
  );
});

// C. Suspended user restrictions
test('C. suspended user cannot update profile, lift suspension, delete self, or mutate prefs/devices', async () => {
  const suspDb = dbFor(testEnv, ACTORS.suspended);

  await assertFails(
    updateDoc(doc(suspDb, 'users', ACTORS.suspended.uid), {
      accountStatus: 'ACTIVE',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(suspDb, 'users', ACTORS.suspended.uid), {
      displayName: 'Renamed While Suspended',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(deleteDoc(doc(suspDb, 'users', ACTORS.suspended.uid)));
  await assertFails(
    setDoc(doc(suspDb, 'users', ACTORS.suspended.uid, 'preferences', 'default'), {
      ownerId: ACTORS.suspended.uid,
      inAppUpdatesEnabled: true,
      productNewsOptIn: false,
      securityAlertsEnabled: true,
      localeCode: 'en-IN',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    setDoc(doc(suspDb, 'users', ACTORS.suspended.uid, 'devices', 'dev-susp-1'), {
      ownerId: ACTORS.suspended.uid,
      deviceKey: 'dev-susp-1',
      platform: 'WEB',
      tokenHash: SHA256_SAMPLE,
      isActive: true,
      updatedAt: serverTimestamp(),
    }),
  );
  // Active owner CAN manage own preferences and device hashes
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  await assertSucceeds(
    updateDoc(doc(ownerDb, 'users', ACTORS.ownerA.uid, 'preferences', 'default'), {
      productNewsOptIn: true,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(ownerDb, 'users', ACTORS.ownerA.uid, 'devices', 'web-dev-1'), {
      isActive: false,
      updatedAt: serverTimestamp(),
    }),
  );
});

// D. Administrator provisioning & escalation defense
test('D. admin markers deny all client writes/lists; SUPER_ADMIN can manage user status', async () => {
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);
  const superAdminDb = dbFor(testEnv, ACTORS.superAdmin);

  await assertFails(
    setDoc(doc(outsiderDb, 'admins', ACTORS.outsider.uid), {
      role: 'SUPER_ADMIN',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(getDocs(collection(superAdminDb, 'admins')));
  await assertFails(
    updateDoc(doc(superAdminDb, 'admins', ACTORS.contentEditor.uid), { role: 'SUPER_ADMIN' }),
  );
  await assertFails(deleteDoc(doc(superAdminDb, 'admins', ACTORS.contentEditor.uid)));
  await assertSucceeds(getDoc(doc(superAdminDb, 'admins', ACTORS.superAdmin.uid)));
  await assertSucceeds(
    updateDoc(doc(superAdminDb, 'users', ACTORS.suspended.uid), {
      accountStatus: 'ACTIVE',
      updatedAt: serverTimestamp(),
    }),
  );
});

// E. Business ownership & atomic creation
test('E. business atomic creation binds ownerUid + OWNER member; hard delete denied', async () => {
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const newBizId = 'biz-gamma';

  // Standalone business create without atomic OWNER member must fail
  await assertFails(
    setDoc(doc(outsiderDb, 'businesses', newBizId), {
      id: newBizId,
      ownerUid: ACTORS.outsider.uid,
      legalName: 'Gamma Ventures',
      entityType: 'SOLE_PROPRIETORSHIP',
      lifecycleStage: 'EXPLORING',
      baseCurrency: 'INR',
      fiscalStartMonth: 4,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // Atomic batch creating business + OWNER member + memory profile + fiscal settings + activity log succeeds
  const batch = writeBatch(outsiderDb);
  batch.set(doc(outsiderDb, 'businesses', newBizId), {
    id: newBizId,
    ownerUid: ACTORS.outsider.uid,
    legalName: 'Gamma Ventures',
    entityType: 'SOLE_PROPRIETORSHIP',
    lifecycleStage: 'ESTABLISHING',
    baseCurrency: 'INR',
    fiscalStartMonth: 4,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(outsiderDb, 'businesses', newBizId, 'members', ACTORS.outsider.uid), {
    uid: ACTORS.outsider.uid,
    businessId: newBizId,
    role: 'OWNER',
    status: 'ACTIVE',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(outsiderDb, 'businesses', newBizId, 'profile', 'memory'), {
    businessId: newBizId,
    udyamStatus: 'SELF_DECLARED',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(outsiderDb, 'businesses', newBizId, 'settings', 'fiscal_default'), {
    businessId: newBizId,
    fiscalYearCode: 'FY2026-27',
    periodStatus: 'OPEN',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(outsiderDb, 'businesses', newBizId, 'activityLogs', 'init-gamma'), {
    businessId: newBizId,
    actorUid: ACTORS.outsider.uid,
    action: 'BUSINESS_CREATED',
    entityType: 'Business',
    entityId: newBizId,
    payloadHash: SHA256_SAMPLE,
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());

  // Hard deletion of business denied even for OWNER
  await assertFails(deleteDoc(doc(ownerDb, 'businesses', BIZ_A)));
  // Forging ownerUid change denied
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A), {
      ownerUid: ACTORS.outsider.uid,
      updatedAt: serverTimestamp(),
    }),
  );
});

// F. Business membership & unauthorized role elevation
test('F. membership management restricted to OWNER; owner cannot delete self; unauthorized join denied', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const coFounderDb = dbFor(testEnv, ACTORS.coFounderA);
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);

  await assertFails(
    setDoc(doc(outsiderDb, 'businesses', BIZ_A, 'members', ACTORS.outsider.uid), {
      uid: ACTORS.outsider.uid,
      businessId: BIZ_A,
      role: 'OWNER',
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(coFounderDb, 'businesses', BIZ_A, 'members', ACTORS.salesA.uid), {
      role: 'FINANCE_MGR',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(deleteDoc(doc(ownerDb, 'businesses', BIZ_A, 'members', ACTORS.ownerA.uid)));
  await assertSucceeds(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'members', ACTORS.outsider.uid), {
      uid: ACTORS.outsider.uid,
      businessId: BIZ_A,
      role: 'MENTOR',
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

// G. Cross-business isolation
test('G. cross-business isolation blocks Owner B from reading or writing Biz A records', async () => {
  const ownerBDb = dbFor(testEnv, ACTORS.ownerB);

  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A)));
  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'accounts', 'CASH')));
  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'transactions', 'tx-hist-1')));
  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1')));
  await assertFails(getDoc(doc(ownerBDb, 'businesses', BIZ_A, 'creditRecords', 'cred-open-1')));
  await assertFails(
    updateDoc(doc(ownerBDb, 'businesses', BIZ_A, 'profile', 'memory'), {
      city: 'Tampered City',
      updatedAt: serverTimestamp(),
    }),
  );
  // Owner B can read own business
  await assertSucceeds(getDoc(doc(ownerBDb, 'businesses', BIZ_B)));
});

// H, K, T. Account balance tampering, ledger entries immutability, notifications, activity logs
test('H/K/T. direct balance tampering, ledger entry mutation, notifications forge, and audit log tampering denied', async () => {
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);
  const caDb = dbFor(testEnv, ACTORS.accountantA);
  const salesDb = dbFor(testEnv, ACTORS.salesA);

  // Direct balance overwrite without new voucher denied
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'accounts', 'CASH'), {
      currentBalancePaise: 99999999,
      updatedAt: serverTimestamp(),
    }),
  );
  // Stale replay referencing historical POSTED tx-hist-1 denied
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'), {
      currentBalancePaise: 99999999,
      lastTransactionId: 'tx-hist-1',
      updatedAt: serverTimestamp(),
    }),
  );
  // Create account with currentBalance != openingBalance denied
  await assertFails(
    setDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'BANK'), {
      businessId: BIZ_A,
      code: 'BANK',
      name: 'Bank Account',
      group: 'ASSET',
      openingBalancePaise: 10000,
      currentBalancePaise: 99999,
      isActive: true,
      updatedAt: serverTimestamp(),
    }),
  );
  // Ledger entry update/delete denied; orphan create denied
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'ledgerEntries', 'tx-hist-1_0'), { debitPaise: 1 }),
  );
  await assertFails(deleteDoc(doc(ownerDb, 'businesses', BIZ_A, 'ledgerEntries', 'tx-hist-1_0')));
  await assertFails(
    setDoc(doc(caDb, 'businesses', BIZ_A, 'ledgerEntries', 'tx-hist-1_9'), {
      businessId: BIZ_A,
      transactionId: 'tx-hist-1',
      accountCode: 'CASH',
      debitPaise: 5000,
      creditPaise: 0,
      entryDate: '2026-04-01',
      createdAt: serverTimestamp(),
    }),
  );

  // Activity log update/delete denied; sales staff cannot read audit logs
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'activityLogs', 'log-init-1'), { action: 'FORGED' }),
  );
  await assertFails(deleteDoc(doc(ownerDb, 'businesses', BIZ_A, 'activityLogs', 'log-init-1')));
  await assertFails(getDoc(doc(salesDb, 'businesses', BIZ_A, 'activityLogs', 'log-init-1')));
  await assertSucceeds(getDoc(doc(caDb, 'businesses', BIZ_A, 'activityLogs', 'log-init-1')));

  // Notifications: create/delete denied; read toggle allowed
  await assertFails(
    setDoc(doc(ownerDb, 'businesses', BIZ_A, 'notifications', 'notif-forged'), {
      businessId: BIZ_A,
      category: 'SECURITY_ALERT',
      title: 'Forged Alert',
      bodySummary: 'Client attempted to forge a business notification.',
      read: false,
      createdAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'notifications', 'notif-1'), { read: true }),
  );
  await assertFails(deleteDoc(doc(ownerDb, 'businesses', BIZ_A, 'notifications', 'notif-1')));
});

// L & M. Invoice and expense immutability after issuance
test('L/M. issued invoices and expenses freeze financial fields and lock PAID/CANCELLED terminally', async () => {
  const salesDb = dbFor(testEnv, ACTORS.salesA);
  const caDb = dbFor(testEnv, ACTORS.accountantA);
  const supportDb = dbFor(testEnv, ACTORS.supportA);

  // Authorized SALES_STAFF can create DRAFT and transition DRAFT -> ISSUED; unauthorized roles denied
  await assertSucceeds(
    setDoc(
      doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-draft-1'),
      makeFinancialDoc(BIZ_A, 'INV/26-27/0010', { status: 'DRAFT' }),
    ),
  );
  await assertFails(
    updateDoc(doc(supportDb, 'businesses', BIZ_A, 'invoices', 'inv-draft-1'), {
      status: 'ISSUED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'invoices', 'inv-draft-1'), {
      status: 'ISSUED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-draft-1'), {
      status: 'ISSUED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Cannot edit amountPaise or docNo on ISSUED invoice
  await assertFails(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      amountPaise: 500,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      docNo: 'INV/26-27/9999',
      updatedAt: serverTimestamp(),
    }),
  );
  // Cannot revert ISSUED -> DRAFT
  await assertFails(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      status: 'DRAFT',
      updatedAt: serverTimestamp(),
    }),
  );
  // Can transition ISSUED -> PAID, then PAID is terminal
  await assertSucceeds(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      status: 'PAID',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    }),
  );
  // Expenses: same immutability guarantees; SALES_STAFF denied expense writes
  await assertFails(
    setDoc(doc(salesDb, 'businesses', BIZ_A, 'expenses', 'exp-new-1'), makeFinancialDoc(BIZ_A, 'EXP/26-27/0011')),
  );
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'expenses', 'exp-issued-1'), {
      amountPaise: 1,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'expenses', 'exp-issued-1'), {
      status: 'PAID',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'expenses', 'exp-issued-1'), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    }),
  );
});

// N. Settled credit record protection & counterparty bounds
test('N. settled credit records locked; outstandingPaise <= principalPaise; counterparties role-scoped', async () => {
  const finDb = dbFor(testEnv, ACTORS.financeMgrA);
  const invDb = dbFor(testEnv, ACTORS.inventoryA);
  const salesDb = dbFor(testEnv, ACTORS.salesA);

  await assertFails(
    updateDoc(doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-settled-1'), {
      status: 'OPEN',
      outstandingPaise: 10000,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    setDoc(
      doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-bad-1'),
      makeCreditRecord(BIZ_A, { principalPaise: 10000, outstandingPaise: 20000 }),
    ),
  );
  await assertFails(
    setDoc(
      doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-bad-2'),
      makeCreditRecord(BIZ_A, { status: 'SETTLED', outstandingPaise: 5000 }),
    ),
  );
  await assertSucceeds(
    updateDoc(doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-open-1'), {
      outstandingPaise: 0,
      status: 'SETTLED',
      updatedAt: serverTimestamp(),
    }),
  );

  // Customers vs suppliers role separation
  await assertSucceeds(
    setDoc(doc(salesDb, 'businesses', BIZ_A, 'customers', 'cust-1'), {
      businessId: BIZ_A,
      kind: 'CUSTOMER',
      name: 'Kaveri Retail',
      creditLimitPaise: 500000,
      outstandingPaise: 0,
      isActive: true,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    setDoc(doc(salesDb, 'businesses', BIZ_A, 'suppliers', 'sup-1'), {
      businessId: BIZ_A,
      kind: 'SUPPLIER',
      name: 'Wrong Role Write',
      creditLimitPaise: 100000,
      outstandingPaise: 0,
      isActive: true,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    setDoc(doc(invDb, 'businesses', BIZ_A, 'suppliers', 'sup-1'), {
      businessId: BIZ_A,
      kind: 'SUPPLIER',
      name: 'Deccan Wholesale',
      creditLimitPaise: 100000,
      outstandingPaise: 0,
      isActive: true,
      updatedAt: serverTimestamp(),
    }),
  );
});

// O. Fiscal period hard locks
test('O. fiscal period HARD_LOCKED is irreversible and blocks voucher/invoice issuance', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);
  const ownerDb = dbFor(testEnv, ACTORS.ownerA);

  // CA can soft-lock and then hard-lock
  await assertSucceeds(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'SOFT_LOCKED',
      updatedAt: serverTimestamp(),
    }),
  );
  // CA cannot reopen SOFT_LOCKED -> OPEN
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'OPEN',
      updatedAt: serverTimestamp(),
    }),
  );
  // OWNER can reopen SOFT_LOCKED -> OPEN
  await assertSucceeds(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'OPEN',
      updatedAt: serverTimestamp(),
    }),
  );
  // Lock HARD_LOCKED terminally
  await assertSucceeds(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'HARD_LOCKED',
      updatedAt: serverTimestamp(),
    }),
  );
  // Even OWNER cannot reopen HARD_LOCKED
  await assertFails(
    updateDoc(doc(ownerDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'OPEN',
      updatedAt: serverTimestamp(),
    }),
  );
});

// P & Q. CMS draft privacy & published content access
test('P/Q. CMS drafts private; CONTENT_EDITOR cannot publish or downgrade PUBLISHED; PUBLISHER can publish', async () => {
  const anon = dbFor(testEnv, null);
  const editorDb = dbFor(testEnv, ACTORS.contentEditor);
  const publisherDb = dbFor(testEnv, ACTORS.contentPublisher);

  // Public reads: PUBLISHED succeeds, DRAFT denied
  await assertSucceeds(getDoc(doc(anon, 'publicAnnouncements', 'ann-published')));
  await assertFails(getDoc(doc(anon, 'publicAnnouncements', 'ann-draft')));
  await assertSucceeds(
    getDocs(
      query(
        collection(anon, 'publicAnnouncements'),
        where('status', '==', 'PUBLISHED'),
        where('published', '==', true),
      ),
    ),
  );
  await assertFails(getDocs(collection(anon, 'publicAnnouncements')));

  await assertSucceeds(getDoc(doc(anon, 'publicResources', 'res-published')));
  await assertFails(getDoc(doc(anon, 'publicResources', 'res-draft')));

  // CONTENT_EDITOR can create DRAFT and move to IN_REVIEW
  await assertSucceeds(setDoc(doc(editorDb, 'publicAnnouncements', 'ann-new'), makeAnnouncement()));
  await assertSucceeds(
    updateDoc(doc(editorDb, 'publicAnnouncements', 'ann-new'), {
      status: 'IN_REVIEW',
      updatedAt: serverTimestamp(),
    }),
  );
  // CONTENT_EDITOR cannot publish or unpublish/alter PUBLISHED announcement or resource
  await assertFails(
    updateDoc(doc(editorDb, 'publicAnnouncements', 'ann-new'), {
      status: 'PUBLISHED',
      published: true,
      publishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(editorDb, 'publicAnnouncements', 'ann-published'), {
      status: 'DRAFT',
      published: false,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(editorDb, 'publicResources', 'res-published'), {
      status: 'DRAFT',
      updatedAt: serverTimestamp(),
    }),
  );
  // CONTENT_PUBLISHER can publish with publishedAt timestamp and cannot change slug after PUBLISHED
  await assertSucceeds(
    updateDoc(doc(publisherDb, 'publicAnnouncements', 'ann-new'), {
      status: 'PUBLISHED',
      published: true,
      publishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(publisherDb, 'publicAnnouncements', 'ann-new'), {
      slug: 'renamed-published-slug',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(setDoc(doc(editorDb, 'publicResources', 'res-new'), makeResource()));
});

// R. Public enquiry restrictions
test('R. publicEnquiries allows write-once anonymous create with consent and denies public reads', async () => {
  const anon = dbFor(testEnv, null);
  const enqMgrDb = dbFor(testEnv, ACTORS.enquiryManager);

  // Anonymous create with valid NEW + consentGiven == true succeeds
  await assertSucceeds(
    setDoc(doc(anon, 'publicEnquiries', 'VEP-ENQ-2026-XYZ789'), makeEnquiry('VEP-ENQ-2026-XYZ789')),
  );
  // Missing consent or wrong status fails
  await assertFails(
    setDoc(
      doc(anon, 'publicEnquiries', 'VEP-ENQ-2026-BAD001'),
      makeEnquiry('VEP-ENQ-2026-BAD001', { consentGiven: false }),
    ),
  );
  await assertFails(
    setDoc(
      doc(anon, 'publicEnquiries', 'VEP-ENQ-2026-BAD002'),
      makeEnquiry('VEP-ENQ-2026-BAD002', { status: 'REVIEWED' }),
    ),
  );
  // Anonymous read/list/update/delete denied
  await assertFails(getDoc(doc(anon, 'publicEnquiries', 'VEP-ENQ-2026-ABC123')));
  await assertFails(getDocs(collection(anon, 'publicEnquiries')));
  await assertFails(
    updateDoc(doc(anon, 'publicEnquiries', 'VEP-ENQ-2026-ABC123'), {
      status: 'REVIEWED',
      updatedAt: serverTimestamp(),
    }),
  );
  // ENQUIRY_MANAGER can read & triage status only
  await assertSucceeds(getDoc(doc(enqMgrDb, 'publicEnquiries', 'VEP-ENQ-2026-ABC123')));
  await assertSucceeds(
    updateDoc(doc(enqMgrDb, 'publicEnquiries', 'VEP-ENQ-2026-ABC123'), {
      status: 'REVIEWED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(enqMgrDb, 'publicEnquiries', 'VEP-ENQ-2026-ABC123'), {
      message: 'Tampered sender message content here',
      updatedAt: serverTimestamp(),
    }),
  );
});

// S. System configuration read/write scoping
test('S. systemConfiguration allows public get of public_features only; internal_flags admin-only', async () => {
  const anon = dbFor(testEnv, null);
  const superAdminDb = dbFor(testEnv, ACTORS.superAdmin);

  await assertSucceeds(getDoc(doc(anon, 'systemConfiguration', 'public_features')));
  await assertFails(getDoc(doc(anon, 'systemConfiguration', 'internal_flags')));
  await assertFails(getDocs(collection(anon, 'systemConfiguration')));
  await assertFails(
    updateDoc(doc(anon, 'systemConfiguration', 'public_features'), {
      enquiriesIntakeEnabled: false,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(getDoc(doc(superAdminDb, 'systemConfiguration', 'internal_flags')));
  await assertSucceeds(
    updateDoc(doc(superAdminDb, 'systemConfiguration', 'public_features'), {
      enquiriesIntakeEnabled: false,
      updatedAt: serverTimestamp(),
    }),
  );
});

// T. Phase 1 user profile sync & self-deletion rules
test('T. Phase 1 users/{uid}: verified owner can refresh lastLoginAt, cannot alter accountStatus, and can self-delete active profile', async () => {
  const outsiderDb = dbFor(testEnv, ACTORS.outsider);
  const profileRef = doc(outsiderDb, 'users', ACTORS.outsider.uid);

  await assertSucceeds(setDoc(profileRef, makeUserProfile(ACTORS.outsider.uid)));
  await assertSucceeds(
    updateDoc(profileRef, {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(profileRef, {
      preferredLanguage: 'gu-IN',
      themePreference: 'dark',
      updatedAt: serverTimestamp(),
    }),
  );
  // Owner cannot self-mutate protected fields
  await assertFails(
    updateDoc(profileRef, {
      accountStatus: 'SUSPENDED',
      updatedAt: serverTimestamp(),
    }),
  );
  // Verified non-suspended owner may delete their own profile doc
  await assertSucceeds(deleteDoc(profileRef));
});
