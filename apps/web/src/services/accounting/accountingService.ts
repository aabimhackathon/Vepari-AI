import {
  CGST_RULE_46B_SERIAL_REGEX,
  FiscalPeriodStatus,
  VoucherStatus,
} from '@vepari/accounting-core';
import { doc, getDoc, orderBy, where, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  listCollectionBounded,
  runFirestoreTransaction,
  serverNow,
  setDocumentSafe,
  sha256Hex,
} from '../../lib/firebase/index.ts';
import {
  ACCOUNTING_SPARK_BOUNDARIES,
  applyLedgerMovementToBalance,
  canTransitionFinancialDocStatus,
  computeBalanceSheet,
  computeCashFlowSummary,
  computeInvoiceTotalsPaise,
  computeProfitAndLoss,
  computeTrialBalance,
  evaluateCreditExposure,
  ISO_DATE_REGEX,
  paiseToRupeesString,
  rupeesToPaise,
  VALID_ACCOUNT_CODE_REGEX,
  validateBalancedVoucherLines,
  validateFinancialDocInput,
  type AccountGroup,
  type AccountingTransactionRecord,
  type BalanceSheetReport,
  type BusinessFinancialDocRecord,
  type CashFlowSummary,
  type CreditExposureSummary,
  type CreditRecordItem,
  type FinancialDocStatus,
  type InvoiceLineItemInput,
  type InvoiceTotalsSummary,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
  type ProfitAndLossReport,
  type TrialBalanceLine,
  type TrialBalanceReport,
  type VoucherLineInput,
} from './accountingDomain.ts';

export {
  ACCOUNTING_SPARK_BOUNDARIES,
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
  type AccountGroup,
  type AccountingTransactionRecord,
  type BalanceSheetReport,
  type BusinessFinancialDocRecord,
  type CashFlowSummary,
  type CreditExposureSummary,
  type CreditRecordItem,
  type FinancialDocStatus,
  type InvoiceLineItemInput,
  type InvoiceTotalsSummary,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
  type ProfitAndLossReport,
  type TrialBalanceLine,
  type TrialBalanceReport,
  type VoucherLineInput,
};

export interface PostVoucherInput {
  readonly businessId: string;
  readonly transactionId: string;
  readonly referenceNo: string;
  readonly idempotencyKey: string;
  readonly fiscalYear: string;
  readonly entryDate: string;
  readonly narration: string;
  readonly lines: readonly VoucherLineInput[];
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export async function createLedgerAccount(
  businessId: string,
  accountId: string,
  input: Omit<LedgerAccountRecord, 'businessId' | 'currentBalancePaise' | 'lastTransactionId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(accountId)) {
    throw new Error('Invalid business or account ID.');
  }
  if (!VALID_ACCOUNT_CODE_REGEX.test(input.code)) {
    throw new Error('Invalid ledger account code.');
  }
  if (accountId !== input.code) {
    throw new Error('Account document ID must match the deterministic account code.');
  }
  if (!Number.isSafeInteger(input.openingBalancePaise)) {
    throw new Error('Opening balance must be integer paise.');
  }
  await setDocumentSafe(`businesses/${businessId}/accounts/${accountId}`, {
    businessId,
    code: input.code,
    name: input.name.trim().slice(0, 120),
    group: input.group,
    openingBalancePaise: input.openingBalancePaise,
    currentBalancePaise: input.openingBalancePaise,
    isActive: input.isActive,
    updatedAt: serverNow(),
  });
}

