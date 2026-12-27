import { VepariRoleCode } from '@vepari/auth-contracts';
import { IndianEntityType } from '@vepari/statutory-rules';
import { deleteDoc, doc, orderBy, where, type QueryConstraint } from 'firebase/firestore';
import {
  getFirebaseFirestore,
  listCollectionBounded,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import type { BusinessDocumentMetadata } from '../businesses/businessService.ts';

export type DocumentCategory = BusinessDocumentMetadata['category'];
export type DocumentHealthStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'ARCHIVED';

export interface ChecklistRequirement {
  readonly key: string;
  readonly label: string;
  readonly category: DocumentCategory;
  readonly required: boolean;
  readonly guidance: string;
}

export interface DocumentTemplateSpec {
  readonly id: string;
  readonly title: string;
  readonly category: DocumentCategory;
  readonly summary: string;
  readonly fields: readonly { readonly key: string; readonly label: string; readonly placeholder: string }[];
  readonly renderBody: (values: Record<string, string>, businessName: string) => string;
}

export interface ComplianceCalendarItem {
  readonly id: string;
  readonly title: string;
  readonly frequency: 'Monthly' | 'Quarterly' | 'Annual' | 'Event-based';
  readonly dueDateHint: string;
  readonly category: 'GST' | 'Income Tax' | 'MCA' | 'Labour & Local' | 'MSME';
  readonly appliesTo: string;
  readonly note: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const ALL_BUSINESS_ROLES: readonly VepariRoleCode[] = [
  VepariRoleCode.OWNER,
  VepariRoleCode.CO_FOUNDER,
  VepariRoleCode.FINANCE_MGR,
  VepariRoleCode.ACCOUNTANT_CA,
  VepariRoleCode.INVENTORY_OPS,
  VepariRoleCode.SALES_STAFF,
  VepariRoleCode.MENTOR,
  VepariRoleCode.INVESTOR,
  VepariRoleCode.SUPPORT_AGENT,
];

export const COMMON_CORE_CHECKLIST: readonly ChecklistRequirement[] = [
  { key: 'pan_entity', label: 'PAN Card (Proprietor / Entity)', category: 'IDENTITY', required: true, guidance: 'Primary tax identity required for banking, GST, and funding.' },
  { key: 'address_proof', label: 'Principal Place of Business Proof', category: 'IDENTITY', required: true, guidance: 'Rent agreement with NOC or utility bill / ownership deed.' },
  { key: 'bank_proof', label: 'Business Bank Account Proof', category: 'IDENTITY', required: true, guidance: 'Cancelled cheque or bank statement header.' },
  { key: 'udyam_cert', label: 'Udyam MSME Registration Certificate', category: 'LICENCE', required: false, guidance: 'Self-declared MSME registration unlocking priority lending and schemes.' },
  { key: 'gst_cert', label: 'GST Registration Certificate (REG-06)', category: 'COMPLIANCE', required: false, guidance: 'Required above turnover threshold or for interstate/e-commerce supply.' },
  { key: 'shop_est', label: 'Shop & Establishment / Trade Licence', category: 'LICENCE', required: false, guidance: 'State/municipal registration for commercial premises.' },
];

const ENTITY_EXTRA_CHECKLIST: Record<IndianEntityType, readonly ChecklistRequirement[]> = {
  [IndianEntityType.INFORMAL_VENTURE]: [
    { key: 'founder_kyc', label: 'Founder Aadhaar / Officially Valid ID', category: 'IDENTITY', required: true, guidance: 'Basic identity record before formal registration.' },
    { key: 'activity_log', label: 'Basic Sales / Cashbook Summary', category: 'COMPLIANCE', required: false, guidance: 'Helpful when formalising into a Proprietorship, SHG, or Udyam unit.' },
  ],
  [IndianEntityType.SOLE_PROPRIETORSHIP]: [
    { key: 'proprietor_kyc', label: 'Proprietor Aadhaar / Officially Valid ID', category: 'IDENTITY', required: true, guidance: 'Used for KYC, current account opening, and Udyam.' },
  ],
  [IndianEntityType.PARTNERSHIP_FIRM]: [
    { key: 'partnership_deed', label: 'Executed Partnership Deed', category: 'AGREEMENT', required: true, guidance: 'Stamp-duty paid deed defining capital, profit share, and authority.' },
    { key: 'rof_cert', label: 'Registrar of Firms Certificate (optional)', category: 'LICENCE', required: false, guidance: 'Recommended for enforceability of third-party contracts.' },
  ],
  [IndianEntityType.HUF]: [
    { key: 'huf_deed', label: 'HUF Declaration Deed & Stamp', category: 'AGREEMENT', required: true, guidance: 'Lists Karta and coparceners for HUF PAN and bank account.' },
    { key: 'karta_kyc', label: 'Karta KYC Identity Proof', category: 'IDENTITY', required: true, guidance: 'Authorised signatory ID for banking and filings.' },
  ],
  [IndianEntityType.LLP]: [
    { key: 'llp_coi', label: 'Certificate of Incorporation (LLP)', category: 'LICENCE', required: true, guidance: 'Issued by MCA with LLPIN.' },
    { key: 'llp_agreement', label: 'Executed LLP Agreement (Form 3)', category: 'AGREEMENT', required: true, guidance: 'Must be filed within 30 days of incorporation.' },
    { key: 'partner_din', label: 'Designated Partner DPIN / DIN', category: 'IDENTITY', required: true, guidance: 'Identity records for all designated partners.' },
  ],
  [IndianEntityType.OPC]: [
    { key: 'opc_coi', label: 'Certificate of Incorporation (OPC)', category: 'LICENCE', required: true, guidance: 'Issued by MCA with CIN.' },
    { key: 'opc_moa_aoa', label: 'MOA, AOA & Nominee Consent (INC-3)', category: 'AGREEMENT', required: true, guidance: 'Foundational charter and mandatory nominee consent.' },
  ],
  [IndianEntityType.PRIVATE_LIMITED]: [
    { key: 'pvt_coi', label: 'Certificate of Incorporation (CIN)', category: 'LICENCE', required: true, guidance: 'Issued by Registrar of Companies / MCA.' },
    { key: 'pvt_moa_aoa', label: 'Memorandum & Articles of Association (MOA/AOA)', category: 'AGREEMENT', required: true, guidance: 'Defines objects, share capital, and board powers.' },
    { key: 'pvt_share_register', label: 'Board Resolution & Cap Table / Share Register', category: 'COMPLIANCE', required: true, guidance: 'Essential for banking signatories and investor diligence.' },
  ],
  [IndianEntityType.PUBLIC_LIMITED]: [
    { key: 'pub_coi', label: 'Certificate of Incorporation & Commencement', category: 'LICENCE', required: true, guidance: 'MCA incorporation and INC-20A filing record.' },
    { key: 'pub_moa_aoa', label: 'MOA, AOA & Statutory Registers', category: 'COMPLIANCE', required: true, guidance: 'Core corporate governance documents.' },
  ],
  [IndianEntityType.SECTION_8_NPO]: [
    { key: 'sec8_licence', label: 'Section 8 Licence & COI', category: 'LICENCE', required: true, guidance: 'Charitable / non-profit licence issued under Companies Act.' },
    { key: 'sec8_12a_80g', label: '12A / 80G Tax Exemption Approvals', category: 'COMPLIANCE', required: false, guidance: 'Relevant for donor tax benefits and grants.' },
  ],
  [IndianEntityType.PRODUCER_COMPANY]: [
    { key: 'fpc_coi', label: 'Producer Company Certificate of Incorporation', category: 'LICENCE', required: true, guidance: 'Producer company registration under Companies Act.' },
    { key: 'fpc_shareholders', label: 'Producer Member & Shareholding Register', category: 'COMPLIANCE', required: true, guidance: 'Required for NABARD / SFAC equity grants.' },
  ],
  [IndianEntityType.STATE_COOPERATIVE]: [
    { key: 'scoop_cert', label: 'State Cooperative Registration Certificate', category: 'LICENCE', required: true, guidance: 'Issued by State Registrar of Cooperative Societies.' },
    { key: 'scoop_bylaws', label: 'Approved Bye-Laws & Member Register', category: 'COMPLIANCE', required: true, guidance: 'Governance record for board elections and audit.' },
  ],
  [IndianEntityType.MULTI_STATE_COOPERATIVE]: [
    { key: 'mscoop_cert', label: 'Multi-State Cooperative Registration Certificate', category: 'LICENCE', required: true, guidance: 'Issued under the Multi-State Cooperative Societies Act.' },
    { key: 'mscoop_bylaws', label: 'Approved Bye-Laws & Member Register', category: 'COMPLIANCE', required: true, guidance: 'Core record for statutory audits and AGM filings.' },
  ],
  [IndianEntityType.TRUST_OR_SOCIETY]: [
    { key: 'trust_soc_deed', label: 'Registered Trust Deed / Society Registration', category: 'AGREEMENT', required: true, guidance: 'Defines trustees/governing body, objects, and bylaws.' },
    { key: 'trust_soc_12a', label: '12A / 80G & Darpan Registration', category: 'COMPLIANCE', required: false, guidance: 'Needed for institutional grants and tax exemptions.' },
  ],
};

export function getChecklistForEntity(entityType: IndianEntityType): ChecklistRequirement[] {
  return [...COMMON_CORE_CHECKLIST, ...(ENTITY_EXTRA_CHECKLIST[entityType] ?? [])];
}

export function computeDocumentExpiryStatus(
  expiryDate: string | undefined,
  currentStatus: BusinessDocumentMetadata['status'] | undefined,
  asOfIsoDate = new Date().toISOString().slice(0, 10),
  warningDays = 30,
): DocumentHealthStatus {
  if (currentStatus === 'ARCHIVED') return 'ARCHIVED';
  if (!expiryDate || !ISO_DATE_REGEX.test(expiryDate)) return 'VALID';
  const asOfMs = new Date(`${asOfIsoDate}T00:00:00Z`).getTime();
  const expMs = new Date(`${expiryDate}T00:00:00Z`).getTime();
  const diffDays = Math.floor((expMs - asOfMs) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) return 'EXPIRED';
  if (diffDays <= warningDays) return 'EXPIRING_SOON';
  return 'VALID';
}

export const DOCUMENT_TEMPLATES: readonly DocumentTemplateSpec[] = [
  {
    id: 'nda_mutual',
    title: 'Mutual Non-Disclosure Agreement (Summary)',
    category: 'AGREEMENT',
    summary: 'Starter outline for protecting confidential commercial and technical information.',
    fields: [
      { key: 'counterparty', label: 'Other Party Legal Name', placeholder: 'e.g. Sahyadri Packaging Pvt Ltd' },
      { key: 'purpose', label: 'Purpose of Discussion', placeholder: 'e.g. Exploring supply partnership' },
      { key: 'termYears', label: 'Confidentiality Term (Years)', placeholder: '2' },
      { key: 'city', label: 'Governing Jurisdiction City', placeholder: 'e.g. Pune' },
    ],
    renderBody: (v, biz) =>
      `MUTUAL NON-DISCLOSURE AGREEMENT (DRAFT TEMPLATE)\n\nDate: ${new Date().toISOString().slice(0, 10)}\n\nParties:\n1. ${biz} ("Party A")\n2. ${v.counterparty || '[Counterparty Name]'} ("Party B")\n\n1. Purpose\nThe Parties wish to share confidential business, financial, and technical information solely for: ${v.purpose || '[Purpose]'}.\n\n2. Confidentiality Obligation\nEach receiving Party shall protect the disclosing Party's non-public information using reasonable care and shall not disclose it to any third party without prior written consent.\n\n3. Term\nThis obligation continues for ${v.termYears || '2'} year(s) from the date of disclosure.\n\n4. Governing Law & Jurisdiction\nLaws of India; courts at ${v.city || '[City]'}.\n\nDISCLAIMER: Starter template for drafting convenience only — review with a qualified Indian legal professional before execution.`,
  },
  {
    id: 'board_resolution_bank',
    title: 'Bank Account Opening Resolution Draft',
    category: 'COMPLIANCE',
    summary: 'Draft resolution authorising opening and operation of a business current account.',
    fields: [
      { key: 'bankName', label: 'Bank & Branch Name', placeholder: 'e.g. State Bank of India, MG Road' },
      { key: 'signatory', label: 'Authorised Signatory Name', placeholder: 'e.g. Asha Kulkarni' },
      { key: 'mode', label: 'Mode of Operation', placeholder: 'Singly / Jointly' },
    ],
    renderBody: (v, biz) =>
      `CERTIFIED TRUE COPY OF RESOLUTION (DRAFT TEMPLATE)\n\nEntity: ${biz}\nDate: ${new Date().toISOString().slice(0, 10)}\n\nRESOLVED THAT a Current Account be opened with ${v.bankName || '[Bank & Branch]'} in the name of "${biz}".\n\nFURTHER RESOLVED THAT ${v.signatory || '[Authorised Signatory]'} is hereby authorised to sign account opening forms, issue cheques, execute electronic banking instructions, and operate the account (${v.mode || 'Singly'}) until modified by a subsequent resolution.\n\nFor ${biz}\n\nAuthorised Signatory / Director / Partner\n\nDISCLAIMER: Draft template only — adapt to your entity type and verify with your CA/CS and bank.`,
  },
  {
    id: 'payment_reminder',
    title: 'Polite Payment Reminder Letter',
    category: 'INVOICE',
    summary: 'Formal yet courteous follow-up note for overdue customer invoices.',
    fields: [
      { key: 'customer', label: 'Customer Name', placeholder: 'e.g. Deccan Retail Mart' },
      { key: 'invoiceNo', label: 'Invoice Number', placeholder: 'e.g. INV/26-27/004' },
      { key: 'amount', label: 'Amount Due (INR)', placeholder: 'e.g. 42,500.00' },
      { key: 'dueDate', label: 'Original Due Date', placeholder: 'YYYY-MM-DD' },
    ],
    renderBody: (v, biz) =>
      `PAYMENT REMINDER\n\nFrom: ${biz}\nTo: ${v.customer || '[Customer Name]'}\nDate: ${new Date().toISOString().slice(0, 10)}\n\nDear ${v.customer || 'Partner'},\n\nThis is a friendly reminder regarding Invoice No. ${v.invoiceNo || '[Invoice No.]'} for INR ${v.amount || '[Amount]'}, which fell due on ${v.dueDate || '[Due Date]'}.\n\nIf payment has already been released, please disregard this message and share the UTR/reference number so we can reconcile our ledger.\n\nWarm regards,\nAccounts Team\n${biz}`,
  },
];

export function getIndicativeComplianceCalendar(entityType: IndianEntityType): ComplianceCalendarItem[] {
  const isCorporate =
    entityType === IndianEntityType.PRIVATE_LIMITED ||
    entityType === IndianEntityType.PUBLIC_LIMITED ||
    entityType === IndianEntityType.OPC ||
    entityType === IndianEntityType.SECTION_8_NPO ||
    entityType === IndianEntityType.PRODUCER_COMPANY;
  const isLlp = entityType === IndianEntityType.LLP;

  const items: ComplianceCalendarItem[] = [
    { id: 'gst_1', title: 'GSTR-1 (Outward Supplies)', frequency: 'Monthly', dueDateHint: '11th of following month (QRMP: 13th after quarter)', category: 'GST', appliesTo: 'GST-registered businesses', note: 'Indicative deadline — check GST portal notifications for extensions.' },
    { id: 'gst_3b', title: 'GSTR-3B (Summary Return & Tax Payment)', frequency: 'Monthly', dueDateHint: '20th of following month (QRMP: 22nd/24th)', category: 'GST', appliesTo: 'GST-registered businesses', note: 'Confirm ITC reconciliation against GSTR-2B before filing.' },
    { id: 'tds_pay', title: 'TDS Deposit (if applicable)', frequency: 'Monthly', dueDateHint: '7th of following month (March: 30 April)', category: 'Income Tax', appliesTo: 'Entities required to deduct TDS', note: 'Verify applicable sections with your CA.' },
    { id: 'adv_tax', title: 'Advance Tax Instalments', frequency: 'Quarterly', dueDateHint: '15 Jun (15%), 15 Sep (45%), 15 Dec (75%), 15 Mar (100%)', category: 'Income Tax', appliesTo: 'Assessees with tax liability above threshold', note: 'Indicative statutory schedule.' },
    { id: 'itr_annual', title: 'Annual Income Tax Return (ITR)', frequency: 'Annual', dueDateHint: '31 Jul (non-audit) / 31 Oct (audit)', category: 'Income Tax', appliesTo: 'All taxable entities', note: 'Exact date depends on audit applicability.' },
    { id: 'msme_1', title: 'Udyam Profile & Turnover Check', frequency: 'Annual', dueDateHint: 'Post FY closing / ITR linkage', category: 'MSME', appliesTo: 'Udyam-registered MSMEs', note: 'Keep classification and bank details current.' },
  ];

  if (isCorporate) {
    items.push(
      { id: 'mca_aoc4', title: 'AOC-4 (Financial Statements)', frequency: 'Annual', dueDateHint: 'Within 30 days of AGM', category: 'MCA', appliesTo: 'Companies under Companies Act, 2013', note: 'Consult your CS/CA for board & AGM timelines.' },
      { id: 'mca_mgt7', title: 'MGT-7 / MGT-7A (Annual Return)', frequency: 'Annual', dueDateHint: 'Within 60 days of AGM', category: 'MCA', appliesTo: 'Companies under Companies Act, 2013', note: 'Confirm DIR-3 KYC for directors by 30 Sep.' },
    );
  }
  if (isLlp) {
    items.push(
      { id: 'llp_11', title: 'LLP Form 11 (Annual Return)', frequency: 'Annual', dueDateHint: '30 May every year', category: 'MCA', appliesTo: 'LLPs', note: 'Mandatory even with zero turnover.' },
      { id: 'llp_8', title: 'LLP Form 8 (Statement of Accounts & Solvency)', frequency: 'Annual', dueDateHint: '30 October every year', category: 'MCA', appliesTo: 'LLPs', note: 'Verify audit threshold applicability with CA.' },
    );
  }

  return items;
}

const RESTRICTED_DOCUMENT_ROLES = new Set<VepariRoleCode>([
  VepariRoleCode.MENTOR,
  VepariRoleCode.INVESTOR,
  VepariRoleCode.SUPPORT_AGENT,
]);

export async function listVaultDocuments(
  businessId: string,
  pageSize = 60,
  role?: VepariRoleCode,
): Promise<BusinessDocumentMetadata[]> {
  if (!VALID_ID_REGEX.test(businessId)) throw new Error('Invalid business ID.');
  const constraints: QueryConstraint[] = [];
  if (role && RESTRICTED_DOCUMENT_ROLES.has(role)) {
    constraints.push(where('sharedWithRoles', 'array-contains', role));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  const res = await listCollectionBounded<BusinessDocumentMetadata>(
    `businesses/${businessId}/documents`,
    constraints,
    pageSize,
    60,
  );
  return res.items;
}

export interface SaveVaultDocumentInput {
  readonly documentId: string;
  readonly title: string;
  readonly category: DocumentCategory;
  readonly docNumber?: string;
  readonly issuer?: string;
  readonly issueDate?: string;
  readonly expiryDate?: string;
  readonly status?: DocumentHealthStatus;
  readonly version?: number;
  readonly notes?: string;
  readonly checklistKey?: string;
  readonly sharedWithRoles?: readonly VepariRoleCode[];
  readonly storagePath?: string;
}

export async function createVaultDocument(
  businessId: string,
  input: SaveVaultDocumentInput,
): Promise<{ ok: true; documentId: string } | { ok: false; message: string }> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(input.documentId)) {
    return { ok: false, message: 'Invalid business or document ID.' };
  }
  const title = input.title.trim();
  if (title.length < 2 || title.length > 160) {
    return { ok: false, message: 'Title must be between 2 and 160 characters.' };
  }
  if (input.issueDate && !ISO_DATE_REGEX.test(input.issueDate)) {
    return { ok: false, message: 'Issue date must follow YYYY-MM-DD.' };
  }
  if (input.expiryDate && !ISO_DATE_REGEX.test(input.expiryDate)) {
    return { ok: false, message: 'Expiry date must follow YYYY-MM-DD.' };
  }
  const status = computeDocumentExpiryStatus(input.expiryDate, input.status);
  const now = serverNow();
  await setDocumentSafe(`businesses/${businessId}/documents/${input.documentId}`, {
    businessId,
    title,
    category: input.category,
    ...(input.docNumber?.trim() ? { docNumber: input.docNumber.trim().slice(0, 80) } : {}),
    ...(input.issuer?.trim() ? { issuer: input.issuer.trim().slice(0, 120) } : {}),
    ...(input.issueDate ? { issueDate: input.issueDate } : {}),
    ...(input.expiryDate ? { expiryDate: input.expiryDate } : {}),
    status,
    version: Math.max(1, Math.floor(input.version ?? 1)),
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 500) } : {}),
    ...(input.checklistKey?.trim() ? { checklistKey: input.checklistKey.trim().slice(0, 64) } : {}),
    ...(input.sharedWithRoles && input.sharedWithRoles.length > 0
      ? { sharedWithRoles: [...new Set(input.sharedWithRoles)] }
      : {}),
    ...(input.storagePath?.trim() ? { storagePath: input.storagePath.trim().slice(0, 256) } : {}),
    createdAt: now,
    updatedAt: now,
  });
  return { ok: true, documentId: input.documentId };
}

