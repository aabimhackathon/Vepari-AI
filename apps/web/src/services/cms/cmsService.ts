import { collection, getDocs, limit, orderBy, query, where, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseFirestore,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import type { AdminRoleCode } from '../auth/authService.ts';

import {
  canTransitionCmsStatus,
  isValidHttpsUrl,
  isValidSlug,
  SLUG_REGEX,
  validateCmsArticleInput,
  type AnnouncementCategory,
  type CmsArticleWriteInput,
  type EditorialWorkflowStatus,
} from './cmsValidation.ts';

export {
  canTransitionCmsStatus,
  isValidHttpsUrl,
  isValidSlug,
  SLUG_REGEX,
  validateCmsArticleInput,
  type AnnouncementCategory,
  type CmsArticleWriteInput,
  type EditorialWorkflowStatus,
};

export interface PublicCmsArticleSummary {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly category: AnnouncementCategory;
  readonly coverImageUrl: string | null;
  readonly coverImageAlt: string | null;
  readonly authorAttribution: string | null;
  readonly publishedAt: string | null;
  readonly updatedAt: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
}

export interface PublicCmsArticleDetail extends PublicCmsArticleSummary {
  readonly body: string;
}

const ROUTE_CATEGORY_MAP: Record<string, AnnouncementCategory> = {
  announcements: 'ANNOUNCEMENTS',
  'product-updates': 'PRODUCT_UPDATES',
  events: 'EVENTS',
  media: 'MEDIA',
};

function toIsoStringOrNull(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function mapDocToSummary(raw: Record<string, unknown>): PublicCmsArticleSummary {
  return {
    slug: String(raw.slug ?? ''),
    title: String(raw.title ?? ''),
    summary: String(raw.summary ?? ''),
    category: (raw.category as AnnouncementCategory) ?? 'ANNOUNCEMENTS',
    coverImageUrl: typeof raw.coverImageUrl === 'string' ? raw.coverImageUrl : null,
    coverImageAlt: typeof raw.coverImageAlt === 'string' ? raw.coverImageAlt : null,
    authorAttribution: typeof raw.authorAttribution === 'string' ? raw.authorAttribution : null,
    publishedAt: toIsoStringOrNull(raw.publishedAt),
    updatedAt: toIsoStringOrNull(raw.updatedAt) ?? new Date(0).toISOString(),
    seoTitle: String(raw.seoTitle ?? raw.title ?? ''),
    seoDescription: String(raw.seoDescription ?? raw.summary ?? ''),
  };
}

/**
 * Fetches ONLY published public updates (`status == 'PUBLISHED' && published == true`).
 * Returns `null` when Firestore is unconfigured or offline so the UI preserves its
 * honest `Verified Static Log` fallback.
 */
export async function fetchPublishedUpdates(
  category?: string,
): Promise<PublicCmsArticleSummary[] | null> {
  const db = getFirebaseFirestore();
  if (!db) return null;

  try {
    const constraints: QueryConstraint[] = [
      where('status', '==', 'PUBLISHED'),
      where('published', '==', true),
    ];

    if (category && category !== 'all') {
      const mappedCategory = ROUTE_CATEGORY_MAP[category.toLowerCase()];
      if (mappedCategory) {
        constraints.push(where('category', '==', mappedCategory));
      }
    }

    constraints.push(orderBy('publishedAt', 'desc'), limit(20));

    const snap = await getDocs(query(collection(db, 'publicAnnouncements'), ...constraints));
    if (snap.empty) {
      return null;
    }
    return snap.docs.map((d) => mapDocToSummary(d.data() as Record<string, unknown>));
  } catch {
    return null;
  }
}

export async function fetchPublishedArticle(slug: string): Promise<PublicCmsArticleDetail | null> {
  if (!isValidSlug(slug)) return null;
  const db = getFirebaseFirestore();
  if (!db) return null;

  try {
    const snap = await getDocs(
      query(
        collection(db, 'publicAnnouncements'),
        where('status', '==', 'PUBLISHED'),
        where('published', '==', true),
        where('slug', '==', slug),
        limit(1),
      ),
    );
    if (snap.empty) return null;
    const raw = snap.docs[0].data() as Record<string, unknown>;
    return {
      ...mapDocToSummary(raw),
      body: String(raw.body ?? ''),
    };
  } catch {
    return null;
  }
}

export async function createCmsAnnouncementDraft(
  docId: string,
  input: CmsArticleWriteInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    return { ok: false, message: 'Invalid announcement document ID.' };
  }
  const validated = validateCmsArticleInput(input);
  if (!validated.ok) return validated;

  await setDocumentSafe(`publicAnnouncements/${docId}`, {
    ...validated.value,
    status: 'DRAFT',
    published: false,
    updatedAt: serverNow(),
  });
  return { ok: true };
}

export async function transitionCmsAnnouncementStatus(
  docId: string,
  currentStatus: EditorialWorkflowStatus,
  nextStatus: EditorialWorkflowStatus,
  adminRole: AdminRoleCode,
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    throw new Error('Invalid announcement ID.');
  }
  if (!canTransitionCmsStatus(currentStatus, nextStatus, adminRole)) {
    throw new Error(`Role ${adminRole} cannot transition CMS entry from ${currentStatus} to ${nextStatus}.`);
  }
  const patch: Record<string, unknown> = {
    status: nextStatus,
    published: nextStatus === 'PUBLISHED',
    updatedAt: serverNow(),
  };
  if (nextStatus === 'PUBLISHED') {
    patch.publishedAt = serverNow();
  }
  await updateDocumentSafe(`publicAnnouncements/${docId}`, patch);
}
