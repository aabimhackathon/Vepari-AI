import { IndianEntityType, UdyamKybStatus } from '@vepari/statutory-rules';
import { deleteDoc, doc, limit, orderBy, query, collection, getDocs, where } from 'firebase/firestore';
import {
  getFirebaseFirestore,
  listCollectionBounded,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import type { BusinessDocumentMetadata } from '../businesses/businessService.ts';
import type {
  CreditRecordItem,
  LedgerAccountRecord,
  LedgerEntryRecord,
} from '../accounting/accountingService.ts';
import { computeBalanceSheet, computeProfitAndLoss } from '../accounting/accountingService.ts';

export type FundingType = 'GOVT_SCHEME' | 'BANK_LOAN' | 'NBFC_CREDIT' | 'GRANT' | 'EQUITY';
export type OpportunityStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ApplicationStage = 'DRAFT' | 'READY_TO_SUBMIT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';

export interface FundingOpportunityRecord {
  readonly id: string;
  readonly title: string;
  readonly provider: string;
  readonly type: FundingType;
  readonly status: OpportunityStatus;
  readonly summary: string;
  readonly minAmountPaise: number;
  readonly maxAmountPaise: number;
  readonly eligibleEntities: readonly IndianEntityType[];
  readonly requiresUdyam: boolean;
  readonly requiresPositiveProfit: boolean;
  readonly officialUrl?: string;
  readonly indicativeRateText?: string;
  readonly updatedAt?: unknown;
}

export interface FundingApplicationRecord {
  readonly id: string;
  readonly businessId: string;
  readonly opportunityId?: string;
  readonly title: string;
  readonly provider: string;
  readonly type: FundingType;
  readonly requestedAmountPaise: number;
  readonly stage: ApplicationStage;
  readonly notes?: string;
  readonly updatedAt?: unknown;
}

export interface CapitalReadinessBreakdown {
  readonly score: number;
  readonly maxScore: number;
  readonly band: 'EARLY_STAGE' | 'DEVELOPING' | 'STRONG_FOUNDATION';
  readonly items: readonly {
    readonly key: string;
    readonly label: string;
    readonly points: number;
    readonly maxPoints: number;
    readonly status: 'MET' | 'PARTIAL' | 'MISSING';
    readonly evidence: string;
  }[];
  readonly revenuePaise: number;
  readonly netProfitPaise: number;
  readonly netWorthPaise: number;
  readonly overdueCreditCount: number;
}

export interface EmiScheduleResult {
  readonly monthlyEmiPaise: number;
  readonly totalInterestPaise: number;
  readonly totalRepaymentPaise: number;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function computeEmiPaise(
  principalPaise: number,
  annualRatePercent: number,
  tenureMonths: number,
): EmiScheduleResult {
  if (principalPaise <= 0 || tenureMonths <= 0) {
    return { monthlyEmiPaise: 0, totalInterestPaise: 0, totalRepaymentPaise: 0 };
  }
  const r = annualRatePercent / 12 / 100;
  if (r <= 0) {
    const monthly = Math.round(principalPaise / tenureMonths);
    return {
      monthlyEmiPaise: monthly,
      totalInterestPaise: 0,
      totalRepaymentPaise: principalPaise,
    };
  }
  const factor = Math.pow(1 + r, tenureMonths);
  const emi = Math.round((principalPaise * r * factor) / (factor - 1));
  const totalRepayment = emi * tenureMonths;
  return {
    monthlyEmiPaise: emi,
    totalInterestPaise: Math.max(0, totalRepayment - principalPaise),
    totalRepaymentPaise: totalRepayment,
  };
}

export function computeWorkingCapitalGapPaise(
  annualRevenuePaise: number,
  receivableDays: number,
  inventoryDays: number,
  payableDays: number,
): { readonly cycleDays: number; readonly estimatedNeedPaise: number } {
  const cycleDays = Math.max(0, Math.round(receivableDays + inventoryDays - payableDays));
  const dailyRevenue = annualRevenuePaise / 365;
  return {
    cycleDays,
    estimatedNeedPaise: Math.max(0, Math.round(dailyRevenue * cycleDays)),
  };
}

export function computeDscrRatio(
  annualNetOperatingCashPaise: number,
  annualDebtServicePaise: number,
): number | null {
  if (annualDebtServicePaise <= 0) return null;
  return Number((annualNetOperatingCashPaise / annualDebtServicePaise).toFixed(2));
}

export function computeCapitalReadiness(params: {
  readonly accounts: readonly LedgerAccountRecord[];
  readonly entries?: readonly LedgerEntryRecord[];
  readonly documents: readonly BusinessDocumentMetadata[];
  readonly creditRecords: readonly CreditRecordItem[];
  readonly udyamStatus?: UdyamKybStatus;
  readonly entityType?: IndianEntityType;
}): CapitalReadinessBreakdown {
  const pnl = computeProfitAndLoss(params.accounts, params.entries ?? []);
  const bs = computeBalanceSheet(params.accounts, pnl.netProfitPaise);
  const today = new Date().toISOString().slice(0, 10);
  const overdueCreditCount = params.creditRecords.filter(
    (c) => c.status !== 'SETTLED' && c.outstandingPaise > 0 && c.dueDate < today,
  ).length;
  const activeDocs = params.documents.filter((d) => d.status !== 'ARCHIVED');
  const hasDocKey = (k: string) => activeDocs.some((d) => d.checklistKey === k);

  const items: CapitalReadinessBreakdown['items'][number][] = [];

  // 1. Accounting records (25 pts)
  const hasBooks = params.accounts.length >= 4;
  items.push({
    key: 'books',
    label: 'Chart of Accounts & Active Books',
    points: hasBooks ? 25 : params.accounts.length > 0 ? 10 : 0,
    maxPoints: 25,
    status: hasBooks ? 'MET' : params.accounts.length > 0 ? 'PARTIAL' : 'MISSING',
    evidence: `${params.accounts.length} ledger accounts configured`,
  });

  // 2. Profitability signal (20 pts)
  const profitPts =
    pnl.totalIncomePaise <= 0 ? 0 : pnl.netProfitPaise > 0 ? 20 : 8;
  items.push({
    key: 'profitability',
    label: 'Revenue & Operating Margin',
    points: profitPts,
    maxPoints: 20,
    status: profitPts === 20 ? 'MET' : profitPts > 0 ? 'PARTIAL' : 'MISSING',
    evidence: pnl.totalIncomePaise > 0
      ? `Net profit from recorded income & expenses`
      : 'No income posted to ledger yet',
  });

  // 3. Statutory Vault docs (25 pts)
  const docCount = activeDocs.length;
  const coreDocsMet = (hasDocKey('pan_entity') ? 1 : 0) + (hasDocKey('bank_proof') ? 1 : 0) + (hasDocKey('address_proof') ? 1 : 0);
  const docPts = Math.min(25, coreDocsMet * 6 + Math.min(7, docCount));
  items.push({
    key: 'paperwork',
    label: 'KYC & Paperwork Vault Completeness',
    points: docPts,
    maxPoints: 25,
    status: docPts >= 20 ? 'MET' : docPts > 0 ? 'PARTIAL' : 'MISSING',
    evidence: `${docCount} document metadata record(s) in vault (${coreDocsMet}/3 core KYC keys linked)`,
  });

  // 4. Udyam / MSME status (15 pts)
  const udyamPts =
    params.udyamStatus === UdyamKybStatus.API_KYB_VERIFIED ||
    params.udyamStatus === UdyamKybStatus.CERT_UPLOADED_REVIEWED
      ? 15
      : params.udyamStatus === UdyamKybStatus.SELF_DECLARED && hasDocKey('udyam_cert')
        ? 12
        : hasDocKey('udyam_cert')
          ? 10
          : 0;
  items.push({
    key: 'udyam',
    label: 'Udyam MSME Registration',
    points: udyamPts,
    maxPoints: 15,
    status: udyamPts >= 12 ? 'MET' : udyamPts > 0 ? 'PARTIAL' : 'MISSING',
    evidence: params.udyamStatus ? `Status: ${params.udyamStatus.replace(/_/g, ' ')}` : 'Not recorded',
  });

  // 5. Repayment & Credit Discipline (15 pts)
  const creditPts =
    params.creditRecords.length === 0
      ? 5
      : overdueCreditCount === 0
        ? 15
        : Math.max(0, 15 - overdueCreditCount * 5);
  items.push({
    key: 'credit',
    label: 'Credit & Overdue Discipline',
    points: creditPts,
    maxPoints: 15,
    status: creditPts >= 15 ? 'MET' : creditPts >= 5 ? 'PARTIAL' : 'MISSING',
    evidence:
      params.creditRecords.length === 0
        ? 'No credit records tracked yet'
        : `${overdueCreditCount} overdue record(s) out of ${params.creditRecords.length}`,
  });

  const score = items.reduce((s, i) => s + i.points, 0);
  const maxScore = 100;
  const band: CapitalReadinessBreakdown['band'] =
    score >= 75 ? 'STRONG_FOUNDATION' : score >= 45 ? 'DEVELOPING' : 'EARLY_STAGE';

  return {
    score,
    maxScore,
    band,
    items,
    revenuePaise: pnl.totalIncomePaise,
    netProfitPaise: pnl.netProfitPaise,
    netWorthPaise: bs.totalEquityWithRetainedPaise,
    overdueCreditCount,
  };
}

export function evaluateOpportunityEligibility(
  opp: FundingOpportunityRecord,
  entityType: IndianEntityType,
  hasUdyam: boolean,
  netProfitPaise: number,
): { readonly eligible: 'LIKELY' | 'CONDITIONAL' | 'NOT_MATCHED'; readonly reasons: readonly string[] } {
  const reasons: string[] = [];
  let blocked = false;
  let caution = false;

  if (opp.eligibleEntities.length > 0 && !opp.eligibleEntities.includes(entityType)) {
    blocked = true;
    reasons.push(`Entity type ${entityType.replace(/_/g, ' ')} is outside the listed eligible entities.`);
  } else {
    reasons.push(`Entity type ${entityType.replace(/_/g, ' ')} matches criteria.`);
  }

  if (opp.requiresUdyam && !hasUdyam) {
    caution = true;
    reasons.push('Requires Udyam MSME registration certificate in Vault.');
  }
  if (opp.requiresPositiveProfit && netProfitPaise <= 0) {
    caution = true;
    reasons.push('Prefers positive operating profit in recorded ledger.');
  }

  return {
    eligible: blocked ? 'NOT_MATCHED' : caution ? 'CONDITIONAL' : 'LIKELY',
    reasons,
  };
}

export async function listPublishedFundingOpportunities(
  maxItems = 30,
): Promise<FundingOpportunityRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, 'publicFundingOpportunities'),
      where('status', '==', 'PUBLISHED'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(Math.max(1, maxItems), 50)),
    ),
  );
  return snap.docs.map((d) => ({ ...(d.data() as FundingOpportunityRecord), id: d.id }));
}

