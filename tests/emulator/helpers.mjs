import fs from 'node:fs';
import path from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const RULES_PATH = path.join(ROOT, 'firestore.rules');
export const EMULATOR_PROJECT_ID = 'demo-vepari-ai';

export const ACTORS = Object.freeze({
  ownerA: { uid: 'uid-owner-a', email: 'owner-a@demo.vepari.test', email_verified: true },
  coFounderA: { uid: 'uid-cofounder-a', email: 'cofounder-a@demo.vepari.test', email_verified: true },
  accountantA: { uid: 'uid-accountant-a', email: 'ca-a@demo.vepari.test', email_verified: true },
  financeMgrA: { uid: 'uid-finmgr-a', email: 'finmgr-a@demo.vepari.test', email_verified: true },
  salesA: { uid: 'uid-sales-a', email: 'sales-a@demo.vepari.test', email_verified: true },
  inventoryA: { uid: 'uid-inv-a', email: 'inv-a@demo.vepari.test', email_verified: true },
  supportA: { uid: 'uid-support-a', email: 'support-a@demo.vepari.test', email_verified: true },
  ownerB: { uid: 'uid-owner-b', email: 'owner-b@demo.vepari.test', email_verified: true },
  unverified: { uid: 'uid-unverified', email: 'unverified@demo.vepari.test', email_verified: false },
  suspended: { uid: 'uid-suspended', email: 'suspended@demo.vepari.test', email_verified: true },
  outsider: { uid: 'uid-outsider', email: 'outsider@demo.vepari.test', email_verified: true },
  superAdmin: { uid: 'uid-super-admin', email: 'admin@demo.vepari.test', email_verified: true },
  contentEditor: { uid: 'uid-editor', email: 'editor@demo.vepari.test', email_verified: true },
  contentPublisher: { uid: 'uid-publisher', email: 'publisher@demo.vepari.test', email_verified: true },
  enquiryManager: { uid: 'uid-enq-mgr', email: 'enquiries@demo.vepari.test', email_verified: true },
});

export const BIZ_A = 'biz-alpha';
export const BIZ_B = 'biz-beta';
export const SHA256_SAMPLE = 'a'.repeat(64);
export const PAST_TS = Timestamp.fromDate(new Date('2026-04-01T10:00:00.000Z'));

/**
 * Initializes an isolated Firebase Emulator test environment using the exact
 * project `firestore.rules` file. Using `demo-*` guarantees zero connection
 * to production Cloud Firestore.
 */
export async function createVepariTestEnv() {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  return initializeTestEnvironment({
    projectId: EMULATOR_PROJECT_ID,
    firestore: {
      host: process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] || '127.0.0.1',
      port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1] || 8080),
      rules,
    },
  });
}

export function dbFor(testEnv, actor) {
  if (!actor) {
    return testEnv.unauthenticatedContext().firestore();
  }
  return testEnv
    .authenticatedContext(actor.uid, {
      email: actor.email,
      email_verified: actor.email_verified,
    })
    .firestore();
}

