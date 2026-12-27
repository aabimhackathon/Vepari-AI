import { FiscalPeriodStatus } from '@vepari/accounting-core';
import { orderBy, where, doc, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseAuth,
  listCollectionBounded,
  runFirestoreTransaction,
  serverNow,
  sha256Hex,
} from '../../lib/firebase/index.ts';
import {
  canTransitionFinancialDocStatus,
  validateFinancialDocInput,
  type BusinessFinancialDocRecord,
  type FinancialDocStatus,
} from './accountingDomain.ts';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export async function listExpensesBounded(
  businessId: string,
  status?: FinancialDocStatus,
  pageSize = 30,
): Promise<{ items: (BusinessFinancialDocRecord & { id?: string })[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (status) constraints.push(where('status', '==', status));
  constraints.push(orderBy('issueDate', 'desc'));
  return listCollectionBounded<BusinessFinancialDocRecord & { id?: string }>(
    `businesses/${businessId}/expenses`,
    constraints,
    pageSize,
  );
}

export async function saveExpenseDocument(
  businessId: string,
  expenseId: string,
  input: Omit<BusinessFinancialDocRecord, 'businessId' | 'updatedAt'>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(expenseId)) {
    return { ok: false, message: 'Invalid business or expense ID.' };
  }
  const validated = validateFinancialDocInput(input);
  if (!validated.ok) return validated;

  const now = serverNow();
  return runFirestoreTransaction(`businesses/${businessId}/expenses/${expenseId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'expenses', expenseId);
    const snap = await tx.get(ref);
    if (snap.exists()) {
      const existingData = snap.data() as BusinessFinancialDocRecord;
      if (existingData.status !== 'DRAFT') {
        return {
          ok: false as const,
          message: `Expense ${existingData.docNo} is already ${existingData.status} and cannot be overwritten.`,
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

export async function transitionExpenseStatus(
  businessId: string,
  expenseId: string,
  nextStatus: FinancialDocStatus,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to update expense status.' };
  }
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(expenseId)) {
    return { ok: false, message: 'Invalid business or expense ID.' };
  }
  const now = serverNow();
  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId, expenseId, nextStatus, actorUid: user.uid }),
  );
  return runFirestoreTransaction(`businesses/${businessId}/expenses/${expenseId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'expenses', expenseId);
    const settingRef = doc(db, 'businesses', businessId, 'settings', 'fiscal_default');
    const [snap, settingSnap] = await Promise.all([tx.get(ref), tx.get(settingRef)]);
    if (!snap.exists()) {
      return { ok: false as const, message: 'Expense does not exist.' };
    }
    const existingData = snap.data() as BusinessFinancialDocRecord;
    if (!canTransitionFinancialDocStatus(existingData.status, nextStatus)) {
      return {
        ok: false as const,
        message: `Invalid expense status transition from ${existingData.status} to ${nextStatus}.`,
      };
    }
    const periodStatus =
      (settingSnap.data()?.periodStatus as FiscalPeriodStatus | undefined) ??
      FiscalPeriodStatus.OPEN;
    if (nextStatus === 'ISSUED' && periodStatus !== FiscalPeriodStatus.OPEN) {
      return {
        ok: false as const,
        message: `Cannot issue expense while fiscal period status is ${periodStatus}.`,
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
        ? 'EXPENSE_ISSUED'
        : nextStatus === 'PAID'
          ? 'EXPENSE_PAID'
          : 'EXPENSE_CANCELLED';
    const activityId = `exp_${expenseId}_${nextStatus.toLowerCase()}`.slice(0, 128);
    tx.set(doc(db, 'businesses', businessId, 'activityLogs', activityId), {
      businessId,
      actorUid: user.uid,
      action: auditAction,
      entityType: 'Expense',
      entityId: expenseId,
      payloadHash,
      createdAt: now,
    });
    return { ok: true as const };
  });
}
