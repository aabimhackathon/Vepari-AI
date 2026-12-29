import {
  ACTIVE_FIAT_CURRENCIES,
  BASELINE_COUNTRIES,
  getSubdivisionsForCountry,
} from '../../../../packages/global-registry/dist/index.js';
import {
  sharedIntelligenceService,
  type IntelligenceService,
} from '../../../../server/intelligence/dist/services/intelligenceService.js';
import { sharedTaxonomyRegistry } from '../../../../server/taxonomy/dist/canonical/taxonomyRegistry.js';
import { sharedTaxonomyService } from '../../../../server/taxonomy/dist/services/taxonomyService.js';
import {
  sharedIdeaLabAiAdapter,
  type GenerativeAiProvider,
} from '../ai/aiAssistantAdapter.js';
import type {
  BusinessIdeaRecord,
  BusinessModelEvaluation,
  BusinessModelType,
  CompetitorKind,
  CompetitorScope,
  CustomerEvidenceClassification,
  CustomerValidationEntryType,
  DecisionOutcome,
  DiscoveryQueryInput,
  EvidenceCategory,
  FinancialFeasibilityInput,
  LocationComparisonCandidateInput,
  MarketResearchRecord,
  RevenueStreamSpec,
  SeverityLevel,
  TamSamSomInput,
} from '../contracts/types.js';
import {
  IdeaDiscoveryEngine,
  type IntelligenceSignalInput,
} from '../discovery/ideaDiscoveryEngine.js';
import { FeasibilityComparisonEngine } from '../evaluation/feasibilityComparisonEngine.js';
import { FinancialFeasibilityEngine } from '../financial/financialFeasibilityEngine.js';
import { ValidationReportGenerator } from '../reports/validationReportGenerator.js';
import {
  buildCompetitorRecord,
  buildCustomerValidationRecord,
  evaluateTamSamSom,
} from '../research/marketAndCompetitorEngine.js';
import {
  IdeaLabError,
  sanitizePlainText,
  sanitizeStringList,
} from '../security/ideaLabSecurity.js';
import {
  InMemoryIdeaLabRepository,
  sharedIdeaLabRepository,
  type CreateIdeaInput,
} from '../store/ideaLabRepository.js';

export const BUSINESS_MODELS_CATALOG: readonly {
  readonly id: BusinessModelType;
  readonly label: string;
  readonly description: string;
}[] = [
  { id: 'manufacturing', label: 'Manufacturing', description: 'Transform raw materials into physical goods sold B2B or B2C.' },
  { id: 'retail', label: 'Retail', description: 'Sell physical or digital goods directly from storefronts to end consumers.' },
  { id: 'wholesale', label: 'Wholesale', description: 'Supply bulk goods at volume pricing to retailers or commercial buyers.' },
  { id: 'distribution', label: 'Distribution', description: 'Manage regional logistics, inventory allocation, and channel fulfillment.' },
  { id: 'subscription', label: 'Subscription', description: 'Recurring periodic billing for ongoing supply or access.' },
  { id: 'saas', label: 'SaaS', description: 'Cloud-hosted software licensed via recurring seat or usage plans.' },
  { id: 'marketplace', label: 'Marketplace', description: 'Connect independent buyers and sellers while coordinating trust or fulfillment.' },
  { id: 'commission', label: 'Commission', description: 'Earn transaction-linked fees on facilitated sales or brokerage.' },
  { id: 'licensing', label: 'Licensing', description: 'Monetize IP, formulations, designs, or brand rights via royalties.' },
  { id: 'franchising', label: 'Franchising', description: 'Replicate standardized brand & operating playbooks with franchisees.' },
  { id: 'professional_services', label: 'Professional Services', description: 'Deliver regulated or skilled domain expertise (CA, medical, engineering, design).' },
  { id: 'consulting', label: 'Consulting', description: 'Project or retainer advisory solving targeted operational or strategic problems.' },
  { id: 'project_based', label: 'Project-Based', description: 'Milestone-billed custom engineering, construction, or bespoke deliverables.' },
  { id: 'rental_leasing', label: 'Rental / Leasing', description: 'Time-bound access to equipment, tools, space, or fleet assets.' },
  { id: 'd2c', label: 'D2C (Direct-to-Consumer)', description: 'Own-brand online and direct fulfillment without multi-tier distributors.' },
  { id: 'b2b', label: 'B2B (Business-to-Business)', description: 'Supply goods or SLA services directly to business enterprises.' },
  { id: 'b2g', label: 'B2G (Business-to-Government)', description: 'Public-sector procurement, institutional tenders, and civic supply contracts.' },
  { id: 'hybrid', label: 'Hybrid', description: 'Deliberate combination (e.g., equipment sale + recurring consumables/AMC).' },
];

