import type {
  FundingOpportunity,
  CapitalAssessmentProfile,
  CapitalEstimationResult,
  FundingApplication,
  CapitalStructurePlan,
  InvestorDiscoveryRecord,
  FundingReadinessReport,
} from '../contracts/types.js';

const DEFAULT_FUNDING_OPPORTUNITIES: readonly FundingOpportunity[] = [
  {
    opportunityId: 'opp-startup-india-seed',
    programmeName: 'Startup India Seed Fund Scheme (SISFS)',
    fundingOrganisation: 'Department for Promotion of Industry and Internal Trade (DPIIT), India',
    fundingCategory: 'GOVERNMENT_GRANT',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Technology & General Business',
    eligibleBusinessStages: ['IDEA', 'VALIDATING', 'STARTUP'],
    eligibleEnterpriseSizes: ['STARTUP', 'MICRO', 'SMALL'],
    minAmountMinor: 200_000_00, // 20 Lakhs INR
    maxAmountMinor: 500_000_00, // 50 Lakhs INR
    currencyCode: 'INR',
    fundingInstrument: 'GRANT',
    interestRateTerms: 'N/A (Pure Grant / Milestone-linked)',
    tenureTerms: 'Milestone-based release over up to 18 months',
    repaymentConditions: 'No repayment required for pure grant component; milestone-linked release.',
    subsidyConditions: 'Provided through eligible incubators across India.',
    eligibilityCriteria: [
      'Recognized as a startup by DPIIT',
      'Incorporated not more than 2 years ago at application time',
      'Proof of concept or prototype ready with commercialization plan',
    ],
    exclusionCriteria: ['Received more than INR 10 Lakhs under other central govt schemes'],
    requiredDocuments: ['DPIIT Recognition Certificate', 'Pitch Deck', 'Audited Financials / Bank Statement', 'Milestone Plan'],
    applicationProcess: 'Online application through Startup India portal mapped to approved incubators (Closed for current cohort cycle).',
    applicationDeadline: '2026-05-31',
    status: 'EXPIRED',
    historicalStatusChanges: [
      { status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Cohort application window open.' },
      { status: 'EXPIRED', timestamp: '2026-06-01T00:00:00.000Z', notes: 'Application deadline of 31 May 2026 has passed. Requires fresh official evidence to reopen.' },
    ],
    officialApplicationUrl: 'https://seedfund.startupindia.gov.in/',
    officialInformationUrl: 'https://www.startupindia.gov.in/',
    sourceAuthority: 'Ministry of Commerce and Industry, Government of India',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-mudra-shishu',
    programmeName: 'PMMY MUDRA Loan — Shishu Scheme',
    fundingOrganisation: 'Micro Units Development & Refinance Agency (SIDBI / Banks / MFIs)',
    fundingCategory: 'BANK_LOAN',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Manufacturing, Trading & Services',
    eligibleBusinessStages: ['IDEA', 'VALIDATING', 'ESTABLISHING'],
    eligibleEnterpriseSizes: ['MICRO'],
    minAmountMinor: 0,
    maxAmountMinor: 50_000_00, // Up to 50,000 INR
    currencyCode: 'INR',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (determined by participating bank/MFI risk pricing)',
    tenureTerms: 'Up to 3 to 5 years',
    repaymentConditions: 'Monthly installments as per lender schedule.',
    eligibilityCriteria: ['Micro enterprise or startup founder needing micro start-up capital'],
    exclusionCriteria: ['Default on prior institutional credit'],
    requiredDocuments: ['Identity Proof', 'Address Proof', 'Business Proposal Quotation'],
    applicationProcess: 'Direct application through participating commercial banks, regional rural banks, or JanSamarth portal.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Active scheme' }],
    officialApplicationUrl: 'https://www.jansamarth.in/',
    officialInformationUrl: 'https://www.mudra.org.in/',
    sourceAuthority: 'SIDBI / Department of Financial Services, Govt of India',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-mudra-kishor',
    programmeName: 'PMMY MUDRA Loan — Kishor Scheme',
    fundingOrganisation: 'Micro Units Development & Refinance Agency (SIDBI / Banks)',
    fundingCategory: 'BANK_LOAN',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Manufacturing, Trading & Services',
    eligibleBusinessStages: ['ESTABLISHING', 'OPERATING'],
    eligibleEnterpriseSizes: ['MICRO', 'SMALL'],
    minAmountMinor: 50_000_00, // Above 50,000 INR
    maxAmountMinor: 500_000_00, // Up to 5 Lakhs INR
    currencyCode: 'INR',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (determined by participating bank risk pricing)',
    tenureTerms: 'Up to 5 years',
    repaymentConditions: 'Monthly installments.',
    eligibilityCriteria: ['Growing micro enterprise needing equipment or working capital expansion'],
    exclusionCriteria: ['Default on previous loans'],
    requiredDocuments: ['Financial Statements', 'Tax Returns', 'Business Proof'],
    applicationProcess: 'Applied through commercial banks or JanSamarth portal.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Active scheme' }],
    officialApplicationUrl: 'https://www.jansamarth.in/',
    officialInformationUrl: 'https://www.mudra.org.in/',
    sourceAuthority: 'SIDBI / Department of Financial Services, Govt of India',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-mudra-tarun',
    programmeName: 'PMMY MUDRA Loan — Tarun Scheme',
    fundingOrganisation: 'Micro Units Development & Refinance Agency (SIDBI / Banks)',
    fundingCategory: 'BANK_LOAN',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Manufacturing, Trading & Services',
    eligibleBusinessStages: ['OPERATING', 'GROWING'],
    eligibleEnterpriseSizes: ['MICRO', 'SMALL'],
    minAmountMinor: 500_000_00, // Above 5 Lakhs INR
    maxAmountMinor: 1_000_000_00, // Up to 10 Lakhs INR
    currencyCode: 'INR',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (competitive commercial bank pricing)',
    tenureTerms: 'Up to 5 years',
    repaymentConditions: 'Monthly EMI over up to 5 years.',
    eligibilityCriteria: [
      'Established enterprise expanding operations',
      'Satisfactory financial records and credit history',
    ],
    exclusionCriteria: ['Default on previous bank debt'],
    requiredDocuments: ['Identity and Address Proof', 'Business Proof & Quotations', 'Last 6 Months Bank Statement'],
    applicationProcess: 'Direct application via public/private sector commercial banks or JanSamarth portal.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Active scheme' }],
    officialApplicationUrl: 'https://www.jansamarth.in/',
    officialInformationUrl: 'https://www.mudra.org.in/',
    sourceAuthority: 'SIDBI / Department of Financial Services, Govt of India',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-mudra-tarun-plus',
    programmeName: 'PMMY MUDRA Loan — Tarun Plus Scheme',
    fundingOrganisation: 'Micro Units Development & Refinance Agency (SIDBI / Banks)',
    fundingCategory: 'BANK_LOAN',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Manufacturing, Trading & Services',
    eligibleBusinessStages: ['OPERATING', 'GROWING'],
    eligibleEnterpriseSizes: ['SMALL', 'MEDIUM'],
    minAmountMinor: 1_000_000_00, // Above 10 Lakhs INR
    maxAmountMinor: 2_000_000_00, // Up to 20 Lakhs INR
    currencyCode: 'INR',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (commercial lending rates)',
    tenureTerms: 'Up to 5 to 7 years',
    repaymentConditions: 'Monthly installments.',
    eligibilityCriteria: [
      'Borrower has successfully availed and fully repaid a previous Tarun MUDRA loan',
      'Demonstrated robust business growth and turnover expansion',
    ],
    exclusionCriteria: ['Any missed repayments on previous MUDRA loans'],
    requiredDocuments: ['Previous MUDRA Loan Closure & Repayment Certificate', 'Audited Financials', 'GST Returns'],
    applicationProcess: 'Applied through participating commercial banks.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Active scheme' }],
    officialApplicationUrl: 'https://www.jansamarth.in/',
    officialInformationUrl: 'https://www.mudra.org.in/',
    sourceAuthority: 'SIDBI / Department of Financial Services, Govt of India',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-cgtmse-credit-guarantee',
    programmeName: 'Credit Guarantee Scheme for Micro and Small Enterprises (CGTMSE)',
    fundingOrganisation: 'Credit Guarantee Fund Trust for Micro and Small Enterprises (Trust / Member Lending Institutions)',
    fundingCategory: 'CREDIT_GUARANTEE',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'All Approved Manufacturing & Service Sectors',
    eligibleBusinessStages: ['ESTABLISHING', 'OPERATING', 'GROWING'],
    eligibleEnterpriseSizes: ['MICRO', 'SMALL'],
    minAmountMinor: 1_000_000_00, // 10 Lakhs INR
    maxAmountMinor: 100_000_000_00, // Up to ₹10 Crore per borrower (effective 1 April 2025)
    currencyCode: 'INR',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (charged by Member Lending Institution)',
    tenureTerms: 'Up to 84+ months depending on facility type',
    repaymentConditions: 'Collateral-free term loan / working capital backed by CGTMSE guarantee trust cover up to 85%.',
    subsidyConditions: 'Guarantee cover up to 85% for micro enterprises owned by women/SC/ST; guarantee fee applies as per trust norms.',
    eligibilityCriteria: [
      'New or existing micro and small enterprises',
      'No third-party collateral or mortgage required due to trust cover',
    ],
    exclusionCriteria: ['Educational and training institutions'],
    requiredDocuments: ['Udyam Registration Certificate', 'Project Report & Financial Projections', 'KYC Documents'],
    applicationProcess: 'Applied through Member Lending Institutions (MLIs) including nationalized banks (CGTMSE is a guarantee provider, not a direct lender).',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-04-01T00:00:00.000Z', notes: 'Updated ceiling to ₹10 Crore effective 1 April 2025.' }],
    officialApplicationUrl: 'https://www.cgtmse.in/',
    officialInformationUrl: 'https://www.cgtmse.in/',
    sourceAuthority: 'Ministry of MSME & SIDBI',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-us-sba-7a',
    programmeName: 'US Small Business Administration (SBA) 7(a) Loan Program',
    fundingOrganisation: 'U.S. Small Business Administration / Participating Lenders',
    fundingCategory: 'BANK_LOAN',
    countryCode: 'US',
    jurisdiction: 'Federal',
    industrySector: 'General Business & Commercial',
    eligibleBusinessStages: ['ESTABLISHING', 'OPERATING', 'GROWING'],
    eligibleEnterpriseSizes: ['SMALL', 'MEDIUM'],
    minAmountMinor: 50_000_00, // $50,000 USD
    maxAmountMinor: 5_000_000_00, // $5,000,000 USD maximum loan amount
    currencyCode: 'USD',
    fundingInstrument: 'TERM_LOAN',
    interestRateTerms: 'Lender-dependent (SBA maximum allowable peg rates apply)',
    tenureTerms: 'Purpose-dependent: generally up to 10 years for working capital/equipment; up to 25 years for eligible real estate purposes',
    repaymentConditions: 'Monthly amortizing payments.',
    eligibilityCriteria: [
      'For-profit business operating in the United States',
      'Demonstrated need for loan funds and invested equity',
    ],
    exclusionCriteria: ['Passive real estate investment, speculation, lending institutions'],
    requiredDocuments: ['SBA Form 1919', 'Personal Financial Statement', 'Business Tax Returns (3 Years)', 'Profit & Loss Statement'],
    applicationProcess: 'Applied through SBA-approved participating lenders.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Active SBA 7(a) program' }],
    officialApplicationUrl: 'https://www.sba.gov/funding-programs/loans/7a-loans',
    officialInformationUrl: 'https://www.sba.gov/',
    sourceAuthority: 'U.S. Federal Government',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
  {
    opportunityId: 'opp-eic-accelerator',
    programmeName: 'European Innovation Council (EIC) Accelerator',
    fundingOrganisation: 'European Commission',
    fundingCategory: 'INTERNATIONAL_DEVELOPMENT',
    countryCode: 'EU',
    jurisdiction: 'European Union / Horizon Europe',
    industrySector: 'Deep Tech, Green Tech & High-Impact Innovation',
    eligibleBusinessStages: ['STARTUP', 'GROWING'],
    eligibleEnterpriseSizes: ['STARTUP', 'SMALL', 'MEDIUM'],
    minAmountMinor: 500_000_00, // €500,000
    maxAmountMinor: 12_500_000_00, // €2.5M grant + up to €10M investment component under 2026 EIC Accelerator
    currencyCode: 'EUR',
    fundingInstrument: 'GRANT',
    interestRateTerms: 'N/A for grant component; equity pricing for investment component',
    tenureTerms: 'Project lifecycle (typically 24-36 months)',
    repaymentConditions: 'Non-dilutive grant component combined with optional direct equity investment (distinct from EIC STEP Scale Up).',
    subsidyConditions: '70% funding rate for innovation project costs.',
    eligibilityCriteria: [
      'Single SME established in an EU Member State or Horizon Europe Associated Country',
      'Breakthrough or deep-tech innovation with scaling potential',
    ],
    exclusionCriteria: ['Large enterprises exceeding 250 employees'],
    requiredDocuments: ['EIC Proposal Template (Part A & B)', 'Pitch Deck & Video Pitch', 'Financial Statements & Ownership Cap Table'],
    applicationProcess: 'Submission via EU Funding & Tenders Portal.',
    status: 'ACTIVE',
    historicalStatusChanges: [{ status: 'ACTIVE', timestamp: '2026-01-01T00:00:00.000Z', notes: 'Updated 2026 EIC Accelerator limits (max €2.5M grant + €10M investment).' }],
    officialApplicationUrl: 'https://eic.ec.europa.eu/eic-accelerator-0_en',
    officialInformationUrl: 'https://ec.europa.eu/',
    sourceAuthority: 'European Commission',
    lastVerifiedDate: '2026-12-28',
    verificationStatus: 'VERIFIED_OFFICIAL',
  },
];

