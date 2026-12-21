import {
  CGST_RULE_46B_SERIAL_REGEX,
  FiscalPeriodStatus,
  VoucherStatus,
} from '@vepari/accounting-core';

export type AccountGroup = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface LedgerAccountRecord {
  readonly id?: string;
  readonly businessId: string;
  readonly code: string;
  readonly name: string;
  readonly group: AccountGroup;
  readonly openingBalancePaise: number;
  readonly currentBalancePaise: number;
  readonly lastTransactionId?: string;
  readonly isActive: boolean;
  readonly updatedAt?: unknown;
}

export interface VoucherLineInput {
  readonly accountCode: string;
  readonly debitPaise: number;
  readonly creditPaise: number;
}

export interface AccountingTransactionRecord {
  readonly businessId: string;
  readonly referenceNo: string;
  readonly idempotencyKey: string;
  readonly fiscalYear: string;
  readonly entryDate: string;
  readonly narration: string;
  readonly totalDebitPaise: number;
  readonly totalCreditPaise: number;
  readonly status: VoucherStatus;
  readonly createdBy: string;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export interface LedgerEntryRecord {
  readonly businessId: string;
  readonly transactionId: string;
  readonly accountCode: string;
  readonly debitPaise: number;
  readonly creditPaise: number;
  readonly entryDate: string;
  readonly createdAt?: unknown;
}

export interface CreditRecordItem {
  readonly businessId: string;
  readonly direction: 'RECEIVABLE' | 'PAYABLE';
  readonly counterpartyName: string;
  readonly principalPaise: number;
  readonly outstandingPaise: number;
  readonly dueDate: string;
  readonly status: 'OPEN' | 'OVERDUE' | 'SETTLED';
  readonly updatedAt?: unknown;
}

export interface TrialBalanceLine {
  readonly accountCode: string;
  readonly accountName: string;
  readonly group: AccountGroup;
  readonly debitPaise: number;
  readonly creditPaise: number;
}

export interface TrialBalanceReport {
  readonly lines: readonly TrialBalanceLine[];
  readonly totalDebitPaise: number;
  readonly totalCreditPaise: number;
  readonly isBalanced: boolean;
}

export interface ProfitAndLossReport {
  readonly totalIncomePaise: number;
  readonly totalExpensePaise: number;
  readonly netProfitPaise: number;
}

export interface BalanceSheetReport {
  readonly totalAssetsPaise: number;
  readonly totalLiabilitiesPaise: number;
  readonly totalEquityWithRetainedPaise: number;
  readonly isBalanced: boolean;
}

export interface CashFlowSummary {
  readonly inflowsPaise: number;
  readonly outflowsPaise: number;
  readonly netCashFlowPaise: number;
}

export interface CreditExposureSummary {
  readonly totalReceivablePaise: number;
  readonly totalPayablePaise: number;
  readonly overdueReceivablePaise: number;
  readonly overdueCount: number;
  readonly creditLimitPaise: number;
  readonly creditLimitBreached: boolean;
}

export const ACCOUNTING_SPARK_BOUNDARIES = {
  crossClientGaplessInvoiceSequencing: 'DEFERRED_TO_SERVER_FOR_STATUTORY_SERIAL_LOCKING',
  automatedBankFeedAndGstPortalSync: 'DEFERRED_TO_SERVER_SIDE_INTEGRATION',
  automatedEmailReminderDispatch: 'DEFERRED_TO_SERVER_SIDE_SCHEDULER',
} as const;

export const VALID_ACCOUNT_CODE_REGEX = /^[A-Z0-9_-]{2,32}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error('Monetary rupee input must be finite.');
  }
  const paise = Math.round(rupees * 100);
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Monetary value exceeds safe integer paise range.');
  }
  return paise;
}

export function paiseToRupeesString(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise amount must be a safe integer.');
  }
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