export async function postBalancedVoucherTransaction(
  input: PostVoucherInput,
): Promise<{ ok: true; transactionId: string } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to post vouchers.' };
  }
  if (!VALID_ID_REGEX.test(input.businessId) || !VALID_ID_REGEX.test(input.transactionId)) {
    return { ok: false, message: 'Invalid business or transaction ID.' };
  }
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(input.idempotencyKey)) {
    return { ok: false, message: 'Idempotency key must be 8–80 safe ASCII characters.' };
  }

  const narration = input.narration.trim();
  if (narration.length < 3 || narration.length > 300) {
    return { ok: false, message: 'Narration must be between 3 and 300 characters.' };
  }

  const payloadHash = await sha256Hex(JSON.stringify(input));
  const now = serverNow();

  return runFirestoreTransaction(
    `businesses/${input.businessId}/transactions/${input.transactionId}`,
    async (tx, db) => {
      const settingSnap = await tx.get(
        doc(db, 'businesses', input.businessId, 'settings', 'fiscal_default'),
      );
      const periodStatus =
        (settingSnap.data()?.periodStatus as FiscalPeriodStatus | undefined) ??
        FiscalPeriodStatus.OPEN;

      const check = validateBalancedVoucherLines(
        input.lines,
        periodStatus,
        input.referenceNo,
        input.entryDate,
      );
      if (!check.ok) {
        return check;
      }

      const txRef = doc(db, 'businesses', input.businessId, 'transactions', input.transactionId);
      const existingTx = await tx.get(txRef);
      if (existingTx.exists()) {
        const existingData = existingTx.data() as AccountingTransactionRecord;
        if (existingData.idempotencyKey === input.idempotencyKey) {
          return { ok: true as const, transactionId: input.transactionId };
        }
        return { ok: false as const, message: 'Transaction ID already exists.' };
      }

      const accountSnaps = await Promise.all(
        input.lines.map((line) =>
          tx.get(doc(db, 'businesses', input.businessId, 'accounts', line.accountCode)),
        ),
      );

      const nextBalances = new Map<string, number>();
      for (let i = 0; i < input.lines.length; i++) {
        const line = input.lines[i];
        const accSnap = accountSnaps[i];
        if (!accSnap.exists()) {
          return { ok: false as const, message: `Ledger account ${line.accountCode} does not exist.` };
        }
        const accData = accSnap.data() as LedgerAccountRecord;
        const currentBal = nextBalances.get(line.accountCode) ?? accData.currentBalancePaise;
        nextBalances.set(
          line.accountCode,
          applyLedgerMovementToBalance(accData.group, currentBal, line.debitPaise, line.creditPaise),
        );
      }

      tx.set(txRef, {
        businessId: input.businessId,
        referenceNo: input.referenceNo,
        idempotencyKey: input.idempotencyKey,
        fiscalYear: input.fiscalYear,
        entryDate: input.entryDate,
        narration,
        totalDebitPaise: check.totalDebitPaise,
        totalCreditPaise: check.totalCreditPaise,
        status: VoucherStatus.POSTED,
        createdBy: user.uid,
        createdAt: now,
        updatedAt: now,
      });

      for (let i = 0; i < input.lines.length; i++) {
        const line = input.lines[i];
        tx.set(
          doc(db, 'businesses', input.businessId, 'ledgerEntries', `${input.transactionId}_${i}`),
          {
            businessId: input.businessId,
            transactionId: input.transactionId,
            accountCode: line.accountCode,
            debitPaise: line.debitPaise,
            creditPaise: line.creditPaise,
            entryDate: input.entryDate,
            createdAt: now,
          },
        );
      }

      for (const [accountCode, nextBalance] of nextBalances.entries()) {
        tx.update(doc(db, 'businesses', input.businessId, 'accounts', accountCode), {
          currentBalancePaise: nextBalance,
          lastTransactionId: input.transactionId,
          updatedAt: now,
        });
      }

      tx.set(
        doc(db, 'businesses', input.businessId, 'activityLogs', `post_${input.transactionId}`),
        {
          businessId: input.businessId,
          actorUid: user.uid,
          action: 'VOUCHER_POSTED',
          entityType: 'AccountingTransaction',
          entityId: input.transactionId,
          payloadHash,
          createdAt: now,
        },
      );

      return { ok: true as const, transactionId: input.transactionId };
    },
  );
}

