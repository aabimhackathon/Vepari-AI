import { IndianEntityType } from '@vepari/statutory-rules';
import { getDocumentOrNull, serverNow, setDocumentSafe } from '../../lib/firebase/index.ts';

export interface ExplorePlanData {
  readonly businessId: string;
  readonly ideaTitle: string;
  readonly problemStatement: string;
  readonly targetCustomer: string;
  readonly revenueModel: string;
  readonly keyDifferentiator: string;
  readonly fixedMonthlyPaise: number;
  readonly unitPricePaise: number;
  readonly unitVariableCostPaise: number;
  readonly validationNotes: string;
  readonly updatedAt?: unknown;
}

export interface EstablishPlanData {
  readonly businessId: string;
  readonly selectedEntity: IndianEntityType;
  readonly completedSteps: readonly string[];
  readonly updatedAt?: unknown;
}

export interface GrowPlanData {
  readonly businessId: string;
  readonly targetMonthlyRevenuePaise: number;
  readonly initiatives: readonly {
    readonly id: string;
    readonly title: string;
    readonly channel: 'SALES' | 'MARKETING' | 'EXPANSION' | 'OPERATIONS' | 'HIRING';
    readonly status: 'PLANNED' | 'ACTIVE' | 'DONE';
    readonly notes: string;
  }[];
  readonly updatedAt?: unknown;
}

export interface EntityComparisonRow {
  readonly entityType: IndianEntityType;
  readonly label: string;
  readonly liability: string;
  readonly complianceLoad: 'Low' | 'Moderate' | 'High';
  readonly equityFundingReady: string;
  readonly bestFor: string;
}

export const ENTITY_COMPARISON_MATRIX: readonly EntityComparisonRow[] = [
  { entityType: IndianEntityType.INFORMAL_VENTURE, label: 'Informal / Unregistered Venture', liability: 'Personal / Unlimited', complianceLoad: 'Low', equityFundingReady: 'No', bestFor: 'Early-stage experiments, home businesses, pilots' },
  { entityType: IndianEntityType.SOLE_PROPRIETORSHIP, label: 'Sole Proprietorship', liability: 'Unlimited', complianceLoad: 'Low', equityFundingReady: 'No', bestFor: 'Solo founders, local retail, freelancers' },
  { entityType: IndianEntityType.PARTNERSHIP_FIRM, label: 'Partnership Firm', liability: 'Unlimited (joint)', complianceLoad: 'Low', equityFundingReady: 'No', bestFor: 'Family / small co-owned businesses' },
  { entityType: IndianEntityType.HUF, label: 'HUF', liability: 'Karta unlimited', complianceLoad: 'Low', equityFundingReady: 'No', bestFor: 'Eligible Hindu undivided families' },
  { entityType: IndianEntityType.LLP, label: 'LLP', liability: 'Limited', complianceLoad: 'Moderate', equityFundingReady: 'Limited', bestFor: 'Services, agencies, small partnerships' },
  { entityType: IndianEntityType.OPC, label: 'One Person Company', liability: 'Limited', complianceLoad: 'Moderate', equityFundingReady: 'Limited', bestFor: 'Solo founders seeking corporate identity' },
  { entityType: IndianEntityType.PRIVATE_LIMITED, label: 'Private Limited', liability: 'Limited', complianceLoad: 'High', equityFundingReady: 'Yes (preferred)', bestFor: 'High-growth startups, VC/angel funding' },
  { entityType: IndianEntityType.PUBLIC_LIMITED, label: 'Public Limited', liability: 'Limited', complianceLoad: 'High', equityFundingReady: 'Yes (broad)', bestFor: 'Large capital-intensive enterprises' },
  { entityType: IndianEntityType.SECTION_8_NPO, label: 'Section 8 Company (NPO)', liability: 'Limited', complianceLoad: 'High', equityFundingReady: 'Grants/CSR', bestFor: 'Non-profits & social enterprises' },
  { entityType: IndianEntityType.PRODUCER_COMPANY, label: 'Producer Company (FPO/FPC)', liability: 'Limited', complianceLoad: 'High', equityFundingReady: 'Member/SFAC grants', bestFor: 'Farmer & producer collectives' },
  { entityType: IndianEntityType.STATE_COOPERATIVE, label: 'State Cooperative Society', liability: 'Limited', complianceLoad: 'Moderate', equityFundingReady: 'Member equity', bestFor: 'Single-state member cooperatives' },
  { entityType: IndianEntityType.MULTI_STATE_COOPERATIVE, label: 'Multi-State Cooperative', liability: 'Limited', complianceLoad: 'High', equityFundingReady: 'Member equity', bestFor: 'Cross-state cooperative federations' },
  { entityType: IndianEntityType.TRUST_OR_SOCIETY, label: 'Trust or Society', liability: 'Deed / bylaw terms', complianceLoad: 'Moderate', equityFundingReady: 'Grants/Donations', bestFor: 'Charitable trusts, societies, community bodies' },
];

