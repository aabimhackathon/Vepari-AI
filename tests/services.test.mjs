import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { FiscalPeriodStatus } from '../packages/accounting-core/dist/index.js';
import {
  applyLedgerMovementToBalance,
  canTransitionFinancialDocStatus,
  computeBalanceSheet,
  computeCashFlowSummary,
  computeInvoiceTotalsPaise,
  computeProfitAndLoss,
  computeTrialBalance,
  evaluateCreditExposure,
  paiseToRupeesString,
  rupeesToPaise,
  validateBalancedVoucherLines,
  validateFinancialDocInput,
} from '../apps/web/src/services/accounting/accountingDomain.ts';
import {
  computeAgeingBuckets,
  createLedgerAccount,
  reversePostedVoucher,
  transitionInvoiceStatus,
} from '../apps/web/src/services/accounting/accountingService.ts';
import { transitionExpenseStatus } from '../apps/web/src/services/accounting/expenseService.ts';
import {
  computeFiscalYearCode,
  ROLE_MODULE_PERMISSIONS,
} from '../apps/web/src/services/businesses/businessService.ts';
import {
  computeDocumentExpiryStatus,
  getChecklistForEntity,
  getIndicativeComplianceCalendar,
} from '../apps/web/src/services/paperwork/paperworkService.ts';
import {
  computeCapitalReadiness,
  computeDscrRatio,
  computeEmiPaise,
  computeWorkingCapitalGapPaise,
  evaluateOpportunityEligibility,
} from '../apps/web/src/services/pillars/capitalService.ts';
import {
  buildMentorshipIcs,
  canEditBookingNotes,
  canTransitionBookingStatus,
  updateMentorshipBooking,
} from '../apps/web/src/services/pillars/mentorshipService.ts';
import { revokeBusinessInvite } from '../apps/web/src/services/businesses/membershipService.ts';
import { computeListingMatchScore } from '../apps/web/src/services/pillars/networkService.ts';
import {
  computeBreakEven,
  ENTITY_COMPARISON_MATRIX,
} from '../apps/web/src/services/lifecycle/lifecycleService.ts';
import {
  answerCoFounderQuestion,
  buildCoFounderBriefing,
} from '../apps/web/src/services/cofounder/aiCofounderEngine.ts';
import { IndianEntityType, UdyamKybStatus } from '../packages/statutory-rules/dist/index.js';
import { VepariRoleCode } from '../packages/auth-contracts/dist/index.js';
import {
  clearSessionEnquiryCache,
  computeEnquiryDedupeHash,
  ENQUIRY_DEDUPE_STORAGE_KEY,
  isSessionDuplicate,
  markSessionSubmitted,
  submitPublicEnquiry,
} from '../apps/web/src/services/enquiries/enquiryService.ts';
import {
  canTransitionEnquiryStatus,
  ENQUIRY_REFERENCE_REGEX,
  generateEnquiryReferenceCode,
  parsePublicEnquiryInput,
  sanitizeSingleLine,
} from '../apps/web/src/services/enquiries/enquiryValidation.ts';
import {
  canTransitionCmsStatus,
  validateCmsArticleInput,
} from '../apps/web/src/services/cms/cmsValidation.ts';
import { validateSafeNotificationPayload } from '../apps/web/src/services/notifications/notificationValidation.ts';
import { sanitizeAnalyticsParams } from '../apps/web/src/lib/firebase/analyticsSanitizer.ts';
import {
  assertOnlineForWrite,
  clampPageSize,
  HARD_MAX_QUERY_LIMIT,
  MAX_QUERY_LIMIT,
} from '../apps/web/src/lib/firebase/firestore.ts';
import {
  buildFirestoreErrorInfo,
  isFirebaseUnavailableError,
  OperationType,
  redactPotentialPii,
} from '../apps/web/src/lib/firebase/firebaseErrors.ts';
import {
  isDemoFirebaseProjectId,
  resolveFirebaseRuntimeConfig,
} from '../apps/web/src/lib/firebase/config.ts';
import {
  buildSyncedUserProfilePayload,
  detectAuthProvider,
  evaluatePasswordStrength,
  evaluateRouteAccess,
  formatCooldownLabel,
  getCooldownRemainingMs,
  normalizeThemePreference,
  resolveSafeRedirectPath,
  validateRegistrationInput,
  validateResetEmailInput,
  validateSignInInput,
} from '../apps/web/src/services/auth/authValidation.ts';

test('integer paise conversion prevents floating-point drift', () => {
  assert.equal(rupeesToPaise(19.99), 1999);
  assert.equal(rupeesToPaise(0.1 + 0.2), 30);
  assert.equal(paiseToRupeesString(1999), '19.99');
  assert.equal(paiseToRupeesString(-505), '-5.05');
});

test('double-entry voucher validation enforces balance, serial, and open fiscal period', () => {
  const balanced = validateBalancedVoucherLines(
    [
      { accountCode: 'CASH', debitPaise: 150000, creditPaise: 0 },
      { accountCode: 'SALES', debitPaise: 0, creditPaise: 150000 },
    ],
    FiscalPeriodStatus.OPEN,
    'VEP/26-27/0001',
    '2026-04-15',
  );
  assert.equal(balanced.ok, true);
  if (balanced.ok) {
    assert.equal(balanced.totalDebitPaise, 150000);
    assert.equal(balanced.totalCreditPaise, 150000);
  }

  const unbalanced = validateBalancedVoucherLines(
    [
      { accountCode: 'CASH', debitPaise: 150000, creditPaise: 0 },
      { accountCode: 'SALES', debitPaise: 0, creditPaise: 149999 },
    ],
    FiscalPeriodStatus.OPEN,
    'VEP/26-27/0002',
    '2026-04-15',
  );
  assert.equal(unbalanced.ok, false);

  const locked = validateBalancedVoucherLines(
    [
      { accountCode: 'CASH', debitPaise: 10000, creditPaise: 0 },
      { accountCode: 'SALES', debitPaise: 0, creditPaise: 10000 },
    ],
    FiscalPeriodStatus.HARD_LOCKED,
    'VEP/26-27/0003',
    '2026-04-15',
  );
  assert.equal(locked.ok, false);

  const badSerial = validateBalancedVoucherLines(
    [
      { accountCode: 'CASH', debitPaise: 10000, creditPaise: 0 },
      { accountCode: 'SALES', debitPaise: 0, creditPaise: 10000 },
    ],
    FiscalPeriodStatus.OPEN,
    'TOO_LONG_SERIAL_FOR_RULE_46B',
    '2026-04-15',
  );
  assert.equal(badSerial.ok, false);
});

test('trial balance, P&L, balance sheet, and cash flow remain mathematically balanced', () => {
  const accounts = [
    {
      businessId: 'biz1',
      code: 'CASH',
      name: 'Cash on Hand',
      group: 'ASSET',
      openingBalancePaise: 100000,
      currentBalancePaise: applyLedgerMovementToBalance('ASSET', 100000, 50000, 20000),
      isActive: true,
    },
    {
      businessId: 'biz1',
      code: 'EQUITY',
      name: 'Owner Capital',
      group: 'EQUITY',
      openingBalancePaise: 100000,
      currentBalancePaise: 100000,
      isActive: true,
    },
    {
      businessId: 'biz1',
      code: 'SALES',
      name: 'Operating Revenue',
      group: 'INCOME',
      openingBalancePaise: 0,
      currentBalancePaise: applyLedgerMovementToBalance('INCOME', 0, 0, 50000),
      isActive: true,
    },
    {
      businessId: 'biz1',
      code: 'RENT',
      name: 'Shop Rent',
      group: 'EXPENSE',
      openingBalancePaise: 0,
      currentBalancePaise: applyLedgerMovementToBalance('EXPENSE', 0, 20000, 0),
      isActive: true,
    },
  ];

  const entries = [
    { businessId: 'biz1', transactionId: 't1', accountCode: 'CASH', debitPaise: 50000, creditPaise: 0, entryDate: '2026-04-10' },
    { businessId: 'biz1', transactionId: 't1', accountCode: 'SALES', debitPaise: 0, creditPaise: 50000, entryDate: '2026-04-10' },
    { businessId: 'biz1', transactionId: 't2', accountCode: 'RENT', debitPaise: 20000, creditPaise: 0, entryDate: '2026-04-12' },
    { businessId: 'biz1', transactionId: 't2', accountCode: 'CASH', debitPaise: 0, creditPaise: 20000, entryDate: '2026-04-12' },
  ];

  const tb = computeTrialBalance(accounts, entries);
  assert.equal(tb.isBalanced, true);
  assert.equal(tb.totalDebitPaise, 150000);
  assert.equal(tb.totalCreditPaise, 150000);

  const pnl = computeProfitAndLoss(accounts, entries);
  assert.equal(pnl.totalIncomePaise, 50000);
  assert.equal(pnl.totalExpensePaise, 20000);
  assert.equal(pnl.netProfitPaise, 30000);

  const bs = computeBalanceSheet(accounts, pnl.netProfitPaise);
  assert.equal(bs.totalAssetsPaise, 130000);
  assert.equal(bs.totalEquityWithRetainedPaise, 130000);
  assert.equal(bs.isBalanced, true);

  const cf = computeCashFlowSummary(new Set(['CASH']), entries);
  assert.equal(cf.inflowsPaise, 50000);
  assert.equal(cf.outflowsPaise, 20000);
  assert.equal(cf.netCashFlowPaise, 30000);
});