export function validateBalancedVoucherLines(
  lines: readonly VoucherLineInput[],
  fiscalPeriodStatus: FiscalPeriodStatus,
  referenceNo: string,
  entryDate: string,
): { ok: true; totalDebitPaise: number; totalCreditPaise: number } | { ok: false; message: string } {
  if (fiscalPeriodStatus !== FiscalPeriodStatus.OPEN) {
    return {
      ok: false,
      message: `Cannot post voucher in fiscal period with status ${fiscalPeriodStatus}.`,
    };
  }
  if (!CGST_RULE_46B_SERIAL_REGEX.test(referenceNo)) {
    return {
      ok: false,
      message: 'Reference serial violates CGST Rule 46B format (1–16 chars, A-Z, 0-9, /, -).',
    };
  }
  if (!ISO_DATE_REGEX.test(entryDate)) {
    return { ok: false, message: 'Entry date must follow YYYY-MM-DD format.' };
  }
  if (lines.length < 2) {
    return { ok: false, message: 'A double-entry voucher requires at least two lines.' };
  }

  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const line of lines) {
    if (!VALID_ACCOUNT_CODE_REGEX.test(line.accountCode)) {
      return { ok: false, message: `Invalid account code: ${line.accountCode}` };
    }
    if (!Number.isSafeInteger(line.debitPaise) || !Number.isSafeInteger(line.creditPaise)) {
      return { ok: false, message: 'All debit and credit amounts must be integer paise.' };
    }
    if (line.debitPaise < 0 || line.creditPaise < 0) {
      return { ok: false, message: 'Debit and credit amounts cannot be negative.' };
    }
    if ((line.debitPaise > 0 && line.creditPaise > 0) || (line.debitPaise === 0 && line.creditPaise === 0)) {
      return {
        ok: false,
        message: `Each ledger line (${line.accountCode}) must carry either a positive debit or a positive credit.`,
      };
    }
    totalDebitPaise += line.debitPaise;
    totalCreditPaise += line.creditPaise;
  }

  if (!Number.isSafeInteger(totalDebitPaise) || !Number.isSafeInteger(totalCreditPaise)) {
    return { ok: false, message: 'Voucher totals exceed safe integer bounds.' };
  }
  if (totalDebitPaise <= 0 || totalDebitPaise !== totalCreditPaise) {
    return {
      ok: false,
      message: `Unbalanced voucher: debits (${totalDebitPaise}) must equal credits (${totalCreditPaise}) and exceed zero.`,
    };
  }

  return { ok: true, totalDebitPaise, totalCreditPaise };
}

export function applyLedgerMovementToBalance(
  group: AccountGroup,
  currentBalancePaise: number,
  debitPaise: number,
  creditPaise: number,
): number {
  if (!Number.isSafeInteger(currentBalancePaise)) {
    throw new Error('Current balance must be a safe integer.');
  }
  if (group === 'ASSET' || group === 'EXPENSE') {
    return currentBalancePaise + debitPaise - creditPaise;
  }
  return currentBalancePaise + creditPaise - debitPaise;
}

export function computeTrialBalance(
  accounts: readonly LedgerAccountRecord[],
  entries: readonly LedgerEntryRecord[],
): TrialBalanceReport {
  const byCode = new Map<string, { account: LedgerAccountRecord; debit: number; credit: number }>();
  for (const acc of accounts) {
    byCode.set(acc.code, { account: acc, debit: 0, credit: 0 });
  }
  for (const entry of entries) {
    const slot = byCode.get(entry.accountCode);
    if (slot) {
      slot.debit += entry.debitPaise;
      slot.credit += entry.creditPaise;
    }
  }

  const lines: TrialBalanceLine[] = [];
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const { account, debit, credit } of byCode.values()) {
    const opening = account.openingBalancePaise;
    let netDebit = debit;
    let netCredit = credit;
    if (account.group === 'ASSET' || account.group === 'EXPENSE') {
      netDebit += opening;
    } else {
      netCredit += opening;
    }
    const diff = netDebit - netCredit;
    const lineDebit = diff > 0 ? diff : 0;
    const lineCredit = diff < 0 ? Math.abs(diff) : 0;
    totalDebitPaise += lineDebit;
    totalCreditPaise += lineCredit;
    lines.push({
      accountCode: account.code,
      accountName: account.name,
      group: account.group,
      debitPaise: lineDebit,
      creditPaise: lineCredit,
    });
  }

  return {
    lines,
    totalDebitPaise,
    totalCreditPaise,
    isBalanced: totalDebitPaise === totalCreditPaise,
  };
}

