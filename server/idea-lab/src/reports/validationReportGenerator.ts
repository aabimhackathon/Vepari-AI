import crypto from 'node:crypto';
import type {
  AiBrainstormStatus,
  BusinessIdeaRecord,
  BusinessModelEvaluation,
  CompetitorRecord,
  CustomerValidationRecord,
  EvidenceCategory,
  FeasibilityRiskAssessment,
  FinancialFeasibilityResult,
  IdeaDecisionRecord,
  LocationComparisonRecord,
  MarketResearchRecord,
  ValidationReport,
} from '../contracts/types.js';

const ALL_EVIDENCE_CATEGORIES: readonly EvidenceCategory[] = [
  'official_fact',
  'secondary_reporting',
  'user_provided',
  'researcher_observation',
  'calculated_estimate',
  'explicit_assumption',
  'ai_suggestion',
  'unverified',
];

function createEmptyEvidenceCounts(): Record<EvidenceCategory, number> {
  return {
    official_fact: 0,
    secondary_reporting: 0,
    user_provided: 0,
    researcher_observation: 0,
    calculated_estimate: 0,
    explicit_assumption: 0,
    ai_suggestion: 0,
    unverified: 0,
  };
}

export class ValidationReportGenerator {
  generate(params: {
    readonly idea: BusinessIdeaRecord;
    readonly marketResearch: MarketResearchRecord | null;
    readonly customerValidations: readonly CustomerValidationRecord[];
    readonly competitors: readonly CompetitorRecord[];
    readonly businessModel: BusinessModelEvaluation | null;
    readonly financialFeasibility: FinancialFeasibilityResult | null;
    readonly feasibilityRisk: FeasibilityRiskAssessment;
    readonly locations: readonly LocationComparisonRecord[];
    readonly decisions: readonly IdeaDecisionRecord[];
    readonly aiCapabilityStatus: AiBrainstormStatus;
  }): ValidationReport {
    const byCategory = createEmptyEvidenceCounts();
    let citedCount = 0;

    for (const cite of params.idea.citations) {
      if (ALL_EVIDENCE_CATEGORIES.includes(cite.category)) {
        byCategory[cite.category] += 1;
      }
      if (cite.sourceUrl || cite.sourceTitle) citedCount += 1;
    }

    if (params.marketResearch?.tamSamSom) {
      byCategory[params.marketResearch.tamSamSom.evidenceCategory] += 1;
    }
    for (const cust of params.customerValidations) {
      if (cust.evidenceClassification === 'founder_assumption') byCategory.explicit_assumption += 1;
      else if (cust.evidenceClassification === 'customer_opinion') byCategory.user_provided += 1;
      else if (cust.evidenceClassification === 'observed_behaviour') byCategory.researcher_observation += 1;
      else byCategory.official_fact += 1;
    }
    for (const comp of params.competitors) {
      if (comp.verificationStatus === 'verified_public_fact') byCategory.secondary_reporting += 1;
      else if (comp.verificationStatus === 'researcher_observation') byCategory.researcher_observation += 1;
      else byCategory.unverified += 1;
    }
    if (params.financialFeasibility) {
      byCategory.calculated_estimate += 1;
    }
    byCategory.explicit_assumption += params.idea.assumptions.length;

    const unverifiedOrAssumedCount =
      byCategory.explicit_assumption + byCategory.ai_suggestion + byCategory.unverified;

    const generatedAt = new Date().toISOString();
    const baseScenario = params.financialFeasibility?.scenarios.find((s) => s.scenario === 'base_case') ?? null;

    const lines: string[] = [
      `# VEPARI AI — Business Validation Report`,
      `**Idea:** ${params.idea.name} (${params.idea.id}, Version ${params.idea.version})`,
      `**Generated:** ${generatedAt}`,
      `**Lifecycle Status:** ${params.idea.status} | **Evidence Status:** ${params.idea.evidenceStatus}`,
      `**Country & Currency:** ${params.idea.locationLabel} (${params.idea.countryCode} / ${params.idea.currencyCode})`,
      `**Industry Taxonomy (Phase 05):** ${params.idea.industryTaxonomyName ?? 'Unassigned'} (${params.idea.industryTaxonomyCode ?? 'N/A'})`,
      '',
      `## 1. Problem, Solution & Target Customers`,
      `- **Problem:** ${params.idea.problem}`,
      `- **Proposed Solution:** ${params.idea.solution}`,
      `- **Target Customers:** ${params.idea.targetCustomers} (${params.idea.customerSegment})`,
      `- **Differentiation:** ${params.idea.differentiation}`,
      '',
      `## 2. Market Research & Sizing (TAM / SAM / SOM)`,
      params.marketResearch?.tamSamSom
        ? [
            `- **Completeness:** ${params.marketResearch.tamSamSom.completenessStatus}`,
            `- **Boundary & Period:** ${params.marketResearch.tamSamSom.targetCustomerBoundary} · ${params.marketResearch.tamSamSom.geographyLabel} (${params.marketResearch.tamSamSom.timePeriod})`,
            `- **TAM / SAM / SOM (${params.marketResearch.tamSamSom.currencyCode} minor units):** ${params.marketResearch.tamSamSom.tamMinor ?? 'N/A'} / ${params.marketResearch.tamSamSom.samMinor ?? 'N/A'} / ${params.marketResearch.tamSamSom.somMinor ?? 'N/A'}`,
            `- **Sources:** ${params.marketResearch.tamSamSom.sourcedDataPoints.join('; ') || 'None cited'}`,
          ].join('\n')
        : `- Incomplete research: No TAM/SAM/SOM sizing saved yet.`,
      '',
      `## 3. Customer & Problem Validation (${params.customerValidations.length} logs)`,
      ...params.customerValidations.map(
        (c) =>
          `- [${c.entryType} · ${c.evidenceClassification}] ${c.segmentLabel} (n=${c.participantCount}): ${c.painPoint} — ${c.proofOfPurchaseWarning}`,
      ),
      '',
      `## 4. Competitor Landscape (${params.competitors.length} entries)`,
      ...params.competitors.map(
        (comp) =>
          `- **${comp.name}** (${comp.competitorKind}, ${comp.scope}, ${comp.verificationStatus}) — URL: ${comp.publicWebsiteUrl ?? 'Not provided'} | Pricing: ${comp.pricingObservation}`,
      ),
      '',
      `## 5. Business Model & Preliminary Financial Feasibility`,
      `- **Primary Revenue Model:** ${params.businessModel?.primaryModel ?? params.idea.revenueModel}`,
      params.financialFeasibility && baseScenario
        ? [
            `- **Initial Capex + Working Capital (${params.financialFeasibility.currencyCode} minor units):** ${params.financialFeasibility.totalInitialInvestmentMinor} + ${params.financialFeasibility.recommendedWorkingCapitalMinor} = ${params.financialFeasibility.totalCapitalRequirementMinor}`,
            `- **Base Case Monthly Revenue / Operating Profit:** ${baseScenario.monthlyRevenueMinor} / ${baseScenario.monthlyOperatingProfitMinor} (${baseScenario.grossMarginPct}% gross margin)`,
            `- **Break-Even Units / Payback:** ${baseScenario.breakEvenMonthlyUnits ?? 'Unprofitable'} units/mo · ${baseScenario.paybackMonths ?? 'N/A'} months`,
            `- **Note:** ${params.financialFeasibility.accountingBoundaryNote}`,
          ].join('\n')
        : `- Preliminary financial feasibility sheet not yet modeled.`,
      '',
      `## 6. Feasibility & Risk Assessment (${params.feasibilityRisk.overallStatus})`,
      ...params.feasibilityRisk.dimensions.map(
        (d) => `- **${d.label}:** ${d.level} (${d.numericIndicator}/100) — ${d.confidenceLimitations[0] ?? ''}`,
      ),
      '',
      `## 7. Location Comparisons (${params.locations.length})`,
      ...params.locations.map(
        (l) => `- ${l.label} (${l.countryName}, ${l.currencyCode ?? 'N/A'}): ${l.localDemandSignalNote}`,
      ),
      '',
      `## 8. Unresolved Questions & Decision History (${params.decisions.length})`,
      ...params.idea.unresolvedQuestions.map((q) => `- Open Question: ${q}`),
      ...params.decisions.map(
        (dec) => `- **${dec.decidedAt.slice(0, 10)} [${dec.outcome.toUpperCase()}]:** ${dec.rationale}`,
      ),
      '',
      `## 9. Evidence Governance & AI Status`,
      `- Cited records: ${citedCount} | Explicit assumptions/AI/unverified entries: ${unverifiedOrAssumedCount}`,
      `- AI Mode: ${params.aiCapabilityStatus.mode} (${params.aiCapabilityStatus.unavailabilityNotice})`,
      '',
      `> DISCLAIMER: Preliminary validation report only. Does not constitute legal, tax, statutory accounting, or investment advice.`,
    ];

    return {
      reportId: `rep_${crypto.randomUUID().slice(0, 12)}`,
      ideaId: params.idea.id,
      generatedAt,
      idea: params.idea,
      marketResearch: params.marketResearch,
      customerValidations: params.customerValidations,
      competitors: params.competitors,
      businessModel: params.businessModel,
      financialFeasibility: params.financialFeasibility,
      feasibilityRisk: params.feasibilityRisk,
      locations: params.locations,
      decisions: params.decisions,
      evidenceSummary: {
        byCategory,
        citedCount,
        unverifiedOrAssumedCount,
      },
      aiCapabilityStatus: params.aiCapabilityStatus,
      markdownExport: lines.join('\n'),
      disclaimer:
        'Structured preliminary validation summary distinguishing sourced evidence, researcher observations, calculated planning estimates, and unverified assumptions.',
    };
  }
}

export const sharedValidationReportGenerator = new ValidationReportGenerator();