test('credit intelligence computes overdue exposure and credit limit breach', () => {
  const summary = evaluateCreditExposure(
    [
      {
        businessId: 'biz1',
        direction: 'RECEIVABLE',
        counterpartyName: 'Kaveri Traders',
        principalPaise: 600000,
        outstandingPaise: 450000,
        dueDate: '2026-04-01',
        status: 'OPEN',
      },
      {
        businessId: 'biz1',
        direction: 'RECEIVABLE',
        counterpartyName: 'Kaveri Traders',
        principalPaise: 200000,
        outstandingPaise: 200000,
        dueDate: '2026-05-01',
        status: 'OPEN',
      },
    ],
    500000,
    '2026-04-15',
  );

  assert.equal(summary.totalReceivablePaise, 650000);
  assert.equal(summary.overdueReceivablePaise, 450000);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.creditLimitBreached, true);
});

test('public enquiry validation sanitizes control chars, requires consent, and validates reference codes', () => {
  assert.equal(sanitizeSingleLine('Hello\r\nWorld\x00!'), 'Hello World !');
  assert.match(generateEnquiryReferenceCode(2026), ENQUIRY_REFERENCE_REGEX);

  const missingConsent = parsePublicEnquiryInput({
    channel: 'GENERAL',
    topic: 'General Information',
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    message: 'Testing public enquiry validation rules carefully.',
    consent: false,
    website: '',
  });
  assert.equal(missingConsent.ok, false);

  const valid = parsePublicEnquiryInput({
    channel: 'PARTNERSHIPS',
    topic: 'Ecosystem Inquiry',
    name: '  Aarav\nMehta  ',
    email: 'AARAV@Example.com',
    message: 'We would like to learn about the public Business Growth Network.',
    consent: true,
    website: '',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.senderName, 'Aarav Mehta');
    assert.equal(valid.value.senderEmail, 'aarav@example.com');
  }

  assert.equal(canTransitionEnquiryStatus('NEW', 'REVIEWED'), true);
  assert.equal(canTransitionEnquiryStatus('ARCHIVED', 'NEW'), false);
});

test('CMS workflow RBAC restricts CONTENT_EDITOR from publishing or archiving', () => {
  assert.equal(canTransitionCmsStatus('DRAFT', 'IN_REVIEW', 'CONTENT_EDITOR'), true);
  assert.equal(canTransitionCmsStatus('IN_REVIEW', 'PUBLISHED', 'CONTENT_EDITOR'), false);
  assert.equal(canTransitionCmsStatus('PUBLISHED', 'ARCHIVED', 'CONTENT_EDITOR'), false);
  assert.equal(canTransitionCmsStatus('IN_REVIEW', 'PUBLISHED', 'CONTENT_PUBLISHER'), true);

  const badUrl = validateCmsArticleInput({
    slug: 'launch-note',
    title: 'Launch Milestone Note',
    summary: 'Verified launch summary for VEPARI AI foundation.',
    body: 'Detailed verified content describing the Firebase migration milestones.',
    category: 'PRODUCT_UPDATES',
    seoTitle: 'Launch Milestone | VEPARI AI',
    seoDescription: 'Verified launch milestone summary for VEPARI AI public website.',
    coverImageUrl: 'http://insecure.example.com/img.png',
  });
  assert.equal(badUrl.ok, false);
});

test('notification payload guard blocks PAN, GSTIN, Aadhaar, and external deep links', () => {
  assert.equal(
    validateSafeNotificationPayload({
      title: 'PAN ABCDE1234F Update',
      bodySummary: 'Please review your document status.',
      deepLinkPath: '/updates',
    }).ok,
    false,
  );
  assert.equal(
    validateSafeNotificationPayload({
      title: 'GSTIN Notice',
      bodySummary: 'Entity 27ABCDE1234F1Z5 filed successfully.',
      deepLinkPath: '/updates',
    }).ok,
    false,
  );
  assert.equal(
    validateSafeNotificationPayload({
      title: 'New Announcement Published',
      bodySummary: 'Read the latest verified product milestone in Updates.',
      deepLinkPath: 'https://evil.example.com/phish',
    }).ok,
    false,
  );
  assert.equal(
    validateSafeNotificationPayload({
      title: 'New Announcement Published',
      bodySummary: 'Read the latest verified product milestone in Updates.',
      deepLinkPath: '/updates/product-updates',
    }).ok,
    true,
  );
});

test('analytics sanitizer strips PII and financial parameter keys and PII-bearing values', () => {
  const sanitized = sanitizeAnalyticsParams({
    route_path: '/platform/accounting',
    email: 'owner@example.com',
    pan: 'ABCDE1234F',
    gstin: '27ABCDE1234F1Z5',
    amount: 50000,
    balance: 100000,
    locale_code: 'ta',
    benign_label: 'user@example.com',
    doc_note: 'GST 27ABCDE1234F1Z5 filed',
    phone_note: '9876543210',
  });
  assert.deepEqual(sanitized, {
    route_path: '/platform/accounting',
    locale_code: 'ta',
  });
});

test('Phase 3 regression: integer-paise GST invoice totals and terminal transition locking', () => {
  const totals = computeInvoiceTotalsPaise([
    { description: 'Hardware Kit', quantity: 3, unitPricePaise: 1999, gstRateBps: 1800 },
    { description: 'Service Plan', quantity: 1, unitPricePaise: 10005, gstRateBps: 500 },
  ]);
  // 3 * 1999 = 5997 -> 18% = 1079.46 -> 1079 paise
  // 1 * 10005 = 10005 -> 5% = 500.25 -> 500 paise
  assert.equal(totals.subtotalPaise, 16002);
  assert.equal(totals.taxPaise, 1579);
  assert.equal(totals.totalPaise, 17581);
  assert.equal(totals.sequencingGuarantee, 'CLIENT_GENERATED_NOT_GAPLESS');

  assert.equal(canTransitionFinancialDocStatus('DRAFT', 'ISSUED'), true);
  assert.equal(canTransitionFinancialDocStatus('ISSUED', 'PAID'), true);
  assert.equal(canTransitionFinancialDocStatus('ISSUED', 'DRAFT'), false);
  assert.equal(canTransitionFinancialDocStatus('PAID', 'CANCELLED'), false);

  const badDoc = validateFinancialDocInput({
    docNo: 'INV/26-27/0001',
    counterpartyName: 'Surya Mills',
    amountPaise: 17581,
    taxPaise: 1579,
    status: 'PAID',
    issueDate: '2026-04-15',
  });
  assert.equal(badDoc.ok, false);
});

test('Phase 3 regression: createLedgerAccount requires accountId === code and reversePostedVoucher rejects malformed dates', async () => {
  await assert.rejects(
    () =>
      createLedgerAccount('biz1', 'WRONG_ID', {
        code: 'CASH',
        name: 'Cash',
        group: 'ASSET',
        openingBalancePaise: 0,
        isActive: true,
      }),
    /deterministic account code/i,
  );

  // Without signed-in verified user or invalid entryDate format, fails safely without hanging
  const badDateResult = await reversePostedVoucher('biz1', 'tx1', 'rev1', 'VEP/26-27/R1', 'invalid-date');
  assert.equal(badDateResult.ok, false);
});