export function computeProfitAndLoss(
  accounts: readonly LedgerAccountRecord[],
  entries: readonly LedgerEntryRecord[],
): ProfitAndLossReport {
  const accountMap = new Map(accounts.map((a) => [a.code, a]));
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  for (const entry of entries) {
    const acc = accountMap.get(entry.accountCode);
    if (!acc) continue;
    if (acc.group === 'INCOME') {
      totalIncomePaise += entry.creditPaise - entry.debitPaise;
    } else if (acc.group === 'EXPENSE') {
      totalExpensePaise += entry.debitPaise - entry.creditPaise;
    }
  }

  return {
    totalIncomePaise,
    totalExpensePaise,
    netProfitPaise: totalIncomePaise - totalExpensePaise,
  };
}

export function computeBalanceSheet(
  accounts: readonly LedgerAccountRecord[],
  netProfitPaise = 0,
): BalanceSheetReport {
  let totalAssetsPaise = 0;
  let totalLiabilitiesPaise = 0;
  let totalEquityPaise = 0;

  for (const acc of accounts) {
    if (acc.group === 'ASSET') totalAssetsPaise += acc.currentBalancePaise;
    else if (acc.group === 'LIABILITY') totalLiabilitiesPaise += acc.currentBalancePaise;
    else if (acc.group === 'EQUITY') totalEquityPaise += acc.currentBalancePaise;
  }

  const totalEquityWithRetainedPaise = totalEquityPaise + netProfitPaise;
  return {
    totalAssetsPaise,
    totalLiabilitiesPaise,
    totalEquityWithRetainedPaise,
    isBalanced: totalAssetsPaise === totalLiabilitiesPaise + totalEquityWithRetainedPaise,
  };
}

export function computeCashFlowSummary(
  cashAccountCodes: ReadonlySet<string>,
  entries: readonly LedgerEntryRecord[],
): CashFlowSummary {
  let inflowsPaise = 0;
  let outflowsPaise = 0;

  for (const entry of entries) {
    if (!cashAccountCodes.has(entry.accountCode)) continue;
    inflowsPaise += entry.debitPaise;
    outflowsPaise += entry.creditPaise;
  }

  return {
    inflowsPaise,
    outflowsPaise,
    netCashFlowPaise: inflowsPaise - outflowsPaise,
  };
}

export function evaluateCreditExposure(
  records: readonly CreditRecordItem[],
  creditLimitPaise: number,
  asOfIsoDate: string,
): CreditExposureSummary {
  let totalReceivablePaise = 0;
  let totalPayablePaise = 0;
  let overdueReceivablePaise = 0;
  let overdueCount = 0;

  for (const rec of records) {
    if (rec.status === 'SETTLED') continue;
    if (rec.direction === 'RECEIVABLE') {
      totalReceivablePaise += rec.outstandingPaise;
      if (rec.dueDate < asOfIsoDate && rec.outstandingPaise > 0) {
        overdueReceivablePaise += rec.outstandingPaise;
        overdueCount += 1;
      }
    } else {
      totalPayablePaise += rec.outstandingPaise;
    }
  }

  return {
    totalReceivablePaise,
    totalPayablePaise,
    overdueReceivablePaise,
    overdueCount,
    creditLimitPaise,
    creditLimitBreached: creditLimitPaise > 0 && totalReceivablePaise > creditLimitPaise,
  };
}

export type FinancialDocStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';

export interface InvoiceLineItemInput {
  readonly description: string;
  readonly quantity: number;
  readonly unitPricePaise: number;
  readonly gstRateBps: number;
}

export interface InvoiceTotalsSummary {
  readonly subtotalPaise: number;
  readonly taxPaise: number;
  readonly totalPaise: number;
  readonly sequencingGuarantee: 'CLIENT_GENERATED_NOT_GAPLESS';
}