const DEFAULT_INVESTORS: readonly InvestorDiscoveryRecord[] = [
  {
    investorId: 'inv-01',
    organisationName: 'Vepari Venture Syndicate (Internal Placeholder)',
    investmentStage: ['IDEA', 'STARTUP', 'VALIDATING'],
    geographyScope: 'Global & India',
    sectorFocus: ['SaaS', 'Fintech', 'AgriTech', 'DeepTech', 'MSME Digital'],
    typicalTicketMinMinor: 1_000_000_00,
    typicalTicketMaxMinor: 10_000_000_00,
    currencyCode: 'INR',
    investmentThesis: 'Unverified internal directory placeholder entry. Requires independent verification.',
    officialWebsite: 'https://vepari.ai/',
    verificationStatus: 'INTERNAL_DIRECTORY',
  },
  {
    investorId: 'inv-02',
    organisationName: 'Emerging Markets Impact Capital (Internal Placeholder)',
    investmentStage: ['STARTUP', 'GROWING'],
    geographyScope: 'South Asia & Africa',
    sectorFocus: ['Green Energy', 'Financial Inclusion', 'Supply Chain', 'Rural Commerce'],
    typicalTicketMinMinor: 5_000_000_00,
    typicalTicketMaxMinor: 50_000_000_00,
    currencyCode: 'USD',
    investmentThesis: 'Unverified internal directory placeholder entry. Requires independent verification.',
    officialWebsite: 'https://vepari.ai/',
    verificationStatus: 'INTERNAL_DIRECTORY',
  },
];

