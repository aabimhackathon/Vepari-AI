import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface AppletConfig {
  readonly projectId: string;
  readonly firestoreDatabaseId: string;
  readonly apiKey: string;
}

const configPath = resolve(process.cwd(), 'firebase-applet-config.json');
const appletConfig = JSON.parse(readFileSync(configPath, 'utf8')) as AppletConfig;

export const EMULATOR_PROJECT_ID = appletConfig.projectId.trim();
export const EMULATOR_DATABASE_ID = appletConfig.firestoreDatabaseId.trim();
export const EMULATOR_API_KEY = appletConfig.apiKey.trim() || 'demo-api-key';

const rawAuthHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() || '127.0.0.1:9099';
const rawFirestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim() || '127.0.0.1:8080';

function assertLocalHost(label: string, hostPort: string): string {
  const normalized = hostPort.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const hostname = normalized.split(':')[0] ?? '';
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
    throw new Error(
      `[E2E SAFETY ABORT] ${label} host "${hostPort}" is not local (127.0.0.1/localhost). Refusing to run against non-local backend.`,
    );
  }
  return normalized;
}

export const AUTH_HOST = assertLocalHost('Auth emulator', rawAuthHost);
export const FIRESTORE_HOST = assertLocalHost('Firestore emulator', rawFirestoreHost);

const AUTH_BASE = `http://${AUTH_HOST}`;
const FIRESTORE_DOC_ROOT = `http://${FIRESTORE_HOST}/v1/projects/${EMULATOR_PROJECT_ID}/databases/${EMULATOR_DATABASE_ID}/documents`;
const OWNER_HEADERS = {
  Authorization: 'Bearer owner',
  'Content-Type': 'application/json',
};

export interface OobCodeEntry {
  readonly email: string;
  readonly requestType: 'VERIFY_EMAIL' | 'PASSWORD_RESET' | string;
  readonly oobCode: string;
  readonly oobLink: string;
}

export interface SeededUser {
  readonly uid: string;
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values: FirestoreValue[] } }
  | { mapValue: { fields: Record<string, FirestoreValue> } };

export function toFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export async function assertEmulatorsReachable(): Promise<void> {
  try {
    const [authRes, fsRes] = await Promise.all([
      fetch(`${AUTH_BASE}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/config`),
      fetch(`http://${FIRESTORE_HOST}/`),
    ]);
    if (!authRes.ok && authRes.status !== 404) {
      throw new Error(`Auth emulator returned HTTP ${authRes.status}`);
    }
    if (!fsRes.ok && fsRes.status !== 404) {
      throw new Error(`Firestore emulator returned HTTP ${fsRes.status}`);
    }
  } catch (err) {
    throw new Error(
      `Local Firebase emulators are not reachable at ${AUTH_HOST} / ${FIRESTORE_HOST}. Start them with "pnpm run test:e2e:emulator". Cause: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

export async function clearAllEmulators(): Promise<void> {
  await assertEmulatorsReachable();
  const [authClear, fsClear] = await Promise.all([
    fetch(`${AUTH_BASE}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/accounts`, {
      method: 'DELETE',
    }),
    fetch(
      `http://${FIRESTORE_HOST}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/databases/${EMULATOR_DATABASE_ID}/documents`,
      { method: 'DELETE' },
    ),
  ]);
  if (!authClear.ok) {
    throw new Error(`Failed to clear Auth emulator: HTTP ${authClear.status}`);
  }
  if (!fsClear.ok) {
    throw new Error(`Failed to clear Firestore emulator: HTTP ${fsClear.status}`);
  }
}

export async function seedFirestoreDocument(
  documentPath: string,
  data: Record<string, unknown>,
): Promise<void> {
  const cleanPath = documentPath.replace(/^\/+/, '');
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      fields[key] = toFirestoreValue(val);
    }
  }
  const res = await fetch(`${FIRESTORE_DOC_ROOT}/${cleanPath}`, {
    method: 'PATCH',
    headers: OWNER_HEADERS,
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to seed Firestore doc "${cleanPath}": HTTP ${res.status} ${body}`);
  }
}

export async function getFirestoreDocument(
  documentPath: string,
): Promise<Record<string, unknown> | null> {
  const cleanPath = documentPath.replace(/^\/+/, '');
  const res = await fetch(`${FIRESTORE_DOC_ROOT}/${cleanPath}`, {
    headers: { Authorization: 'Bearer owner' },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed to read Firestore doc "${cleanPath}": HTTP ${res.status}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

export async function ensureTestConnectionDoc(): Promise<void> {
  await seedFirestoreDocument('test/connection', { ok: true, env: 'e2e-emulator' });
}

export async function fetchLatestOobCode(
  email: string,
  requestType: 'VERIFY_EMAIL' | 'PASSWORD_RESET',
): Promise<OobCodeEntry | null> {
  const res = await fetch(`${AUTH_BASE}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/oobCodes`);
  if (!res.ok) {
    throw new Error(`Failed to fetch emulator oobCodes: HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { oobCodes?: OobCodeEntry[] };
  const normalized = email.trim().toLowerCase();
  const matches = (payload.oobCodes ?? []).filter(
    (entry) =>
      entry.email.toLowerCase() === normalized &&
      entry.requestType === requestType,
  );
  return matches.length > 0 ? matches[matches.length - 1]! : null;
}

export async function waitForOobCode(
  email: string,
  requestType: 'VERIFY_EMAIL' | 'PASSWORD_RESET',
  timeoutMs = 6000,
): Promise<OobCodeEntry | null> {
  const deadline = Date.now() + timeoutMs;
  let latest = await fetchLatestOobCode(email, requestType);
  while (!latest && Date.now() < deadline) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
    latest = await fetchLatestOobCode(email, requestType);
  }
  return latest;
}