test('Phase 3 regression: offline fast-fail guard prevents hanging writes and triggers honest fallback', async () => {
  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: false },
  });
  try {
    assert.throws(
      () => assertOnlineForWrite('ledger voucher'),
      (err) => isFirebaseUnavailableError(err),
    );
    const enquiryResult = await submitPublicEnquiry({
      channel: 'GENERAL',
      topic: 'General Information',
      name: 'Meera Nair',
      email: 'meera@example.com',
      message: 'Checking offline behavior for public enquiry submissions.',
      consent: true,
      website: '',
    });
    assert.equal(enquiryResult.ok, false);
    if (!enquiryResult.ok) {
      assert.equal(enquiryResult.reason, 'UNAVAILABLE');
    }
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

test('Phase 5A: production Firebase config enforces fail-safe env, rejects demo-* and emulators, and preserves dev mode', () => {
  const validConfig = {
    projectId: 'vepari-prod-check',
    appId: '1:123456789:web:abcdef123456',
    apiKey: 'public-web-key-placeholder',
    authDomain: 'vepari-prod-check.firebaseapp.com',
    firestoreDatabaseId: 'ai-studio-named-db-id',
  };

  const prod = resolveFirebaseRuntimeConfig(validConfig, { VITE_FIREBASE_ENV: 'production' });
  assert.equal(prod.environment, 'production');
  assert.equal(prod.isConfigured, true);
  assert.equal(prod.firestoreDatabaseId, 'ai-studio-named-db-id');

  // Unset VITE_FIREBASE_ENV in a Vite production build MUST resolve to production (never silently fall back to development).
  const inferredProd = resolveFirebaseRuntimeConfig(validConfig, { PROD: true, MODE: 'production' });
  assert.equal(inferredProd.environment, 'production');

  // Production rejects demo-* project IDs (including via inferred production mode).
  assert.equal(isDemoFirebaseProjectId('demo-vepari-ai'), true);
  assert.equal(isDemoFirebaseProjectId('DEMO-test'), true);
  assert.equal(isDemoFirebaseProjectId('gen-lang-client-0356651259'), false);
  assert.throws(
    () =>
      resolveFirebaseRuntimeConfig(
        { ...validConfig, projectId: 'demo-vepari-ai' },
        { PROD: true, MODE: 'production' },
      ),
    /demo project ID/i,
  );

  // Production rejects emulator flags.
  assert.throws(
    () =>
      resolveFirebaseRuntimeConfig(validConfig, {
        VITE_FIREBASE_ENV: 'production',
        VITE_FIREBASE_USE_EMULATORS: 'true',
      }),
    /emulators cannot be enabled in production/i,
  );

  // Production rejects missing or placeholder fields clearly.
  assert.throws(
    () =>
      resolveFirebaseRuntimeConfig(
        { ...validConfig, projectId: 'remixed-project-id', authDomain: '' },
        { VITE_FIREBASE_ENV: 'production' },
      ),
    /projectId.*authDomain/,
  );

  // Invalid VITE_FIREBASE_ENV fails loudly.
  assert.throws(
    () => resolveFirebaseRuntimeConfig(validConfig, { VITE_FIREBASE_ENV: 'staging' }),
    /Invalid VITE_FIREBASE_ENV/i,
  );

  // Development and emulator configurations continue functioning.
  const devEmulator = resolveFirebaseRuntimeConfig(
    { ...validConfig, projectId: 'demo-vepari-ai' },
    { VITE_FIREBASE_ENV: 'development', VITE_FIREBASE_USE_EMULATORS: 'true' },
  );
  assert.equal(devEmulator.environment, 'development');
  assert.equal(devEmulator.useEmulators, true);
  assert.equal(devEmulator.projectId, 'demo-vepari-ai');
});

test('Phase 5A: enquiry dedupe persists SHA-256 hashes in sessionStorage without PII and falls back safely', async () => {
  const originalStorage = globalThis.sessionStorage;
  const store = new Map();
  const mockSessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  };

  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: mockSessionStorage,
  });

  try {
    clearSessionEnquiryCache();
    const dedupeHash = await computeEnquiryDedupeHash({
      channel: 'GENERAL',
      topic: 'Product Demo',
      senderName: 'Priya Sharma',
      senderEmail: 'priya@example.com',
      message: 'Please share details on Vepari AI launch timelines.',
      consentGiven: true,
      consentVersion: '2026-04-dpdp',
    });

    const t0 = 1_700_000_000_000;
    assert.equal(isSessionDuplicate(dedupeHash, t0), false);
    markSessionSubmitted(dedupeHash, t0);
    assert.equal(isSessionDuplicate(dedupeHash, t0 + 1_000), true);
    // Expires after 24 hours.
    assert.equal(isSessionDuplicate(dedupeHash, t0 + 24 * 60 * 60 * 1000 + 1), false);

    // Non-SHA-256 keys are ignored.
    markSessionSubmitted('not-a-sha256', t0);
    const persisted = store.get(ENQUIRY_DEDUPE_STORAGE_KEY) ?? '';
    assert.ok(persisted.includes(dedupeHash));
    assert.ok(!persisted.includes('not-a-sha256'));
    assert.ok(!persisted.includes('priya@example.com'));
    assert.ok(!persisted.includes('Priya Sharma'));
    assert.ok(!persisted.includes('launch timelines'));

    // Restricted/throwing sessionStorage falls back safely to in-memory cache.
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {
          throw new Error('SecurityError');
        },
      },
    });
    clearSessionEnquiryCache();
    assert.equal(isSessionDuplicate(dedupeHash, t0), false);
    markSessionSubmitted(dedupeHash, t0);
    assert.equal(isSessionDuplicate(dedupeHash, t0 + 100), true);
  } finally {
    clearSessionEnquiryCache();
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: originalStorage,
    });
  }
});

test('Phase 5A: Firestore error diagnostics redact emails, tokens, and production UIDs while preserving codes', () => {
  const fakeAuth = {
    currentUser: {
      uid: 'uid-sensitive-123',
      email: 'founder@example.com',
      emailVerified: true,
      isAnonymous: false,
      tenantId: 'tenant-1',
      providerData: [{ providerId: 'google.com', email: 'founder@example.com' }],
    },
  };
  const err = Object.assign(
    new Error('Denied for founder@example.com with Bearer eyJhbGciOiJIUzI1NiJ9.abc.def'),
    { code: 'permission-denied' },
  );

  const prodInfo = buildFirestoreErrorInfo(
    err,
    OperationType.WRITE,
    'businesses/biz1/transactions/tx1',
    fakeAuth,
    { isProduction: true },
  );
  const prodSerialized = JSON.stringify(prodInfo);
  assert.equal(prodInfo.code, 'permission-denied');
  assert.equal(prodInfo.operationType, OperationType.WRITE);
  assert.equal(prodInfo.path, 'businesses/biz1/transactions/tx1');
  assert.equal(prodInfo.authInfo.authenticated, true);
  assert.equal(prodInfo.authInfo.emailVerified, true);
  assert.deepEqual(prodInfo.authInfo.providerInfo, [{ providerId: 'google.com' }]);
  assert.ok(!prodSerialized.includes('founder@example.com'));
  assert.ok(!prodSerialized.includes('uid-sensitive-123'));
  assert.ok(!prodSerialized.includes('tenant-1'));
  assert.ok(!prodSerialized.includes('eyJhbGciOiJIUzI1NiJ9'));

  const devInfo = buildFirestoreErrorInfo(
    err,
    OperationType.GET,
    'businesses/biz1/accounts',
    fakeAuth,
    { isProduction: false },
  );
  assert.equal(devInfo.authInfo.userId, 'uid-sensitive-123');
  assert.ok(!JSON.stringify(devInfo).includes('founder@example.com'));
  assert.equal(
    redactPotentialPii('Contact user@domain.in with Bearer secret123'),
    'Contact [REDACTED_EMAIL] with Bearer [REDACTED]',
  );
});

test('Phase 5A: firestore.indexes.json and firebase.json hosting headers are valid and consistent', () => {
  const firebaseJson = JSON.parse(fs.readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const indexesPath = new URL(`../${firebaseJson.firestore.indexes}`, import.meta.url);
  const indexesJson = JSON.parse(fs.readFileSync(indexesPath, 'utf8'));

  assert.ok(Array.isArray(indexesJson.indexes));
  assert.equal(indexesJson.indexes.length, 20);
  assert.ok(Array.isArray(indexesJson.fieldOverrides));

  for (const idx of indexesJson.indexes) {
    assert.equal(idx.queryScope, 'COLLECTION');
    assert.ok(typeof idx.collectionGroup === 'string' && idx.collectionGroup.length > 0);
    assert.ok(Array.isArray(idx.fields) && idx.fields.length >= 2);
    for (const f of idx.fields) {
      assert.ok(f.order === 'ASCENDING' || f.order === 'DESCENDING' || f.arrayConfig === 'CONTAINS');
    }
  }

  const headerRule = firebaseJson.hosting.headers.find((h) => h.source === '**');
  assert.ok(headerRule, 'Expected catch-all hosting header rule');
  const keys = new Set(headerRule.headers.map((h) => h.key));
  for (const required of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Content-Security-Policy-Report-Only',
  ]) {
    assert.ok(keys.has(required), `Missing hosting security header: ${required}`);
  }
  assert.ok(
    firebaseJson.hosting.rewrites.some((r) => r.source === '**' && r.destination === '/index.html'),
    'SPA rewrite must be preserved',
  );
});

