export type CapitalErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_PARAMETER'
  | 'RATE_LIMIT_EXCEEDED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export interface CapitalErrorPayload {
  readonly code: CapitalErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export type CapitalRequirementCategory =
  | 'IDEA_DEVELOPMENT'
  | 'PRE_ESTABLISHMENT'
  | 'STARTUP_CAPITAL'
  | 'FIXED_CAPITAL'
  | 'PLANT_AND_MACHINERY'
  | 'EQUIPMENT'
  | 'TECHNOLOGY_INVESTMENT'
  | 'WORKING_CAPITAL'
  | 'INVENTORY_FINANCING'
  | 'RECEIVABLES_FINANCING'
  | 'EXPANSION_CAPITAL'
  | 'MODERNISATION'
  | 'RESEARCH_AND_DEVELOPMENT'
  | 'EXPORT_FINANCING'
  | 'INFRASTRUCTURE'
  | 'EMERGENCY_FUNDING'
  | 'GREEN_SUSTAINABLE';

export type FundingCategory =
  | 'GOVERNMENT_SCHEME'
  | 'GOVERNMENT_GRANT'
  | 'SUBSIDY'
  | 'BANK_LOAN'
  | 'CREDIT_GUARANTEE'
  | 'ANGEL_VC'
  | 'ALTERNATIVE_FINANCING'
  | 'INTERNATIONAL_DEVELOPMENT';

export type FundingOpportunityStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'ACTIVE'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'CLOSED'
  | 'EXPIRED'
  | 'WITHDRAWN'
  | 'ARCHIVED';

export type VerificationStatus =
  | 'VERIFIED_OFFICIAL'
  | 'LICENSED_PROVIDER'
  | 'REPUTABLE_SECONDARY'
  | 'UNVERIFIED'
  | 'INTERNAL_DIRECTORY';

export type ApplicationLifecycleStatus =
  | 'DRAFT'
  | 'PREPARATION'
  | 'READY_FOR_REVIEW'
  | 'SUBMITTED'
  | 'ACKNOWLEDGED'
  | 'UNDER_EVALUATION'
  | 'ADDITIONAL_INFO_REQUESTED'
  | 'APPROVED'
  | 'CONDITIONALLY_APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'DISBURSED'
  | 'CLOSED';

export interface CapitalAssessmentProfile {
  readonly assessmentId: string;
  readonly userId: string;
  readonly businessName: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industrySector: string;
  readonly businessStage: 'IDEA' | 'VALIDATING' | 'ESTABLISHING' | 'OPERATING' | 'GROWING';
  readonly enterpriseSize: 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE' | 'STARTUP';
  readonly ownershipStructure: string;
  readonly operatingStatus: string;
  readonly businessAgeYears: number;
  readonly currentRevenueMinor: number;
  readonly currencyCode: string;
  readonly existingAssetsMinor: number;
  readonly existingLiabilitiesMinor: number;
  readonly availableWorkingCapitalMinor: number;
  readonly capitalRequirements: readonly CapitalRequirementCategory[];
  readonly updatedAt: string;
}

export interface CapitalEstimationResult {
  readonly estimationId: string;
  readonly userId: string;
  readonly totalProjectCostMinor: number;
  readonly promoterContributionMinor: number;
  readonly existingFundsMinor: number;
  readonly fundingGapMinor: number;
  readonly requiredLoanAmountMinor: number;
  readonly requiredEquityAmountMinor: number;
  readonly workingCapitalRequirementMinor: number;
  readonly contingencyMinor: number;
  readonly currencyCode: string;
  readonly estimatedTimelineMonths: number;
  readonly feasibilityLinked: boolean;
  readonly calculatedAt: string;
}

