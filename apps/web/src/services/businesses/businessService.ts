import { VepariRoleCode } from '@vepari/auth-contracts';
import {
  BusinessLifecycleStage,
  IndianEntityType,
  UdyamKybStatus,
} from '@vepari/statutory-rules';
import { deleteField, doc, orderBy } from 'firebase/firestore';
import {
  getDocumentOrNull,
  getFirebaseAuth,
  listCollectionBounded,
  runFirestoreTransaction,
  serverNow,
  setDocumentSafe,
  sha256Hex,
} from '../../lib/firebase/index.ts';

export type BusinessPermission =
  | 'BUSINESS_UPDATE'
  | 'TEAM_MANAGE'
  | 'LEDGER_WRITE'
  | 'LEDGER_READ'
  | 'INVOICE_WRITE'
  | 'EXPENSE_WRITE'
  | 'CREDIT_WRITE'
  | 'DOCUMENT_WRITE'
  | 'CAPITAL_WRITE'
  | 'NETWORK_WRITE'
  | 'MENTORSHIP_WRITE'
  | 'AUDIT_READ';

/**
 * Canonical role-to-permission contract aligned 1:1 with `firestore.rules`.
 * Custom per-user permission overrides are intentionally deferred for this release.
 */
export const ROLE_MODULE_PERMISSIONS: Record<VepariRoleCode, readonly BusinessPermission[]> = {
  [VepariRoleCode.OWNER]: [
    'BUSINESS_UPDATE',
    'TEAM_MANAGE',
    'LEDGER_WRITE',
    'LEDGER_READ',
    'INVOICE_WRITE',
    'EXPENSE_WRITE',
    'CREDIT_WRITE',
    'DOCUMENT_WRITE',
    'CAPITAL_WRITE',
    'NETWORK_WRITE',
    'MENTORSHIP_WRITE',
    'AUDIT_READ',
  ],
  [VepariRoleCode.CO_FOUNDER]: [
    'BUSINESS_UPDATE',
    'TEAM_MANAGE',
    'LEDGER_WRITE',
    'LEDGER_READ',
    'INVOICE_WRITE',
    'EXPENSE_WRITE',
    'CREDIT_WRITE',
    'DOCUMENT_WRITE',
    'CAPITAL_WRITE',
    'NETWORK_WRITE',
    'MENTORSHIP_WRITE',
    'AUDIT_READ',
  ],
  [VepariRoleCode.FINANCE_MGR]: [
    'LEDGER_WRITE',
    'LEDGER_READ',
    'INVOICE_WRITE',
    'EXPENSE_WRITE',
    'CREDIT_WRITE',
    'DOCUMENT_WRITE',
    'CAPITAL_WRITE',
    'AUDIT_READ',
  ],
  [VepariRoleCode.ACCOUNTANT_CA]: [
    'LEDGER_WRITE',
    'LEDGER_READ',
    'EXPENSE_WRITE',
    'DOCUMENT_WRITE',
    'AUDIT_READ',
  ],
  [VepariRoleCode.INVENTORY_OPS]: [],
  [VepariRoleCode.SALES_STAFF]: ['INVOICE_WRITE', 'NETWORK_WRITE'],
  [VepariRoleCode.MENTOR]: ['LEDGER_READ'],
  [VepariRoleCode.INVESTOR]: ['LEDGER_READ'],
  [VepariRoleCode.SUPPORT_AGENT]: ['AUDIT_READ'],
};

const ROLE_PERMISSION_MATRIX = ROLE_MODULE_PERMISSIONS;

export function computeFiscalYearCode(date: Date, fiscalStartMonth: number): string {
  const safeMonth =
    Number.isInteger(fiscalStartMonth) && fiscalStartMonth >= 1 && fiscalStartMonth <= 12
      ? fiscalStartMonth
      : 4;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const startYear = month >= safeMonth ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `FY${startYear}-${endYearShort}`;
}

