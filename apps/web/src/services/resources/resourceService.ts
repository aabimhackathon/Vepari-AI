import { collection, getDocs, limit, orderBy, query, where, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseFirestore,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import type { AdminRoleCode } from '../auth/authService.ts';
import { isValidHttpsUrl, isValidSlug, type EditorialWorkflowStatus } from '../cms/cmsService.ts';

export type PublicResourceCategory =
  | 'BUSINESS_GUIDES'
  | 'KNOWLEDGE_CENTRE'
  | 'ENTREPRENEURSHIP'
  | 'FINANCE_AND_ACCOUNTING'
  | 'BANKING_AND_CREDIT'
  | 'GOVERNMENT_SCHEMES'
  | 'COMPLIANCE'
  | 'TEMPLATES';

export interface PublicResourceRecord {
  readonly slug: string;
  readonly title: string;
  readonly category: PublicResourceCategory;
  readonly summary: string;
  readonly body: string;
  readonly version: string;
  readonly status: EditorialWorkflowStatus;
  readonly documentFormat?: string;
  readonly documentUrl?: string;
  readonly updatedAt?: unknown;
}

export interface ResourceWriteInput {
  readonly slug: string;
  readonly title: string;
  readonly category: PublicResourceCategory;
  readonly summary: string;
  readonly body: string;
  readonly version: string;
  readonly documentFormat?: string;
  readonly documentUrl?: string;
}

const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
const VALID_CATEGORIES = new Set<PublicResourceCategory>([
  'BUSINESS_GUIDES',
  'KNOWLEDGE_CENTRE',
  'ENTREPRENEURSHIP',
  'FINANCE_AND_ACCOUNTING',
  'BANKING_AND_CREDIT',
  'GOVERNMENT_SCHEMES',
  'COMPLIANCE',
  'TEMPLATES',
]);

export function validateResourceInput(
  input: ResourceWriteInput,
): { ok: true; value: ResourceWriteInput } | { ok: false; message: string } {
  const slug = input.slug.trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return { ok: false, message: 'Resource slug must be lowercase alphanumeric hyphen-separated.' };
  }
  if (!VALID_CATEGORIES.has(input.category)) {
    return { ok: false, message: 'Unsupported resource category.' };
  }
  const title = input.title.trim();
  const summary = input.summary.trim();
  const body = input.body.trim();
  if (title.length < 3 || title.length > 200) {
    return { ok: false, message: 'Title must be between 3 and 200 characters.' };
  }
  if (summary.length < 10 || summary.length > 500) {
    return { ok: false, message: 'Summary must be between 10 and 500 characters.' };
  }
  if (body.length < 20 || body.length > 40000) {
    return { ok: false, message: 'Body must be between 20 and 40,000 characters.' };
  }
  if (!SEMVER_REGEX.test(input.version)) {
    return { ok: false, message: 'Resource version must use semantic versioning (e.g. 1.0.0).' };
  }
  if (input.documentUrl && !isValidHttpsUrl(input.documentUrl)) {
    return { ok: false, message: 'Resource document URL must use https://.' };
  }

  return {
    ok: true,
    value: {
      ...input,
      slug,
      title,
      summary,
      body,
      documentFormat: input.documentFormat?.trim().slice(0, 64),
    },
  };
}

export async function listPublishedResources(
  category?: PublicResourceCategory,
  maxItems = 20,
): Promise<PublicResourceRecord[] | null> {
  const db = getFirebaseFirestore();
  if (!db) return null;

  try {
    const constraints: QueryConstraint[] = [where('status', '==', 'PUBLISHED')];
    if (category) {
      constraints.push(where('category', '==', category));
    }
    constraints.push(orderBy('updatedAt', 'desc'), limit(Math.min(Math.max(1, maxItems), 50)));

    const snap = await getDocs(query(collection(db, 'publicResources'), ...constraints));
    if (snap.empty) return null;
    return snap.docs.map((d) => d.data() as PublicResourceRecord);
  } catch {
    return null;
  }
}

export async function getPublishedResourceBySlug(slug: string): Promise<PublicResourceRecord | null> {
  if (!isValidSlug(slug)) return null;
  const db = getFirebaseFirestore();
  if (!db) return null;

  try {
    const snap = await getDocs(
      query(
        collection(db, 'publicResources'),
        where('status', '==', 'PUBLISHED'),
        where('slug', '==', slug),
        limit(1),
      ),
    );
    if (snap.empty) return null;
    return snap.docs[0].data() as PublicResourceRecord;
  } catch {
    return null;
  }
}

export async function createResourceDraft(
  docId: string,
  input: ResourceWriteInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    return { ok: false, message: 'Invalid resource ID.' };
  }
  const validated = validateResourceInput(input);
  if (!validated.ok) return validated;

  await setDocumentSafe(`publicResources/${docId}`, {
    ...validated.value,
    status: 'DRAFT',
    updatedAt: serverNow(),
  });
  return { ok: true };
}

export async function publishResource(docId: string, adminRole: AdminRoleCode): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    throw new Error('Invalid resource ID.');
  }
  if (adminRole !== 'SUPER_ADMIN' && adminRole !== 'CONTENT_PUBLISHER') {
    throw new Error(`Role ${adminRole} is not permitted to publish resources.`);
  }
  await updateDocumentSafe(`publicResources/${docId}`, {
    status: 'PUBLISHED',
    updatedAt: serverNow(),
  });
}