export async function verifyEmailViaEmulatorOob(email: string): Promise<boolean> {
  const entry = await waitForOobCode(email, 'VERIFY_EMAIL');
  if (!entry?.oobLink) {
    return false;
  }
  const res = await fetch(entry.oobLink);
  return res.ok;
}

export async function seedVerifiedAuthUser(params: {
  email: string;
  password: string;
  displayName: string;
  adminRole?: 'SUPER_ADMIN' | 'CONTENT_PUBLISHER' | 'CONTENT_EDITOR' | 'ENQUIRY_MANAGER';
}): Promise<SeededUser> {
  const signUpRes = await fetch(
    `${AUTH_BASE}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(EMULATOR_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email,
        password: params.password,
        displayName: params.displayName,
        returnSecureToken: true,
      }),
    },
  );
  if (!signUpRes.ok) {
    const body = await signUpRes.text();
    throw new Error(`Failed to seed Auth user "${params.email}": HTTP ${signUpRes.status} ${body}`);
  }
  const created = (await signUpRes.json()) as { localId: string };
  const uid = created.localId;

  const updateRes = await fetch(
    `${AUTH_BASE}/identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(EMULATOR_API_KEY)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({
        localId: uid,
        emailVerified: true,
        displayName: params.displayName,
      }),
    },
  );
  if (!updateRes.ok) {
    const body = await updateRes.text();
    throw new Error(`Failed to mark "${params.email}" verified: HTTP ${updateRes.status} ${body}`);
  }

  const now = new Date();
  await seedFirestoreDocument(`users/${uid}`, {
    uid,
    email: params.email.trim().toLowerCase(),
    displayName: params.displayName,
    accountStatus: 'ACTIVE',
    preferredLanguage: 'en-IN',
    themePreference: 'system',
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  });

  if (params.adminRole) {
    await seedFirestoreDocument(`admins/${uid}`, {
      role: params.adminRole,
      createdAt: now,
    });
  }

  return {
    uid,
    email: params.email,
    password: params.password,
    displayName: params.displayName,
  };
}

export async function seedBaselinePublicContent(): Promise<void> {
  const now = new Date();
  await ensureTestConnectionDoc();

  await seedFirestoreDocument('publicAnnouncements/vepari-e2e-launch-note', {
    slug: 'vepari-e2e-launch-note',
    category: 'ANNOUNCEMENTS',
    status: 'PUBLISHED',
    published: true,
    title: 'Vepari AI Platform Readiness Update',
    summary: 'Structured double-entry accounting, Paperwork Vault, and Business Growth Network update.',
    body: 'Verified public announcement seeded strictly in the local Firebase emulator for E2E verification.',
    seoTitle: 'Vepari AI Platform Readiness Update',
    seoDescription: 'Structured double-entry accounting, Paperwork Vault, and Business Growth Network update for MSMEs.',
    publishedAt: now,
    updatedAt: now,
  });

  await seedFirestoreDocument('publicFundingOpportunities/opp-mudra-e2e', {
    id: 'opp-mudra-e2e',
    title: 'PMMY Mudra Shishu Working Capital (Indicative)',
    provider: 'Scheduled Public Sector Banks',
    type: 'GOVT_SCHEME',
    status: 'PUBLISHED',
    summary: 'Collateral-free micro enterprise working capital scheme reference entry.',
    minAmountPaise: 5_000_000,
    maxAmountPaise: 50_000_000,
    eligibleEntities: ['SOLE_PROPRIETORSHIP', 'PARTNERSHIP_FIRM', 'LLP', 'PRIVATE_LIMITED'],
    requiresUdyam: true,
    requiresPositiveProfit: false,
    indicativeRateText: 'Indicative 8.5% – 12.0% p.a.',
    updatedAt: now,
  });

  await seedFirestoreDocument('publicMentors/mentor-e2e-1', {
    uid: 'mentor-e2e-1',
    displayName: 'Meera Krishnan',
    headline: 'MSME Working Capital & GST Advisory Specialist',
    bio: '14 years advising manufacturing and retail MSMEs across Tamil Nadu and Karnataka.',
    city: 'Coimbatore',
    experienceYears: 14,
    expertise: ['GST', 'Working Capital', 'Retail Ops'],
    languages: ['English', 'Tamil'],
    status: 'APPROVED',
    verified: true,
    updatedAt: now,
  });
}
