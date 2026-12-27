import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VepariRoleCode } from '../packages/auth-contracts/dist/index.js';
import { IndianEntityType, UdyamKybStatus } from '../packages/statutory-rules/dist/index.js';
import {
  computeCapitalReadiness,
  computeDscrRatio,
  computeEmiPaise,
  computeWorkingCapitalGapPaise,
  evaluateOpportunityEligibility,
} from '../apps/web/src/services/pillars/capitalService.ts';
import {
  answerCoFounderQuestion,
  buildCoFounderBriefing,
} from '../apps/web/src/services/cofounder/aiCofounderEngine.ts';
import {
  computeDocumentExpiryStatus,
  getChecklistForEntity,
  getIndicativeComplianceCalendar,
} from '../apps/web/src/services/paperwork/paperworkService.ts';
import { computeListingMatchScore } from '../apps/web/src/services/pillars/networkService.ts';
import { buildMentorshipIcs } from '../apps/web/src/services/pillars/mentorshipService.ts';
import { computeBreakEven } from '../apps/web/src/services/lifecycle/lifecycleService.ts';

const SAMPLE_ACCOUNTS = [
  { businessId: 'biz1', code: 'CASH', name: 'Cash on Hand', group: 'ASSET', openingBalancePaise: 10000000, currentBalancePaise: 15000000, isActive: true },
  { businessId: 'biz1', code: 'BANK', name: 'Current Bank', group: 'ASSET', openingBalancePaise: 20000000, currentBalancePaise: 25000000, isActive: true },
  { businessId: 'biz1', code: 'CAPITAL', name: 'Owner Capital', group: 'EQUITY', openingBalancePaise: 30000000, currentBalancePaise: 30000000, isActive: true },
  { businessId: 'biz1', code: 'SALES', name: 'Product Sales', group: 'INCOME', openingBalancePaise: 0, currentBalancePaise: 15000000, isActive: true },
  { businessId: 'biz1', code: 'RENT', name: 'Workshop Rent', group: 'EXPENSE', openingBalancePaise: 0, currentBalancePaise: 5000000, isActive: true },
];

const SAMPLE_ENTRIES = [
  { businessId: 'biz1', transactionId: 'tx1', accountCode: 'CASH', debitPaise: 15000000, creditPaise: 0, entryDate: '2026-10-01' },
  { businessId: 'biz1', transactionId: 'tx1', accountCode: 'SALES', debitPaise: 0, creditPaise: 15000000, entryDate: '2026-10-01' },
  { businessId: 'biz1', transactionId: 'tx2', accountCode: 'RENT', debitPaise: 5000000, creditPaise: 0, entryDate: '2026-10-05' },
  { businessId: 'biz1', transactionId: 'tx2', accountCode: 'CASH', debitPaise: 0, creditPaise: 5000000, entryDate: '2026-10-05' },
];

const SAMPLE_DOCS = [
  { id: 'd1', businessId: 'biz1', title: 'Entity PAN', category: 'IDENTITY', checklistKey: 'pan_entity', status: 'VALID' },
  { id: 'd2', businessId: 'biz1', title: 'Bank Cheque', category: 'IDENTITY', checklistKey: 'bank_proof', status: 'VALID' },
  { id: 'd3', businessId: 'biz1', title: 'Trade Licence', category: 'LICENCE', expiryDate: '2026-11-15', status: 'VALID' },
  { id: 'd4', businessId: 'biz1', title: 'Udyam Certificate', category: 'LICENCE', checklistKey: 'udyam_cert', expiryDate: '2026-12-20', status: 'VALID' },
];

const SAMPLE_CREDIT = [
  { id: 'c1', businessId: 'biz1', direction: 'RECEIVABLE', counterpartyName: 'Deccan Mart', principalPaise: 5000000, outstandingPaise: 5000000, dueDate: '2026-11-01', status: 'OPEN' },
];

