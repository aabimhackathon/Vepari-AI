import { doc, orderBy, setDoc, where, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseFirestore,
  isFirebaseUnavailableError,
  listCollectionBounded,
  mapFirestoreError,
  serverNow,
  sha256Hex,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import {
  canTransitionEnquiryStatus,
  CURRENT_CONSENT_VERSION,
  ENQUIRY_REFERENCE_REGEX,
  generateEnquiryReferenceCode,
  parsePublicEnquiryInput,
  sanitizeMultiline,
  sanitizeSingleLine,
  type EnquiryChannelCode,
  type EnquiryStatus,
  type EnquirySubmitPayload,
  type ValidatedEnquiryInput,
} from './enquiryValidation.ts';

export {
  canTransitionEnquiryStatus,
  CURRENT_CONSENT_VERSION,
  ENQUIRY_REFERENCE_REGEX,
  generateEnquiryReferenceCode,
  parsePublicEnquiryInput,
  sanitizeMultiline,
  sanitizeSingleLine,
  type EnquiryChannelCode,
  type EnquiryStatus,
  type EnquirySubmitPayload,
  type ValidatedEnquiryInput,
};

export interface PublicEnquiryRecord {
  readonly referenceCode: string;
  readonly channel: EnquiryChannelCode;
  readonly topic: string;
  readonly senderName: string;
  readonly senderEmail: string;
  readonly message: string;
  readonly consentGiven: boolean;
  readonly consentVersion: string;
  readonly dedupeHash: string;
  readonly status: EnquiryStatus;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

export type EnquirySubmitResult =
  | {
      readonly ok: true;
      readonly referenceCode: string;
      readonly emailNotificationStatus: 'NOT_CONFIGURED';
      readonly submittedAt: string;
    }
  | {
      readonly ok: false;
      readonly reason: 'UNAVAILABLE' | 'DUPLICATE' | 'VALIDATION' | 'ERROR';
      readonly message: string;
    };

/**
 * Client-side accidental duplicate-submission protection only (NOT server-side or
 * cross-visitor rate limiting). Stores only SHA-256 dedupe hashes and timestamps
 * in sessionStorage — never raw enquiry contents or personal data.
 */
export const ENQUIRY_DEDUPE_STORAGE_KEY = 'vepari:enquiry_dedupe_v1';
const ENQUIRY_DEDUPE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DEDUPE_ENTRIES = 25;
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;

const memoryFallbackCache = new Map<string, number>();

function getSafeSessionStorage(): Storage | null {
  try {
    const storage = (globalThis as { sessionStorage?: Storage }).sessionStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function pruneDedupeEntries(entries: Map<string, number>, nowMs: number): Map<string, number> {
  const valid = [...entries.entries()]
    .filter(
      ([hash, timestamp]) =>
        SHA256_HEX_REGEX.test(hash) &&
        Number.isFinite(timestamp) &&
        timestamp > 0 &&
        nowMs - timestamp < ENQUIRY_DEDUPE_TTL_MS,
    )
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_DEDUPE_ENTRIES);
  return new Map(valid);
}

function readSessionDedupeMap(nowMs: number): Map<string, number> {
  const storage = getSafeSessionStorage();
  if (!storage) {
    return pruneDedupeEntries(memoryFallbackCache, nowMs);
  }
  try {
    const raw = storage.getItem(ENQUIRY_DEDUPE_STORAGE_KEY);
    if (!raw) {
      return pruneDedupeEntries(memoryFallbackCache, nowMs);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return pruneDedupeEntries(memoryFallbackCache, nowMs);
    }
    const loaded = new Map<string, number>();
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'number') {
        loaded.set(key, value);
      }
    }
    return pruneDedupeEntries(loaded, nowMs);
  } catch {
    return pruneDedupeEntries(memoryFallbackCache, nowMs);
  }
}

function writeSessionDedupeMap(entries: Map<string, number>, nowMs: number): void {
  const pruned = pruneDedupeEntries(entries, nowMs);
  const storage = getSafeSessionStorage();
  if (storage) {
    try {
      storage.setItem(ENQUIRY_DEDUPE_STORAGE_KEY, JSON.stringify(Object.fromEntries(pruned)));
      memoryFallbackCache.clear();
      return;
    } catch {
      // Restricted storage or quota exceeded — degrade safely to in-memory cache.
    }
  }
  memoryFallbackCache.clear();
  for (const [k, v] of pruned.entries()) {
    memoryFallbackCache.set(k, v);
  }
}

export async function computeEnquiryDedupeHash(input: ValidatedEnquiryInput): Promise<string> {
  return sha256Hex(
    `${input.channel}|${input.senderEmail.toLowerCase()}|${input.topic.toLowerCase()}|${input.message}`,
  );
}

export function isSessionDuplicate(dedupeHash: string, nowMs = Date.now()): boolean {
  const entries = readSessionDedupeMap(nowMs);
  const previous = entries.get(dedupeHash);
  return previous !== undefined && nowMs - previous < ENQUIRY_DEDUPE_TTL_MS;
}

export function markSessionSubmitted(dedupeHash: string, nowMs = Date.now()): void {
  if (!SHA256_HEX_REGEX.test(dedupeHash)) {
    return;
  }
  const entries = readSessionDedupeMap(nowMs);
  entries.set(dedupeHash, nowMs);
  writeSessionDedupeMap(entries, nowMs);
}

export function clearSessionEnquiryCache(): void {
  memoryFallbackCache.clear();
  const storage = getSafeSessionStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(ENQUIRY_DEDUPE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}

export async function submitPublicEnquiry(
  payload: EnquirySubmitPayload,
): Promise<EnquirySubmitResult> {
  if (payload.website && payload.website.trim().length > 0) {
    return {
      ok: true,
      referenceCode: generateEnquiryReferenceCode(),
      emailNotificationStatus: 'NOT_CONFIGURED',
      submittedAt: new Date().toISOString(),
    };
  }

  const parsed = parsePublicEnquiryInput(payload);
  if (!parsed.ok) {
    return {
      ok: false,
      reason: 'VALIDATION',
      message: parsed.message,
    };
  }

  const dedupeHash = await computeEnquiryDedupeHash(parsed.value);
  if (isSessionDuplicate(dedupeHash)) {
    return {
      ok: false,
      reason: 'DUPLICATE',
      message: 'An identical enquiry was already submitted from this browser session.',
    };
  }

  const db = getFirebaseFirestore();
  if (!db) {
    return {
      ok: false,
      reason: 'UNAVAILABLE',
      message:
        'Firebase Firestore is not configured in this environment. Nothing was stored; you may open a prepared email draft instead.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      reason: 'UNAVAILABLE',
      message:
        'Your browser appears offline right now. Nothing was stored; you may open a prepared email draft instead.',
    };
  }

  const referenceCode = generateEnquiryReferenceCode();
  const now = serverNow();

  try {
    await setDoc(doc(db, 'publicEnquiries', referenceCode), {
      referenceCode,
      channel: parsed.value.channel,
      topic: parsed.value.topic,
      senderName: parsed.value.senderName,
      senderEmail: parsed.value.senderEmail,
      message: parsed.value.message,
      consentGiven: true,
      consentVersion: parsed.value.consentVersion,
      dedupeHash,
      status: 'NEW',
      createdAt: now,
      updatedAt: now,
    });

    markSessionSubmitted(dedupeHash);

    return {
      ok: true,
      referenceCode,
      emailNotificationStatus: 'NOT_CONFIGURED',
      submittedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (isFirebaseUnavailableError(error)) {
      return {
        ok: false,
        reason: 'UNAVAILABLE',
        message:
          'Cloud Firestore is unreachable or offline right now. Nothing was stored; you may open a prepared email draft instead.',
      };
    }
    const mapped = mapFirestoreError(error);
    if (mapped.code === 'permission-denied' || mapped.code === 'firestore/permission-denied') {
      return {
        ok: false,
        reason: 'ERROR',
        message:
          'Enquiry submission was rejected by Firestore security rules. Please check your entries or use the email draft option.',
      };
    }
    return {
      ok: false,
      reason: 'ERROR',
      message:
        'Could not confirm enquiry persistence with Cloud Firestore. Nothing was marked as submitted.',
    };
  }
}

export async function listPublicEnquiriesAdmin(
  options: {
    readonly status?: EnquiryStatus;
    readonly channel?: EnquiryChannelCode;
    readonly pageSize?: number;
  } = {},
): Promise<{ items: PublicEnquiryRecord[]; hasMore: boolean }> {
  const constraints: QueryConstraint[] = [];
  if (options.status) {
    constraints.push(where('status', '==', options.status));
  }
  if (options.channel) {
    constraints.push(where('channel', '==', options.channel));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  return listCollectionBounded<PublicEnquiryRecord>(
    'publicEnquiries',
    constraints,
    options.pageSize ?? 20,
  );
}

export async function updatePublicEnquiryStatus(
  referenceCode: string,
  currentStatus: EnquiryStatus,
  nextStatus: EnquiryStatus,
): Promise<void> {
  if (!ENQUIRY_REFERENCE_REGEX.test(referenceCode)) {
    throw new Error('Invalid enquiry reference code.');
  }
  if (!canTransitionEnquiryStatus(currentStatus, nextStatus)) {
    throw new Error(`Invalid enquiry transition from ${currentStatus} to ${nextStatus}.`);
  }
  await updateDocumentSafe(`publicEnquiries/${referenceCode}`, {
    status: nextStatus,
    updatedAt: serverNow(),
  });
}