export interface BusinessRecord {
  readonly id: string;
  readonly ownerUid: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly baseCurrency: 'INR';
  readonly fiscalStartMonth: number;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export interface BusinessMemoryProfileRecord {
  readonly businessId: string;
  readonly udyamStatus: UdyamKybStatus;
  readonly sector?: string;
  readonly city?: string;
  readonly stateCode?: string;
  readonly updatedAt?: unknown;
}

export interface BusinessCounterpartyRecord {
  readonly id?: string;
  readonly businessId: string;
  readonly kind: 'CUSTOMER' | 'SUPPLIER';
  readonly name: string;
  readonly creditLimitPaise: number;
  readonly outstandingPaise: number;
  readonly paymentTermsDays?: number;
  readonly isActive: boolean;
  readonly updatedAt?: unknown;
}

export interface BusinessDocumentMetadata {
  readonly id?: string;
  readonly businessId: string;
  readonly title: string;
  readonly category: 'COMPLIANCE' | 'INVOICE' | 'AGREEMENT' | 'LICENCE' | 'IDENTITY' | 'OTHER';
  readonly docNumber?: string;
  readonly issuer?: string;
  readonly issueDate?: string;
  readonly expiryDate?: string;
  readonly status?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'ARCHIVED';
  readonly version?: number;
  readonly notes?: string;
  readonly checklistKey?: string;
  readonly sharedWithRoles?: readonly VepariRoleCode[];
  readonly storagePath?: string;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export interface CreateBusinessInput {
  readonly businessId: string;
  readonly legalName: string;
  readonly entityType: IndianEntityType;
  readonly lifecycleStage: BusinessLifecycleStage;
  readonly fiscalStartMonth?: number;
  readonly sector?: string;
  readonly city?: string;
  readonly stateCode?: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function hasBusinessPermission(
  role: VepariRoleCode,
  permission: BusinessPermission,
): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}

export function validateCreateBusinessInput(
  input: CreateBusinessInput,
): { ok: true; value: Required<Pick<CreateBusinessInput, 'businessId' | 'legalName' | 'entityType' | 'lifecycleStage' | 'fiscalStartMonth'>> & CreateBusinessInput } | { ok: false; message: string } {
  if (!VALID_ID_REGEX.test(input.businessId)) {
    return { ok: false, message: 'Business ID must contain 1–128 alphanumeric, underscore, or hyphen characters.' };
  }
  const legalName = input.legalName.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
  if (legalName.length < 2 || legalName.length > 200) {
    return { ok: false, message: 'Legal name must be between 2 and 200 characters.' };
  }
  if (!Object.values(IndianEntityType).includes(input.entityType)) {
    return { ok: false, message: 'Unsupported Indian entity type.' };
  }
  if (!Object.values(BusinessLifecycleStage).includes(input.lifecycleStage)) {
    return { ok: false, message: 'Unsupported business lifecycle stage.' };
  }
  const fiscalStartMonth = input.fiscalStartMonth ?? 4;
  if (!Number.isInteger(fiscalStartMonth) || fiscalStartMonth < 1 || fiscalStartMonth > 12) {
    return { ok: false, message: 'Fiscal start month must be an integer between 1 and 12.' };
  }
  if (input.stateCode !== undefined && input.stateCode !== '' && !/^[0-9]{2}$/.test(input.stateCode)) {
    return { ok: false, message: 'State code must be a 2-digit GST state code.' };
  }
  return {
    ok: true,
    value: {
      ...input,
      legalName,
      fiscalStartMonth,
    },
  };
}

export async function createBusinessAtomically(
  input: CreateBusinessInput,
): Promise<{ ok: true; businessId: string } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to create a business.' };
  }

  const validated = validateCreateBusinessInput(input);
  if (!validated.ok) return validated;

  const { businessId, legalName, entityType, lifecycleStage, fiscalStartMonth, sector, city, stateCode } =
    validated.value;
  const payloadHash = await sha256Hex(
    JSON.stringify({ businessId, ownerUid: user.uid, legalName, entityType, lifecycleStage }),
  );
  const fiscalYearCode = computeFiscalYearCode(new Date(), fiscalStartMonth);
  const now = serverNow();

  await runFirestoreTransaction(`businesses/${businessId}`, async (tx, db) => {
    tx.set(doc(db, 'businesses', businessId), {
      id: businessId,
      ownerUid: user.uid,
      legalName,
      entityType,
      lifecycleStage,
      baseCurrency: 'INR',
      fiscalStartMonth,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', businessId, 'members', user.uid), {
      uid: user.uid,
      businessId,
      role: VepariRoleCode.OWNER,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    });

    tx.set(doc(db, 'users', user.uid, 'memberships', businessId), {
      uid: user.uid,
      businessId,
      legalName,
      entityType,
      lifecycleStage,
      role: VepariRoleCode.OWNER,
      status: 'ACTIVE',
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', businessId, 'profile', 'memory'), {
      businessId,
      udyamStatus: UdyamKybStatus.SELF_DECLARED,
      ...(sector ? { sector: sector.trim().slice(0, 120) } : {}),
      ...(city ? { city: city.trim().slice(0, 100) } : {}),
      ...(stateCode ? { stateCode } : {}),
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', businessId, 'settings', 'fiscal_default'), {
      businessId,
      fiscalYearCode,
      periodStatus: 'OPEN',
      updatedAt: now,
    });

    tx.set(doc(db, 'businesses', businessId, 'activityLogs', `init_${businessId}`), {
      businessId,
      actorUid: user.uid,
      action: 'BUSINESS_CREATED',
      entityType: 'Business',
      entityId: businessId,
      payloadHash,
      createdAt: now,
    });
  });

