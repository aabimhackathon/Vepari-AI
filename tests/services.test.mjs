import assert from 'node:assert/strict';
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
import { createLedgerAccount, reversePostedVoucher } from '../apps/web/src/services/accounting/accountingService.ts';
import { submitPublicEnquiry } from '../apps/web/src/services/enquiries/enquiryService.ts';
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
import { assertOnlineForWrite } from '../apps/web/src/lib/firebase/firestore.ts';
import { isFirebaseUnavailableError } from '../apps/web/src/lib/firebase/firebaseErrors.ts';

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