export async function reversePostedVoucher(
  businessId: string,
  originalTransactionId: string,
  reversalTransactionId: string,
  reversalReferenceNo: string,
  entryDate: string,
): Promise<{ ok: true; transactionId: string } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to reverse a voucher.' };
  }
  if (
    !VALID_ID_REGEX.test(businessId) ||
    !VALID_ID_REGEX.test(originalTransactionId) ||
    !VALID_ID_REGEX.test(reversalTransactionId)
  ) {
    return { ok: false, message: 'Invalid business or transaction ID.' };
  }
  if (!CGST_RULE_46B_SERIAL_REGEX.test(reversalReferenceNo)) {
    return { ok: false, message: 'Invalid reversal serial format.' };
  }
  if (!ISO_DATE_REGEX.test(entryDate)) {
    return { ok: false, message: 'Reversal entry date must follow YYYY-MM-DD format.' };
  }

  const originalEntries = await listCollectionBounded<LedgerEntryRecord>(
    `businesses/${businessId}/ledgerEntries`,
    [where('transactionId', '==', originalTransactionId)],
    50,
  );
  if (originalEntries.items.length < 2) {
    return { ok: false, message: 'Original ledger lines could not be loaded for reversal.' };
  }

  const reversedLines: VoucherLineInput[] = originalEntries.items.map((e) => ({
    accountCode: e.accountCode,
    debitPaise: e.creditPaise,
    creditPaise: e.debitPaise,
  }));

  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId, originalTransactionId, reversalTransactionId, reversedLines }),
  );
  const now = serverNow();

  return runFirestoreTransaction(
    `businesses/${businessId}/transactions/${reversalTransactionId}`,
    async (tx, db) => {
      const settingSnap = await tx.get(
        doc(db, 'businesses', businessId, 'settings', 'fiscal_default'),
      );
      const periodStatus =
        (settingSnap.data()?.periodStatus as FiscalPeriodStatus | undefined) ??
        FiscalPeriodStatus.OPEN;
      if (periodStatus !== FiscalPeriodStatus.OPEN) {
        return {
          ok: false as const,
          message: `Cannot reverse voucher while fiscal period status is ${periodStatus}.`,
        };
      }

      const revRef = doc(db, 'businesses', businessId, 'transactions', reversalTransactionId);
      const existingRevSnap = await tx.get(revRef);
      if (existingRevSnap.exists()) {
        return { ok: false as const, message: 'Reversal transaction ID already exists.' };
      }

      const origRef = doc(db, 'businesses', businessId, 'transactions', originalTransactionId);
      const origSnap = await tx.get(origRef);
      if (!origSnap.exists()) {
        return { ok: false as const, message: 'Original transaction does not exist.' };
      }
      const orig = origSnap.data() as AccountingTransactionRecord;
      if (orig.status !== VoucherStatus.POSTED) {
        return { ok: false as const, message: `Only POSTED vouchers can be reversed (current: ${orig.status}).` };
      }

      const accSnaps = await Promise.all(
        reversedLines.map((line) =>
          tx.get(doc(db, 'businesses', businessId, 'accounts', line.accountCode)),
        ),
      );
      const nextBalances = new Map<string, number>();
      for (let i = 0; i < reversedLines.length; i++) {
        const line = reversedLines[i];
        const snap = accSnaps[i];
        if (!snap.exists()) {
          return { ok: false as const, message: `Account ${line.accountCode} missing.` };
        }
        const accData = snap.data() as LedgerAccountRecord;
        const curr = nextBalances.get(line.accountCode) ?? accData.currentBalancePaise;
        nextBalances.set(
          line.accountCode,
          applyLedgerMovementToBalance(accData.group, curr, line.debitPaise, line.creditPaise),
        );
      }

      tx.update(origRef, {
        status: VoucherStatus.REVERSED,
        updatedAt: now,
      });

      tx.set(doc(db, 'businesses', businessId, 'transactions', reversalTransactionId), {
        businessId,
        referenceNo: reversalReferenceNo,
        idempotencyKey: `rev_${originalTransactionId}`.slice(0, 80),
        fiscalYear: orig.fiscalYear,
        entryDate,
        narration: `Reversal of ${orig.referenceNo}: ${orig.narration}`.slice(0, 300),
        totalDebitPaise: orig.totalCreditPaise,
        totalCreditPaise: orig.totalDebitPaise,
        status: VoucherStatus.POSTED,
        createdBy: user.uid,
        createdAt: now,
        updatedAt: now,
      });

      for (let i = 0; i < reversedLines.length; i++) {
        const line = reversedLines[i];
        tx.set(
          doc(db, 'businesses', businessId, 'ledgerEntries', `${reversalTransactionId}_${i}`),
          {
            businessId,
            transactionId: reversalTransactionId,
            accountCode: line.accountCode,
            debitPaise: line.debitPaise,
            creditPaise: line.creditPaise,
            entryDate,
            createdAt: now,
          },
        );
      }

      for (const [accountCode, nextBalance] of nextBalances.entries()) {
        tx.update(doc(db, 'businesses', businessId, 'accounts', accountCode), {
          currentBalancePaise: nextBalance,
          lastTransactionId: reversalTransactionId,
          updatedAt: now,
        });
      }

      tx.set(
        doc(db, 'businesses', businessId, 'activityLogs', `rev_${reversalTransactionId}`),
        {
          businessId,
          actorUid: user.uid,
          action: 'VOUCHER_REVERSED',
          entityType: 'AccountingTransaction',
          entityId: originalTransactionId,
          payloadHash,
          createdAt: now,
        },
      );

      return { ok: true as const, transactionId: reversalTransactionId };
    },
  );
}