  return { ok: true, businessId };
}

export async function getBusiness(businessId: string): Promise<BusinessRecord | null> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  return getDocumentOrNull<BusinessRecord>(`businesses/${businessId}`);
}

export async function getBusinessMemoryProfile(
  businessId: string,
): Promise<BusinessMemoryProfileRecord | null> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  return getDocumentOrNull<BusinessMemoryProfileRecord>(`businesses/${businessId}/profile/memory`);
}

export async function updateBusinessMemoryProfile(
  businessId: string,
  patch: Partial<Omit<BusinessMemoryProfileRecord, 'businessId' | 'updatedAt'>>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const payload: Record<string, unknown> = {
    businessId,
    udyamStatus: patch.udyamStatus ?? UdyamKybStatus.SELF_DECLARED,
    updatedAt: serverNow(),
  };
  if (patch.sector !== undefined) {
    const cleanSector = patch.sector.trim().slice(0, 120);
    payload.sector = cleanSector ? cleanSector : deleteField();
  }
  if (patch.city !== undefined) {
    const cleanCity = patch.city.trim().slice(0, 100);
    payload.city = cleanCity ? cleanCity : deleteField();
  }
  if (patch.stateCode !== undefined) {
    const cleanState = patch.stateCode.trim();
    if (!cleanState) {
      payload.stateCode = deleteField();
    } else if (/^[0-9]{2}$/.test(cleanState)) {
      payload.stateCode = cleanState;
    }
  }
  await setDocumentSafe(`businesses/${businessId}/profile/memory`, payload, { merge: true });
}

export async function listBusinessCounterparties(
  businessId: string,
  kind: 'CUSTOMER' | 'SUPPLIER',
  pageSize = 20,
): Promise<{ items: BusinessCounterpartyRecord[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const sub = kind === 'CUSTOMER' ? 'customers' : 'suppliers';
  return listCollectionBounded<BusinessCounterpartyRecord>(
    `businesses/${businessId}/${sub}`,
    [orderBy('updatedAt', 'desc')],
    pageSize,
  );
}

export async function upsertBusinessCounterparty(
  businessId: string,
  counterpartyId: string,
  record: Omit<BusinessCounterpartyRecord, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(counterpartyId)) {
    throw new Error('Invalid business or counterparty ID.');
  }
  if (
    !Number.isSafeInteger(record.creditLimitPaise) ||
    record.creditLimitPaise < 0 ||
    !Number.isSafeInteger(record.outstandingPaise) ||
    record.outstandingPaise < 0
  ) {
    throw new Error('Counterparty amounts must be non-negative integer paise.');
  }
  const sub = record.kind === 'CUSTOMER' ? 'customers' : 'suppliers';
  await setDocumentSafe(`businesses/${businessId}/${sub}/${counterpartyId}`, {
    businessId,
    kind: record.kind,
    name: record.name.trim().slice(0, 160),
    creditLimitPaise: record.creditLimitPaise,
    outstandingPaise: record.outstandingPaise,
    ...(record.paymentTermsDays !== undefined
      ? { paymentTermsDays: Math.max(0, Math.floor(record.paymentTermsDays)) }
      : {}),
    isActive: record.isActive,
    updatedAt: serverNow(),
  });
}

export async function listBusinessDocuments(
  businessId: string,
  pageSize = 20,
): Promise<{ items: BusinessDocumentMetadata[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  return listCollectionBounded<BusinessDocumentMetadata>(
    `businesses/${businessId}/documents`,
    [orderBy('createdAt', 'desc')],
    pageSize,
  );
}

export async function addBusinessDocumentRef(
  businessId: string,
  documentId: string,
  title: string,
  category: BusinessDocumentMetadata['category'],
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(documentId)) {
    throw new Error('Invalid business or document ID.');
  }
  await setDocumentSafe(`businesses/${businessId}/documents/${documentId}`, {
    businessId,
    title: title.trim().slice(0, 160),
    category,
    createdAt: serverNow(),
  });
}
