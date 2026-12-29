import { getFirebaseAuth } from '../../lib/firebase/index.ts';
import { isSafeExternalHttpsUrl } from '../intelligence/intelligenceApiClient.ts';

export type DiscoveryMethodDto =
  | 'interest_based'
  | 'resource_based'
  | 'market_based'
  | 'industry_based'
  | 'problem_based'
  | 'opportunity_based';

export type EvidenceCategoryDto =
  | 'official_fact'
  | 'secondary_reporting'
  | 'user_provided'
  | 'researcher_observation'
  | 'calculated_estimate'
  | 'explicit_assumption'
  | 'ai_suggestion'
  | 'unverified';

export type BusinessModelTypeDto =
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

export type DecisionOutcomeDto = 'proceed' | 'modify' | 'research_more' | 'defer' | 'reject';

export interface IdeaLabEnvelope<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly error: { readonly code: string; readonly message: string } | null;
}

export interface IdeaLabCatalogDto {
  readonly discoveryMethods: readonly {
    readonly id: DiscoveryMethodDto;
    readonly label: string;
    readonly description: string;
  }[];
  readonly businessModels: readonly {
    readonly id: BusinessModelTypeDto;
    readonly label: string;
    readonly description: string;
  }[];
  readonly evidenceCategories: readonly {
    readonly id: EvidenceCategoryDto;
    readonly label: string;
    readonly guidance: string;
  }[];
  readonly taxonomySectors: readonly {
    readonly id: string;
    readonly code: string;
    readonly name: string;
  }[];
  readonly featuredCountries: readonly {
    readonly alpha2: string;
    readonly name: string;
    readonly primaryCurrency: string | null;
    readonly region: string;
  }[];
  readonly indiaSubdivisions: readonly {
    readonly code: string;
    readonly name: string;
  }[];
  readonly featuredCurrencies: readonly {
    readonly code: string;
    readonly name: string;
    readonly minorUnit: number;
  }[];
  readonly aiCapabilityStatus: {
    readonly generativeAiAvailable: boolean;
    readonly providerName: string;
    readonly mode: string;
    readonly unavailabilityNotice: string;
  };
}

export interface DiscoveryCandidateDto {
  readonly candidateId: string;
  readonly method: DiscoveryMethodDto;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly customerSegment: string;
  readonly industryTaxonomyId: string | null;
  readonly industryTaxonomyName: string | null;
  readonly productServiceIds: readonly string[];
  readonly suggestedRevenueModel: BusinessModelTypeDto;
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
    readonly evidenceCategory: EvidenceCategoryDto;
  }[];
}