export function makeUserProfile(uid, overrides = {}) {
  return {
    uid,
    email: `${uid}@demo.vepari.test`,
    displayName: 'Demo Operator',
    accountStatus: 'ACTIVE',
    preferredLanguage: 'en-IN',
    themePreference: 'system',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeAccount(businessId, code, group = 'ASSET', openingBalancePaise = 100000, overrides = {}) {
  return {
    businessId,
    code,
    name: `${code} Account`,
    group,
    openingBalancePaise,
    currentBalancePaise: openingBalancePaise,
    isActive: true,
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeVoucher(businessId, createdBy, overrides = {}) {
  return {
    businessId,
    referenceNo: 'VEP/26-27/0001',
    idempotencyKey: 'idem-key-0001',
    fiscalYear: 'FY2026-27',
    entryDate: '2026-04-15',
    narration: 'Cash sale recorded for testing',
    totalDebitPaise: 50000,
    totalCreditPaise: 50000,
    status: 'POSTED',
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeFinancialDoc(businessId, docNo = 'INV/26-27/0001', overrides = {}) {
  return {
    businessId,
    docNo,
    counterpartyName: 'Kaveri Traders',
    amountPaise: 100000,
    taxPaise: 18000,
    status: 'DRAFT',
    issueDate: '2026-04-15',
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeCreditRecord(businessId, overrides = {}) {
  return {
    businessId,
    direction: 'RECEIVABLE',
    counterpartyName: 'Kaveri Traders',
    principalPaise: 100000,
    outstandingPaise: 60000,
    dueDate: '2026-05-15',
    status: 'OPEN',
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeAnnouncement(overrides = {}) {
  return {
    slug: 'sample-release-note',
    title: 'Sample Release Note',
    summary: 'Deterministic emulator fixture summary for testing.',
    body: 'Detailed deterministic article content used exclusively inside the Firebase Emulator Suite.',
    category: 'PRODUCT_UPDATES',
    status: 'DRAFT',
    published: false,
    seoTitle: 'Sample Release Note | VEPARI AI',
    seoDescription: 'Deterministic emulator fixture SEO description for public website verification.',
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeResource(overrides = {}) {
  return {
    slug: 'gst-basics-guide',
    title: 'GST Basics Guide',
    category: 'COMPLIANCE',
    summary: 'Deterministic guide fixture for emulator verification.',
    body: 'Deterministic compliance guide body used exclusively inside the isolated Firebase Emulator Suite.',
    version: '1.0.0',
    status: 'DRAFT',
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

export function makeEnquiry(referenceCode, overrides = {}) {
  return {
    referenceCode,
    channel: 'GENERAL',
    topic: 'General Information',
    senderName: 'Aarav Mehta',
    senderEmail: 'aarav@example.com',
    message: 'Testing public enquiry write-once security rules in emulator.',
    consentGiven: true,
    consentVersion: '2026-04-dpdp',
    dedupeHash: SHA256_SAMPLE,
    status: 'NEW',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

/**
 * Seeds deterministic baseline documents with security rules bypassed.
 */
export async function seedCoreWorld(testEnv) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    // Connection probe doc
    await setDoc(doc(db, 'test', 'connection'), { ok: true });

    // Console-provisioned admin markers
    const adminRoles = [
      [ACTORS.superAdmin.uid, 'SUPER_ADMIN'],
      [ACTORS.contentEditor.uid, 'CONTENT_EDITOR'],
      [ACTORS.contentPublisher.uid, 'CONTENT_PUBLISHER'],
      [ACTORS.enquiryManager.uid, 'ENQUIRY_MANAGER'],
    ];
    for (const [uid, role] of adminRoles) {
      await setDoc(doc(db, 'admins', uid), { role, createdAt: PAST_TS });
    }

    // Users
    await setDoc(doc(db, 'users', ACTORS.ownerA.uid), {
      uid: ACTORS.ownerA.uid,
      email: ACTORS.ownerA.email,
      displayName: 'Owner A',
      accountStatus: 'ACTIVE',
      preferredLanguage: 'en-IN',
      themePreference: 'light',
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'users', ACTORS.suspended.uid), {
      uid: ACTORS.suspended.uid,
      email: ACTORS.suspended.email,
      displayName: 'Suspended User',
      accountStatus: 'SUSPENDED',
      preferredLanguage: 'en-IN',
      themePreference: 'dark',
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'users', ACTORS.ownerA.uid, 'preferences', 'default'), {
      ownerId: ACTORS.ownerA.uid,
      inAppUpdatesEnabled: true,
      productNewsOptIn: false,
      securityAlertsEnabled: true,
      localeCode: 'en-IN',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'users', ACTORS.ownerA.uid, 'devices', 'web-dev-1'), {
      ownerId: ACTORS.ownerA.uid,
      deviceKey: 'web-dev-1',
      platform: 'WEB',
      tokenHash: SHA256_SAMPLE,
      appVersion: '0.1.0',
      isActive: true,
      updatedAt: PAST_TS,
    });

    // Businesses
    for (const [bizId, ownerUid, legalName] of [
      [BIZ_A, ACTORS.ownerA.uid, 'Alpha Heritage Traders'],
      [BIZ_B, ACTORS.ownerB.uid, 'Beta Manufacturing LLP'],
    ]) {
      await setDoc(doc(db, 'businesses', bizId), {
        id: bizId,
        ownerUid,
        legalName,
        entityType: 'PRIVATE_LIMITED',
        lifecycleStage: 'OPERATING',
        baseCurrency: 'INR',
        fiscalStartMonth: 4,
        createdAt: PAST_TS,
        updatedAt: PAST_TS,
      });
      await setDoc(doc(db, 'businesses', bizId, 'settings', 'fiscal_default'), {
        businessId: bizId,
        fiscalYearCode: 'FY2026-27',
        periodStatus: 'OPEN',
        updatedAt: PAST_TS,
      });
      await setDoc(doc(db, 'businesses', bizId, 'profile', 'memory'), {
        businessId: bizId,
        udyamStatus: 'SELF_DECLARED',
        sector: 'Retail',
        city: 'Coimbatore',
        stateCode: '33',
        updatedAt: PAST_TS,
      });
    }

    // Biz A Members
    const membersA = [
      [ACTORS.ownerA.uid, 'OWNER'],
      [ACTORS.coFounderA.uid, 'CO_FOUNDER'],
      [ACTORS.financeMgrA.uid, 'FINANCE_MGR'],
      [ACTORS.accountantA.uid, 'ACCOUNTANT_CA'],
      [ACTORS.salesA.uid, 'SALES_STAFF'],
      [ACTORS.inventoryA.uid, 'INVENTORY_OPS'],
      [ACTORS.supportA.uid, 'SUPPORT_AGENT'],
    ];
    for (const [uid, role] of membersA) {
      await setDoc(doc(db, 'businesses', BIZ_A, 'members', uid), {
        uid,
        businessId: BIZ_A,
        role,
        status: 'ACTIVE',
        createdAt: PAST_TS,
        updatedAt: PAST_TS,
      });
    }
    await setDoc(doc(db, 'businesses', BIZ_B, 'members', ACTORS.ownerB.uid), {
      uid: ACTORS.ownerB.uid,
      businessId: BIZ_B,
      role: 'OWNER',
      status: 'ACTIVE',
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });

    // Biz A Accounts, Historical Posted Voucher, Immutable Ledger Entries, Audit Log, Notification
    await setDoc(doc(db, 'businesses', BIZ_A, 'accounts', 'CASH'), {
      businessId: BIZ_A,
      code: 'CASH',
      name: 'Cash on Hand',
      group: 'ASSET',
      openingBalancePaise: 100000,
      currentBalancePaise: 150000,
      lastTransactionId: 'tx-hist-1',
      isActive: true,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'accounts', 'SALES'), {
      businessId: BIZ_A,
      code: 'SALES',
      name: 'Sales Revenue',
      group: 'INCOME',
      openingBalancePaise: 0,
      currentBalancePaise: 50000,
      lastTransactionId: 'tx-hist-1',
      isActive: true,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'transactions', 'tx-hist-1'), {
      businessId: BIZ_A,
      referenceNo: 'VEP/26-27/0000',
      idempotencyKey: 'idem-hist-0001',
      fiscalYear: 'FY2026-27',
      entryDate: '2026-04-01',
      narration: 'Seeded historical posted voucher',
      totalDebitPaise: 50000,
      totalCreditPaise: 50000,
      status: 'POSTED',
      createdBy: ACTORS.ownerA.uid,
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'ledgerEntries', 'tx-hist-1_0'), {
      businessId: BIZ_A,
      transactionId: 'tx-hist-1',
      accountCode: 'CASH',
      debitPaise: 50000,
      creditPaise: 0,
      entryDate: '2026-04-01',
      createdAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'ledgerEntries', 'tx-hist-1_1'), {
      businessId: BIZ_A,
      transactionId: 'tx-hist-1',
      accountCode: 'SALES',
      debitPaise: 0,
      creditPaise: 50000,
      entryDate: '2026-04-01',
      createdAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'activityLogs', 'log-init-1'), {
      businessId: BIZ_A,
      actorUid: ACTORS.ownerA.uid,
      action: 'BUSINESS_CREATED',
      entityType: 'Business',
      entityId: BIZ_A,
      payloadHash: SHA256_SAMPLE,
      createdAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'notifications', 'notif-1'), {
      businessId: BIZ_A,
      category: 'BUSINESS_ACTIVITY',
      title: 'Welcome to VEPARI AI',
      bodySummary: 'Deterministic emulator notification fixture.',
      read: false,
      createdAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'invoices', 'inv-issued-1'), {
      businessId: BIZ_A,
      docNo: 'INV/26-27/0010',
      counterpartyName: 'Kaveri Traders',
      amountPaise: 100000,
      taxPaise: 18000,
      status: 'ISSUED',
      issueDate: '2026-04-05',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'expenses', 'exp-issued-1'), {
      businessId: BIZ_A,
      docNo: 'EXP/26-27/0010',
      counterpartyName: 'Grid Power Corp',
      amountPaise: 25000,
      taxPaise: 4500,
      status: 'ISSUED',
      issueDate: '2026-04-05',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'creditRecords', 'cred-settled-1'), {
      businessId: BIZ_A,
      direction: 'RECEIVABLE',
      counterpartyName: 'Settled Buyer',
      principalPaise: 50000,
      outstandingPaise: 0,
      dueDate: '2026-04-01',
      status: 'SETTLED',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'businesses', BIZ_A, 'creditRecords', 'cred-open-1'), {
      businessId: BIZ_A,
      direction: 'RECEIVABLE',
      counterpartyName: 'Open Buyer',
      principalPaise: 80000,
      outstandingPaise: 50000,
      dueDate: '2026-05-01',
      status: 'OPEN',
      updatedAt: PAST_TS,
    });

    // Public CMS & Config
    await setDoc(doc(db, 'publicAnnouncements', 'ann-published'), {
      slug: 'public-launch-note',
      title: 'Public Launch Note',
      summary: 'Published announcement fixture for anonymous readers.',
      body: 'Published article body visible to unauthenticated visitors inside the emulator.',
      category: 'ANNOUNCEMENTS',
      status: 'PUBLISHED',
      published: true,
      seoTitle: 'Public Launch Note | VEPARI AI',
      seoDescription: 'Published announcement fixture SEO description for emulator tests.',
      publishedAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'publicAnnouncements', 'ann-draft'), {
      slug: 'secret-draft-note',
      title: 'Secret Draft Note',
      summary: 'Unpublished draft announcement fixture.',
      body: 'Confidential unpublished draft content that must never be exposed publicly.',
      category: 'PRODUCT_UPDATES',
      status: 'DRAFT',
      published: false,
      seoTitle: 'Secret Draft Note | VEPARI AI',
      seoDescription: 'Unpublished draft announcement fixture SEO description for emulator tests.',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'publicResources', 'res-published'), {
      slug: 'published-gst-guide',
      title: 'Published GST Guide',
      category: 'COMPLIANCE',
      summary: 'Published compliance guide fixture for emulator verification.',
      body: 'Public compliance guide body visible to unauthenticated visitors inside the emulator.',
      version: '1.0.0',
      status: 'PUBLISHED',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'publicResources', 'res-draft'), {
      slug: 'draft-internal-guide',
      title: 'Draft Internal Guide',
      category: 'COMPLIANCE',
      summary: 'Unpublished resource fixture for draft privacy testing.',
      body: 'Confidential draft guide body that must remain hidden from anonymous visitors.',
      version: '0.1.0',
      status: 'DRAFT',
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'publicEnquiries', 'VEP-ENQ-2026-ABC123'), {
      referenceCode: 'VEP-ENQ-2026-ABC123',
      channel: 'GENERAL',
      topic: 'General Information',
      senderName: 'Seeded Visitor',
      senderEmail: 'visitor@example.com',
      message: 'Seeded enquiry record used strictly for read/triage authorization testing.',
      consentGiven: true,
      consentVersion: '2026-04-dpdp',
      dedupeHash: SHA256_SAMPLE,
      status: 'NEW',
      createdAt: PAST_TS,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'systemConfiguration', 'public_features'), {
      key: 'public_features',
      publicUpdatesFeedEnabled: true,
      enquiriesIntakeEnabled: true,
      updatedAt: PAST_TS,
    });
    await setDoc(doc(db, 'systemConfiguration', 'internal_flags'), {
      key: 'internal_flags',
      publicUpdatesFeedEnabled: false,
      enquiriesIntakeEnabled: false,
      updatedAt: PAST_TS,
    });
  });
}
