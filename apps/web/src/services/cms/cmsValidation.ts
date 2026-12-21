import type { AdminRoleCode } from '../auth/authService.ts';

export type AnnouncementCategory = 'ANNOUNCEMENTS' | 'PRODUCT_UPDATES' | 'EVENTS' | 'MEDIA';
export type EditorialWorkflowStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED';

export interface CmsArticleWriteInput {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly body: string;
  readonly category: AnnouncementCategory;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly authorAttribution?: string;
  readonly coverImageUrl?: string;
  readonly coverImageAlt?: string;
}

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTPS_URL_REGEX = /^https:\/\/.+/;

const WORKFLOW_TRANSITIONS: Record<EditorialWorkflowStatus, readonly EditorialWorkflowStatus[]> = {
  DRAFT: ['IN_REVIEW', 'PUBLISHED', 'ARCHIVED'],
  IN_REVIEW: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

export function isValidSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 140 && SLUG_REGEX.test(slug);
}

export function isValidHttpsUrl(url: string): boolean {
  return url.length >= 8 && url.length <= 500 && HTTPS_URL_REGEX.test(url);
}

export function canTransitionCmsStatus(
  from: EditorialWorkflowStatus,
  to: EditorialWorkflowStatus,
  adminRole: AdminRoleCode,
): boolean {
  if (!WORKFLOW_TRANSITIONS[from]?.includes(to)) {
    return false;
  }
  if ((to === 'PUBLISHED' || to === 'ARCHIVED') && adminRole === 'CONTENT_EDITOR') {
    return false;
  }
  return adminRole === 'SUPER_ADMIN' || adminRole === 'CONTENT_PUBLISHER' || adminRole === 'CONTENT_EDITOR';
}

export function validateCmsArticleInput(
  input: CmsArticleWriteInput,
): { ok: true; value: CmsArticleWriteInput } | { ok: false; message: string } {
  const slug = input.slug.trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return { ok: false, message: 'Slug must be lowercase alphanumeric hyphen-separated (2–140 chars).' };
  }
  const title = input.title.trim();
  const summary = input.summary.trim();
  const body = input.body.trim();
  const seoTitle = input.seoTitle.trim();
  const seoDescription = input.seoDescription.trim();

  if (title.length < 3 || title.length > 200) {
    return { ok: false, message: 'Title must be between 3 and 200 characters.' };
  }
  if (summary.length < 10 || summary.length > 500) {
    return { ok: false, message: 'Summary must be between 10 and 500 characters.' };
  }
  if (body.length < 20 || body.length > 40000) {
    return { ok: false, message: 'Body must be between 20 and 40,000 characters.' };
  }
  if (seoTitle.length < 5 || seoTitle.length > 120) {
    return { ok: false, message: 'SEO title must be between 5 and 120 characters.' };
  }
  if (seoDescription.length < 20 || seoDescription.length > 300) {
    return { ok: false, message: 'SEO description must be between 20 and 300 characters.' };
  }
  if (input.coverImageUrl && !isValidHttpsUrl(input.coverImageUrl)) {
    return { ok: false, message: 'Cover image URL must use https://.' };
  }

  return {
    ok: true,
    value: {
      ...input,
      slug,
      title,
      summary,
      body,
      seoTitle,
      seoDescription,
      authorAttribution: input.authorAttribution?.trim().slice(0, 160),
      coverImageAlt: input.coverImageAlt?.trim().slice(0, 240),
    },
  };
}