export const EVIDENCE_CATEGORIES_CATALOG: readonly {
  readonly id: EvidenceCategory;
  readonly label: string;
  readonly guidance: string;
}[] = [
  { id: 'official_fact', label: 'Official Fact', guidance: 'Verified statutory portal, registry, central bank, or statistical authority release.' },
  { id: 'secondary_reporting', label: 'Secondary Reporting', guidance: 'Reputable cited industry report or press release with original URL.' },
  { id: 'user_provided', label: 'User-Provided Data', guidance: 'Quotes, customer statements, or figures logged by the founder/team.' },
  { id: 'researcher_observation', label: 'Researcher Observation', guidance: 'Direct field visit, competitor audit, or observed customer purchase behaviour.' },
  { id: 'calculated_estimate', label: 'Calculated Estimate', guidance: 'Arithmetic derivation from explicit inputs and documented methodology.' },
  { id: 'explicit_assumption', label: 'Explicit Assumption', guidance: 'Unproven working hypothesis requiring targeted validation tests.' },
  { id: 'ai_suggestion', label: 'AI / Structured Suggestion', guidance: 'Unverified exploratory prompt or brainstorm candidate.' },
  { id: 'unverified', label: 'Unverified', guidance: 'Needs citation or primary verification before relying on it for decisions.' },
];

export class IdeaLabService {
  readonly repository: InMemoryIdeaLabRepository;
  readonly discoveryEngine: IdeaDiscoveryEngine;
  readonly financialEngine: FinancialFeasibilityEngine;
  readonly evaluationEngine: FeasibilityComparisonEngine;
  readonly reportGenerator: ValidationReportGenerator;
  readonly aiProvider: GenerativeAiProvider;
  readonly intelligenceService: IntelligenceService;

  constructor(deps?: {
    readonly repository?: InMemoryIdeaLabRepository;
    readonly discoveryEngine?: IdeaDiscoveryEngine;
    readonly financialEngine?: FinancialFeasibilityEngine;
    readonly evaluationEngine?: FeasibilityComparisonEngine;
    readonly reportGenerator?: ValidationReportGenerator;
    readonly aiProvider?: GenerativeAiProvider;
    readonly intelligenceService?: IntelligenceService;
  }) {
    this.repository = deps?.repository ?? sharedIdeaLabRepository;
    this.discoveryEngine = deps?.discoveryEngine ?? new IdeaDiscoveryEngine();
    this.financialEngine = deps?.financialEngine ?? new FinancialFeasibilityEngine();
    this.evaluationEngine = deps?.evaluationEngine ?? new FeasibilityComparisonEngine();
    this.reportGenerator = deps?.reportGenerator ?? new ValidationReportGenerator();
    this.aiProvider = deps?.aiProvider ?? sharedIdeaLabAiAdapter;
    this.intelligenceService = deps?.intelligenceService ?? sharedIntelligenceService;
  }

  getPublicCatalog() {
    const sectors = sharedTaxonomyRegistry.listAll({ level: 1 }).map((s: { readonly id: string; readonly code: string; readonly canonicalName: string }) => ({
      id: s.id,
      code: s.code,
      name: s.canonicalName,
    }));
    const currencies = ACTIVE_FIAT_CURRENCIES.slice(0, 40).map((c) => ({
      code: c.code,
      name: c.name,
      minorUnit: c.minorUnit ?? 2,
    }));
    const countries = BASELINE_COUNTRIES.map((c) => ({
      alpha2: c.alpha2,
      name: c.commonName,
      primaryCurrency: c.primaryCurrency,
      region: c.m49.regionName,
    }));
    const indiaStates = getSubdivisionsForCountry('IN').map((s) => ({
      code: s.code,
      name: s.name,
    }));

    return {
      discoveryMethods: [
        { id: 'interest_based', label: 'Interest-Based Discovery', description: 'Explore ideas rooted in founder domain curiosity and sustainable personal motivation.' },
        { id: 'resource_based', label: 'Resource-Based Discovery', description: 'Anchor ventures to existing capital budget, skills, tools, or premises.' },
        { id: 'market_based', label: 'Market-Based Discovery', description: 'Target underserved regional demand, pricing gaps, and distribution pain points.' },
        { id: 'industry_based', label: 'Industry-Based Discovery', description: 'Explore opportunities directly along VEPARI Phase 05 taxonomy nodes and products/services.' },
        { id: 'problem_based', label: 'Problem-Based Discovery', description: 'Start from acute, measurable buyer pain frequency before designing solutions.' },
        { id: 'opportunity_based', label: 'Opportunity-Based Discovery', description: 'Spot structural policy, trade, or economic shifts linked with Phase 03 intelligence.' },
      ],
      businessModels: BUSINESS_MODELS_CATALOG,
      evidenceCategories: EVIDENCE_CATEGORIES_CATALOG,
      taxonomySectors: sectors,
      featuredCountries: countries,
      indiaSubdivisions: indiaStates,
      featuredCurrencies: currencies,
      aiCapabilityStatus: this.aiProvider.getStatus(),
    };
  }