export async function updateVaultDocument(
  businessId: string,
  documentId: string,
  patch: Partial<Omit<SaveVaultDocumentInput, 'documentId'>>,
): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(documentId)) {
    throw new Error('Invalid business or document ID.');
  }
  const next: Record<string, unknown> = { updatedAt: serverNow() };
  if (patch.title !== undefined) next.title = patch.title.trim().slice(0, 160);
  if (patch.category !== undefined) next.category = patch.category;
  if (patch.docNumber !== undefined) next.docNumber = patch.docNumber.trim().slice(0, 80);
  if (patch.issuer !== undefined) next.issuer = patch.issuer.trim().slice(0, 120);
  if (patch.issueDate !== undefined && ISO_DATE_REGEX.test(patch.issueDate)) next.issueDate = patch.issueDate;
  if (patch.expiryDate !== undefined) {
    if (patch.expiryDate && ISO_DATE_REGEX.test(patch.expiryDate)) {
      next.expiryDate = patch.expiryDate;
    }
    next.status = computeDocumentExpiryStatus(patch.expiryDate, patch.status);
  } else if (patch.status !== undefined) {
    next.status = patch.status;
  }
  if (patch.version !== undefined) next.version = Math.max(1, Math.floor(patch.version));
  if (patch.notes !== undefined) next.notes = patch.notes.trim().slice(0, 500);
  if (patch.checklistKey !== undefined) next.checklistKey = patch.checklistKey.trim().slice(0, 64);
  if (patch.sharedWithRoles !== undefined) next.sharedWithRoles = [...new Set(patch.sharedWithRoles)];
  await updateDocumentSafe(`businesses/${businessId}/documents/${documentId}`, next);
}

export async function deleteVaultDocument(businessId: string, documentId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(businessId) || !VALID_ID_REGEX.test(documentId)) {
    throw new Error('Invalid business or document ID.');
  }
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Firestore is unavailable.');
  await deleteDoc(doc(db, 'businesses', businessId, 'documents', documentId));
}