export async function listTransactionsBounded(
  businessId: string,
  status?: VoucherStatus,
  pageSize = 20,
): Promise<{ items: AccountingTransactionRecord[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (status) constraints.push(where('status', '==', status));
  constraints.push(orderBy('entryDate', 'desc'));
  return listCollectionBounded<AccountingTransactionRecord>(
    `businesses/${businessId}/transactions`,
    constraints,
    pageSize,
  );
}

export async function listLedgerEntriesBounded(
  businessId: string,
  accountCode?: string,
  pageSize = 20,
): Promise<{ items: LedgerEntryRecord[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (accountCode) constraints.push(where('accountCode', '==', accountCode));
  constraints.push(orderBy('entryDate', 'desc'));
  return listCollectionBounded<LedgerEntryRecord>(
    `businesses/${businessId}/ledgerEntries`,
    constraints,
    pageSize,
    200,
  );
}

export async function upsertCreditRecord(
  businessId: string,
  recordId: string,
  input: Omit<CreditRecordItem, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(recordId)) {
    throw new Error('Invalid business or credit record ID.');
  }
  if (
    !Number.isSafeInteger(input.principalPaise) ||
    input.principalPaise < 0 ||
    !Number.isSafeInteger(input.outstandingPaise) ||
    input.outstandingPaise < 0
  ) {
    throw new Error('Credit principal and outstanding amounts must be non-negative integer paise.');
  }
  if (input.outstandingPaise > input.principalPaise) {
    throw new Error('Outstanding credit balance cannot exceed principal amount.');
  }
  if (input.status === 'SETTLED' && input.outstandingPaise !== 0) {
    throw new Error('Settled credit records must have zero outstanding balance.');
  }
  if (!ISO_DATE_REGEX.test(input.dueDate)) {
    throw new Error('Due date must follow YYYY-MM-DD format.');
  }

  const now = serverNow();
  await runFirestoreTransaction(`businesses/${businessId}/creditRecords/${recordId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'creditRecords', recordId);
    const snap = await tx.get(ref);
    if (snap.exists()) {
      const existingData = snap.data() as CreditRecordItem;
      if (existingData.status === 'SETTLED') {
        throw new Error('Settled credit records are locked and cannot be reopened or mutated.');
      }
    }
    tx.set(ref, {
      businessId,
      direction: input.direction,
      counterpartyName: input.counterpartyName.trim().slice(0, 160),
      principalPaise: input.principalPaise,
      outstandingPaise: input.outstandingPaise,
      dueDate: input.dueDate,
      status: input.status,
      updatedAt: now,
    });
  });
}

export async function listCreditRecordsBounded(
  businessId: string,
  status?: CreditRecordItem['status'],
  pageSize = 20,
): Promise<{ items: CreditRecordItem[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (status) constraints.push(where('status', '==', status));
  constraints.push(orderBy('dueDate', 'asc'));
  return listCollectionBounded<CreditRecordItem>(
    `businesses/${businessId}/creditRecords`,
    constraints,
    pageSize,
    100,
  );
}

export async function saveInvoiceDocument(
  businessId: string,
  invoiceId: string,
  input: Omit<BusinessFinancialDocRecord, 'businessId' | 'updatedAt'>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(invoiceId)) {
    return { ok: false, message: 'Invalid business or invoice ID.' };
  }
  const validated = validateFinancialDocInput(input);
  if (!validated.ok) return validated;

  const now = serverNow();
  return runFirestoreTransaction(`businesses/${businessId}/invoices/${invoiceId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'invoices', invoiceId);
    const snap = await tx.get(ref);
    if (snap.exists()) {
      const existingData = snap.data() as BusinessFinancialDocRecord;
      if (existingData.status !== 'DRAFT') {
        return {
          ok: false as const,
          message: `Invoice ${existingData.docNo} is already ${existingData.status} and cannot have its amounts or identity overwritten.`,
        };
      }
    }
    tx.set(ref, {
      businessId,
      docNo: validated.value.docNo,
      counterpartyName: validated.value.counterpartyName,
      amountPaise: validated.value.amountPaise,
      ...(validated.value.taxPaise !== undefined ? { taxPaise: validated.value.taxPaise } : {}),
      status: validated.value.status,
      issueDate: validated.value.issueDate,
      updatedAt: now,
    });
    return { ok: true as const };
  });
}