export interface BusinessIdeaDto {
  readonly id: string;
  readonly ownerUid: string;
  readonly businessId: string | null;
  readonly discoveryMethod: DiscoveryMethodDto;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly customerSegment: string;
  readonly industryTaxonomyId: string | null;
  readonly industryTaxonomyCode: string | null;
  readonly industryTaxonomyName: string | null;
  readonly productServiceIds: readonly string[];
  readonly countryCode: string;
  readonly subdivisionCode: string | null;
  readonly locationLabel: string;
  readonly currencyCode: string;
  readonly revenueModel: BusinessModelTypeDto;
  readonly requiredResources: readonly string[];
  readonly indicativeStartupRequirements: readonly string[];
  readonly differentiation: string;
  readonly initialRisks: readonly string[];
  readonly evidenceStatus: string;
  readonly assumptions: readonly string[];
  readonly unresolvedQuestions: readonly string[];
  readonly citations: readonly {
    readonly id: string;
    readonly claim: string;
    readonly category: EvidenceCategoryDto;
    readonly sourceTitle: string;
    readonly sourceUrl: string | null;
    readonly publisher: string | null;
    readonly retrievedAt: string;
  }[];
  readonly attachments: readonly {
    readonly id: string;
    readonly fileName: string;
    readonly mimeType: string;
    readonly sizeBytes: number;
    readonly externalUrl: string | null;
    readonly storageStatus: string;
    readonly description: string;
  }[];
  readonly status: string;
  readonly researchProjectId: string | null;
  readonly registeredBusinessCreated: boolean;
  readonly version: number;
  readonly versions: readonly {
    readonly version: number;
    readonly savedAt: string;
    readonly changeSummary: string;
    readonly name: string;
  }[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketResearchDto {
  readonly ideaId: string;
  readonly overviewSummary: string;
  readonly demandDrivers: readonly string[];
  readonly demandConstraints: readonly string[];
  readonly demandEvidenceCategory: EvidenceCategoryDto;
  readonly tamSamSom: {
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
    readonly evidenceCategory: EvidenceCategoryDto;
  } | null;
  readonly marketTrends: readonly {
    readonly recordId: string;
    readonly headline: string;
    readonly sourceName: string;
    readonly sourceUrl: string | null;
    readonly publishedAt: string | null;
    readonly category: string;
  }[];
  readonly updatedAt: string;
}

export interface CustomerValidationDto {
  readonly id: string;
  readonly entryType: 'interview' | 'survey' | 'field_observation' | 'pilot_result';
  readonly evidenceClassification: 'founder_assumption' | 'customer_opinion' | 'observed_behaviour' | 'verified_evidence';
  readonly segmentLabel: string;
  readonly participantCount: number;
  readonly painPoint: string;
  readonly severity: string;
  readonly frequency: string;
  readonly currentSpendingNote: string;
  readonly willingnessToPayEvidence: string;
  readonly observedBehaviourNote: string;
  readonly proofOfPurchaseWarning: string;
  readonly recordedAt: string;
}

export interface CompetitorDto {
  readonly id: string;
  readonly name: string;
  readonly competitorKind: 'direct' | 'indirect' | 'substitute';
  readonly scope: 'local' | 'regional' | 'national' | 'international';
  readonly countryCode: string;
  readonly locationNote: string;
  readonly publicWebsiteUrl: string | null;
  readonly researchDate: string;
  readonly verificationStatus: string;
  readonly verifiedFacts: readonly string[];
  readonly researcherObservations: readonly string[];
  readonly pricingObservation: string;
  readonly pricingNote: string;
}

export interface RevenueStreamDto {
  readonly id: string;
  readonly label: string;
  readonly modelType: BusinessModelTypeDto;
  readonly unitLabel: string;
  readonly unitPriceMinor: number;
  readonly unitVariableCostMinor: number;
  readonly monthlyBaseUnits: number;
}

export interface BusinessModelDto {
  readonly ideaId: string;
  readonly primaryModel: BusinessModelTypeDto;
  readonly supportedModels: readonly BusinessModelTypeDto[];
  readonly valueProposition: string;
  readonly customerSegments: readonly string[];
  readonly distributionChannels: readonly string[];
  readonly customerRelationships: readonly string[];
  readonly revenueStreams: readonly RevenueStreamDto[];
  readonly keyCostDrivers: readonly string[];
  readonly evidenceCategory: EvidenceCategoryDto;
}

export interface FinancialFeasibilityDto {
  readonly ideaId: string;
  readonly currencyCode: string;
  readonly currencyMinorUnit: number;
  readonly totalInitialInvestmentMinor: number;
  readonly recommendedWorkingCapitalMinor: number;
  readonly totalCapitalRequirementMinor: number;
  readonly totalMonthlyFixedCostMinor: number;
  readonly scenarios: readonly {
    readonly scenario: 'conservative' | 'base_case' | 'optimistic';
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
  }[];
  readonly calculationTrace: readonly string[];
  readonly accountingBoundaryNote: string;
  readonly disclaimer: string;
}

export interface FeasibilityRiskDto {
  readonly overallStatus: string;
  readonly dimensions: readonly {
    readonly dimension: string;
    readonly label: string;
    readonly level: string;
    readonly numericIndicator: number;
    readonly supportingEvidence: readonly string[];
    readonly confidenceLimitations: readonly string[];
  }[];
  readonly risks: readonly {
    readonly category: string;
    readonly label: string;
    readonly riskLevel: string;
    readonly rationale: string;
    readonly researchGaps: readonly string[];
    readonly mitigationSteps: readonly string[];
  }[];
  readonly regulatoryPortalsReferenced: readonly {
    readonly title: string;
    readonly url: string;
    readonly countryCode: string;
  }[];
  readonly keyResearchGaps: readonly string[];
  readonly nextValidationSteps: readonly string[];
  readonly falsePrecisionGuardNote: string;
}

export interface LocationComparisonDto {
  readonly id: string;
  readonly scopeLevel: string;
  readonly label: string;
  readonly countryCode: string;
  readonly countryName: string;
  readonly subdivisionName: string | null;
  readonly currencyCode: string | null;
  readonly estimatedMonthlyRentMinor: number | null;
  readonly localDemandSignalNote: string;
  readonly supplyAccessNote: string;
  readonly regulatoryAwarenessNote: string;
  readonly unavailableMetrics: readonly string[];
  readonly dataIntegrityNotice: string;
}

export interface DecisionRecordDto {
  readonly id: string;
  readonly ideaId: string;
  readonly ideaName?: string;
  readonly outcome: DecisionOutcomeDto;
  readonly rationale: string;
  readonly keyEvidenceReviewed: readonly string[];
  readonly keyAssumptionsRemaining: readonly string[];
  readonly decidedAt: string;
}

export interface IdeaWorkspaceDto {
  readonly idea: BusinessIdeaDto;
  readonly marketResearch: MarketResearchDto | null;
  readonly customerValidations: readonly CustomerValidationDto[];
  readonly competitors: readonly CompetitorDto[];
  readonly businessModel: BusinessModelDto | null;
  readonly financialFeasibility: FinancialFeasibilityDto | null;
  readonly feasibilityRisk: FeasibilityRiskDto;
  readonly locations: readonly LocationComparisonDto[];
  readonly decisions: readonly DecisionRecordDto[];
  readonly aiCapabilityStatus: IdeaLabCatalogDto['aiCapabilityStatus'];
}

export interface ValidationReportDto {
  readonly reportId: string;
  readonly generatedAt: string;
  readonly idea: BusinessIdeaDto;
  readonly feasibilityRisk: FeasibilityRiskDto;
  readonly financialFeasibility: FinancialFeasibilityDto | null;
  readonly evidenceSummary: {
    readonly byCategory: Record<EvidenceCategoryDto, number>;
    readonly citedCount: number;
    readonly unverifiedOrAssumedCount: number;
  };
  readonly markdownExport: string;
  readonly disclaimer: string;
}

export interface IdeaComparisonRowDto {
  readonly ideaId: string;
  readonly ideaName: string;
  readonly evidenceStatus: string;
  readonly factors: Record<string, number>;
  readonly compositeExplainableIndex: number;
  readonly dataCompletenessPct: number;
  readonly unresolvedQuestionsCount: number;
  readonly latestDecision: DecisionOutcomeDto | null;
}

async function callIdeaLabApi<T>(
  path: string,
  options?: {
    readonly method?: 'GET' | 'POST' | 'PUT';
    readonly params?: Record<string, string | undefined>;
    readonly body?: unknown;
    readonly requireAuth?: boolean;
  },
): Promise<IdeaLabEnvelope<T>> {
  const qs = new URLSearchParams();
  if (options?.params) {
    for (const [k, v] of Object.entries(options.params)) {
      if (v !== undefined && v.trim() !== '') qs.set(k, v.trim());
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options?.requireAuth !== false) {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      return {
        ok: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Sign in required to create or save research in Idea Lab.' },
      };
    }
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(`/api/idea-lab/${path}${suffix}`, {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    try {
      return JSON.parse(text) as IdeaLabEnvelope<T>;
    } catch {
      return {
        ok: false,
        data: null,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Idea Lab serverless gateway is unavailable in local Vite-only preview.',
        },
      };
    }
  } catch {
    return {
      ok: false,
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Unable to reach /api/idea-lab gateway.' },
    };
  }
}

export function safeIdeaLabExternalLink(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return isSafeExternalHttpsUrl(trimmed) ? trimmed : null;
}

export function formatMinorUnits(amountMinor: number | null, currencyCode = 'INR', minorUnit = 2): string {
  if (amountMinor === null) return '—';
  const factor = 10 ** minorUnit;
  const val = amountMinor / factor;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: minorUnit,
      maximumFractionDigits: minorUnit,
    }).format(val);
  } catch {
    return `${currencyCode} ${val.toFixed(minorUnit)}`;
  }
}