export async function listAllFundingOpportunitiesAdmin(): Promise<FundingOpportunityRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, 'publicFundingOpportunities'), limit(50)));
  return snap.docs.map((d) => ({ ...(d.data() as FundingOpportunityRecord), id: d.id }));
}

export async function saveFundingOpportunityAdmin(
  opp: Omit<FundingOpportunityRecord, 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(opp.id)) throw new Error('Invalid opportunity ID.');
  const payload: Record<string, unknown> = {
    id: opp.id,
    title: opp.title.trim().slice(0, 180),
    provider: opp.provider.trim().slice(0, 140),
    type: opp.type,
    status: opp.status,
    summary: opp.summary.trim().slice(0, 1500),
    minAmountPaise: opp.minAmountPaise,
    maxAmountPaise: opp.maxAmountPaise,
    eligibleEntities: [...opp.eligibleEntities].slice(0, 13),
    requiresUdyam: opp.requiresUdyam,
    requiresPositiveProfit: opp.requiresPositiveProfit,
    updatedAt: serverNow(),
  };
  if (opp.officialUrl) payload.officialUrl = opp.officialUrl;
  if (opp.indicativeRateText) payload.indicativeRateText = opp.indicativeRateText.trim().slice(0, 120);
  await setDocumentSafe(`publicFundingOpportunities/${opp.id}`, payload);
}