  async discoverIdeas(
    query: DiscoveryQueryInput,
    options?: { readonly includeLiveIntelligenceSignals?: boolean },
  ) {
    let intelligenceSignals: IntelligenceSignalInput[] = [];
    if (options?.includeLiveIntelligenceSignals) {
      try {
        const feed = await this.intelligenceService.queryFeed({
          country: query.countryCode,
          pageSize: 6,
        });
        intelligenceSignals = feed.items.map((item) => ({
          id: item.id,
          headline: item.headline,
          sourceName: item.sourceName,
          sourceUrl: item.sourceUrl,
          countryCodes: item.countryCodes,
          sectors: item.sectors,
        }));
      } catch {
        intelligenceSignals = [];
      }
    }

    const discovery = this.discoveryEngine.discover(query, { intelligenceSignals });
    const brainstorm = await this.aiProvider.brainstormConcept({
      query,
      baseCandidates: discovery.candidates,
    });

    return {
      ...discovery,
      aiBrainstorm: brainstorm,
    };
  }

  listIdeas(ownerUid: string, options?: { readonly businessId?: string | null; readonly includeArchived?: boolean }) {
    return this.repository.listIdeasForOwner(ownerUid, options);
  }

  createIdea(ownerUid: string, input: CreateIdeaInput): BusinessIdeaRecord {
    // Hydrate Phase 05 taxonomy canonical name/code if node ID provided
    let resolvedTaxCode = input.industryTaxonomyCode ?? null;
    let resolvedTaxName = input.industryTaxonomyName ?? null;
    if (input.industryTaxonomyId) {
      const node = sharedTaxonomyRegistry.getById(input.industryTaxonomyId);
      if (node) {
        resolvedTaxCode = node.code;
        resolvedTaxName = node.canonicalName;
      }
    }
    return this.repository.createIdea(ownerUid, {
      ...input,
      industryTaxonomyCode: resolvedTaxCode,
      industryTaxonomyName: resolvedTaxName,
    });
  }

  getIdeaWorkspace(ideaId: string, callerUid: string) {
    const idea = this.repository.getIdea(ideaId, callerUid);
    const marketResearch = this.repository.getMarketResearch(ideaId, callerUid);
    const customerValidations = this.repository.listCustomerValidations(ideaId, callerUid);
    const competitors = this.repository.listCompetitors(ideaId, callerUid);
    const businessModel = this.repository.getBusinessModel(ideaId, callerUid);
    const financialFeasibility = this.repository.getFinancialFeasibility(ideaId, callerUid);
    const locations = this.repository.listLocations(ideaId, callerUid);
    const decisions = this.repository.listDecisions(ideaId, callerUid);
    const feasibilityRisk = this.evaluationEngine.assessFeasibilityAndRisks({
      idea,
      marketResearch,
      customerValidations,
      competitors,
      businessModel,
      financials: financialFeasibility,
    });

    const taxonomyDetails = idea.industryTaxonomyId
      ? (() => {
          try {
            return sharedTaxonomyService.getNodeDetails(idea.industryTaxonomyId, {
              countryCode: idea.countryCode,
            });
          } catch {
            return null;
          }
        })()
      : null;

    return {
      idea,
      taxonomyDetails,
      marketResearch,
      customerValidations,
      competitors,
      businessModel,
      financialFeasibility,
      feasibilityRisk,
      locations,
      decisions,
      aiCapabilityStatus: this.aiProvider.getStatus(),
    };
  }