test('Phase 1: password strength scoring and registration/sign-in/reset validation', () => {
  const weak = evaluatePasswordStrength('abc');
  assert.equal(weak.meetsMinimum, false);
  assert.ok(weak.score <= 1);

  const fair = evaluatePasswordStrength('abc12345');
  assert.equal(fair.meetsMinimum, true);

  const strong = evaluatePasswordStrength('Vepari2026!Secure');
  assert.equal(strong.meetsMinimum, true);
  assert.equal(strong.score, 4);

  const badReg = validateRegistrationInput({
    fullName: 'A',
    email: 'not-an-email',
    password: 'short',
    confirmPassword: 'different',
    acceptedTerms: false,
  });
  assert.equal(badReg.ok, false);
  if (!badReg.ok) {
    assert.ok(badReg.errors.fullName);
    assert.ok(badReg.errors.email);
    assert.ok(badReg.errors.password);
    assert.ok(badReg.errors.confirmPassword);
    assert.ok(badReg.errors.acceptedTerms);
  }

  const goodReg = validateRegistrationInput({
    fullName: '  Asha Patel  ',
    email: '  ASHA@Example.IN ',
    password: 'Password123!',
    confirmPassword: 'Password123!',
    acceptedTerms: true,
  });
  assert.equal(goodReg.ok, true);
  if (goodReg.ok) {
    assert.equal(goodReg.fullName, 'Asha Patel');
    assert.equal(goodReg.email, 'asha@example.in');
  }

  assert.equal(validateSignInInput('bad', '').ok, false);
  assert.equal(validateSignInInput('asha@example.in', 'secret').ok, true);
  assert.equal(validateResetEmailInput('bad').ok, false);
  assert.equal(validateResetEmailInput('asha@example.in').ok, true);
});

test('Phase 1: resolveSafeRedirectPath blocks open redirects and /auth loops', () => {
  assert.equal(resolveSafeRedirectPath('/app/account'), '/app/account');
  assert.equal(resolveSafeRedirectPath('/admin'), '/admin');
  assert.equal(resolveSafeRedirectPath('https://evil.example/steal'), '/app');
  assert.equal(resolveSafeRedirectPath('//evil.example/steal'), '/app');
  assert.equal(resolveSafeRedirectPath('/\\evil.example'), '/app');
  assert.equal(resolveSafeRedirectPath('/auth/sign-in'), '/app');
  assert.equal(resolveSafeRedirectPath('/auth/register?foo=1'), '/app');
  assert.equal(resolveSafeRedirectPath(null, '/app'), '/app');
});

test('Phase 1: evaluateRouteAccess enforces complete state matrix', () => {
  const base = {
    authReady: true,
    hasUser: true,
    emailVerified: true,
    profileLoading: false,
    profileError: false,
    accountStatus: 'ACTIVE',
  };

  assert.equal(evaluateRouteAccess({ ...base, authReady: false }), 'loading');
  assert.equal(evaluateRouteAccess({ ...base, hasUser: false }), 'sign-in');
  assert.equal(evaluateRouteAccess({ ...base, emailVerified: false }), 'verify-email');
  assert.equal(evaluateRouteAccess({ ...base, profileLoading: true }), 'loading');
  assert.equal(evaluateRouteAccess({ ...base, profileError: true }), 'profile-error');
  assert.equal(evaluateRouteAccess({ ...base, accountStatus: 'SUSPENDED' }), 'suspended');
  assert.equal(evaluateRouteAccess(base), 'allow');
  assert.equal(evaluateRouteAccess({ ...base, requireAdmin: true, adminRole: null }), 'denied');
  assert.equal(
    evaluateRouteAccess({ ...base, requireAdmin: true, adminRole: 'SUPER_ADMIN' }),
    'allow',
  );
  assert.equal(
    evaluateRouteAccess({
      ...base,
      requireAdmin: true,
      adminRole: 'CONTENT_EDITOR',
      allowedAdminRoles: ['SUPER_ADMIN'],
    }),
    'denied',
  );
});

test('Phase 1: buildSyncedUserProfilePayload preserves preferences, updates lastLoginAt, skips suspended', () => {
  const token = { __ts: true };
  const created = buildSyncedUserProfilePayload(
    {
      uid: 'u1',
      email: 'Founder@Example.IN',
      displayName: 'Founder Name',
      photoURL: 'https://lh3.googleusercontent.com/photo.png',
      localTheme: 'dark',
      existingProfile: null,
    },
    token,
  );
  assert.equal(created.mode, 'create');
  if (created.mode === 'create') {
    assert.equal(created.data.email, 'founder@example.in');
    assert.equal(created.data.accountStatus, 'ACTIVE');
    assert.equal(created.data.preferredLanguage, 'en-IN');
    assert.equal(created.data.themePreference, 'dark');
    assert.equal(created.data.createdAt, token);
    assert.equal(created.data.lastLoginAt, token);
  }

  const updated = buildSyncedUserProfilePayload(
    {
      uid: 'u1',
      email: 'founder@example.in',
      displayName: 'Google Name',
      photoURL: 'https://lh3.googleusercontent.com/new.png',
      localTheme: 'light',
      existingProfile: {
        displayName: 'Custom Saved Name',
        photoURL: 'https://lh3.googleusercontent.com/existing.png',
        preferredLanguage: 'gu-IN',
        themePreference: 'dark',
        accountStatus: 'ACTIVE',
      },
    },
    token,
  );
  assert.equal(updated.mode, 'update');
  if (updated.mode === 'update') {
    assert.equal(updated.data.lastLoginAt, token);
    assert.equal(updated.data.updatedAt, token);
    assert.equal('displayName' in updated.data, false);
    assert.equal('preferredLanguage' in updated.data, false);
    assert.equal('themePreference' in updated.data, false);
    assert.equal('createdAt' in updated.data, false);
  }

  const suspended = buildSyncedUserProfilePayload(
    {
      uid: 'u1',
      existingProfile: { accountStatus: 'SUSPENDED' },
    },
    token,
  );
  assert.equal(suspended.mode, 'skip');
});

test('Phase 1: auth provider detection, theme normalization, and resend cooldown helpers', () => {
  assert.equal(detectAuthProvider(['google.com']), 'google.com');
  assert.equal(detectAuthProvider(['password']), 'password');
  assert.equal(detectAuthProvider([]), 'other');
  assert.equal(normalizeThemePreference('dark'), 'dark');
  assert.equal(normalizeThemePreference('light'), 'light');
  assert.equal(normalizeThemePreference('invalid'), 'system');

  const remaining = getCooldownRemainingMs(10_000, 25_500, 60_000);
  assert.equal(remaining, 44_500);
  assert.equal(formatCooldownLabel(remaining), '45s');
  assert.equal(getCooldownRemainingMs(10_000, 80_000, 60_000), 0);
});

test('Phase 1: App.tsx preserves all 69 canonical public routes plus Phase 1 auth/workspace/admin routes', () => {
  const appSource = fs.readFileSync(new URL('../apps/web/src/App.tsx', import.meta.url), 'utf8');
  const requiredRoutes = [
    // Phase 1 routes
    '/auth/sign-in',
    '/auth/register',
    '/auth/verify-email',
    '/auth/reset-password',
    '/app',
    '/app/onboarding',
    '/app/account',
    '/admin',
    // Key canonical public routes across all 9 groups (total 69 static routes)
    '/',
    '/platform',
    '/platform/business-operating-system',
    '/platform/ai-co-founder',
    '/platform/business-memory',
    '/platform/financial-intelligence',
    '/platform/credit-intelligence',
    '/platform/business-operations',
    '/platform/market-intelligence',
    '/platform/inventory',
    '/platform/accounting',
    '/platform/banking',
    '/platform/tax-and-compliance',
    '/platform/documents',
    '/platform/multilingual',
    '/business-journey',
    '/business-journey/explore',
    '/business-journey/establish',
    '/business-journey/operate',
    '/business-journey/grow',
    '/business-journey/transitions',
    '/business-growth-network',
    '/business-growth-network/connect',
    '/business-growth-network/guidance',
    '/business-growth-network/funding',
    '/business-growth-network/business-services',
    '/solutions',
    '/solutions/aspiring-entrepreneurs',
    '/solutions/informal-businesses',
    '/solutions/micro-businesses',
    '/solutions/small-businesses',
    '/solutions/medium-businesses',
    '/solutions/collectives',
    '/solutions/multi-business-organisations',
    '/resources',
    '/resources/business-guides',
    '/resources/knowledge-centre',
    '/resources/frequently-asked-questions',
    '/resources/glossary',
    '/resources/entrepreneurship',
    '/resources/finance-and-accounting',
    '/resources/banking-and-credit',
    '/resources/government-schemes',
    '/resources/compliance',
    '/resources/templates',
    '/updates',
    '/updates/announcements',
    '/updates/product-updates',
    '/updates/events',
    '/updates/media',
    '/updates/:slug',
    '/about',
    '/about/vision-and-mission',
    '/about/our-approach',
    '/about/our-story',
    '/about/our-philosophy',
    '/about/impact',
    '/about/team',
    '/privacy-policy',
    '/terms-and-conditions',
    '/cookie-policy',
    '/refund-policy',
    '/data-protection',
    '/security',
    '/accessibility',
    '/contact',
    '/contact/general',
    '/contact/partnerships',
    '/contact/media',
    '/contact/support',
    '/404',
  ];

  for (const routePath of requiredRoutes) {
    assert.ok(
      appSource.includes(`'${routePath}'`) || appSource.includes(`"${routePath}"`),
      `Missing required route in App.tsx: ${routePath}`,
    );
  }
});

