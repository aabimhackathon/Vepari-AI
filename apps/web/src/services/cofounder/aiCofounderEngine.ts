import { VepariRoleCode } from '@vepari/auth-contracts';
import type { BusinessDocumentMetadata } from '../businesses/businessService.ts';
import {
  computeCashFlowSummary,
  computeProfitAndLoss,
  evaluateCreditExposure,
  type BusinessFinancialDocRecord,
  type CreditRecordItem,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
} from '../accounting/accountingService.ts';
import { computeDocumentExpiryStatus } from '../paperwork/paperworkService.ts';
import { computeCapitalReadiness } from '../pillars/capitalService.ts';

function formatInrPaise(paise: number): string {
  const safe = Number.isSafeInteger(paise) ? paise : Math.round(paise);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}₹${rupees.toLocaleString('en-IN')}.${frac}`;
}

export type EvidenceTier =
  | 'VERIFIED_RECORD'
  | 'CALCULATED_INSIGHT'
  | 'RECOMMENDATION'
  | 'MISSING_DATA';

export interface CoFounderItem {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly tier: EvidenceTier;
  readonly actionPath?: string;
  readonly actionLabel?: string;
}

export interface CoFounderSnapshotInput {
  readonly businessName: string;
  readonly role: VepariRoleCode;
  readonly accounts: readonly LedgerAccountRecord[];
  readonly entries?: readonly LedgerEntryRecord[];
  readonly invoices: readonly BusinessFinancialDocRecord[];
  readonly creditRecords: readonly CreditRecordItem[];
  readonly documents: readonly BusinessDocumentMetadata[];
  readonly asOfIsoDate?: string;
}

export interface CoFounderBriefing {
  readonly canViewFinancials: boolean;
  readonly headline: string;
  readonly metrics: readonly { readonly label: string; readonly value: string; readonly tier: EvidenceTier }[];
  readonly alerts: readonly CoFounderItem[];
  readonly actions: readonly CoFounderItem[];
  readonly missingData: readonly CoFounderItem[];
}

const FINANCIAL_ROLES = new Set<VepariRoleCode>([
  VepariRoleCode.OWNER,
  VepariRoleCode.CO_FOUNDER,
  VepariRoleCode.FINANCE_MGR,
  VepariRoleCode.ACCOUNTANT_CA,
  VepariRoleCode.INVESTOR,
  VepariRoleCode.MENTOR,
]);

function getCashCodes(accounts: readonly LedgerAccountRecord[]): Set<string> {
  const set = new Set<string>();
  for (const a of accounts) {
    if (a.group === 'ASSET' && /(CASH|BANK)/i.test(`${a.code} ${a.name}`)) {
      set.add(a.code);
    }
  }
  if (set.size === 0) {
    set.add('CASH');
    set.add('BANK');
  }
  return set;
}

export function buildCoFounderBriefing(input: CoFounderSnapshotInput): CoFounderBriefing {
  const today = input.asOfIsoDate ?? new Date().toISOString().slice(0, 10);
  const canViewFinancials = FINANCIAL_ROLES.has(input.role);
  const entries = input.entries ?? [];
  const alerts: CoFounderItem[] = [];
  const actions: CoFounderItem[] = [];
  const missingData: CoFounderItem[] = [];
  const metrics: CoFounderBriefing['metrics'][number][] = [];

  const activeDocs = input.documents.filter((d) => d.status !== 'ARCHIVED');
  const expiredDocs = activeDocs.filter((d) => computeDocumentExpiryStatus(d.expiryDate, d.status, today) === 'EXPIRED');
  const expiringDocs = activeDocs.filter((d) => computeDocumentExpiryStatus(d.expiryDate, d.status, today) === 'EXPIRING_SOON');

  metrics.push({
    label: 'Vault Documents',
    value: `${activeDocs.length}`,
    tier: 'VERIFIED_RECORD',
  });

  if (activeDocs.length === 0) {
    missingData.push({
      id: 'miss_docs',
      title: 'Paperwork Vault is empty',
      summary: 'No statutory certificates or licences are logged yet, so compliance expiry checks cannot run.',
      tier: 'MISSING_DATA',
      actionPath: '/app/paperwork',
      actionLabel: 'Open Paperwork Vault',
    });
  }
  if (expiredDocs.length > 0) {
    alerts.push({
      id: 'alert_exp_docs',
      title: `${expiredDocs.length} expired document(s)`,
      summary: `Renew: ${expiredDocs.map((d) => d.title).slice(0, 3).join(', ')}.`,
      tier: 'VERIFIED_RECORD',
      actionPath: '/app/paperwork',
      actionLabel: 'Review Vault',
    });
  }
  if (expiringDocs.length > 0) {
    alerts.push({
      id: 'alert_soon_docs',
      title: `${expiringDocs.length} document(s) expiring within 30 days`,
      summary: `Check renewal for: ${expiringDocs.map((d) => d.title).slice(0, 3).join(', ')}.`,
      tier: 'VERIFIED_RECORD',
      actionPath: '/app/paperwork',
      actionLabel: 'Open Vault',
    });
  }

  if (canViewFinancials) {
    const pnl = computeProfitAndLoss(input.accounts, entries);
    const cf = computeCashFlowSummary(getCashCodes(input.accounts), entries);
    const credit = evaluateCreditExposure(input.creditRecords, 0, today);
    const readiness = computeCapitalReadiness({
      accounts: input.accounts,
      entries,
      documents: input.documents,
      creditRecords: input.creditRecords,
    });

    if (input.accounts.length === 0) {
      missingData.push({
        id: 'miss_coa',
        title: 'Chart of Accounts not seeded',
        summary: 'No ledger accounts exist yet, so Profit & Loss, Cash Flow, and Balance Sheet cannot be computed.',
        tier: 'MISSING_DATA',
        actionPath: '/app/accounting',
        actionLabel: 'Seed Accounts',
      });
    } else {
      metrics.push(
        { label: 'Net Profit (Ledger)', value: formatInrPaise(pnl.netProfitPaise), tier: 'CALCULATED_INSIGHT' },
        { label: 'Net Cash Flow', value: formatInrPaise(cf.netCashFlowPaise), tier: 'CALCULATED_INSIGHT' },
        { label: 'Capital Readiness', value: `${readiness.score}/100`, tier: 'CALCULATED_INSIGHT' },
      );
    }

    if (credit.overdueReceivablePaise > 0) {
      alerts.push({
        id: 'alert_overdue_ar',
        title: 'Overdue receivables detected',
        summary: `${formatInrPaise(credit.overdueReceivablePaise)} is past due across recorded receivables.`,
        tier: 'VERIFIED_RECORD',
        actionPath: '/app/credit',
        actionLabel: 'Review Credit',
      });
      actions.push({
        id: 'act_followup_ar',
        title: 'Send polite payment reminders',
        summary: 'Use the Paperwork Vault payment reminder template to recover overdue dues before adding debt.',
        tier: 'RECOMMENDATION',
        actionPath: '/app/paperwork',
        actionLabel: 'Open Templates',
      });
    }

    if (readiness.score < 75) {
      actions.push({
        id: 'act_readiness',
        title: `Raise Capital readiness from ${readiness.score}/100`,
        summary: 'Complete missing KYC checklist items and maintain balanced ledger entries to strengthen lender eligibility.',
        tier: 'RECOMMENDATION',
        actionPath: '/app/capital',
        actionLabel: 'Open Capital',
      });
    }
  } else {
    actions.push({
      id: 'act_role_scope',
      title: 'Role-scoped workspace view',
      summary: `Your role (${input.role.replace(/_/g, ' ')}) does not include company-wide accounting insight. Financial totals are withheld.`,
      tier: 'VERIFIED_RECORD',
    });
  }

  const draftInvoices = input.invoices.filter((i) => i.status === 'DRAFT').length;
  if (draftInvoices > 0 && (canViewFinancials || input.role === VepariRoleCode.SALES_STAFF)) {
    actions.push({
      id: 'act_draft_inv',
      title: `Review ${draftInvoices} draft invoice(s)`,
      summary: 'Issue verified invoices to track collections cleanly.',
      tier: 'VERIFIED_RECORD',
      actionPath: '/app/sales',
      actionLabel: 'Open Sales',
    });
  }

  return {
    canViewFinancials,
    headline: `Deterministic briefing for ${input.businessName} (${input.role.replace(/_/g, ' ')}) as of ${today}.`,
    metrics,
    alerts,
    actions,
    missingData,
  };
}

export interface CoFounderAnswer {
  readonly answer: string;
  readonly tier: EvidenceTier;
  readonly linkPath?: string;
  readonly linkLabel?: string;
}

export function answerCoFounderQuestion(
  question: string,
  input: CoFounderSnapshotInput,
): CoFounderAnswer {
  const q = question.toLowerCase();
  const canViewFinancials = FINANCIAL_ROLES.has(input.role);
  const entries = input.entries ?? [];
  const today = input.asOfIsoDate ?? new Date().toISOString().slice(0, 10);

  if (/(profit|revenue|income|expense|loss|p&l|margin)/.test(q)) {
    if (!canViewFinancials) {
      return {
        answer: 'Your current role does not have permission to view company profit and revenue figures.',
        tier: 'VERIFIED_RECORD',
      };
    }
    if (input.accounts.length === 0) {
      return {
        answer: 'No ledger accounts are set up yet. I will not estimate revenue or profit without real entries.',
        tier: 'MISSING_DATA',
        linkPath: '/app/accounting',
        linkLabel: 'Set up Accounting',
      };
    }
    const pnl = computeProfitAndLoss(input.accounts, entries);
    return {
      answer: `From your active ledger: Income is ${formatInrPaise(pnl.totalIncomePaise)}, Expenses are ${formatInrPaise(pnl.totalExpensePaise)}, and Net Profit is ${formatInrPaise(pnl.netProfitPaise)}.`,
      tier: 'CALCULATED_INSIGHT',
      linkPath: '/app/accounting',
      linkLabel: 'Inspect P&L',
    };
  }

  if (/(cash|bank|liquid|balance)/.test(q)) {
    if (!canViewFinancials) {
      return {
        answer: 'Cash position details are restricted to finance-authorised roles.',
        tier: 'VERIFIED_RECORD',
      };
    }
    if (input.accounts.length === 0) {
      return {
        answer: 'No Cash or Bank accounts exist in the ledger yet.',
        tier: 'MISSING_DATA',
        linkPath: '/app/accounting',
        linkLabel: 'Seed Accounts',
      };
    }
    const cf = computeCashFlowSummary(getCashCodes(input.accounts), entries);
    return {
      answer: `Calculated net cash flow (inflows ${formatInrPaise(cf.inflowsPaise)} − outflows ${formatInrPaise(cf.outflowsPaise)}): ${formatInrPaise(cf.netCashFlowPaise)}.`,
      tier: 'CALCULATED_INSIGHT',
      linkPath: '/app/accounting',
      linkLabel: 'View Cash Flow',
    };
  }

  if (/(overdue|receivable|payable|credit|due|debt)/.test(q)) {
    if (!canViewFinancials) {
      return {
        answer: 'Credit exposure is restricted to finance-authorised roles.',
        tier: 'VERIFIED_RECORD',
      };
    }
    if (input.creditRecords.length === 0) {
      return {
        answer: 'No credit records are logged for this business yet.',
        tier: 'MISSING_DATA',
        linkPath: '/app/credit',
        linkLabel: 'Open Credit Intelligence',
      };
    }
    const credit = evaluateCreditExposure(input.creditRecords, 0, today);
    return {
      answer: `Open receivables: ${formatInrPaise(credit.totalReceivablePaise)} (overdue: ${formatInrPaise(credit.overdueReceivablePaise)} across ${credit.overdueCount} record(s)). Open payables: ${formatInrPaise(credit.totalPayablePaise)}.`,
      tier: 'CALCULATED_INSIGHT',
      linkPath: '/app/credit',
      linkLabel: 'Open Credit',
    };
  }

  if (/(loan|fund|capital|readiness|scheme|grant|emi)/.test(q)) {
    if (!canViewFinancials) {
      return {
        answer: 'Capital readiness scoring depends on ledger data and is hidden for your role.',
        tier: 'VERIFIED_RECORD',
      };
    }
    const readiness = computeCapitalReadiness({
      accounts: input.accounts,
      entries,
      documents: input.documents,
      creditRecords: input.creditRecords,
    });
    return {
      answer: `Current Capital Readiness Score: ${readiness.score}/100 (${readiness.band.replace(/_/g, ' ')}). Use the Capital calculators to model EMI, Working Capital cycle, and DSCR.`,
      tier: 'CALCULATED_INSIGHT',
      linkPath: '/app/capital',
      linkLabel: 'Open Capital Pillar',
    };
  }

  if (/(document|paperwork|gst|licence|license|expir|udyam|compliance|vault)/.test(q)) {
    const activeDocs = input.documents.filter((d) => d.status !== 'ARCHIVED');
    if (activeDocs.length === 0) {
      return {
        answer: 'No document metadata is currently stored in the Paperwork Vault.',
        tier: 'MISSING_DATA',
        linkPath: '/app/paperwork',
        linkLabel: 'Add Documents',
      };
    }
    const expCount = activeDocs.filter((d) => computeDocumentExpiryStatus(d.expiryDate, d.status, today) === 'EXPIRED').length;
    const soonCount = activeDocs.filter((d) => computeDocumentExpiryStatus(d.expiryDate, d.status, today) === 'EXPIRING_SOON').length;
    return {
      answer: `Vault contains ${activeDocs.length} active record(s): ${expCount} expired and ${soonCount} expiring within 30 days.`,
      tier: 'VERIFIED_RECORD',
      linkPath: '/app/paperwork',
      linkLabel: 'Open Paperwork Vault',
    };
  }

  return {
    answer:
      'I answer strictly from verified records inside your active company — try asking about profit, cash flow, overdue credit, capital readiness, or expiring documents. No external AI model is invoked.',
    tier: 'RECOMMENDATION',
  };
}