export const ESTABLISH_ROADMAP_STEPS: readonly { readonly id: string; readonly title: string; readonly detail: string }[] = [
  { id: 'name_structure', title: 'Select Entity Structure & Trade Name', detail: 'Compare liability, tax, and investor readiness across Indian entity types.' },
  { id: 'pan_kyc', title: 'Obtain Entity PAN & Promoter KYC', detail: 'Ensure proprietor/directors/partners have PAN and current address proofs.' },
  { id: 'incorporation', title: 'Complete Registration / Incorporation Deed', detail: 'MCA filing (Pvt Ltd/LLP/OPC), Partnership Deed, or local registration.' },
  { id: 'bank_account', title: 'Open Business Current Account', detail: 'Separate personal and company cash flows from day one.' },
  { id: 'udyam', title: 'Register on Udyam MSME Portal', detail: 'Free government portal registration for MSME classification and schemes.' },
  { id: 'gst', title: 'Evaluate & Apply for GST (if applicable)', detail: 'Mandatory above threshold or for interstate / e-commerce supply.' },
  { id: 'coa_setup', title: 'Initialize Chart of Accounts & Opening Balances', detail: 'Seed ledger accounts inside Vepari AI Accounting.' },
  { id: 'vault_core', title: 'Record Core Licences in Paperwork Vault', detail: 'Link PAN, Bank proof, Udyam, and COI for accurate Capital readiness.' },
];

export interface BreakEvenResult {
  readonly contributionPerUnitPaise: number;
  readonly breakEvenUnits: number | null;
  readonly breakEvenRevenuePaise: number | null;
}

export function computeBreakEven(
  fixedMonthlyPaise: number,
  unitPricePaise: number,
  unitVariableCostPaise: number,
): BreakEvenResult {
  const contribution = unitPricePaise - unitVariableCostPaise;
  if (contribution <= 0 || fixedMonthlyPaise <= 0) {
    return {
      contributionPerUnitPaise: contribution,
      breakEvenUnits: null,
      breakEvenRevenuePaise: null,
    };
  }
  const units = Math.ceil(fixedMonthlyPaise / contribution);
  return {
    contributionPerUnitPaise: contribution,
    breakEvenUnits: units,
    breakEvenRevenuePaise: units * unitPricePaise,
  };
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export async function getExplorePlan(businessId: string): Promise<ExplorePlanData | null> {
  if (!VALID_ID_REGEX.test(businessId)) return null;
  return getDocumentOrNull<ExplorePlanData>(`businesses/${businessId}/lifecyclePlans/explore`);
}

export async function saveExplorePlan(
  businessId: string,
  data: Omit<ExplorePlanData, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  await setDocumentSafe(`businesses/${businessId}/lifecyclePlans/explore`, {
    ...data,
    businessId,
    updatedAt: serverNow(),
  });
}

export async function getEstablishPlan(businessId: string): Promise<EstablishPlanData | null> {
  if (!VALID_ID_REGEX.test(businessId)) return null;
  return getDocumentOrNull<EstablishPlanData>(`businesses/${businessId}/lifecyclePlans/establish`);
}

export async function saveEstablishPlan(
  businessId: string,
  data: Omit<EstablishPlanData, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  await setDocumentSafe(`businesses/${businessId}/lifecyclePlans/establish`, {
    ...data,
    businessId,
    updatedAt: serverNow(),
  });
}

export async function getGrowPlan(businessId: string): Promise<GrowPlanData | null> {
  if (!VALID_ID_REGEX.test(businessId)) return null;
  return getDocumentOrNull<GrowPlanData>(`businesses/${businessId}/lifecyclePlans/grow`);
}

export async function saveGrowPlan(
  businessId: string,
  data: Omit<GrowPlanData, 'businessId' | 'updatedAt'>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  await setDocumentSafe(`businesses/${businessId}/lifecyclePlans/grow`, {
    ...data,
    businessId,
    updatedAt: serverNow(),
  });
}