test('Stage 2-12: computeFiscalYearCode, ROLE_MODULE_PERMISSIONS, and credit ageing buckets', () => {
  assert.equal(computeFiscalYearCode(new Date('2026-03-31T00:00:00Z'), 4), 'FY2025-26');
  assert.equal(computeFiscalYearCode(new Date('2026-04-01T00:00:00Z'), 4), 'FY2026-27');
  assert.equal(computeFiscalYearCode(new Date('2026-01-15T00:00:00Z'), 1), 'FY2026-27');
  assert.ok(ROLE_MODULE_PERMISSIONS[VepariRoleCode.OWNER].includes('TEAM_MANAGE'));
  assert.ok(!ROLE_MODULE_PERMISSIONS[VepariRoleCode.INVENTORY_OPS].includes('LEDGER_READ'));
  assert.ok(ROLE_MODULE_PERMISSIONS[VepariRoleCode.ACCOUNTANT_CA].includes('LEDGER_WRITE'));

  const ageing = computeAgeingBuckets(
    [
      { businessId: 'b', direction: 'RECEIVABLE', counterpartyName: 'A', principalPaise: 1000, outstandingPaise: 1000, dueDate: '2026-05-01', status: 'ACTIVE' },
      { businessId: 'b', direction: 'RECEIVABLE', counterpartyName: 'B', principalPaise: 2000, outstandingPaise: 2000, dueDate: '2026-04-10', status: 'ACTIVE' },
      { businessId: 'b', direction: 'RECEIVABLE', counterpartyName: 'C', principalPaise: 3000, outstandingPaise: 3000, dueDate: '2026-03-01', status: 'ACTIVE' },
      { businessId: 'b', direction: 'RECEIVABLE', counterpartyName: 'D', principalPaise: 4000, outstandingPaise: 0, dueDate: '2026-01-01', status: 'SETTLED' },
    ],
    'RECEIVABLE',
    '2026-04-20',
  );
  assert.equal(ageing.currentPaise, 1000);
  assert.equal(ageing.days1To30Paise, 2000);
  assert.equal(ageing.days31To60Paise, 3000);
  assert.equal(ageing.days90PlusPaise, 0);
});