export async function listFundingApplications(
  businessId: string,
): Promise<FundingApplicationRecord[]> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const res = await listCollectionBounded<FundingApplicationRecord>(
    `businesses/${businessId}/fundingApplications`,
    [orderBy('updatedAt', 'desc')],
    50,
  );
  return res.items;
}

export async function upsertFundingApplication(
  businessId: string,
  app: Omit<FundingApplicationRecord, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(app.id)) {
    throw new Error('Invalid business or application ID.');
  }
  const payload: Record<string, unknown> = {
    businessId,
    title: app.title.trim().slice(0, 180),
    provider: app.provider.trim().slice(0, 140),
    type: app.type,
    requestedAmountPaise: app.requestedAmountPaise,
    stage: app.stage,
    updatedAt: serverNow(),
  };
  if (app.opportunityId) payload.opportunityId = app.opportunityId;
  if (app.notes !== undefined && app.notes.trim()) payload.notes = app.notes.trim().slice(0, 1000);
  await setDocumentSafe(`businesses/${businessId}/fundingApplications/${app.id}`, payload);
}

export async function updateFundingApplicationStage(
  businessId: string,
  appId: string,
  stage: ApplicationStage,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(appId)) {
    throw new Error('Invalid business or application ID.');
  }
  await updateDocumentSafe(`businesses/${businessId}/fundingApplications/${appId}`, {
    stage,
    updatedAt: serverNow(),
  });
}

export async function deleteFundingApplication(businessId: string, appId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(appId)) {
    throw new Error('Invalid business or application ID.');
  }
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Firestore is unavailable.');
  await deleteDoc(doc(db, 'businesses', businessId, 'fundingApplications', appId));
}
