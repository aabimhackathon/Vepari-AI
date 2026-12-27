import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type FieldValue,
  type Firestore,
  type QueryConstraint,
  type SetOptions,
  type Transaction,
} from 'firebase/firestore';
import { getFirebaseFirestore, handleFirestoreError } from './client.ts';
import { OperationType } from './firebaseErrors.ts';

export const DEFAULT_QUERY_LIMIT = 20;
export const MAX_QUERY_LIMIT = 50;
export const HARD_MAX_QUERY_LIMIT = 500;

export function clampPageSize(requested?: number, max = MAX_QUERY_LIMIT): number {
  const safeMax =
    typeof max === 'number' && Number.isFinite(max) && max >= 1
      ? Math.min(Math.floor(max), HARD_MAX_QUERY_LIMIT)
      : MAX_QUERY_LIMIT;
  if (typeof requested !== 'number' || !Number.isFinite(requested) || requested < 1) {
    return Math.min(DEFAULT_QUERY_LIMIT, safeMax);
  }
  return Math.min(Math.floor(requested), safeMax);
}

export function requireFirestore(): Firestore {
  const db = getFirebaseFirestore();
  if (!db) {
    throw new Error('Firebase Firestore is not configured in this environment.');
  }
  return db;
}

export function docRef(db: Firestore, path: string): DocumentReference<DocumentData> {
  return doc(db, path);
}

export function colRef(db: Firestore, path: string): CollectionReference<DocumentData> {
  return collection(db, path);
}

export async function getDocumentOrNull<T>(path: string): Promise<T | null> {
  const db = getFirebaseFirestore();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, path));
    return snap.exists() ? (snap.data() as T) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listCollectionBounded<T>(
  collectionPath: string,
  constraints: readonly QueryConstraint[],
  pageSize = DEFAULT_QUERY_LIMIT,
  maxLimit = MAX_QUERY_LIMIT,
): Promise<{ items: T[]; hasMore: boolean }> {
  const db = getFirebaseFirestore();
  if (!db) return { items: [], hasMore: false };
  const safeLimit = clampPageSize(pageSize, maxLimit);
  try {
    const q = query(collection(db, collectionPath), ...constraints, limit(safeLimit + 1));
    const snapshot = await getDocs(q);
    const docs = snapshot.docs
      .slice(0, safeLimit)
      .map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }) as T);
    return {
      items: docs,
      hasMore: snapshot.docs.length > safeLimit,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function assertOnlineForWrite(operationLabel: string): void {
  if (isBrowserOffline()) {
    const err = new Error(`Cannot perform ${operationLabel} while the browser appears offline.`) as Error & {
      code: string;
    };
    err.code = 'firebase/offline-sensitive-blocked';
    throw err;
  }
}

export async function setDocumentSafe(
  path: string,
  data: Record<string, unknown>,
  options?: SetOptions,
): Promise<void> {
  assertOnlineForWrite(`write to ${path}`);
  const db = requireFirestore();
  try {
    if (options) {
      await setDoc(doc(db, path), data, options);
    } else {
      await setDoc(doc(db, path), data);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createDocumentSafe(
  path: string,
  data: Record<string, unknown>,
): Promise<void> {
  assertOnlineForWrite(`create at ${path}`);
  const db = requireFirestore();
  try {
    await setDoc(doc(db, path), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDocumentSafe(
  path: string,
  patch: Record<string, unknown>,
): Promise<void> {
  assertOnlineForWrite(`update at ${path}`);
  const db = requireFirestore();
  try {
    await updateDoc(doc(db, path), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDocumentSafe(path: string): Promise<void> {
  assertOnlineForWrite(`delete at ${path}`);
  const db = requireFirestore();
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function runFirestoreTransaction<T>(
  pathLabel: string,
  fn: (tx: Transaction, db: Firestore) => Promise<T>,
): Promise<T> {
  assertOnlineForWrite(`transaction on ${pathLabel}`);
  const db = requireFirestore();
  try {
    return await runTransaction(db, (tx) => fn(tx, db));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathLabel);
  }
}

export function serverNow(): FieldValue {
  return serverTimestamp();
}

/**
 * Deterministic SHA-256 hex digest using Web Crypto when available,
 * with a pure-JS RFC 6234 fallback for non-secure test contexts.
 */
export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256SyncFallback(input);
}

export function sha256SyncFallback(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}