test('Stage14 integration: ledger → Capital Readiness → AI Co-Founder briefing & RBAC isolation', () => {
  const readiness = computeCapitalReadiness({
    accounts: SAMPLE_ACCOUNTS,
    entries: SAMPLE_ENTRIES,
    documents: SAMPLE_DOCS,
    creditRecords: SAMPLE_CREDIT,
    udyamStatus: UdyamKybStatus.API_KYB_VERIFIED,
    entityType: IndianEntityType.PRIVATE_LIMITED,
  });

  assert.equal(readiness.revenuePaise, 15000000);
  assert.equal(readiness.netProfitPaise, 10000000);
  assert.equal(readiness.netWorthPaise, 40000000);
  assert.ok(readiness.score >= 60 && readiness.score <= 100);

  const ownerBrief = buildCoFounderBriefing({
    businessName: 'Sahyadri Foods Pvt Ltd',
    role: VepariRoleCode.OWNER,
    accounts: SAMPLE_ACCOUNTS,
    entries: SAMPLE_ENTRIES,
    invoices: [{ businessId: 'biz1', docNo: 'INV/1', counterpartyName: 'Deccan', amountPaise: 5000000, status: 'DRAFT', issueDate: '2026-12-01' }],
    creditRecords: SAMPLE_CREDIT,
    documents: SAMPLE_DOCS,
    asOfIsoDate: '2026-12-01',
  });
  assert.equal(ownerBrief.canViewFinancials, true);
  assert.ok(ownerBrief.alerts.some((a) => a.id === 'alert_exp_docs'));
  assert.ok(ownerBrief.alerts.some((a) => a.id === 'alert_soon_docs'));
  assert.ok(ownerBrief.alerts.some((a) => a.id === 'alert_overdue_ar'));

  const ownerProfitAnswer = answerCoFounderQuestion('What is my profit?', {
    businessName: 'Sahyadri Foods Pvt Ltd',
    role: VepariRoleCode.OWNER,
    accounts: SAMPLE_ACCOUNTS,
    entries: SAMPLE_ENTRIES,
    invoices: [],
    creditRecords: SAMPLE_CREDIT,
    documents: SAMPLE_DOCS,
    asOfIsoDate: '2026-12-01',
  });
  assert.equal(ownerProfitAnswer.tier, 'CALCULATED_INSIGHT');
  assert.match(ownerProfitAnswer.answer, /1,00,000\.00/);

  // INVENTORY_OPS must NOT see financial figures
  const opsBrief = buildCoFounderBriefing({
    businessName: 'Sahyadri Foods Pvt Ltd',
    role: VepariRoleCode.INVENTORY_OPS,
    accounts: SAMPLE_ACCOUNTS,
    entries: SAMPLE_ENTRIES,
    invoices: [],
    creditRecords: SAMPLE_CREDIT,
    documents: SAMPLE_DOCS,
    asOfIsoDate: '2026-12-01',
  });
  assert.equal(opsBrief.canViewFinancials, false);
  assert.ok(!opsBrief.metrics.some((m) => m.label.includes('Profit')));

  const opsProfitAnswer = answerCoFounderQuestion('Show profit and revenue', {
    businessName: 'Sahyadri Foods Pvt Ltd',
    role: VepariRoleCode.INVENTORY_OPS,
    accounts: SAMPLE_ACCOUNTS,
    entries: SAMPLE_ENTRIES,
    invoices: [],
    creditRecords: SAMPLE_CREDIT,
    documents: SAMPLE_DOCS,
    asOfIsoDate: '2026-12-01',
  });
  assert.match(opsProfitAnswer.answer, /does not have permission/i);
});

test('Stage14 integration: Capital calculators & eligibility matching', () => {
  const emi = computeEmiPaise(10000000, 12, 12); // ₹1,00,000 at 12% for 12m
  assert.ok(emi.monthlyEmiPaise > 880000 && emi.monthlyEmiPaise < 890000);
  assert.ok(emi.totalInterestPaise > 0);
  assert.equal(computeEmiPaise(1200000, 0, 12).monthlyEmiPaise, 100000);

  const wc = computeWorkingCapitalGapPaise(36500000, 45, 30, 15);
  assert.equal(wc.cycleDays, 60);
  assert.equal(wc.estimatedNeedPaise, 6000000);

  assert.equal(computeDscrRatio(15000000, 10000000), 1.5);
  assert.equal(computeDscrRatio(15000000, 0), null);

  const opp = {
    id: 'opp1',
    title: 'MSME Working Capital',
    provider: 'SIDBI',
    type: 'GOVT_SCHEME',
    status: 'PUBLISHED',
    summary: 'Working capital support',
    minAmountPaise: 1000000,
    maxAmountPaise: 50000000,
    eligibleEntities: [IndianEntityType.PRIVATE_LIMITED, IndianEntityType.LLP],
    requiresUdyam: true,
    requiresPositiveProfit: true,
  };
  assert.equal(evaluateOpportunityEligibility(opp, IndianEntityType.PRIVATE_LIMITED, true, 50000).eligible, 'LIKELY');
  assert.equal(evaluateOpportunityEligibility(opp, IndianEntityType.PRIVATE_LIMITED, false, 50000).eligible, 'CONDITIONAL');
  assert.equal(evaluateOpportunityEligibility(opp, IndianEntityType.INFORMAL_VENTURE, true, 50000).eligible, 'NOT_MATCHED');
});

