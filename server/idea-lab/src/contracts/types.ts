export type DiscoveryMethod =
  | 'interest_based'
  | 'resource_based'
  | 'market_based'
  | 'industry_based'
  | 'problem_based'
  | 'opportunity_based';

export type EvidenceCategory =
  | 'official_fact'
  | 'secondary_reporting'
  | 'user_provided'
  | 'researcher_observation'
  | 'calculated_estimate'
  | 'explicit_assumption'
  | 'ai_suggestion'
  | 'unverified';

export type BusinessModelType =
  | 'manufacturing'
  | 'retail'
  | 'wholesale'
  | 'distribution'
  | 'subscription'
  | 'saas'
  | 'marketplace'
  | 'commission'
  | 'licensing'
  | 'franchising'
  | 'professional_services'
  | 'consulting'
  | 'project_based'
  | 'rental_leasing'
  | 'd2c'
  | 'b2b'
  | 'b2g'
  | 'hybrid';

export type IdeaLifecycleState =
  | 'draft'
  | 'exploring'
  | 'validating'
  | 'converted_to_research'
  | 'archived';

export type DecisionOutcome =
  | 'proceed'
  | 'modify'
  | 'research_more'
  | 'defer'
  | 'reject';

export type CustomerValidationEntryType =
  | 'interview'
  | 'survey'
  | 'field_observation'
  | 'pilot_result';

export type CustomerEvidenceClassification =
  | 'founder_assumption'
  | 'customer_opinion'
  | 'observed_behaviour'
  | 'verified_evidence';

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';
export type CompetitorScope = 'local' | 'regional' | 'national' | 'international';
export type CompetitorKind = 'direct' | 'indirect' | 'substitute';
export type ScenarioKind = 'conservative' | 'base_case' | 'optimistic';

export interface EvidenceCitationRecord {
  readonly id: string;
  readonly claim: string;
  readonly category: EvidenceCategory;
  readonly sourceTitle: string;
  readonly sourceUrl: string | null;
  readonly publisher: string | null;
  readonly observedOrPublishedDate: string | null;
  readonly retrievedAt: string;
  readonly verificationNote: string;
}

export interface AttachmentMetadataRecord {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly externalUrl: string | null;
  readonly storageStatus: 'metadata_only_storage_unconfigured';
  readonly uploadedAt: string;
  readonly description: string;
}

export interface DiscoveryQueryInput {
  readonly method: DiscoveryMethod;
  readonly interests?: readonly string[];
  readonly skills?: readonly string[];
  readonly availableCapitalMinor?: number;
  readonly currencyCode?: string;
  readonly existingAssets?: readonly string[];
  readonly countryCode?: string;
  readonly subdivisionCode?: string;
  readonly cityOrLocality?: string;
  readonly taxonomyNodeId?: string;
  readonly problemStatement?: string;
  readonly opportunityKeywords?: readonly string[];
  readonly enterpriseMode?: string;
}

export interface DiscoveryCandidateIdea {
  readonly candidateId: string;
  readonly method: DiscoveryMethod;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly customerSegment: string;
  readonly industryTaxonomyId: string | null;
  readonly industryTaxonomyName: string | null;
  readonly productServiceIds: readonly string[];
  readonly suggestedRevenueModel: BusinessModelType;
  readonly countryCode: string;
  readonly currencyCode: string;
  readonly locationLabel: string;
  readonly requiredResources: readonly string[];
  readonly indicativeStartupRequirements: readonly string[];
  readonly differentiationAngles: readonly string[];
  readonly initialRisks: readonly string[];
  readonly explicitAssumptions: readonly string[];
  readonly unresolvedQuestions: readonly string[];
  readonly groundedSignals: readonly {
    readonly title: string;
    readonly sourceName: string;
    readonly sourceUrl: string | null;
    readonly evidenceCategory: EvidenceCategory;
  }[];
  readonly discoveryOrigin: 'deterministic_opportunity_synthesis';
}

export interface IdeaVersionSnapshot {
  readonly version: number;
  readonly savedAt: string;
  readonly editorUid: string;
  readonly changeSummary: string;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly revenueModel: BusinessModelType;
}

