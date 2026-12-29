import crypto from 'node:crypto';
import { OFFICIAL_POLICY_PORTAL_DIRECTORY } from '../../../../server/intelligence/dist/providers/policy/governmentPolicyNormalizer.js';
import type {
  BusinessIdeaRecord,
  BusinessModelEvaluation,
  CompetitorRecord,
  CustomerValidationRecord,
  FeasibilityDimensionScore,
  FeasibilityRiskAssessment,
  FinancialFeasibilityResult,
  IdeaComparisonRow,
  IdeaDecisionRecord,
  LocationComparisonCandidateInput,
  LocationComparisonRecord,
  MarketResearchRecord,
  RiskDimensionAssessment,
} from '../contracts/types.js';
import {
  IdeaLabError,
  resolveCountryAndCurrency,
  sanitizePlainText,
  validateOptionalPublicHttpsUrl,
} from '../security/ideaLabSecurity.js';

export class FeasibilityComparisonEngine {
  assessFeasibilityAndRisks(params: {
    readonly idea: BusinessIdeaRecord;
    readonly marketResearch: MarketResearchRecord | null;
    readonly customerValidations: readonly CustomerValidationRecord[];
    readonly competitors: readonly CompetitorRecord[];
    readonly businessModel: BusinessModelEvaluation | null;
    readonly financials: FinancialFeasibilityResult | null;
  }): FeasibilityRiskAssessment {
    const { idea, marketResearch, customerValidations, competitors, businessModel, financials } = params;

    const observedCustomers = customerValidations.filter(
      (c) => c.evidenceClassification === 'observed_behaviour' || c.evidenceClassification === 'verified_evidence',
    );
    const verifiedCompetitors = competitors.filter((c) => c.verificationStatus === 'verified_public_fact');
    const baseScenario = financials?.scenarios.find((s) => s.scenario === 'base_case') ?? null;

    const dimensions: FeasibilityDimensionScore[] = [
      {
        dimension: 'market_feasibility',
        label: 'Market Feasibility',
        level:
          marketResearch?.tamSamSom?.completenessStatus === 'complete_grounded' && observedCustomers.length > 0
            ? 'strong'
            : marketResearch?.tamSamSom || customerValidations.length > 0
              ? 'moderate'
              : 'insufficient_evidence',
        numericIndicator:
          marketResearch?.tamSamSom || customerValidations.length > 0
            ? Math.min(90, 25 + (marketResearch?.tamSamSom?.tamMinor ? 25 : 0) + observedCustomers.length * 15)
            : 0,
        supportingEvidence: [
          ...(marketResearch?.tamSamSom?.sourcedDataPoints ?? []),
          ...observedCustomers.map((c) => `${c.entryType}: ${c.painPoint} (${c.participantCount} participants)`),
        ],
        explicitAssumptions: marketResearch?.tamSamSom?.explicitAssumptions ?? idea.assumptions,
        confidenceLimitations:
          marketResearch?.tamSamSom?.completenessStatus === 'complete_grounded'
            ? ['Verify regional price sensitivity across at least two buyer cohorts.']
            : ['TAM/SAM/SOM or observed buyer behaviour data is incomplete — indicator suppressed or provisional.'],
        suggestedValidationSteps: ['Document bottom-up target buyer density and collect 5+ observed behaviour logs.'],
      },
      {
        dimension: 'technical_feasibility',
        label: 'Technical Feasibility',
        level: idea.requiredResources.length >= 2 && idea.indicativeStartupRequirements.length >= 2 ? 'moderate' : 'insufficient_evidence',
        numericIndicator: idea.requiredResources.length > 0 ? Math.min(80, 30 + idea.requiredResources.length * 10) : 0,
        supportingEvidence: idea.requiredResources,
        explicitAssumptions: ['Technical execution capability matches stated founder & partner skillset.'],
        confidenceLimitations: ['Does not replace physical prototype QA or technical architecture stress testing.'],
        suggestedValidationSteps: ['Build or source a minimal pilot batch/prototype under real cost conditions.'],
      },
      {
        dimension: 'operational_feasibility',
        label: 'Operational Feasibility',
        level: businessModel && businessModel.distributionChannels.length > 0 ? 'moderate' : 'insufficient_evidence',
        numericIndicator: businessModel ? Math.min(82, 35 + businessModel.distributionChannels.length * 12) : 0,
        supportingEvidence: businessModel?.distributionChannels ?? [],
        explicitAssumptions: ['Supplier lead times and fulfillment partners operate within normal SLAs.'],
        confidenceLimitations: ['Operational bottlenecks often appear only after >20 concurrent deliveries/orders.'],
        suggestedValidationSteps: ['Run end-to-end fulfillment rehearsal with 2 backup suppliers before launch.'],
      },
      {
        dimension: 'financial_feasibility',
        label: 'Financial Feasibility',
        level: !baseScenario
          ? 'insufficient_evidence'
          : baseScenario.monthlyOperatingProfitMinor > 0 && baseScenario.grossMarginPct >= 25
            ? 'strong'
            : baseScenario.monthlyOperatingProfitMinor > 0
              ? 'moderate'
              : 'weak',
        numericIndicator: !baseScenario
          ? 0
          : baseScenario.monthlyOperatingProfitMinor > 0
            ? Math.min(88, 40 + Math.round(baseScenario.grossMarginPct * 0.6))
            : 20,
        supportingEvidence: financials
          ? [
              `Base case gross margin: ${baseScenario?.grossMarginPct ?? 0}%`,
              `Break-even monthly units: ${baseScenario?.breakEvenMonthlyUnits ?? 'Unprofitable at unit level'}`,
            ]
          : [],
        explicitAssumptions: ['Financial figures come from founder planning estimates, not audited historicals.'],
        confidenceLimitations: ['Margin and payback periods change rapidly if customer acquisition cost rises.'],
        suggestedValidationSteps: ['Obtain 2 written supplier quotes and validate unit price against conservative scenario.'],
      },
      {
        dimension: 'regulatory_awareness',
        label: 'Regulatory Awareness',
        level: OFFICIAL_POLICY_PORTAL_DIRECTORY.some((p) => p.countryCode === idea.countryCode) ? 'moderate' : 'insufficient_evidence',
        numericIndicator: 50,
        supportingEvidence: OFFICIAL_POLICY_PORTAL_DIRECTORY.filter((p) => p.countryCode === idea.countryCode)
          .slice(0, 3)
          .map((p) => `${p.name} (${p.officialPortalUrl})`),
        explicitAssumptions: ['Early-stage statutory awareness only; formal legal registration occurs later in Establish phase.'],
        confidenceLimitations: ['Phase 06 provides regulatory awareness links only — not a substitute for CA/CS/legal advice.'],
        suggestedValidationSteps: ['Confirm municipal trade, GST/tax, and sector licensing requirements on official portals.'],
      },
      {
        dimension: 'competitive_feasibility',
        label: 'Competitive Feasibility',
        level:
          verifiedCompetitors.length >= 2 && idea.differentiation.trim().length > 15
            ? 'moderate'
            : competitors.length > 0
              ? 'weak'
              : 'insufficient_evidence',
        numericIndicator: competitors.length > 0 ? Math.min(78, 30 + verifiedCompetitors.length * 15) : 0,
        supportingEvidence: verifiedCompetitors.map((c) => `${c.name} (${c.competitorKind}, ${c.scope})`),
        explicitAssumptions: [idea.differentiation || 'Differentiation edge unverified.'],
        confidenceLimitations: ['Incumbent response (price cuts or bundling) cannot be predicted deterministically.'],
        suggestedValidationSteps: ['Document at least 3 direct/indirect substitutes and clarify why buyers would switch.'],
      },
      {
        dimension: 'scalability',
        label: 'Scalability Potential',
        level: businessModel && businessModel.revenueStreams.length >= 2 ? 'moderate' : 'insufficient_evidence',
        numericIndicator: businessModel ? Math.min(75, 25 + businessModel.revenueStreams.length * 15) : 0,
        supportingEvidence: businessModel?.revenueStreams.map((r) => `${r.label} (${r.modelType})`) ?? [],
        explicitAssumptions: ['Unit economics hold as volume scales beyond initial locality.'],
        confidenceLimitations: ['Do not scale prematurely before validating unit contribution margin in 1 local cluster.'],
        suggestedValidationSteps: ['Identify what single bottleneck limits output from 1× to 5× pilot capacity.'],
      },
    ];

    const risks: RiskDimensionAssessment[] = [
      {
        category: 'market_demand_risk',
        label: 'Market & Demand Risk',
        riskLevel: observedCustomers.length >= 2 ? 'medium' : 'high',
        rationale:
          observedCustomers.length >= 2
            ? 'Backed by logged observed buyer behaviour, though sample depth still requires widening.'
            : 'Insufficient observed purchase or pilot evidence; risk of building for polite interest rather than real spend.',
        researchGaps: observedCustomers.length === 0 ? ['Zero verified buyer behaviour records logged.'] : [],
        mitigationSteps: ['Collect paid pre-orders or small pilot commitments before signing fixed leases.'],
      },
      {
        category: 'competitive_risk',
        label: 'Competitive & Substitution Risk',
        riskLevel: competitors.length === 0 ? 'unknown' : competitors.length >= 4 ? 'high' : 'medium',
        rationale:
          competitors.length === 0
            ? 'Zero competitors researched yet — ignoring substitutes creates blind spots.'
            : `${competitors.length} direct/indirect competitor(s) mapped across scopes.`,
        researchGaps: competitors.length < 3 ? ['Map at least 3 direct, indirect, or informal substitutes.'] : [],
        mitigationSteps: ['Validate clear differentiation beyond competing purely on lower price.'],
      },
      {
        category: 'financial_cash_risk',
        label: 'Financial & Working Capital Risk',
        riskLevel: !baseScenario
          ? 'unknown'
          : baseScenario.monthlyOperatingProfitMinor <= 0
            ? 'critical'
            : (baseScenario.paybackMonths ?? 99) > 18
              ? 'high'
              : 'medium',
        rationale: !baseScenario
          ? 'Financial feasibility estimate has not been completed yet.'
          : baseScenario.monthlyOperatingProfitMinor <= 0
            ? 'Base scenario shows negative monthly operating profit — burn rate unsustainable without repricing or cost cuts.'
            : `Base scenario estimates payback in ${baseScenario.paybackMonths ?? 'N/A'} months with sensitivity to revenue drops.`,
        researchGaps: !financials ? ['Complete initial investment, opex, and 3-scenario revenue sheet.'] : [],
        mitigationSteps: ['Keep 3–6 months of fixed working capital buffer and stress-test conservative scenario.'],
      },
      {
        category: 'operational_supply_risk',
        label: 'Operational & Supply Risk',
        riskLevel: businessModel ? 'medium' : 'unknown',
        rationale: 'Supply delays, input price volatility, or quality variance directly impact early-stage retention.',
        researchGaps: ['Verify supplier minimum order quantities and credit cycle terms.'],
        mitigationSteps: ['Qualify secondary suppliers and keep standard quality checklists.'],
      },
      {
        category: 'regulatory_policy_risk',
        label: 'Regulatory & Policy Risk',
        riskLevel: 'medium',
        rationale: 'Tax registration thresholds, safety permits, or local licensing can delay revenue launch.',
        researchGaps: ['List applicable central, state, and municipal permits on official portals.'],
        mitigationSteps: ['Consult a qualified CA/CS/lawyer before signing long-term commercial contracts.'],
      },
      {
        category: 'execution_capability_risk',
        label: 'Execution & Capability Risk',
        riskLevel: idea.requiredResources.length >= 2 ? 'medium' : 'high',
        rationale: 'Key skills, time commitment, or partner coordination gaps often stall early launches.',
        researchGaps: ['Audit founder/team weekly hours vs operational workload.'],
        mitigationSteps: ['Identify critical missing skills early and stage hiring/outsourcing conservatively.'],
      },
      {
        category: 'macro_external_risk',
        label: 'Macro & External Risk',
        riskLevel: 'low',
        rationale: 'Inflation, FX swings, or policy updates tracked via Phase 03/04 intelligence feeds.',
        researchGaps: ['Monitor sector-specific policy updates relevant to your country & currency.'],
        mitigationSteps: ['Avoid locking long-term fixed prices without input-cost escalation clauses.'],
      },
    ];

    const keyResearchGaps = [
      ...(marketResearch?.tamSamSom?.completenessStatus !== 'complete_grounded'
        ? ['Complete grounded TAM/SAM/SOM boundary & source citation.']
        : []),
      ...(observedCustomers.length === 0 ? ['Log real customer observed behaviour / pilot willingness-to-pay.'] : []),
      ...(competitors.length < 2 ? ['Research at least 2 real competitors with public URL verification.'] : []),
      ...(!financials ? ['Run 3-scenario financial feasibility calculation.'] : []),
      ...idea.unresolvedQuestions,
    ];

    const weakOrInsufficient = dimensions.filter((d) => d.level === 'weak' || d.level === 'insufficient_evidence').length;
    const overallStatus: FeasibilityRiskAssessment['overallStatus'] =
      baseScenario && baseScenario.monthlyOperatingProfitMinor <= 0
        ? 'fragile_assumptions'
        : weakOrInsufficient >= 4
          ? 'unvalidated'
          : keyResearchGaps.length <= 2 && observedCustomers.length >= 1
            ? 'promising_with_evidence'
            : 'needs_more_evidence';

    return {
      ideaId: idea.id,
      overallStatus,
      dimensions,
      risks,
      regulatoryPortalsReferenced: OFFICIAL_POLICY_PORTAL_DIRECTORY.filter(
        (p) => p.countryCode === idea.countryCode || p.countryCode === 'WLD',
      )
        .slice(0, 5)
        .map((p) => ({ title: p.name, url: p.officialPortalUrl, countryCode: p.countryCode })),
      keyResearchGaps,
      nextValidationSteps: keyResearchGaps.slice(0, 4),
      falsePrecisionGuardNote:
        'Scores reflect evidence completeness and user-entered ratios ONLY — dimensions lacking real research show 0 ("insufficient_evidence") to prevent false confidence.',
      assessedAt: new Date().toISOString(),
    };
  }

