/**
 * Isolated synthetic test fixtures for local Firebase Emulator E2E suites.
 * Optional environment overrides allow CI or local runs to avoid fixed values.
 * Never store real user credentials or production secrets here.
 */
const DEFAULT_PASSWORD = process.env.E2E_TEST_PASSWORD?.trim() || 'VepariTest!2026#';

export const TEST_USERS = {
  owner: {
    email: process.env.E2E_OWNER_EMAIL?.trim() || 'owner.e2e@vepari-test.invalid',
    password: DEFAULT_PASSWORD,
    displayName: 'Ananya Deshmukh',
  },
  staffSales: {
    email: process.env.E2E_SALES_EMAIL?.trim() || 'sales.e2e@vepari-test.invalid',
    password: DEFAULT_PASSWORD,
    displayName: 'Rohan Kulkarni',
  },
  staffSupport: {
    email: process.env.E2E_SUPPORT_EMAIL?.trim() || 'support.e2e@vepari-test.invalid',
    password: DEFAULT_PASSWORD,
    displayName: 'Kavya Nair',
  },
  partnerOwner: {
    email: process.env.E2E_PARTNER_EMAIL?.trim() || 'partner.e2e@vepari-test.invalid',
    password: DEFAULT_PASSWORD,
    displayName: 'Vikram Patel',
  },
  admin: {
    email: process.env.E2E_ADMIN_EMAIL?.trim() || 'admin.e2e@vepari-test.invalid',
    password: DEFAULT_PASSWORD,
    displayName: 'Priya Menon',
  },
  freshRegister: {
    email: `signup.${Date.now().toString(36)}@vepari-test.invalid`,
    password: DEFAULT_PASSWORD,
    displayName: 'Siddharth Rao',
  },
} as const;

export const TEST_COMPANIES = {
  primary: {
    legalName: 'Sahyadri Foods Pvt Ltd',
    sector: 'Food Processing',
    city: 'Pune',
    stateCode: '27',
    financialYearStartMonth: '4',
  },
  secondary: {
    legalName: 'Deccan Looms LLP',
    sector: 'Textiles',
    city: 'Surat',
    stateCode: '24',
    financialYearStartMonth: '4',
  },
  partner: {
    legalName: 'Narmada Packaging Co',
    sector: 'Packaging',
    city: 'Ahmedabad',
    stateCode: '24',
    financialYearStartMonth: '4',
  },
} as const;