export interface BusinessIdeaRecord {
  readonly id: string;
  readonly ownerUid: string;
  readonly businessId: string | null;
  readonly discoveryMethod: DiscoveryMethod;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly customerSegment: string;
  readonly industryTaxonomyId: string | null;
  readonly industryTaxonomyCode: string | null;
  readonly industryTaxonomyName: string | null;
  readonly activityNodeIds: readonly string[];
  readonly productServiceIds: readonly string[];
  readonly countryCode: string;
  readonly subdivisionCode: string | null;
  readonly locationLabel: string;
  readonly currencyCode: string;
  readonly revenueModel: BusinessModelType;
  readonly requiredResources: readonly string[];
  readonly indicativeStartupRequirements: readonly string[];
  readonly competitorNames: readonly string[];
  readonly potentialMarketNotes: string;
  readonly differentiation: string;
  readonly initialRisks: readonly string[];
  readonly supportingResearchNotes: readonly string[];
  readonly evidenceStatus: 'unvalidated_concept' | 'initial_evidence' | 'partially_validated' | 'decision_ready';
  readonly assumptions: readonly string[];
  readonly unresolvedQuestions: readonly string[];
  readonly citations: readonly EvidenceCitationRecord[];
  readonly attachments: readonly AttachmentMetadataRecord[];
  readonly status: IdeaLifecycleState;
  readonly researchProjectId: string | null;
  readonly registeredBusinessCreated: false;
  readonly version: number;
  readonly versions: readonly IdeaVersionSnapshot[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ResearchProjectRecord {
  readonly id: string;
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly businessId: string | null;
  readonly title: string;
  readonly status: 'active' | 'archived';
  readonly registeredBusinessCreated: false;
  readonly conversionNote: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TamSamSomInput {
  readonly targetCustomerBoundary: string;
  readonly geographyCode: string;
  readonly geographyLabel: string;
  readonly timePeriod: string;
  readonly currencyCode: string;
  readonly totalAddressableUnits?: number | null;
  readonly averageAnnualRevenuePerUnitMinor?: number | null;
  readonly serviceableSharePct?: number | null;
  readonly obtainableSharePct?: number | null;
  readonly sourceCitation: string;
  readonly sourceUrl?: string | null;
  readonly sourceCategory: EvidenceCategory;
  readonly methodology: 'top_down' | 'bottom_up' | 'value_theory' | 'unspecified';
  readonly explicitAssumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface TamSamSomResult {
  readonly completenessStatus: 'complete_grounded' | 'partial_grounded' | 'incomplete_research';
  readonly missingRequirements: readonly string[];
  readonly targetCustomerBoundary: string;
  readonly geographyCode: string;
  readonly geographyLabel: string;
  readonly timePeriod: string;
  readonly currencyCode: string;
  readonly methodology: string;
  readonly tamMinor: number | null;
  readonly samMinor: number | null;
  readonly somMinor: number | null;
  readonly calculationTrace: readonly string[];
  readonly sourcedDataPoints: readonly string[];
  readonly explicitAssumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly evidenceCategory: EvidenceCategory;
}

export interface MarketResearchRecord {
  readonly ideaId: string;
  readonly overviewSummary: string;
  readonly demandDrivers: readonly string[];
  readonly demandConstraints: readonly string[];
  readonly demandEvidenceCategory: EvidenceCategory;
  readonly tamSamSom: TamSamSomResult | null;
  readonly marketTrends: readonly {
    readonly recordId: string;
    readonly headline: string;
    readonly sourceName: string;
    readonly sourceUrl: string | null;
    readonly publishedAt: string | null;
    readonly category: string;
    readonly verificationStatus: string;
  }[];
  readonly updatedAt: string;
}

export interface CustomerValidationRecord {
  readonly id: string;
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly entryType: CustomerValidationEntryType;
  readonly evidenceClassification: CustomerEvidenceClassification;
  readonly segmentLabel: string;
  readonly participantCount: number;
  readonly painPoint: string;
  readonly severity: SeverityLevel;
  readonly frequency: 'rare' | 'occasional' | 'frequent' | 'daily_critical';
  readonly currentSpendingNote: string;
  readonly willingnessToPayEvidence: string;
  readonly observedBehaviourNote: string;
  readonly proofOfPurchaseWarning: string;
  readonly recordedAt: string;
}

export interface CompetitorRecord {
  readonly id: string;
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly name: string;
  readonly competitorKind: CompetitorKind;
  readonly scope: CompetitorScope;
  readonly countryCode: string;
  readonly locationNote: string;
  readonly publicWebsiteUrl: string | null;
  readonly researchDate: string;
  readonly verificationStatus: 'verified_public_fact' | 'researcher_observation' | 'unverified';
  readonly verifiedFacts: readonly string[];
  readonly researcherObservations: readonly string[];
  readonly pricingObservation: string;
  readonly pricingNote: string;
}

export interface RevenueStreamSpec {
  readonly id: string;
  readonly label: string;
  readonly modelType: BusinessModelType;
  readonly unitLabel: string;
  readonly unitPriceMinor: number;
  readonly unitVariableCostMinor: number;
  readonly monthlyBaseUnits: number;
  readonly seasonalityWeights?: readonly number[]; // 12 multipliers summing ~12 or positive factors
}

export interface BusinessModelEvaluation {
  readonly ideaId: string;
  readonly primaryModel: BusinessModelType;
  readonly supportedModels: readonly BusinessModelType[];
  readonly valueProposition: string;
  readonly customerSegments: readonly string[];
  readonly distributionChannels: readonly string[];
  readonly customerRelationships: readonly string[];
  readonly revenueStreams: readonly RevenueStreamSpec[];
  readonly keyCostDrivers: readonly string[];
  readonly evidenceCategory: EvidenceCategory;
  readonly updatedAt: string;
}

export interface StartupInvestmentItem {
  readonly category:
    | 'equipment_machinery'
    | 'furniture_fixtures'
    | 'technology_software'
    | 'deposits_advance'
    | 'setup_renovation'
    | 'registration_estimate'
    | 'initial_inventory'
    | 'working_capital_buffer';
  readonly label: string;
  readonly amountMinor: number;
  readonly evidenceCategory: EvidenceCategory;
}

export interface OperatingCostItem {
  readonly category:
    | 'rent_space'
    | 'utilities_power_internet'
    | 'staff_salaries'
    | 'owner_draw_allowance'
    | 'raw_materials_cogs'
    | 'marketing_acquisition'
    | 'logistics_packaging'
    | 'software_maintenance'
    | 'insurance_security'
    | 'miscellaneous_contingency';
  readonly label: string;
  readonly monthlyFixedMinor: number;
  readonly evidenceCategory: EvidenceCategory;
}

export interface FinancialFeasibilityInput {
  readonly ideaId: string;
  readonly currencyCode: string;
  readonly initialInvestments: readonly StartupInvestmentItem[];
  readonly operatingCosts: readonly OperatingCostItem[];
  readonly revenueStreams: readonly RevenueStreamSpec[];
  readonly workingCapitalMonths: number;
  readonly scenarioOverrides?: {
    readonly conservativeRevenueMultiplierPct?: number;
    readonly conservativeCostMultiplierPct?: number;
    readonly optimisticRevenueMultiplierPct?: number;
    readonly optimisticCostMultiplierPct?: number;
  };
}

export interface ScenarioFinancialProjection {
  readonly scenario: ScenarioKind;
  readonly assumptionsNote: string;
  readonly monthlyRevenueMinor: number;
  readonly annualRevenueMinor: number;
  readonly monthlyVariableCostMinor: number;
  readonly monthlyFixedCostMinor: number;
  readonly monthlyGrossProfitMinor: number;
  readonly grossMarginPct: number;
  readonly contributionMarginPct: number;
  readonly monthlyOperatingProfitMinor: number;
  readonly breakEvenMonthlyUnits: number | null;
  readonly breakEvenMonthlyRevenueMinor: number | null;
  readonly paybackMonths: number | null;
  readonly year1NetCashFlowMinor: number;
  readonly twelveMonthSeasonalityRevenueMinor: readonly number[];
}

export interface FinancialFeasibilityResult {
  readonly ideaId: string;
  readonly currencyCode: string;
  readonly currencyMinorUnit: number;
  readonly totalInitialInvestmentMinor: number;
  readonly recommendedWorkingCapitalMinor: number;
  readonly totalCapitalRequirementMinor: number;
  readonly totalMonthlyFixedCostMinor: number;
  readonly scenarios: readonly ScenarioFinancialProjection[];
  readonly calculationTrace: readonly string[];
  readonly isPreliminaryPlanningEstimate: true;
  readonly accountingBoundaryNote: string;
  readonly disclaimer: string;
  readonly computedAt: string;
}

export type FeasibilityStatus = 'promising_with_evidence' | 'needs_more_evidence' | 'fragile_assumptions' | 'unvalidated';

export interface FeasibilityDimensionScore {
  readonly dimension:
    | 'market_feasibility'
    | 'technical_feasibility'
    | 'operational_feasibility'
    | 'financial_feasibility'
    | 'regulatory_awareness'
    | 'competitive_feasibility'
    | 'scalability';
  readonly label: string;
  readonly level: 'strong' | 'moderate' | 'weak' | 'insufficient_evidence';
  readonly numericIndicator: number; // 0-100 explainable indicator ONLY when inputs exist, otherwise 0
  readonly supportingEvidence: readonly string[];
  readonly explicitAssumptions: readonly string[];
  readonly confidenceLimitations: readonly string[];
  readonly suggestedValidationSteps: readonly string[];
}

export interface RiskDimensionAssessment {
  readonly category:
    | 'market_demand_risk'
    | 'competitive_risk'
    | 'financial_cash_risk'
    | 'operational_supply_risk'
    | 'regulatory_policy_risk'
    | 'execution_capability_risk'
    | 'macro_external_risk';
  readonly label: string;
  readonly riskLevel: SeverityLevel | 'unknown';
  readonly rationale: string;
  readonly researchGaps: readonly string[];
  readonly mitigationSteps: readonly string[];
}

export interface FeasibilityRiskAssessment {
  readonly ideaId: string;
  readonly overallStatus: FeasibilityStatus;
  readonly dimensions: readonly FeasibilityDimensionScore[];
  readonly risks: readonly RiskDimensionAssessment[];
  readonly regulatoryPortalsReferenced: readonly {
    readonly title: string;
    readonly url: string;
    readonly countryCode: string;
  }[];
  readonly keyResearchGaps: readonly string[];
  readonly nextValidationSteps: readonly string[];
  readonly falsePrecisionGuardNote: string;
  readonly assessedAt: string;
}

export interface LocationComparisonCandidateInput {
  readonly label: string;
  readonly scopeLevel: 'city' | 'district' | 'state' | 'country' | 'region' | 'export_market';
  readonly countryCode: string;
  readonly subdivisionCode?: string | null;
  readonly estimatedMonthlyRentMinor?: number | null;
  readonly localDemandSignalNote?: string;
  readonly supplyAccessNote?: string;
  readonly regulatoryAwarenessNote?: string;
  readonly verifiedSourceUrl?: string | null;
}

export interface LocationComparisonRecord {
  readonly id: string;
  readonly ideaId: string;
  readonly scopeLevel: LocationComparisonCandidateInput['scopeLevel'];
  readonly label: string;
  readonly countryCode: string;
  readonly countryName: string;
  readonly subdivisionCode: string | null;
  readonly subdivisionName: string | null;
  readonly currencyCode: string | null;
  readonly m49Region: string;
  readonly estimatedMonthlyRentMinor: number | null;
  readonly localDemandSignalNote: string;
  readonly supplyAccessNote: string;
  readonly regulatoryAwarenessNote: string;
  readonly verifiedSourceUrl: string | null;
  readonly unavailableMetrics: readonly string[];
  readonly dataIntegrityNotice: string;
  readonly recordedAt: string;
}

export interface IdeaComparisonRow {
  readonly ideaId: string;
  readonly ideaName: string;
  readonly evidenceStatus: BusinessIdeaRecord['evidenceStatus'];
  readonly factors: {
    readonly marketDemandStrength: number;
    readonly competitiveIntensityFit: number;
    readonly capitalRequirementFit: number;
    readonly grossMarginStrength: number;
    readonly operatingBreakEvenFit: number;
    readonly regulatorySimplicity: number;
    readonly technicalOperationalEase: number;
    readonly founderCapabilityFit: number;
    readonly differentiationClarity: number;
    readonly riskContainment: number;
    readonly locationMarketReadiness: number;
    readonly validationEvidenceDepth: number;
  };
  readonly compositeExplainableIndex: number;
  readonly dataCompletenessPct: number;
  readonly unresolvedQuestionsCount: number;
  readonly latestDecision: DecisionOutcome | null;
}

export interface IdeaDecisionRecord {
  readonly id: string;
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly outcome: DecisionOutcome;
  readonly rationale: string;
  readonly keyEvidenceReviewed: readonly string[];
  readonly keyAssumptionsRemaining: readonly string[];
  readonly decidedAt: string;
}

export interface AiBrainstormStatus {
  readonly generativeAiAvailable: boolean;
  readonly providerName: string;
  readonly mode: 'configured_llm' | 'deterministic_structured_fallback';
  readonly unavailabilityNotice: string;
}

export interface ValidationReport {
  readonly reportId: string;
  readonly ideaId: string;
  readonly generatedAt: string;
  readonly idea: BusinessIdeaRecord;
  readonly marketResearch: MarketResearchRecord | null;
  readonly customerValidations: readonly CustomerValidationRecord[];
  readonly competitors: readonly CompetitorRecord[];
  readonly businessModel: BusinessModelEvaluation | null;
  readonly financialFeasibility: FinancialFeasibilityResult | null;
  readonly feasibilityRisk: FeasibilityRiskAssessment;
  readonly locations: readonly LocationComparisonRecord[];
  readonly decisions: readonly IdeaDecisionRecord[];
  readonly evidenceSummary: {
    readonly byCategory: Record<EvidenceCategory, number>;
    readonly citedCount: number;
    readonly unverifiedOrAssumedCount: number;
  };
  readonly aiCapabilityStatus: AiBrainstormStatus;
  readonly markdownExport: string;
  readonly disclaimer: string;
}

export interface IdeaLabErrorPayload {
  readonly code:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'INVALID_PARAMETER'
    | 'UNSAFE_URL'
    | 'RATE_LIMITED'
    | 'INTERNAL_ERROR';
  readonly message: string;
  readonly retryAfterSeconds?: number;
}