  async saveMarketResearch(params: {
    readonly ideaId: string;
    readonly callerUid: string;
    readonly overviewSummary: string;
    readonly demandDrivers: readonly string[];
    readonly demandConstraints: readonly string[];
    readonly demandEvidenceCategory: EvidenceCategory;
    readonly tamSamSomInput?: TamSamSomInput | null;
    readonly fetchTrends?: boolean;
  }): Promise<MarketResearchRecord> {
    const idea = this.repository.getIdea(params.ideaId, params.callerUid);
    const overviewSummary = sanitizePlainText(params.overviewSummary, 1000);
    const demandDrivers = sanitizeStringList(params.demandDrivers, 10, 220);
    const demandConstraints = sanitizeStringList(params.demandConstraints, 10, 220);
    const tamSamSom = params.tamSamSomInput ? evaluateTamSamSom(params.tamSamSomInput) : null;

    let marketTrends: MarketResearchRecord['marketTrends'] = [];
    if (params.fetchTrends) {
      try {
        const feed = await this.intelligenceService.queryFeed({
          country: idea.countryCode,
          pageSize: 5,
        });
        marketTrends = feed.items.map((rec) => ({
          recordId: rec.id,
          headline: rec.headline,
          sourceName: rec.sourceName,
          sourceUrl: rec.sourceUrl,
          publishedAt: rec.publishedAt,
          category: rec.category,
          verificationStatus: rec.verificationStatus,
        }));
      } catch {
        marketTrends = [];
      }
    }

    const record: MarketResearchRecord = {
      ideaId: idea.id,
      overviewSummary,
      demandDrivers,
      demandConstraints,
      demandEvidenceCategory: params.demandEvidenceCategory,
      tamSamSom,
      marketTrends,
      updatedAt: new Date().toISOString(),
    };
    return this.repository.setMarketResearch(idea.id, params.callerUid, record);
  }

  addCustomerValidation(params: {
    readonly ideaId: string;
    readonly callerUid: string;
    readonly entryType: CustomerValidationEntryType;
    readonly evidenceClassification: CustomerEvidenceClassification;
    readonly segmentLabel: string;
    readonly participantCount: number;
    readonly painPoint: string;
    readonly severity: SeverityLevel;
    readonly frequency: 'rare' | 'occasional' | 'frequent' | 'daily_critical';
    readonly currentSpendingNote?: string;
    readonly willingnessToPayEvidence?: string;
    readonly observedBehaviourNote?: string;
  }) {
    this.repository.getIdea(params.ideaId, params.callerUid);
    const record = buildCustomerValidationRecord({
      ideaId: params.ideaId,
      ownerUid: params.callerUid,
      entryType: params.entryType,
      evidenceClassification: params.evidenceClassification,
      segmentLabel: params.segmentLabel,
      participantCount: params.participantCount,
      painPoint: params.painPoint,
      severity: params.severity,
      frequency: params.frequency,
      currentSpendingNote: params.currentSpendingNote,
      willingnessToPayEvidence: params.willingnessToPayEvidence,
      observedBehaviourNote: params.observedBehaviourNote,
    });
    return this.repository.addCustomerValidation(params.ideaId, params.callerUid, record);
  }

  addCompetitor(params: {
    readonly ideaId: string;
    readonly callerUid: string;
    readonly name: string;
    readonly competitorKind: CompetitorKind;
    readonly scope: CompetitorScope;
    readonly countryCode?: string;
    readonly locationNote?: string;
    readonly publicWebsiteUrl?: string | null;
    readonly researchDate?: string;
    readonly verifiedFacts?: readonly string[];
    readonly researcherObservations?: readonly string[];
    readonly pricingObservation?: string;
  }) {
    const idea = this.repository.getIdea(params.ideaId, params.callerUid);
    const record = buildCompetitorRecord({
      ideaId: idea.id,
      ownerUid: params.callerUid,
      name: params.name,
      competitorKind: params.competitorKind,
      scope: params.scope,
      countryCode: params.countryCode ?? idea.countryCode,
      locationNote: params.locationNote,
      publicWebsiteUrl: params.publicWebsiteUrl,
      researchDate: params.researchDate,
      verifiedFacts: params.verifiedFacts,
      researcherObservations: params.researcherObservations,
      pricingObservation: params.pricingObservation,
    });
    return this.repository.addCompetitor(idea.id, params.callerUid, record);
  }

