import { orderBy, where, doc, type QueryConstraint } from 'firebase/firestore';
import {
  listCollectionBounded,
  runFirestoreTransaction,
  serverNow,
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
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(expenseId)) {
    return { ok: false, message: 'Invalid business or expense ID.' };
  }
  const now = serverNow();
  return runFirestoreTransaction(`businesses/${businessId}/expenses/${expenseId}`, async (tx, db) => {
    const ref = doc(db, 'businesses', businessId, 'expenses', expenseId);
    const snap = await tx.get(ref);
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
    tx.update(ref, {
      status: nextStatus,
      updatedAt: now,
    });
    return { ok: true as const };
  });
}