export interface FundingOpportunity {
  readonly opportunityId: string;
  readonly programmeName: string;
  readonly fundingOrganisation: string;
  readonly fundingCategory: FundingCategory;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly industrySector: string;
  readonly eligibleBusinessStages: readonly string[];
  readonly eligibleEnterpriseSizes: readonly string[];
  readonly minAmountMinor: number;
  readonly maxAmountMinor: number;
  readonly currencyCode: string;
  readonly fundingInstrument: 'GRANT' | 'SUBSIDY' | 'TERM_LOAN' | 'WORKING_CAPITAL_LOAN' | 'EQUITY' | 'CONVERTIBLE' | 'REVENUE_BASED';
  readonly interestRateTerms: string; // lender-dependent or specific
  readonly tenureTerms: string; // purpose-dependent
  readonly repaymentConditions: string;
  readonly subsidyConditions?: string;
  readonly eligibilityCriteria: readonly string[];
  readonly exclusionCriteria: readonly string[];
  readonly requiredDocuments: readonly string[];
  readonly applicationProcess: string;
  readonly applicationDeadline?: string;
  readonly status: FundingOpportunityStatus;
  readonly historicalStatusChanges: readonly {
    readonly status: FundingOpportunityStatus;
    readonly timestamp: string;
    readonly notes: string;
  }[];
  readonly officialApplicationUrl: string;
  readonly officialInformationUrl: string;
  readonly sourceAuthority: string;
  readonly lastVerifiedDate: string;
  readonly verificationStatus: VerificationStatus;
}

export interface FundingMatchResult {
  readonly opportunityId: string;
  readonly programmeName: string;
  readonly fundingOrganisation: string;
  readonly fundingCategory: FundingCategory;
  readonly compatibilityScore: number;
  readonly matchCategory: 'STRONG_MATCH' | 'POSSIBLE_MATCH' | 'CONDITIONAL_MATCH' | 'LOW_COMPATIBILITY' | 'NOT_ELIGIBLE';
  readonly matchExplanation: string;
  readonly matchingCriteria: readonly string[];
  readonly missingCriteria: readonly string[];
  readonly disqualifiers: readonly string[];
  readonly requiredDocuments: readonly string[];
  readonly officialUrl: string;
}

export interface FundingReadinessReport {
  readonly readinessId: string;
  readonly userId: string;
  readonly overallScore: number;
  readonly businessReadinessScore: number;
  readonly financialReadinessScore: number;
  readonly documentReadinessScore: number;
  readonly investmentReadinessScore: number;
  readonly missingElements: readonly string[];
  readonly recommendations: readonly string[];
  readonly assessedAt: string;
}

export interface FundingApplication {
  readonly applicationId: string;
  readonly userId: string;
  readonly opportunityId: string;
  readonly programmeName: string;
  readonly institutionName: string;
  readonly requestedAmountMinor: number;
  readonly currencyCode: string;
  readonly status: ApplicationLifecycleStatus;
  readonly referenceNumber?: string;
  readonly submissionDate?: string;
  readonly statusHistory: readonly {
    readonly status: ApplicationLifecycleStatus;
    readonly timestamp: string;
    readonly notes: string;
  }[];
  readonly pendingDocuments: readonly string[];
  readonly updatedAt: string;
}

export interface FinancingComparisonItem {
  readonly comparisonId: string;
  readonly optionLabel: string;
  readonly fundingType: string;
  readonly principalAmountMinor: number;
  readonly currencyCode: string;
  readonly interestRateAnnualPct: number;
  readonly tenureMonths: number;
  readonly processingFeeMinor: number;
  readonly monthlyEmiMinor: number;
  readonly totalRepaymentMinor: number;
  readonly totalCostOfCapitalMinor: number;
  readonly collateralRequired: boolean;
  readonly equityDilutionPct: number;
}

export interface CapitalStructurePlan {
  readonly planId: string;
  readonly userId: string;
  readonly promoterContributionMinor: number;
  readonly debtFundingMinor: number;
  readonly equityFundingMinor: number;
  readonly grantsAndSubsidiesMinor: number;
  readonly currencyCode: string;
  readonly useOfFunds: readonly {
    readonly category: string;
    readonly description: string;
    readonly amountMinor: number;
  }[];
  readonly updatedAt: string;
}

export interface InvestorDiscoveryRecord {
  readonly investorId: string;
  readonly organisationName: string;
  readonly investmentStage: readonly string[];
  readonly geographyScope: string;
  readonly sectorFocus: readonly string[];
  readonly typicalTicketMinMinor: number;
  readonly typicalTicketMaxMinor: number;
  readonly currencyCode: string;
  readonly investmentThesis: string;
  readonly officialWebsite: string;
  readonly verificationStatus: VerificationStatus;
}