export const fetchIdeaLabCatalog = () =>
  callIdeaLabApi<IdeaLabCatalogDto>('catalog', { requireAuth: false });

export const discoverBusinessIdeas = (body: Record<string, unknown>) =>
  callIdeaLabApi<{
    readonly method: DiscoveryMethodDto;
    readonly candidates: readonly DiscoveryCandidateDto[];
    readonly methodologyNote: string;
    readonly aiBrainstorm: {
      readonly status: IdeaLabCatalogDto['aiCapabilityStatus'];
      readonly suggestedQuestions: readonly string[];
      readonly suggestedHypotheses: readonly {
        readonly statement: string;
        readonly evidenceCategory: string;
        readonly verificationNeeded: string;
      }[];
      readonly disclaimer: string;
    };
  }>('discover', { method: 'POST', body });

export const listSavedIdeas = (includeArchived = false) =>
  callIdeaLabApi<{ readonly ideas: readonly BusinessIdeaDto[] }>('ideas', {
    params: { includeArchived: includeArchived ? 'true' : undefined },
  });

export const createSavedIdea = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('ideas', { method: 'POST', body });

export const fetchIdeaWorkspace = (ideaId: string) =>
  callIdeaLabApi<IdeaWorkspaceDto>('workspace', { params: { ideaId } });