export async function transitionInvoiceStatus(
  businessId: string,
  invoiceId: string,
  nextStatus: FinancialDocStatus,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to update invoice status.' };
  }
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(invoiceId)) {
    return { ok: false, message: 'Invalid business or invoice ID.' };
  }
  const now = serverNow();
  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId, invoiceId, nextStatus, actorUid: user.uid }),
  );
  return runFirestoreTransaction(`businesses/${businessId}/invoices/${invoiceId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'invoices', invoiceId);
    const settingRef = doc(db, 'businesses', businessId, 'settings', 'fiscal_default');
    const [snap, settingSnap] = await Promise.all([tx.get(ref), tx.get(settingRef)]);
    if (!snap.exists()) {
      return { ok: false as const, message: 'Invoice does not exist.' };
    }
    const existingData = snap.data() as BusinessFinancialDocRecord;
    if (!canTransitionFinancialDocStatus(existingData.status, nextStatus)) {
      return {
        ok: false as const,
        message: `Invalid invoice status transition from ${existingData.status} to ${nextStatus}.`,
      };
    }
    const periodStatus =
      (settingSnap.data()?.periodStatus as FiscalPeriodStatus | undefined) ??
      FiscalPeriodStatus.OPEN;
    if (nextStatus === 'ISSUED' && periodStatus !== FiscalPeriodStatus.OPEN) {
      return {
        ok: false as const,
        message: `Cannot issue invoice while fiscal period status is ${periodStatus}.`,
      };
    }
    const validated = validateFinancialDocInput({
      docNo: existingData.docNo,
      counterpartyName: existingData.counterpartyName,
      amountPaise: existingData.amountPaise,
      ...(existingData.taxPaise !== undefined ? { taxPaise: existingData.taxPaise } : {}),
      status: existingData.status === 'ISSUED' ? 'ISSUED' : 'DRAFT',
      issueDate: existingData.issueDate,
    });
    if (!validated.ok) {
      return validated;
    }
    tx.update(ref, {
      status: nextStatus,
      updatedAt: now,
    });
    const auditAction =
      nextStatus === 'ISSUED'
        ? 'INVOICE_ISSUED'
        : nextStatus === 'PAID'
          ? 'INVOICE_PAID'
          : 'INVOICE_CANCELLED';
    const activityId = `inv_${invoiceId}_${nextStatus.toLowerCase()}`.slice(0, 128);
    tx.set(doc(db, 'businesses', businessId, 'activityLogs', activityId), {
      businessId,
      actorUid: user.uid,
      action: auditAction,
      entityType: 'Invoice',
      entityId: invoiceId,
      payloadHash,
      createdAt: now,
    });
    return { ok: true as const };
  });
}

export async function getFiscalSetting(
  businessId: string,
): Promise<{ fiscalYearCode: string; periodStatus: FiscalPeriodStatus } | null> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const db = getFirebaseFirestore();
  if (!db) return null;
  const snap = await getDoc(doc(db, 'businesses', businessId, 'settings', 'fiscal_default'));
  if (!snap.exists()) return null;
  return snap.data() as { fiscalYearCode: string; periodStatus: FiscalPeriodStatus };
}

export async function updateFiscalPeriodStatus(
  businessId: string,
  fiscalYearCode: string,
  periodStatus: FiscalPeriodStatus,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  await setDocumentSafe(
    `businesses/${businessId}/settings/fiscal_default`,
    {
      businessId,
      fiscalYearCode,
      periodStatus,
      updatedAt: serverNow(),
    },
    { merge: true },
  );
}

export async function listLedgerAccounts(businessId: string): Promise<LedgerAccountRecord[]> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const res = await listCollectionBounded<LedgerAccountRecord>(
    `businesses/${businessId}/accounts`,
    [orderBy('code', 'asc')],
    100,
    100,
  );
  return res.items;
}

export async function listInvoicesBounded(
  businessId: string,
  status?: FinancialDocStatus,
  pageSize = 30,
): Promise<{ items: (BusinessFinancialDocRecord & { id?: string })[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (status) constraints.push(where('status', '==', status));
  constraints.push(orderBy('issueDate', 'desc'));
  return listCollectionBounded<BusinessFinancialDocRecord & { id?: string }>(
    `businesses/${businessId}/invoices`,
    constraints,
    pageSize,
  );
}

export const DEFAULT_INDIAN_COA: readonly {
  readonly code: string;
  readonly name: string;
  readonly group: AccountGroup;
}[] = [
  { code: 'CASH', name: 'Cash on Hand', group: 'ASSET' },
  { code: 'BANK', name: 'Primary Bank Account', group: 'ASSET' },
  { code: 'AR', name: 'Accounts Receivable', group: 'ASSET' },
  { code: 'AP', name: 'Accounts Payable', group: 'LIABILITY' },
  { code: 'GST_OUT', name: 'Output GST Payable', group: 'LIABILITY' },
  { code: 'GST_IN', name: 'Input GST Credit', group: 'ASSET' },
  { code: 'CAPITAL', name: 'Owner Capital', group: 'EQUITY' },
  { code: 'SALES', name: 'Operating Sales Revenue', group: 'INCOME' },
  { code: 'PURCHASE', name: 'Purchases & Direct Cost', group: 'EXPENSE' },
  { code: 'RENT', name: 'Rent & Utilities', group: 'EXPENSE' },
  { code: 'SALARIES', name: 'Salaries & Wages', group: 'EXPENSE' },
  { code: 'MISC_EXP', name: 'General & Admin Expense', group: 'EXPENSE' },
];

export async function seedDefaultIndianCoA(businessId: string): Promise<number> {
  const existing = await listLedgerAccounts(businessId);
  const existingCodes = new Set(existing.map((a) => a.code));
  let created = 0;
  for (const item of DEFAULT_INDIAN_COA) {
    if (existingCodes.has(item.code)) continue;
    await createLedgerAccount(businessId, item.code, {
      code: item.code,
      name: item.name,
      group: item.group,
      openingBalancePaise: 0,
      isActive: true,
    });
    created += 1;
  }
  return created;
}

export interface CreditAgeingBuckets {
  readonly currentPaise: number;
  readonly days1To30Paise: number;
  readonly days31To60Paise: number;
  readonly days61To90Paise: number;
  readonly days90PlusPaise: number;
}

export function computeAgeingBuckets(
  records: readonly CreditRecordItem[],
  direction: 'RECEIVABLE' | 'PAYABLE',
  asOfIsoDate: string,
): CreditAgeingBuckets {
  const asOfMs = new Date(`${asOfIsoDate}T00:00:00Z`).getTime();
  let currentPaise = 0;
  let days1To30Paise = 0;
  let days31To60Paise = 0;
  let days61To90Paise = 0;
  let days90PlusPaise = 0;

  for (const r of records) {
    if (r.status === 'SETTLED' || r.direction !== direction || r.outstandingPaise <= 0) continue;
    const dueMs = new Date(`${r.dueDate}T00:00:00Z`).getTime();
    const diffDays = Math.floor((asOfMs - dueMs) / (24 * 60 * 60 * 1000));
    if (diffDays <= 0) currentPaise += r.outstandingPaise;
    else if (diffDays <= 30) days1To30Paise += r.outstandingPaise;
    else if (diffDays <= 60) days31To60Paise += r.outstandingPaise;
    else if (diffDays <= 90) days61To90Paise += r.outstandingPaise;
    else days90PlusPaise += r.outstandingPaise;
  }

  return { currentPaise, days1To30Paise, days31To60Paise, days61To90Paise, days90PlusPaise };
}