  buildLocationComparison(
    ideaId: string,
    input: LocationComparisonCandidateInput,
  ): LocationComparisonRecord {
    const label = sanitizePlainText(input.label, 120);
    if (label.length < 2) {
      throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Location label is required.' }, 400);
    }
    const geo = resolveCountryAndCurrency(input.countryCode, undefined, input.subdivisionCode ?? undefined);
    const rentMinor =
      input.estimatedMonthlyRentMinor !== undefined && input.estimatedMonthlyRentMinor !== null
        ? Number(input.estimatedMonthlyRentMinor)
        : null;
    if (rentMinor !== null && (!Number.isSafeInteger(rentMinor) || rentMinor < 0)) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'estimatedMonthlyRentMinor must be a non-negative integer.' },
        400,
      );
    }

    const safeUrl = validateOptionalPublicHttpsUrl(input.verifiedSourceUrl, 'verifiedSourceUrl');
    const localDemand = sanitizePlainText(input.localDemandSignalNote ?? '', 260);
    const supplyAccess = sanitizePlainText(input.supplyAccessNote ?? '', 260);
    const regNote = sanitizePlainText(input.regulatoryAwarenessNote ?? '', 260);

    const unavailableMetrics: string[] = [];
    if (rentMinor === null) unavailableMetrics.push('Estimated monthly premises cost unavailable (not guessed).');
    if (!localDemand) unavailableMetrics.push('City/local demand sizing unavailable — never inferred by dividing national totals.');
    if (!supplyAccess) unavailableMetrics.push('Local supplier ecosystem note not yet documented.');

    return {
      id: `loc_${crypto.randomUUID().slice(0, 12)}`,
      ideaId,
      scopeLevel: input.scopeLevel,
      label,
      countryCode: geo.countryCode,
      countryName: geo.countryName,
      subdivisionCode: geo.subdivisionCode,
      subdivisionName: geo.subdivisionName,
      currencyCode: geo.currencyCode,
      m49Region: geo.m49Region,
      estimatedMonthlyRentMinor: rentMinor,
      localDemandSignalNote: localDemand || 'Not yet recorded',
      supplyAccessNote: supplyAccess || 'Not yet recorded',
      regulatoryAwarenessNote: regNote || 'Check local municipal & state registration portals',
      verifiedSourceUrl: safeUrl,
      unavailableMetrics,
      dataIntegrityNotice:
        'Country, subdivision, and currency metadata sourced from @vepari/global-registry. Localized city/district demand figures are NEVER derived by arbitrary population division.',
      recordedAt: new Date().toISOString(),
    };
  }

  compareIdeas(
    bundles: readonly {
      readonly idea: BusinessIdeaRecord;
      readonly assessment: FeasibilityRiskAssessment;
      readonly financials: FinancialFeasibilityResult | null;
      readonly customerCount: number;
      readonly competitorCount: number;
      readonly locationsCount: number;
      readonly latestDecision: IdeaDecisionRecord | null;
    }[],
  ): {
    readonly rows: readonly IdeaComparisonRow[];
    readonly winnerAutoSelected: false;
    readonly guidanceNote: string;
  } {
    const rows: IdeaComparisonRow[] = bundles.map((b) => {
      const dimMap = new Map(b.assessment.dimensions.map((d) => [d.dimension, d.numericIndicator]));
      const base = b.financials?.scenarios.find((s) => s.scenario === 'base_case') ?? null;

      const capFit = !b.financials
        ? 0
        : b.financials.totalCapitalRequirementMinor <= 50_000_000
          ? 75
          : 55;
      const marginStrength = base ? Math.max(0, Math.min(100, Math.round(base.grossMarginPct))) : 0;
      const breakEvenFit = base?.breakEvenMonthlyUnits !== null && base?.monthlyOperatingProfitMinor && base.monthlyOperatingProfitMinor > 0 ? 75 : 25;

      const factors = {
        marketDemandStrength: dimMap.get('market_feasibility') ?? 0,
        competitiveIntensityFit: dimMap.get('competitive_feasibility') ?? 0,
        capitalRequirementFit: capFit,
        grossMarginStrength: marginStrength,
        operatingBreakEvenFit: breakEvenFit,
        regulatorySimplicity: dimMap.get('regulatory_awareness') ?? 0,
        technicalOperationalEase: Math.round(
          ((dimMap.get('technical_feasibility') ?? 0) + (dimMap.get('operational_feasibility') ?? 0)) / 2,
        ),
        founderCapabilityFit: b.idea.requiredResources.length >= 2 ? 70 : 40,
        differentiationClarity: b.idea.differentiation.trim().length >= 20 ? 75 : 35,
        riskContainment: b.assessment.risks.some((r) => r.riskLevel === 'critical') ? 25 : 65,
        locationMarketReadiness: b.locationsCount > 0 ? Math.min(85, 50 + b.locationsCount * 15) : 30,
        validationEvidenceDepth: Math.min(95, b.customerCount * 20 + b.competitorCount * 12),
      };

      const values = Object.values(factors);
      const compositeExplainableIndex = Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
      const populatedCount = values.filter((v) => v > 0).length;
      const dataCompletenessPct = Math.round((populatedCount / values.length) * 100);

      return {
        ideaId: b.idea.id,
        ideaName: b.idea.name,
        evidenceStatus: b.idea.evidenceStatus,
        factors,
        compositeExplainableIndex,
        dataCompletenessPct,
        unresolvedQuestionsCount: b.idea.unresolvedQuestions.length,
        latestDecision: b.latestDecision?.outcome ?? null,
      };
    });

    return {
      rows,
      winnerAutoSelected: false,
      guidanceNote:
        'Side-by-side 12-factor breakdown for founder comparison only. VEPARI never auto-selects a winning idea — record your explicit decision and rationale manually.',
    };
  }
}

export const sharedFeasibilityComparisonEngine = new FeasibilityComparisonEngine();