export const updateSavedIdea = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('ideas/update', { method: 'PUT', body });

export const duplicateSavedIdea = (ideaId: string) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('ideas/duplicate', { method: 'POST', body: { ideaId } });

export const archiveSavedIdea = (ideaId: string) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('ideas/archive', { method: 'POST', body: { ideaId } });

export const convertIdeaToResearchProject = (ideaId: string) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto; readonly researchProject: { readonly id: string; readonly conversionNote: string } }>(
    'ideas/convert-research',
    { method: 'POST', body: { ideaId } },
  );

export const addIdeaCitation = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('citations', { method: 'POST', body });

export const addIdeaAttachmentMetadata = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly idea: BusinessIdeaDto }>('attachments', { method: 'POST', body });

export const saveIdeaMarketResearch = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly marketResearch: MarketResearchDto }>('market-research', { method: 'PUT', body });

export const addIdeaCustomerValidation = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly customerValidations: readonly CustomerValidationDto[] }>('customer-validation', {
    method: 'POST',
    body,
  });

export const addIdeaCompetitor = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly competitors: readonly CompetitorDto[] }>('competitors', { method: 'POST', body });

export const saveIdeaBusinessModel = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly businessModel: BusinessModelDto }>('business-model', { method: 'PUT', body });

export const evaluateIdeaFinancials = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly financialFeasibility: FinancialFeasibilityDto }>('financials', {
    method: 'POST',
    body,
  });

export const addIdeaLocationComparison = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly locations: readonly LocationComparisonDto[] }>('locations', { method: 'POST', body });

export const compareSavedIdeas = (ideaIds: readonly string[]) =>
  callIdeaLabApi<{
    readonly rows: readonly IdeaComparisonRowDto[];
    readonly winnerAutoSelected: false;
    readonly guidanceNote: string;
  }>('compare', { method: 'POST', body: { ideaIds } });

export const recordIdeaDecision = (body: Record<string, unknown>) =>
  callIdeaLabApi<{ readonly decisions: readonly DecisionRecordDto[] }>('decisions', { method: 'POST', body });

export const listOwnerDecisions = (ideaId?: string) =>
  callIdeaLabApi<{ readonly decisions: readonly DecisionRecordDto[] }>('decisions', {
    params: { ideaId },
  });

export const generateIdeaValidationReport = (ideaId: string) =>
  callIdeaLabApi<{ readonly report: ValidationReportDto }>('report', { params: { ideaId } });