test('Stage 7-11: Paperwork checklists/expiry, Capital calculators/readiness, Mentorship ICS, Network match, and Lifecycle break-even', () => {
  const allEntities = Object.values(IndianEntityType);
  assert.equal(allEntities.length, 13);
  assert.equal(ENTITY_COMPARISON_MATRIX.length, 13);
  for (const et of allEntities) {
    assert.ok(getChecklistForEntity(et).length >= 6);
    assert.ok(getIndicativeComplianceCalendar(et).length >= 5);
  }

  assert.equal(computeDocumentExpiryStatus('2026-04-01', 'VALID', '2026-04-15'), 'EXPIRED');
  assert.equal(computeDocumentExpiryStatus('2026-05-01', 'VALID', '2026-04-15'), 'EXPIRING_SOON');
  assert.equal(computeDocumentExpiryStatus('2026-12-01', 'VALID', '2026-04-15'), 'VALID');
  assert.equal(computeDocumentExpiryStatus('2026-04-01', 'ARCHIVED', '2026-04-15'), 'ARCHIVED');

  const emi = computeEmiPaise(10000000, 12, 12); // ₹1,00,000 at 12% for 12m
  assert.ok(emi.monthlyEmiPaise > 880000 && emi.monthlyEmiPaise < 895000);
  assert.ok(emi.totalInterestPaise > 0);
  const zeroRateEmi = computeEmiPaise(120000, 0, 12);
  assert.equal(zeroRateEmi.monthlyEmiPaise, 10000);
  assert.equal(zeroRateEmi.totalInterestPaise, 0);

  const wc = computeWorkingCapitalGapPaise(36500000, 45, 30, 15);
  assert.equal(wc.cycleDays, 60);
  assert.equal(wc.estimatedNeedPaise, 6000000);
  assert.equal(computeDscrRatio(200000, 100000), 2);
  assert.equal(computeDscrRatio(200000, 0), null);

  const readiness = computeCapitalReadiness({
    accounts: [
      { businessId: 'b', code: 'CASH', name: 'Cash', group: 'ASSET', openingBalancePaise: 0, currentBalancePaise: 50000, isActive: true },
      { businessId: 'b', code: 'SALES', name: 'Sales', group: 'INCOME', openingBalancePaise: 0, currentBalancePaise: 50000, isActive: true },
      { businessId: 'b', code: 'RENT', name: 'Rent', group: 'EXPENSE', openingBalancePaise: 0, currentBalancePaise: 10000, isActive: true },
      { businessId: 'b', code: 'CAPITAL', name: 'Capital', group: 'EQUITY', openingBalancePaise: 0, currentBalancePaise: 40000, isActive: true },
    ],
    entries: [
      { businessId: 'b', transactionId: 't1', accountCode: 'CASH', debitPaise: 50000, creditPaise: 0, entryDate: '2026-04-01' },
      { businessId: 'b', transactionId: 't1', accountCode: 'SALES', debitPaise: 0, creditPaise: 50000, entryDate: '2026-04-01' },
    ],
    documents: [
      { businessId: 'b', title: 'PAN', category: 'IDENTITY', checklistKey: 'pan_entity' },
      { businessId: 'b', title: 'Udyam', category: 'LICENCE', checklistKey: 'udyam_cert' },
    ],
    creditRecords: [],
    udyamStatus: UdyamKybStatus.API_KYB_VERIFIED,
  });
  assert.equal(readiness.revenuePaise, 50000);
  assert.equal(readiness.netProfitPaise, 50000);
  assert.ok(readiness.score >= 70);

  const elig = evaluateOpportunityEligibility(
    {
      id: 'o1',
      title: 'MSME Loan',
      provider: 'SIDBI',
      type: 'GOVT_SCHEME',
      status: 'PUBLISHED',
      summary: 'Test',
      minAmountPaise: 100000,
      maxAmountPaise: 500000,
      eligibleEntities: [IndianEntityType.PRIVATE_LIMITED],
      requiresUdyam: true,
      requiresPositiveProfit: true,
    },
    IndianEntityType.PRIVATE_LIMITED,
    false,
    0,
  );
  assert.equal(elig.eligible, 'CONDITIONAL');

  const ics = buildMentorshipIcs({
    id: 'bk1',
    founderUid: 'f1',
    founderName: 'Asha',
    mentorUid: 'm1',
    mentorName: 'Ramesh',
    topic: 'GST, Review; Q1',
    scheduledStartIso: '2026-05-10T10:00:00.000Z',
    durationMinutes: 45,
    status: 'CONFIRMED',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('GST\\, Review\\; Q1'));

  assert.equal(
    computeListingMatchScore(
      { id: 'l1', ownerUid: 'u1', businessName: 'X', kind: 'SUPPLIER', title: 'Boxes', sector: 'Packaging', city: 'Pune', details: 'D', tags: ['food'], status: 'ACTIVE' },
      'packaging',
      'Pune',
    ),
    100,
  );

  const be = computeBreakEven(100000, 5000, 3000);
  assert.equal(be.contributionPerUnitPaise, 2000);
  assert.equal(be.breakEvenUnits, 50);
  assert.equal(be.breakEvenRevenuePaise, 250000);
  assert.equal(computeBreakEven(100000, 2000, 3000).breakEvenUnits, null);
});

test('Stage 12: AI Co-Founder enforces anti-hallucination MISSING_DATA and strict role isolation', () => {
  const emptyBrief = buildCoFounderBriefing({
    businessName: 'Test Co',
    role: VepariRoleCode.OWNER,
    accounts: [],
    entries: [],
    invoices: [],
    creditRecords: [],
    documents: [],
    asOfIsoDate: '2026-04-20',
  });
  assert.equal(emptyBrief.missingData.length, 2);
  assert.ok(emptyBrief.missingData.every((m) => m.tier === 'MISSING_DATA'));

  const restrictedAns = answerCoFounderQuestion('What is our net profit?', {
    businessName: 'Test Co',
    role: VepariRoleCode.INVENTORY_OPS,
    accounts: [{ businessId: 'b', code: 'SALES', name: 'Sales', group: 'INCOME', openingBalancePaise: 0, currentBalancePaise: 999999, isActive: true }],
    entries: [{ businessId: 'b', transactionId: 't1', accountCode: 'SALES', debitPaise: 0, creditPaise: 999999, entryDate: '2026-04-01' }],
    invoices: [],
    creditRecords: [],
    documents: [],
  });
  assert.ok(!restrictedAns.answer.includes('9,999'));
  assert.equal(restrictedAns.tier, 'VERIFIED_RECORD');

  const ownerAns = answerCoFounderQuestion('What is our net profit?', {
    businessName: 'Test Co',
    role: VepariRoleCode.OWNER,
    accounts: [{ businessId: 'b', code: 'SALES', name: 'Sales', group: 'INCOME', openingBalancePaise: 0, currentBalancePaise: 50000, isActive: true }],
    entries: [{ businessId: 'b', transactionId: 't1', accountCode: 'SALES', debitPaise: 0, creditPaise: 50000, entryDate: '2026-04-01' }],
    invoices: [],
    creditRecords: [],
    documents: [],
  });
  assert.equal(ownerAns.tier, 'CALCULATED_INSIGHT');
  assert.ok(ownerAns.answer.includes('500.00'));
});

test('Stage 18D: GST invoice lifecycle transitions, integer-paise GST math, RBAC gating, and document ID attachment', async () => {
  const totals = computeInvoiceTotalsPaise([
    { description: 'Packaged Millet Flour', quantity: 1, unitPricePaise: 100000, gstRateBps: 1800 },
  ]);
  assert.equal(totals.subtotalPaise, 100000);
  assert.equal(totals.taxPaise, 18000);
  assert.equal(totals.totalPaise, 118000);

  assert.equal(canTransitionFinancialDocStatus('DRAFT', 'ISSUED'), true);
  assert.equal(canTransitionFinancialDocStatus('ISSUED', 'PAID'), true);
  assert.equal(canTransitionFinancialDocStatus('ISSUED', 'DRAFT'), false);
  assert.equal(canTransitionFinancialDocStatus('PAID', 'CANCELLED'), false);

  assert.ok(ROLE_MODULE_PERMISSIONS[VepariRoleCode.OWNER].includes('INVOICE_WRITE'));
  assert.ok(ROLE_MODULE_PERMISSIONS[VepariRoleCode.FINANCE_MGR].includes('INVOICE_WRITE'));
  assert.ok(ROLE_MODULE_PERMISSIONS[VepariRoleCode.SALES_STAFF].includes('INVOICE_WRITE'));
  assert.equal(ROLE_MODULE_PERMISSIONS[VepariRoleCode.SUPPORT_AGENT].includes('INVOICE_WRITE'), false);
  assert.equal(ROLE_MODULE_PERMISSIONS[VepariRoleCode.ACCOUNTANT_CA].includes('INVOICE_WRITE'), false);

  const unauthTransition = await transitionInvoiceStatus('biz-1', 'inv-1', 'ISSUED');
  assert.equal(unauthTransition.ok, false);

  const firestoreHelperSrc = fs.readFileSync(
    new URL('../apps/web/src/lib/firebase/firestore.ts', import.meta.url),
    'utf8',
  );
  assert.match(firestoreHelperSrc, /id:\s*d\.id/);
});

test('Stage 19: bounded query ceiling prevents silent truncation, expense transitions enforce auth parity, and stale-account guards exist', async () => {
  assert.equal(MAX_QUERY_LIMIT, 50);
  assert.equal(HARD_MAX_QUERY_LIMIT, 500);
  assert.equal(clampPageSize(200), 50);
  assert.equal(clampPageSize(200, 200), 200);
  assert.equal(clampPageSize(100, 100), 100);
  assert.equal(clampPageSize(60, 60), 60);
  assert.equal(clampPageSize(9999, 9999), 500);
  assert.equal(clampPageSize(0, 200), 20);
  assert.equal(clampPageSize(NaN, 10), 10);

  const unauthExpense = await transitionExpenseStatus('biz-1', 'exp-1', 'ISSUED');
  assert.equal(unauthExpense.ok, false);
  if (!unauthExpense.ok) {
    assert.match(unauthExpense.message, /Verified authentication is required/i);
  }

  const accountingServiceSrc = fs.readFileSync(
    new URL('../apps/web/src/services/accounting/accountingService.ts', import.meta.url),
    'utf8',
  );
  assert.match(accountingServiceSrc, /ledgerEntries`,\s*constraints,\s*pageSize,\s*200/);
  assert.match(accountingServiceSrc, /creditRecords`,\s*constraints,\s*pageSize,\s*100/);
  assert.match(accountingServiceSrc, /accounts`,\s*\[orderBy\('code', 'asc'\)\],\s*100,\s*100/);

  const paperworkSrc = fs.readFileSync(
    new URL('../apps/web/src/services/paperwork/paperworkService.ts', import.meta.url),
    'utf8',
  );
  assert.match(paperworkSrc, /documents`,\s*constraints,\s*pageSize,\s*60/);

  const expenseServiceSrc = fs.readFileSync(
    new URL('../apps/web/src/services/accounting/expenseService.ts', import.meta.url),
    'utf8',
  );
  assert.match(expenseServiceSrc, /EXPENSE_ISSUED/);
  assert.match(expenseServiceSrc, /EXPENSE_PAID/);
  assert.match(expenseServiceSrc, /EXPENSE_CANCELLED/);
  assert.match(expenseServiceSrc, /entityType:\s*'Expense'/);
  assert.match(expenseServiceSrc, /FiscalPeriodStatus\.OPEN/);

  const accountingPageSrc = fs.readFileSync(
    new URL('../apps/web/src/pages/app/AccountingPage.tsx', import.meta.url),
    'utf8',
  );
  assert.match(accountingPageSrc, /entriesHasMore/);
  assert.match(accountingPageSrc, /latest 200 ledger lines/i);

  const providerSrc = fs.readFileSync(
    new URL('../apps/web/src/components/FirebaseProvider.tsx', import.meta.url),
    'utf8',
  );
  assert.match(providerSrc, /userRef\.current\?\.uid !== currentUser\.uid/);
  assert.match(providerSrc, /userRef\.current\?\.uid !== current\.uid/);
});

test('Stage 19B: mentorship state machine, invite/settings audit logging, profile field clearing, and GST scope disclosure', async () => {
  // Founder permissions
  assert.equal(canTransitionBookingStatus('REQUESTED', 'CONFIRMED', false), false);
  assert.equal(canTransitionBookingStatus('REQUESTED', 'COMPLETED', false), false);
  assert.equal(canTransitionBookingStatus('REQUESTED', 'CANCELLED', false), true);
  assert.equal(canTransitionBookingStatus('CONFIRMED', 'COMPLETED', false), false);
  assert.equal(canTransitionBookingStatus('CONFIRMED', 'CANCELLED', false), true);
  assert.equal(canTransitionBookingStatus('COMPLETED', 'REQUESTED', false), false);
  assert.equal(canTransitionBookingStatus('CANCELLED', 'CONFIRMED', false), false);

  // Mentor permissions (no skipping CONFIRMED)
  assert.equal(canTransitionBookingStatus('REQUESTED', 'CONFIRMED', true), true);
  assert.equal(canTransitionBookingStatus('REQUESTED', 'COMPLETED', true), false);
  assert.equal(canTransitionBookingStatus('REQUESTED', 'CANCELLED', true), true);
  assert.equal(canTransitionBookingStatus('CONFIRMED', 'COMPLETED', true), true);
  assert.equal(canTransitionBookingStatus('CONFIRMED', 'CANCELLED', true), true);
  assert.equal(canTransitionBookingStatus('COMPLETED', 'CANCELLED', true), false);
  assert.equal(canTransitionBookingStatus('CANCELLED', 'COMPLETED', true), false);

  // Note editing permissions
  assert.equal(canEditBookingNotes('REQUESTED', false), true);
  assert.equal(canEditBookingNotes('CONFIRMED', false), true);
  assert.equal(canEditBookingNotes('COMPLETED', false), false);
  assert.equal(canEditBookingNotes('COMPLETED', true), true);
  assert.equal(canEditBookingNotes('CANCELLED', false), false);
  assert.equal(canEditBookingNotes('CANCELLED', true), false);

  // Auth checks fail safely when signed out
  await assert.rejects(() => updateMentorshipBooking('mbk-1', { status: 'CONFIRMED' }), /Verified authentication/i);
  await assert.rejects(() => revokeBusinessInvite('biz-1', 'a'.repeat(64)), /Verified authentication/i);

  // Static rule assertions for mentorshipBookings hardening
  const rulesSrc = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rulesSrc, /existing\(\)\.status != 'CANCELLED'/);
  assert.match(rulesSrc, /existing\(\)\.status == 'CONFIRMED'\s*&& incoming\(\)\.status == 'COMPLETED'\s*&& existing\(\)\.mentorUid == request\.auth\.uid/);
  assert.match(rulesSrc, /existing\(\)\.status == 'COMPLETED' && existing\(\)\.mentorUid == request\.auth\.uid/);

  // Audit logging in membershipService
  const membershipSrc = fs.readFileSync(
    new URL('../apps/web/src/services/businesses/membershipService.ts', import.meta.url),
    'utf8',
  );
  assert.match(membershipSrc, /INVITE_REVOKED/);
  assert.match(membershipSrc, /BUSINESS_SETTINGS_UPDATED/);
  assert.match(membershipSrc, /BUSINESS_ARCHIVED/);

  // deleteField clearing in businessService
  const businessSrc = fs.readFileSync(
    new URL('../apps/web/src/services/businesses/businessService.ts', import.meta.url),
    'utf8',
  );
  assert.match(businessSrc, /deleteField\(\)/);

  // GST disclosure in SalesPage
  const salesSrc = fs.readFileSync(
    new URL('../apps/web/src/pages/app/SalesPage.tsx', import.meta.url),
    'utf8',
  );
  assert.match(salesSrc, /not gapless/i);
  assert.match(salesSrc, /CGST\/SGST\/IGST splits/i);
  assert.match(salesSrc, /HSN\/SAC codes/i);
  assert.match(salesSrc, /place-of-supply/i);
});