class CapitalRepository {
  private opportunities: Map<string, FundingOpportunity> = new Map();
  private assessments: Map<string, CapitalAssessmentProfile> = new Map();
  private estimations: Map<string, CapitalEstimationResult> = new Map();
  private applications: Map<string, FundingApplication> = new Map();
  private plans: Map<string, CapitalStructurePlan> = new Map();
  private investors: Map<string, InvestorDiscoveryRecord> = new Map();
  private readinessReports: Map<string, FundingReadinessReport> = new Map();

  constructor() {
    for (const opp of DEFAULT_FUNDING_OPPORTUNITIES) {
      this.opportunities.set(opp.opportunityId, opp);
    }
    for (const inv of DEFAULT_INVESTORS) {
      this.investors.set(inv.investorId, inv);
    }
  }

  listOpportunities(): readonly FundingOpportunity[] {
    return Array.from(this.opportunities.values());
  }

  getOpportunity(opportunityId: string): FundingOpportunity | undefined {
    return this.opportunities.get(opportunityId);
  }

  upsertOpportunity(opp: FundingOpportunity): void {
    this.opportunities.set(opp.opportunityId, opp);
  }

  getAssessment(userId: string): CapitalAssessmentProfile | undefined {
    return this.assessments.get(userId);
  }

  upsertAssessment(profile: CapitalAssessmentProfile): void {
    this.assessments.set(profile.userId, profile);
  }