export interface BusinessFinancialDocRecord {
  readonly businessId: string;
  readonly docNo: string;
  readonly counterpartyName: string;
  readonly amountPaise: number;
  readonly taxPaise?: number;
  readonly status: FinancialDocStatus;
  readonly issueDate: string;
  readonly updatedAt?: unknown;
}

const FINANCIAL_DOC_TRANSITIONS: Record<FinancialDocStatus, readonly FinancialDocStatus[]> = {
  DRAFT: ['DRAFT', 'ISSUED', 'CANCELLED'],
  ISSUED: ['PAID', 'CANCELLED'],
  PAID: [],
  CANCELLED: [],
};

export function canTransitionFinancialDocStatus(
  from: FinancialDocStatus,
  to: FinancialDocStatus,
): boolean {
  return FINANCIAL_DOC_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Computes invoice subtotal, GST tax, and grand total strictly in integer paise.
 * Avoids floating-point rounding drift by accepting integer quantities, unitPricePaise,
 * and GST rates in basis points (e.g. 1800 = 18.00% GST).
 */
export function computeInvoiceTotalsPaise(
  lines: readonly InvoiceLineItemInput[],
): InvoiceTotalsSummary {
  if (lines.length === 0) {
    throw new Error('Invoice requires at least one line item.');
  }
  let subtotalPaise = 0;
  let taxPaise = 0;

  for (const line of lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
      throw new Error('Line item quantity must be a positive integer.');
    }
    if (!Number.isSafeInteger(line.unitPricePaise) || line.unitPricePaise < 0) {
      throw new Error('Unit price must be non-negative integer paise.');
    }
    if (!Number.isSafeInteger(line.gstRateBps) || line.gstRateBps < 0 || line.gstRateBps > 2800) {
      throw new Error('GST rate in basis points must be an integer between 0 and 2800 (0%–28%).');
    }
    const lineBase = line.quantity * line.unitPricePaise;
    if (!Number.isSafeInteger(lineBase)) {
      throw new Error('Invoice line subtotal exceeds safe integer paise range.');
    }
    const lineTax = Math.floor((lineBase * line.gstRateBps + 5000) / 10000);
    subtotalPaise += lineBase;
    taxPaise += lineTax;
  }

  const totalPaise = subtotalPaise + taxPaise;
  if (!Number.isSafeInteger(totalPaise)) {
    throw new Error('Invoice total exceeds safe integer paise range.');
  }
  return {
    subtotalPaise,
    taxPaise,
    totalPaise,
    sequencingGuarantee: 'CLIENT_GENERATED_NOT_GAPLESS',
  };
}

export function validateFinancialDocInput(
  input: Omit<BusinessFinancialDocRecord, 'businessId' | 'updatedAt'>,
): { ok: true; value: Omit<BusinessFinancialDocRecord, 'businessId' | 'updatedAt'> } | { ok: false; message: string } {
  if (!CGST_RULE_46B_SERIAL_REGEX.test(input.docNo)) {
    return {
      ok: false,
      message: 'Document number violates CGST Rule 46B format (1–16 chars, A-Z, 0-9, /, -).',
    };
  }
  const counterpartyName = input.counterpartyName.trim();
  if (counterpartyName.length < 2 || counterpartyName.length > 160) {
    return { ok: false, message: 'Counterparty name must be between 2 and 160 characters.' };
  }
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise < 0) {
    return { ok: false, message: 'Amount must be non-negative integer paise.' };
  }
  if (
    input.taxPaise !== undefined &&
    (!Number.isSafeInteger(input.taxPaise) || input.taxPaise < 0)
  ) {
    return { ok: false, message: 'Tax amount must be non-negative integer paise.' };
  }
  if (!ISO_DATE_REGEX.test(input.issueDate)) {
    return { ok: false, message: 'Issue date must follow YYYY-MM-DD format.' };
  }
  if (input.status !== 'DRAFT' && input.status !== 'ISSUED') {
    return { ok: false, message: 'New financial documents can only be created as DRAFT or ISSUED.' };
  }
  return {
    ok: true,
    value: {
      ...input,
      counterpartyName,
    },
  };
}

