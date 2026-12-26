export enum VepariRoleCode {
  OWNER = 'OWNER',
  CO_FOUNDER = 'CO_FOUNDER',
  FINANCE_MGR = 'FINANCE_MGR',
  ACCOUNTANT_CA = 'ACCOUNTANT_CA',
  INVENTORY_OPS = 'INVENTORY_OPS',
  SALES_STAFF = 'SALES_STAFF',
  MENTOR = 'MENTOR',
  INVESTOR = 'INVESTOR',
  SUPPORT_AGENT = 'SUPPORT_AGENT',
}

export enum DeviceTrustTier {
  FIREBASE_ID_TOKEN = 'FIREBASE_ID_TOKEN',
  /** @deprecated Legacy cookie-based trust tier retained for backward compatibility. */
  SIGNED_BEARER_COOKIE = 'SIGNED_BEARER_COOKIE',
  HARDWARE_CRYPTOGRAPHIC_KEY = 'HARDWARE_CRYPTOGRAPHIC_KEY',
}

export interface RoleDefinition {
  readonly code: VepariRoleCode;
  readonly label: string;
  readonly scopeSummary: string;
}

export const VEPARI_ROLES: readonly RoleDefinition[] = [
  { code: VepariRoleCode.OWNER, label: 'Business Owner', scopeSummary: 'Full company control, approvals & step-up governance' },
  { code: VepariRoleCode.CO_FOUNDER, label: 'Co-Founder', scopeSummary: 'Operations, ideas, legal setup & collaborative approvals' },
  { code: VepariRoleCode.FINANCE_MGR, label: 'Finance Manager', scopeSummary: 'Vouchers, billing allocations, BRS drafts & reports' },
  { code: VepariRoleCode.ACCOUNTANT_CA, label: 'Chartered Accountant (CA)', scopeSummary: 'Multi-client audit portfolio, FY close & statutory sign-off' },
  { code: VepariRoleCode.INVENTORY_OPS, label: 'Inventory & Operations', scopeSummary: 'Stock batches, warehouses, GRN & delivery challans' },
  { code: VepariRoleCode.SALES_STAFF, label: 'Sales & Billing Counter', scopeSummary: 'Quotes, proformas, draft bills & customer khata collection' },
  { code: VepariRoleCode.MENTOR, label: 'Mentor', scopeSummary: 'Scoped advisory access to approved venture plans' },
  { code: VepariRoleCode.INVESTOR, label: 'Investor', scopeSummary: 'Time-boxed watermarked Data Room read-only access' },
  { code: VepariRoleCode.SUPPORT_AGENT, label: 'Support Agent', scopeSummary: 'Consented, time-boxed read-only support diagnostics' },
] as const;