test('Stage 20: hosting cache headers are configured and error redaction strips PAN, GSTIN, and Aadhaar', () => {
  const firebaseJson = JSON.parse(fs.readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const headerSources = new Map(firebaseJson.hosting.headers.map((h) => [h.source, h.headers]));

  const assetHeaders = headerSources.get('/assets/*.@(js|css)');
  assert.ok(assetHeaders?.some((h) => h.key === 'Cache-Control' && h.value.includes('immutable')));

  const indexHeaders = headerSources.get('/index.html');
  assert.ok(indexHeaders?.some((h) => h.key === 'Cache-Control' && h.value === 'no-cache'));

  const manifestHeaders = headerSources.get('/@(site.webmanifest|robots.txt|sitemap.xml)');
  assert.ok(manifestHeaders?.some((h) => h.key === 'Cache-Control' && h.value.includes('max-age=3600')));

  assert.equal(
    redactPotentialPii('Err GST 27ABCDE1234F1Z5 PAN ABCDE1234F UID 1234 5678 9012 mail a@b.co Bearer tok'),
    'Err GST [REDACTED_GSTIN] PAN [REDACTED_PAN] UID [REDACTED_AADHAAR] mail [REDACTED_EMAIL] Bearer [REDACTED]',
  );
});

test('Stage 21: App Check/Performance/Messaging fail safely, CSP remains report-only and covers required origins, and rules have no open allow-true', () => {
  const appCheckSrc = fs.readFileSync(
    new URL('../apps/web/src/lib/firebase/appCheck.ts', import.meta.url),
    'utf8',
  );
  assert.match(appCheckSrc, /try\s*\{[\s\S]*initializeAppCheck\(/);
  assert.match(appCheckSrc, /catch\s*\{\s*return null;/);

  const perfSrc = fs.readFileSync(
    new URL('../apps/web/src/lib/firebase/performance.ts', import.meta.url),
    'utf8',
  );
  assert.match(perfSrc, /try\s*\{[\s\S]*getPerformance\(/);
  assert.match(perfSrc, /catch\s*\{\s*return null;/);

  const msgSrc = fs.readFileSync(
    new URL('../apps/web/src/lib/firebase/messaging.ts', import.meta.url),
    'utf8',
  );
  assert.match(msgSrc, /!rawPath\.startsWith\('\/\/'\)/);
  assert.match(msgSrc, /try\s*\{[\s\S]*getMessaging\(app\)/);

  const firebaseJson = JSON.parse(fs.readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const catchAll = firebaseJson.hosting.headers.find((h) => h.source === '**');
  const cspHeader = catchAll?.headers.find((h) => h.key === 'Content-Security-Policy-Report-Only');
  const enforcingCsp = catchAll?.headers.find((h) => h.key === 'Content-Security-Policy');
  assert.ok(cspHeader, 'CSP must remain in Report-Only mode pending staging verification');
  assert.equal(enforcingCsp, undefined, 'CSP must not be prematurely promoted to enforcing mode');
  for (const origin of [
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
    'https://firestore.googleapis.com',
    'wss://firestore.googleapis.com',
    'https://identitytoolkit.googleapis.com',
    'https://firebaseappcheck.googleapis.com',
    'https://content-firebaseappcheck.googleapis.com',
    'https://gen-lang-client-0356651259.firebaseapp.com',
    'https://www.google.com',
    'https://www.gstatic.com',
  ]) {
    assert.ok(cspHeader.value.includes(origin), `CSP report-only header missing required origin: ${origin}`);
  }
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(cspHeader.value));
  assert.ok(!/script-src[^;]*'unsafe-eval'/.test(cspHeader.value));

  const rulesSrc = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.ok(!/allow\s+[^;]*:\s*if\s+true\s*;/.test(rulesSrc), 'Firestore rules must not contain open allow-if-true statements');
});

test('Stage 22B: vercel.json matches monorepo build, SPA asset-safe rewrites, report-only CSP, and firebase-blueprint.json matches firestore.rules paths', () => {
  const vercelJson = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(vercelJson.framework, 'vite');
  assert.equal(vercelJson.installCommand, 'corepack pnpm install --frozen-lockfile');
  assert.equal(vercelJson.buildCommand, 'corepack pnpm run build');
  assert.equal(vercelJson.outputDirectory, 'apps/web/dist');

  // Compliance API rewrite must precede SPA fallback rewrite so /api/compliance/* hits /api/compliance.ts
  assert.equal(vercelJson.rewrites.length, 2);
  assert.deepEqual(vercelJson.rewrites[0], {
    source: '/api/compliance/(.*)',
    destination: '/api/compliance?complianceRoute=$1',
  });
  const spaRule = vercelJson.rewrites[1];
  assert.equal(spaRule.destination, '/index.html');
  const rewriteRegex = new RegExp(`^${spaRule.source}$`);
  for (const shouldRewrite of ['/', '/auth/sign-in', '/app/accounting', '/app/compliance', '/api-docs', '/admin', '/updates/launch-note', '/404']) {
    assert.equal(rewriteRegex.test(shouldRewrite), true, `SPA rewrite must match ${shouldRewrite}`);
  }
  for (const shouldBypass of [
    '/api',
    '/api/',
    '/api/compliance/storage/status',
    '/api/compliance/summary',
    '/api/compliance/summary/',
    '/api/market/overview',
    '/api/intelligence/overview',
    '/api/monitoring/overview',
    '/api/network/summary',
    '/api/mentorship/summary',
    '/assets/index-123.js',
    '/assets/missing.js',
    '/assets/aistudio/Brand_15eb83ea.png',
    '/robots.txt',
    '/sitemap.xml',
    '/site.webmanifest',
    '/llms.txt',
    '/favicon.ico',
  ]) {
    assert.equal(rewriteRegex.test(shouldBypass), false, `SPA rewrite must bypass ${shouldBypass}`);
  }

  // Security headers and report-only CSP parity with firebase.json
  const firebaseJson = JSON.parse(fs.readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const fbCatchAll = firebaseJson.hosting.headers.find((h) => h.source === '**');
  const vcCatchAll = vercelJson.headers.find((h) => h.source === '/(.*)');
  assert.ok(vcCatchAll, 'vercel.json must define /(.*) security headers');
  const fbMap = new Map(fbCatchAll.headers.map((h) => [h.key, h.value]));
  const vcMap = new Map(vcCatchAll.headers.map((h) => [h.key, h.value]));
  for (const key of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Content-Security-Policy-Report-Only',
  ]) {
    assert.equal(vcMap.get(key), fbMap.get(key), `Header ${key} must match firebase.json verbatim`);
  }
  assert.equal(vcMap.has('Content-Security-Policy'), false, 'CSP must remain Report-Only');
  const cspVal = vcMap.get('Content-Security-Policy-Report-Only') ?? '';
  assert.match(cspVal, /img-src[^;]*blob:/, 'CSP img-src must allow blob: for authenticated image previews');
  assert.match(cspVal, /frame-src[^;]*blob:/, 'CSP frame-src must allow blob: for authenticated PDF previews');
  assert.match(cspVal, /connect-src[^;]*https:\/\/s3\.eu-central-003\.backblazeb2\.com/, 'CSP connect-src must allow Backblaze B2 S3 direct transfers');

  // Verify cache headers exist for immutable assets, index.html, root, and public metadata
  const vcHeaderSources = new Map(vercelJson.headers.map((h) => [h.source, h.headers]));
  assert.ok(vcHeaderSources.get('/assets/(.*)\\.(js|css)')?.some((h) => h.key === 'Cache-Control' && h.value.includes('immutable')));
  assert.ok(vcHeaderSources.get('/index.html')?.some((h) => h.key === 'Cache-Control' && h.value === 'no-cache'));
  assert.ok(vcHeaderSources.get('/')?.some((h) => h.key === 'Cache-Control' && h.value === 'no-cache'));
  assert.ok(vcHeaderSources.get('/(site\\.webmanifest|robots\\.txt|sitemap\\.xml|llms\\.txt)')?.some((h) => h.key === 'Cache-Control' && h.value.includes('max-age=3600')));

  // Verify firebase-blueprint.json documents all 82 concrete rule collection paths and valid $refs
  const blueprint = JSON.parse(fs.readFileSync(new URL('../firebase-blueprint.json', import.meta.url), 'utf8'));
  const bpPaths = new Set(Object.keys(blueprint.firestore));
  assert.equal(bpPaths.size, 82, 'Expected 82 synchronized Firestore collection paths in firebase-blueprint.json');
  for (const [colPath, def] of Object.entries(blueprint.firestore)) {
    const refName = def.schema.$ref.replace('#/entities/', '');
    assert.ok(blueprint.entities[refName], `Missing entity ${refName} referenced by ${colPath}`);
  }
  const rulesSrc = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const requiredPath of [
    '/test/{docId}',
    '/users/{userId}/memberships/{businessId}',
    '/businessInvites/{tokenHash}',
    '/businesses/{businessId}/fundingApplications/{appId}',
    '/businesses/{businessId}/lifecyclePlans/{docId}',
    '/publicFundingOpportunities/{oppId}',
    '/publicDirectoryProfiles/{profileId}',
    '/networkListings/{listingId}',
    '/networkEnquiries/{enquiryId}',
    '/networkConnections/{connectionId}',
    '/publicMentors/{mentorId}',
    '/mentorshipBookings/{bookingId}',
    '/networkIndividualProfiles/{userId}',
    '/networkBusinessProfiles/{businessId}',
    '/networkConnectionRequests/{requestId}',
    '/networkBlocks/{blockId}',
    '/networkRelationshipNotes/{noteId}',
    '/networkConversations/{conversationId}',
    '/networkConversations/{conversationId}/messages/{messageId}',
    '/networkTradeListings/{listingId}',
    '/networkCollaborations/{opportunityId}',
    '/networkReports/{reportId}',
    '/networkVerificationRecords/{recordId}',
    '/networkAuditLogs/{auditId}',
    '/mentorshipMentorProfiles/{mentorId}',
    '/mentorshipMenteeProfiles/{menteeId}',
    '/mentorshipVerificationRecords/{recordId}',
    '/mentorshipRequests/{requestId}',
    '/mentorshipRelationships/{relationshipId}',
    '/mentorshipSessions/{sessionId}',
    '/mentorshipActionPlans/{planId}',
    '/mentorshipActionPlans/{planId}/items/{itemId}',
    '/mentorshipProgrammes/{programmeId}',
    '/mentorshipProgrammeApplications/{applicationId}',
    '/mentorshipFeedback/{feedbackId}',
    '/mentorshipReports/{reportId}',
    '/mentorshipPrivateNotes/{noteId}',
    '/mentorshipSharedDocuments/{docId}',
    '/mentorshipAuditLogs/{auditId}',
    '/complianceProfiles/{profileId}',
    '/complianceRequirements/{requirementId}',
    '/compliancePortals/{portalId}',
    '/complianceAssessments/{assessmentId}',
    '/complianceChecklists/{checklistId}',
    '/complianceChecklists/{checklistId}/items/{itemId}',
    '/complianceDocuments/{docId}',
    '/complianceDocuments/{docId}/versions/{versionId}',
    '/complianceDocuments/{docId}/accessLogs/{accessId}',
    '/complianceRenewals/{renewalId}',
    '/complianceFilings/{filingId}',
    '/complianceDeadlines/{deadlineId}',
    '/complianceRegulatoryChanges/{changeId}',
    '/complianceAuditLogs/{auditId}',
  ]) {
    assert.ok(bpPaths.has(requiredPath), `firebase-blueprint.json missing ${requiredPath}`);
  }
  assert.equal(blueprint.entities.BusinessDocumentRef.properties.category.enum.includes('LICENCE'), true);
  assert.equal(blueprint.entities.BusinessDocumentRef.properties.category.enum.includes('IDENTITY'), true);
  assert.ok(rulesSrc.includes('match /mentorshipBookings/{bookingId}'));
});

test('Stage 22D: firebase.json and docs enforce named Firestore database targeting with no (default) fallback or --force deploy', () => {
  const EXPECTED_PROJECT_ID = 'gen-lang-client-0356651259';
  const EXPECTED_DB_ID = 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0';

  const appletConfig = JSON.parse(fs.readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8'));
  assert.equal(appletConfig.projectId, EXPECTED_PROJECT_ID);
  assert.equal(appletConfig.firestoreDatabaseId, EXPECTED_DB_ID);

  const firebaseJson = JSON.parse(fs.readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  assert.ok(firebaseJson.firestore && !Array.isArray(firebaseJson.firestore), 'Expected single-object firestore config');
  assert.equal(firebaseJson.firestore.database, EXPECTED_DB_ID, 'firebase.json must explicitly target named Firestore database');
  assert.notEqual(firebaseJson.firestore.database, '(default)', 'firebase.json must never target (default)');
  assert.equal(firebaseJson.firestore.rules, 'firestore.rules');
  assert.equal(firebaseJson.firestore.indexes, 'firestore.indexes.json');
  assert.equal(
    'location' in firebaseJson.firestore,
    false,
    'location must be omitted for already-provisioned named DB (used only on DB creation)',
  );

  // Verify referenced files exist and index count remains 20
  assert.ok(fs.existsSync(new URL(`../${firebaseJson.firestore.rules}`, import.meta.url)));
  const indexesJson = JSON.parse(
    fs.readFileSync(new URL(`../${firebaseJson.firestore.indexes}`, import.meta.url), 'utf8'),
  );
  assert.equal(indexesJson.indexes.length, 20);
  assert.equal(indexesJson.fieldOverrides.length, 0);

  // Inspect package.json, workflows, and Firebase operational docs for unsafe deploy commands
  const filesToAudit = [
    '../package.json',
    '../docs/FIREBASE_ARCHITECTURE.md',
    '../docs/FIREBASE_SETUP_GUIDE.md',
    '../docs/FIREBASE_SECURITY_RULES.md',
    '../docs/PRODUCTION_LAUNCH_RUNBOOK.md',
    '../.github/workflows/ci-web.yml',
    '../.github/workflows/ci-security.yml',
    '../.github/workflows/ci-firebase.yml',
  ];

  const deployCmdRegex = /firebase\s+deploy[^\n`"'\\]*/g;
  for (const rel of filesToAudit) {
    const content = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    const matches = content.match(deployCmdRegex) ?? [];
    for (const cmd of matches) {
      assert.equal(
        /\s--force(?:\s|$)/.test(cmd),
        false,
        `${rel} must not use destructive --force in deploy command: ${cmd}`,
      );
      if (cmd.includes('firestore')) {
        const onlyMatch = cmd.match(/--only\s+(\S+)/);
        assert.ok(onlyMatch, `${rel} firestore deploy command must include --only: ${cmd}`);
        for (const target of onlyMatch[1].split(',')) {
          if (target.includes('firestore')) {
            assert.match(
              target,
              new RegExp(`^firestore:${EXPECTED_DB_ID}:(rules|indexes)$`),
              `${rel} firestore target must explicitly specify ${EXPECTED_DB_ID} — got: ${target}`,
            );
          }
        }
        assert.equal(
          cmd.includes('(default)'),
          false,
          `${rel} must not target (default) database: ${cmd}`,
        );
        assert.ok(
          cmd.includes(`--project ${EXPECTED_PROJECT_ID}`),
          `${rel} firestore deploy command must explicitly pass --project ${EXPECTED_PROJECT_ID} — got: ${cmd}`,
        );
      }
    }
  }

  // Ensure stale 12-index references are removed from updated docs
  for (const docRel of [
    '../docs/FIREBASE_ARCHITECTURE.md',
    '../docs/FIREBASE_SETUP_GUIDE.md',
    '../docs/PRODUCTION_LAUNCH_RUNBOOK.md',
  ]) {
    const docText = fs.readFileSync(new URL(docRel, import.meta.url), 'utf8');
    assert.equal(
      /12\s+(?:`COLLECTION`-scoped\s+)?composite\s+indexes/i.test(docText),
      false,
      `${docRel} must not contain stale 12 composite indexes reference`,
    );
  }
});
