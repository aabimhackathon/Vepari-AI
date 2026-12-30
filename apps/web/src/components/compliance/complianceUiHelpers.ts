import type { BadgeTone } from '../workspace/WorkspacePrimitives.tsx';

export type ComplianceTab =
  | 'overview'
  | 'profile'
  | 'requirements'
  | 'checklists'
  | 'vault'
  | 'renewals'
  | 'portals'
  | 'filings'
  | 'calendar'
  | 'changes'
  | 'referrals'
  | 'assistance';

export const COMPLIANCE_TABS: readonly { readonly id: ComplianceTab; readonly label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Business Profile' },
  { id: 'requirements', label: 'Applicable Requirements' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'vault', label: 'Document Vault & Prep' },
  { id: 'renewals', label: 'Expiry & Renewals' },
  { id: 'portals', label: 'Government Portals' },
  { id: 'filings', label: 'Filings & Applications' },
  { id: 'calendar', label: 'Compliance Calendar' },
  { id: 'changes', label: 'Regulatory Changes' },
  { id: 'referrals', label: 'Professional Referrals' },
  { id: 'assistance', label: 'Compliance Assistance' },
];

export const ENTITY_OPTIONS = [
  'ASPIRING_FOUNDER',
  'SOLE_PROPRIETORSHIP',
  'PARTNERSHIP',
  'LLP',
  'PRIVATE_LIMITED',
  'PUBLIC_LIMITED',
  'OPC',
  'COOPERATIVE',
  'NON_PROFIT',
  'LLC',
  'CORPORATION',
  'OTHER',
] as const;

export const TRIGGER_FLAG_OPTIONS = [
  'MSME_ELIGIBILITY',
  'TAXABLE_SUPPLIES',
  'INTER_STATE_TRADE',
  'ECOMMERCE_SELLER',
  'HAS_EMPLOYEES',
  'FOOD_BUSINESS',
  'IMPORTER',
  'EXPORTER',
  'BRAND_OR_IP',
  'STARTUP_INNOVATION',
  'MANUFACTURING',
  'PHYSICAL_PREMISES',
] as const;

export const CHECKLIST_ITEM_STATUSES = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'READY_TO_FILE',
  'SUBMITTED',
  'COMPLETED',
  'NOT_APPLICABLE',
] as const;

export const DOCUMENT_CATEGORIES = [
  'INCORPORATION',
  'TAX',
  'LICENCE',
  'IDENTITY',
  'FINANCIAL',
  'LABOUR',
  'TRADE',
  'CONTRACT',
  'COMPLIANCE_PROOF',
  'OTHER',
] as const;

export const RENEWAL_CATEGORIES = [
  'DOCUMENT_EXPIRY',
  'LICENCE_RENEWAL',
  'REGISTRATION_RENEWAL',
] as const;

export const FILING_CATEGORIES = [
  'BUSINESS_REGISTRATION',
  'TAX',
  'LABOUR_AND_SOCIAL_SECURITY',
  'SECTOR_LICENCE',
  'FOOD_SAFETY',
  'TRADE_IMPORT_EXPORT',
  'INTELLECTUAL_PROPERTY',
  'CORPORATE_GOVERNANCE',
  'ENVIRONMENTAL',
  'DATA_AND_PRIVACY',
  'OTHER',
] as const;

export const FILING_STATUSES = [
  'DRAFT',
  'PREPARING',
  'READY_TO_FILE',
  'SUBMITTED_BY_USER',
  'ACKNOWLEDGED',
  'REJECTED',
  'CLOSED',
  'CANCELLED',
] as const;

export const DEADLINE_CATEGORIES = [
  'FILING',
  'RENEWAL',
  'LICENCE',
  'TAX',
  'LABOUR',
  'GOVERNANCE',
  'OTHER',
] as const;

export const RECURRENCE_OPTIONS = [
  'NONE',
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'ANNUAL',
] as const;

export const REFERRAL_STATUSES = [
  'DRAFT',
  'REQUESTED',
  'CONNECTED',
  'ENGAGED',
  'COMPLETED',
  'CLOSED',
] as const;

export function statusTone(status: string): BadgeTone {
  const s = status.toUpperCase();
  if (
    [
      'VERIFIED',
      'COMPLETED',
      'ACTIVE',
      'ACKNOWLEDGED',
      'RENEWED',
      'LIKELY_APPLICABLE',
      'CONNECTED',
      'ENGAGED',
      'CURATED_INSTITUTION',
    ].includes(s)
  ) {
    return 'olive';
  }
  if (['OVERDUE', 'HIGH_IMPACT', 'EXPIRED', 'REJECTED', 'CRITICAL', 'HIGH'].includes(s)) {
    return 'terracotta';
  }
  if (
    [
      'DUE_SOON',
      'EXPIRING_SOON',
      'ACTION_NEEDED',
      'CONDITIONAL_CHECK_REQUIRED',
      'IN_PROGRESS',
      'READY_TO_FILE',
      'SUBMITTED_BY_USER',
      'SUBMITTED',
      'RENEWAL_IN_PROGRESS',
      'UNDER_REVIEW',
      'WARNING',
      'MEDIUM',
      'REQUESTED',
      'PARTIALLY_VERIFIED',
    ].includes(s)
  ) {
    return 'bronze';
  }
  return 'neutral';
}

export function formatEnumLabel(value: string): string {
  return value.replace(/_/g, ' ');
}

export function parseCsvList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