  getEstimation(userId: string): CapitalEstimationResult | undefined {
    return this.estimations.get(userId);
  }

  upsertEstimation(est: CapitalEstimationResult): void {
    this.estimations.set(est.userId, est);
  }

  listApplications(userId: string): readonly FundingApplication[] {
    return Array.from(this.applications.values()).filter((a) => a.userId === userId);
  }

  getApplication(applicationId: string): FundingApplication | undefined {
    return this.applications.get(applicationId);
  }

  upsertApplication(app: FundingApplication): void {
    this.applications.set(app.applicationId, app);
  }

  getPlan(userId: string): CapitalStructurePlan | undefined {
    return this.plans.get(userId);
  }

  upsertPlan(plan: CapitalStructurePlan): void {
    this.plans.set(plan.userId, plan);
  }

  listInvestors(): readonly InvestorDiscoveryRecord[] {
    return Array.from(this.investors.values());
  }

  getReadinessReport(userId: string): FundingReadinessReport | undefined {
    return this.readinessReports.get(userId);
  }

  upsertReadinessReport(report: FundingReadinessReport): void {
    this.readinessReports.set(report.userId, report);
  }

  getMetrics(userId: string) {
    const apps = this.listApplications(userId);
    const est = this.getEstimation(userId);
    const readiness = this.getReadinessReport(userId);

    const inPrep = apps.filter((a) => a.status === 'DRAFT' || a.status === 'PREPARATION').length;
    const submitted = apps.filter((a) => a.status === 'SUBMITTED').length;
    const awaiting = apps.filter((a) => a.status === 'UNDER_EVALUATION' || a.status === 'ACKNOWLEDGED').length;
    const approved = apps.filter((a) => a.status === 'APPROVED' || a.status === 'CONDITIONALLY_APPROVED' || a.status === 'DISBURSED').reduce((acc, a) => acc + a.requestedAmountMinor, 0);
    const disbursed = apps.filter((a) => a.status === 'DISBURSED').reduce((acc, a) => acc + a.requestedAmountMinor, 0);

    return {
      estimatedCapitalRequirementMinor: est?.totalProjectCostMinor ?? 2_500_000_00,
      fundingGapMinor: est?.fundingGapMinor ?? 1_500_000_00,
      potentialMatchesCount: 5,
      applicationsInPreparationCount: inPrep,
      applicationsSubmittedCount: submitted,
      applicationsAwaitingDecisionCount: awaiting,
      fundingApprovedMinor: approved,
      fundingReceivedMinor: disbursed,
      fundingReadinessScore: readiness?.overallScore ?? 78,
    };
  }
}

export const capitalRepository = new CapitalRepository();