test('Stage14 integration: Paperwork checklists, expiry detection & compliance calendars across all 13 entities', () => {
  for (const entity of Object.values(IndianEntityType)) {
    const checklist = getChecklistForEntity(entity);
    assert.ok(checklist.length >= 6, `Checklist missing core items for ${entity}`);
    const cal = getIndicativeComplianceCalendar(entity);
    assert.ok(cal.length >= 6, `Calendar missing baseline filings for ${entity}`);
  }
  assert.equal(computeDocumentExpiryStatus('2026-11-30', 'VALID', '2026-12-01'), 'EXPIRED');
  assert.equal(computeDocumentExpiryStatus('2026-12-15', 'VALID', '2026-12-01'), 'EXPIRING_SOON');
  assert.equal(computeDocumentExpiryStatus('2027-06-01', 'VALID', '2026-12-01'), 'VALID');
  assert.equal(computeDocumentExpiryStatus('2020-01-01', 'ARCHIVED', '2026-12-01'), 'ARCHIVED');
});

test('Stage14 integration: Network match scoring, Mentorship .ics export & Lifecycle break-even', () => {
  const score = computeListingMatchScore(
    {
      id: 'l1',
      ownerUid: 'u1',
      businessName: 'Western Pack',
      kind: 'SUPPLIER',
      title: 'Food-grade corrugated boxes',
      sector: 'Packaging & Textiles',
      city: 'Pune',
      details: 'Bulk MOQ 500',
      tags: ['spices', 'retail'],
      status: 'ACTIVE',
    },
    'Spices',
    'Pune',
  );
  assert.equal(score, 100);

  const ics = buildMentorshipIcs({
    id: 'mbk_test1',
    founderUid: 'f1',
    founderName: 'Asha, Kulkarni',
    mentorUid: 'm1',
    mentorName: 'Dr. Rao; CA',
    topic: 'GST, Cashflow & Credit',
    scheduledStartIso: '2026-12-30T10:30:00.000Z',
    durationMinutes: 45,
    status: 'CONFIRMED',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('DTSTART:20261230T103000Z'));
  assert.ok(ics.includes('DTEND:20261230T111500Z'));
  assert.ok(ics.includes('SUMMARY:Vepari AI Mentorship: GST\\, Cashflow & Credit'));

  const be = computeBreakEven(5000000, 25000, 15000);
  assert.equal(be.contributionPerUnitPaise, 10000);
  assert.equal(be.breakEvenUnits, 500);
  assert.equal(be.breakEvenRevenuePaise, 12500000);
  assert.equal(computeBreakEven(5000000, 10000, 12000).breakEvenUnits, null);
});

test('Stage14 static security guard verification on firestore.rules', () => {
  const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /match \/memberships\/\{businessId\}[\s\S]*?\(isOwner\(userId\) \|\| hasBusinessRole\(businessId, \['OWNER'\]\)\)/);
  assert.match(rules, /existing\(\)\.expiresAt > request\.time/);
  assert.match(rules, /match \/documents\/\{documentId\}[\s\S]*?allow list:[\s\S]*?in existing\(\)\.sharedWithRoles/);
  assert.match(rules, /hasBusinessRole\(businessId, \['OWNER'\]\)[\s\S]*?affectedKeys\(\)\.hasOnly\(\['role', 'status', 'updatedAt'\]\)/);
  assert.match(rules, /function isValidFundingApplication/);
  assert.match(rules, /function isValidFundingOpportunity/);
  assert.match(rules, /function isValidDirectoryProfile/);
  assert.match(rules, /function isValidNetworkListing/);
  assert.match(rules, /function isValidNetworkEnquiry/);
  assert.match(rules, /function isValidPublicMentor/);
  assert.match(rules, /function isValidMentorshipBooking/);
  assert.match(rules, /docId in \['explore', 'establish', 'grow'\]/);
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/networkEnquiries\/\$\(incoming\(\)\.enquiryId\)\)\.data\.status == 'ACCEPTED'/);
  assert.match(rules, /existing\(\)\.status != 'CANCELLED'/);
  assert.match(rules, /existing\(\)\.status == 'CONFIRMED'\s*&& incoming\(\)\.status == 'COMPLETED'\s*&& existing\(\)\.mentorUid == request\.auth\.uid/);
  assert.match(rules, /existing\(\)\.status == 'COMPLETED' && existing\(\)\.mentorUid == request\.auth\.uid/);
});