  saveBusinessModel(params: {
    readonly ideaId: string;
    readonly callerUid: string;
    readonly primaryModel: BusinessModelType;
    readonly supportedModels: readonly BusinessModelType[];
    readonly valueProposition: string;
    readonly customerSegments: readonly string[];
    readonly distributionChannels: readonly string[];
    readonly customerRelationships: readonly string[];
    readonly revenueStreams: readonly RevenueStreamSpec[];
    readonly keyCostDrivers: readonly string[];
    readonly evidenceCategory: EvidenceCategory;
  }): BusinessModelEvaluation {
    const idea = this.repository.getIdea(params.ideaId, params.callerUid);
    const validIds = new Set(BUSINESS_MODELS_CATALOG.map((m) => m.id));
    if (!validIds.has(params.primaryModel)) {
      throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid primary business model.' }, 400);
    }
    const cleanSupported = params.supportedModels.filter((m) => validIds.has(m));
    const evalRecord: BusinessModelEvaluation = {
      ideaId: idea.id,
      primaryModel: params.primaryModel,
      supportedModels: cleanSupported.length ? cleanSupported : [params.primaryModel],
      valueProposition: sanitizePlainText(params.valueProposition, 420),
      customerSegments: sanitizeStringList(params.customerSegments, 10, 140),
      distributionChannels: sanitizeStringList(params.distributionChannels, 10, 140),
      customerRelationships: sanitizeStringList(params.customerRelationships, 10, 140),
      revenueStreams: params.revenueStreams,
      keyCostDrivers: sanitizeStringList(params.keyCostDrivers, 12, 160),
      evidenceCategory: params.evidenceCategory,
      updatedAt: new Date().toISOString(),
    };
    return this.repository.saveBusinessModel(idea.id, params.callerUid, evalRecord);
  }

  evaluateFinancialFeasibility(callerUid: string, input: FinancialFeasibilityInput) {
    this.repository.getIdea(input.ideaId, callerUid);
    const result = this.financialEngine.evaluate(input);
    return this.repository.saveFinancialFeasibility(input.ideaId, callerUid, result);
  }

  addLocationComparison(
    ideaId: string,
    callerUid: string,
    input: LocationComparisonCandidateInput,
  ) {
    this.repository.getIdea(ideaId, callerUid);
    const record = this.evaluationEngine.buildLocationComparison(ideaId, input);
    return this.repository.addLocation(ideaId, callerUid, record);
  }

  compareIdeas(callerUid: string, ideaIds: readonly string[]) {
    if (ideaIds.length === 0 || ideaIds.length > 8) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'Provide between 1 and 8 ideaIds for comparison.' },
        400,
      );
    }
    const bundles = ideaIds.map((id) => {
      const ws = this.getIdeaWorkspace(id, callerUid);
      return {
        idea: ws.idea,
        assessment: ws.feasibilityRisk,
        financials: ws.financialFeasibility,
        customerCount: ws.customerValidations.length,
        competitorCount: ws.competitors.length,
        locationsCount: ws.locations.length,
        latestDecision: ws.decisions[0] ?? null,
      };
    });
    return this.evaluationEngine.compareIdeas(bundles);
  }

  recordDecision(params: {
    readonly ideaId: string;
    readonly callerUid: string;
    readonly outcome: DecisionOutcome;
    readonly rationale: string;
    readonly keyEvidenceReviewed?: readonly string[];
    readonly keyAssumptionsRemaining?: readonly string[];
  }) {
    return this.repository.recordDecision(params.ideaId, params.callerUid, {
      outcome: params.outcome,
      rationale: params.rationale,
      keyEvidenceReviewed: params.keyEvidenceReviewed,
      keyAssumptionsRemaining: params.keyAssumptionsRemaining,
    });
  }

  generateReport(ideaId: string, callerUid: string) {
    const ws = this.getIdeaWorkspace(ideaId, callerUid);
    return this.reportGenerator.generate({
      idea: ws.idea,
      marketResearch: ws.marketResearch,
      customerValidations: ws.customerValidations,
      competitors: ws.competitors,
      businessModel: ws.businessModel,
      financialFeasibility: ws.financialFeasibility,
      feasibilityRisk: ws.feasibilityRisk,
      locations: ws.locations,
      decisions: ws.decisions,
      aiCapabilityStatus: ws.aiCapabilityStatus,
    });
  }
}

export function createIsolatedIdeaLabService(): IdeaLabService {
  return new IdeaLabService({ repository: new InMemoryIdeaLabRepository() });
}

export const sharedIdeaLabService = new IdeaLabService();
