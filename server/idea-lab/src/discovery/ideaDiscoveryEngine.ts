import crypto from 'node:crypto';
import { sharedTaxonomyRegistry } from '../../../../server/taxonomy/dist/canonical/taxonomyRegistry.js';
import { sharedProductServiceRegistry } from '../../../../server/taxonomy/dist/products/productServiceRegistry.js';
import { sharedTaxonomySearchEngine } from '../../../../server/taxonomy/dist/search/taxonomySearchEngine.js';
import type {
  BusinessModelType,
  DiscoveryCandidateIdea,
  DiscoveryMethod,
  DiscoveryQueryInput,
} from '../contracts/types.js';
import { IdeaLabError, resolveCountryAndCurrency, sanitizePlainText, sanitizeStringList } from '../security/ideaLabSecurity.js';

export interface IntelligenceSignalInput {
  readonly id: string;
  readonly headline: string;
  readonly sourceName: string;
  readonly sourceUrl: string | null;
  readonly countryCodes: readonly string[];
  readonly sectors: readonly string[];
}

const MODEL_BY_SECTOR_HINT: Record<string, BusinessModelType> = {
  manufacturing: 'manufacturing',
  food: 'd2c',
  retail: 'retail',
  wholesale: 'wholesale',
  software: 'saas',
  digital: 'saas',
  logistics: 'b2b',
  consulting: 'consulting',
  hospitality: 'retail',
  healthcare: 'professional_services',
  textiles: 'manufacturing',
  agriculture: 'b2b',
};

function inferModelFromText(text: string): BusinessModelType {
  const lower = text.toLowerCase();
  for (const [hint, model] of Object.entries(MODEL_BY_SECTOR_HINT)) {
    if (lower.includes(hint)) return model;
  }
  return 'hybrid';
}

function buildLocationDisplay(geo: ReturnType<typeof resolveCountryAndCurrency>, city?: string): string {
  const cleanCity = sanitizePlainText(city ?? '', 80);
  const parts = [cleanCity, geo.subdivisionName, geo.countryName].filter(Boolean);
  return parts.join(', ');
}

function findMatchingTaxonomy(queryText: string, taxonomyNodeId?: string, countryCode?: string) {
  if (taxonomyNodeId) {
    const exact = sharedTaxonomyRegistry.getById(taxonomyNodeId) ?? sharedTaxonomyRegistry.getByCode(taxonomyNodeId);
    if (exact) {
      return {
        primary: exact,
        products: sharedProductServiceRegistry.listForNode(exact.id, exact.relatedProductServiceIds).slice(0, 4),
      };
    }
  }
  const clean = sanitizePlainText(queryText, 120);
  if (clean.length >= 2) {
    const searchRes = sharedTaxonomySearchEngine.search({
      query: clean,
      countryCode,
      limit: 3,
    });
    if (searchRes.hits.length > 0) {
      const hit = searchRes.hits[0];
      return {
        primary: hit.node,
        products: hit.relatedProductsServices.slice(0, 4),
      };
    }
  }
  const fallback = sharedTaxonomyRegistry.listAll({ level: 1 })[0] ?? null;
  return {
    primary: fallback,
    products: fallback
      ? sharedProductServiceRegistry.listForNode(fallback.id, fallback.relatedProductServiceIds).slice(0, 4)
      : [],
  };
}

export class IdeaDiscoveryEngine {
  discover(
    rawQuery: DiscoveryQueryInput,
    options?: { readonly intelligenceSignals?: readonly IntelligenceSignalInput[] },
  ): {
    readonly method: DiscoveryMethod;
    readonly candidates: readonly DiscoveryCandidateIdea[];
    readonly methodologyNote: string;
  } {
    const method = rawQuery.method;
    const validMethods: readonly DiscoveryMethod[] = [
      'interest_based',
      'resource_based',
      'market_based',
      'industry_based',
      'problem_based',
      'opportunity_based',
    ];
    if (!validMethods.includes(method)) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: `Unsupported discovery method "${String(method)}".` },
        400,
      );
    }

    const geo = resolveCountryAndCurrency(
      rawQuery.countryCode,
      rawQuery.currencyCode,
      rawQuery.subdivisionCode,
    );
    const locationLabel = buildLocationDisplay(geo, rawQuery.cityOrLocality);

    const interests = sanitizeStringList(rawQuery.interests ?? [], 6, 60);
    const skills = sanitizeStringList(rawQuery.skills ?? [], 6, 60);
    const assets = sanitizeStringList(rawQuery.existingAssets ?? [], 6, 60);
    const opportunityKeywords = sanitizeStringList(rawQuery.opportunityKeywords ?? [], 6, 60);
    const problemStatement = sanitizePlainText(rawQuery.problemStatement ?? '', 280);

    const searchSeed = [
      ...interests,
      ...skills,
      ...opportunityKeywords,
      problemStatement,
    ]
      .filter(Boolean)
      .join(' ');

    const taxMatch = findMatchingTaxonomy(searchSeed, rawQuery.taxonomyNodeId, geo.countryCode);
    const signals = (options?.intelligenceSignals ?? []).filter(
      (s) => s.countryCodes.includes(geo.countryCode) || s.countryCodes.includes('WLD'),
    );

    const candidates: DiscoveryCandidateIdea[] = [];

    if (method === 'interest_based') {
      const focus = interests[0] ?? taxMatch.primary?.canonicalName ?? 'Specialty Regional Products';
      candidates.push(
        this.makeCandidate({
          method,
          name: `${focus} — Localized Micro-Brand & B2B Supply`,
          description: `Channel founder interest in ${focus} into a focused unit-validated venture serving ${locationLabel} before broad geographic expansion.`,
          problem: `Buyers seeking consistent quality in ${focus} often deal with fragmented informal suppliers and inconsistent delivery schedules.`,
          solution: `Focused product/service line combining curated quality standards, transparent pricing in ${geo.currencyCode}, and repeatable local delivery.`,
          targetCustomers: `Urban households and repeat SME buyers within ${locationLabel}.`,
          customerSegment: 'Quality-conscious retail & recurring SME buyers',
          taxMatch,
          model: inferModelFromText(focus),
          geo,
          locationLabel,
          requiredResources: ['Founder domain curiosity & sourcing time', 'Initial pilot batch inventory or service toolkit', 'Basic digital invoicing & customer feedback log'],
          startupReqs: ['Pilot supplier quotes', 'Local trade/municipal applicability check', 'Initial 20-buyer discovery interviews'],
          differentiation: ['Consistent quality & packaging', 'Traceable sourcing notes', 'Direct feedback loop with early buyers'],
          risks: ['Hobby interest may not equal repeat buyer willingness to pay', 'Thin initial margins at small order volumes'],
          assumptions: [`Enough buyers in ${locationLabel} prioritize reliability over lowest street price`],
          questions: [`How many repeat orders per month does an average ${focus} buyer place today?`, 'What minimum batch size unlocks viable supplier pricing?'],
          signals: signals.slice(0, 2),
        }),
        this.makeCandidate({
          method,
          name: `${focus} — Specialized Training, Advisory & Kit Model`,
          description: `Combine practical expertise in ${focus} with structured workshops, templates, or starter kits rather than high fixed retail rent.`,
          problem: `New entrants and hobbyists lack reliable, locally adapted starter workflows and trusted toolkits for ${focus}.`,
          solution: `Lower-capex hybrid model pairing paid training/consulting with curated starter consumables.`,
          targetCustomers: `Aspiring practitioners, local institutions, and small businesses in ${locationLabel}.`,
          customerSegment: 'Training & B2B enablement buyers',
          taxMatch,
          model: 'hybrid',
          geo,
          locationLabel,
          requiredResources: [...(skills.length ? skills : ['Curriculum & demonstration expertise']), 'Low-cost workshop or digital delivery setup'],
          startupReqs: ['3–5 paid pilot attendees', 'Validated bill of materials for kits'],
          differentiation: ['Low fixed premises overhead', 'Dual income from training and follow-on consumables'],
          risks: ['One-time learners may not generate recurring revenue without consumables/retainers'],
          assumptions: ['Customers are willing to pay upfront for structured guidance rather than free online videos'],
          questions: ['What concrete outcome justifies a paid workshop or kit in your area?'],
          signals: signals.slice(0, 1),
        }),
      );
    } else if (method === 'resource_based') {
      const capMinor = rawQuery.availableCapitalMinor ?? null;
      const capNote =
        capMinor !== null
          ? `budgeted around ${(capMinor / 10 ** geo.minorUnit).toLocaleString('en-US')} ${geo.currencyCode}`
          : `scoped within stated founder assets (${assets.join(', ') || 'lean home/shared infrastructure'})`;
      const assetFocus = assets[0] ?? skills[0] ?? 'Available Space & Founder Skillset';
      candidates.push(
        this.makeCandidate({
          method,
          name: `Asset-Anchored Venture Leveraging ${assetFocus}`,
          description: `Designed around existing founder resources (${capNote}) in ${locationLabel} to minimize upfront sunk capex.`,
          problem: `Standard ventures fail early when rent and machinery debt outpace initial buyer traction.`,
          solution: `Repurpose ${assetFocus} for job-work, white-label production, or contract services with pre-agreed buyer orders.`,
          targetCustomers: `Regional wholesalers, manufacturers, or institutions outsourcing overflow work in ${locationLabel}.`,
          customerSegment: 'Cost-conscious B2B / contract buyers',
          taxMatch,
          model: assets.some((a) => /shop|land|space|warehouse|vehicle/i.test(a)) ? 'b2b' : 'service_provider' as unknown as BusinessModelType,
          geo,
          locationLabel,
          requiredResources: assets.length ? assets : ['Founder time & existing equipment/premises'],
          startupReqs: ['Asset utilization & capacity calendar', '2 written anchor buyer expressions of interest'],
          differentiation: ['Significantly lower fixed break-even hurdle', 'Faster payback due to minimal new asset purchase'],
          risks: ['Over-reliance on a single anchor client', 'Underestimating working capital receivables cycle'],
          assumptions: [`Existing ${assetFocus} meets commercial buyer safety/quality expectations without major retrofit`],
          questions: ['How many days do B2B buyers in this chain typically take to settle invoices?'],
          signals: signals.slice(0, 1),
        }),
      );
    } else if (method === 'market_based') {
      const keywordLabel = opportunityKeywords[0] ?? searchSeed ?? geo.countryName;
      candidates.push(
        this.makeCandidate({
          method,
          name: `${geo.countryName} Underserved Segment: ${keywordLabel || 'Localized Supply'}`,
          description: `Target underserved tier-2/tier-3 or niche B2B demand gaps inside ${locationLabel} identified through explicit buyer observation.`,
          problem: `Buyers outside flagship metros often face high delivery lead times, opaque pricing, or unstandardized after-sales service.`,
          solution: `Regional aggregation, standardized warranty/SLA, and transparent localized pricing in ${geo.currencyCode}.`,
          targetCustomers: `Mid-market retail shops, institutions, and households in ${locationLabel}.`,
          customerSegment: 'Regional mid-market & underserved demand',
          taxMatch,
          model: 'distribution',
          geo,
          locationLabel,
          requiredResources: ['Regional logistics partners', 'Anchor supplier credit terms', 'Localized buyer field survey'],
          startupReqs: ['Grounded local competitor mapping', 'Verified willingness-to-pay field observations'],
          differentiation: ['Faster local fulfillment SLA', 'Vernacular buyer support'],
          risks: ['Distribution working-capital lockup', 'Incumbent wholesalers matching prices temporarily'],
          assumptions: [`Local buyers will switch for reliability even if price parity matches existing informal channels`],
          questions: ['What current supplier failure actually causes buyers in this location to switch?'],
          signals: signals.slice(0, 2),
        }),
      );
    } else if (method === 'industry_based') {
      const nodeName = taxMatch.primary?.canonicalName ?? 'Core Industry Activity';
      const subNodes = taxMatch.primary
        ? sharedTaxonomyRegistry.getChildren(taxMatch.primary.id).slice(0, 2)
        : [];
      const activityTarget = subNodes[0]?.canonicalName ?? nodeName;
      candidates.push(
        this.makeCandidate({
          method,
          name: `${activityTarget} — Focused Value-Chain Specialist (${geo.countryCode})`,
          description: `Anchored directly to VEPARI Taxonomy node "${nodeName}" (${taxMatch.primary?.code ?? 'CANONICAL'}) with explicit separation between core operating activity and deliverable products/services.`,
          problem: `Broad horizontal entrants in ${nodeName} struggle with undifferentiated margins; specialization around ${activityTarget} improves repeat buyer retention.`,
          solution: `Deliver tightly scoped ${taxMatch.products[0]?.name ?? activityTarget} packages backed by standardized process metrics.`,
          targetCustomers: `Downstream commercial buyers and institutions requiring ${activityTarget}.`,
          customerSegment: `Industry value-chain buyers (${taxMatch.primary?.macroSectorTier ?? 'multi-sector'})`,
          taxMatch,
          model: inferModelFromText(activityTarget),
          geo,
          locationLabel,
          requiredResources: ['Activity-specific technical workflow', 'Qualified vendor/material inputs', 'Regulatory awareness checklist'],
          startupReqs: ['Taxonomy-aligned product/service unit costing', '3 competitor benchmarks in chosen scope'],
          differentiation: ['Specialist quality control', 'Cross-standard classification readiness for B2B procurement'],
          risks: ['Sector cyclicality', 'Regulatory or licensing lead-time surprises'],
          assumptions: [`Buyers recognize specialist ${activityTarget} value over bundled generalist vendors`],
          questions: ['Which specific product/service SKU generates the highest repeatable gross margin per labour hour?'],
          signals: signals.slice(0, 2),
        }),
      );
    } else if (method === 'problem_based') {
      const cleanProblem = problemStatement || 'Operational delays, opaque pricing, and spoilage in local B2B workflows';
      candidates.push(
        this.makeCandidate({
          method,
          name: `Workflow Fix: Addressing "${cleanProblem.slice(0, 56)}"`,
          description: `Problem-first venture structured strictly around quantifying pain severity, frequency, and buyer current spend before building solution complexity.`,
          problem: cleanProblem,
          solution: `Narrow service-first or productized intervention solving the single highest-frequency bottleneck with measurable customer time/cost savings.`,
          targetCustomers: `Operators experiencing "${cleanProblem.slice(0, 60)}" at least weekly in ${locationLabel}.`,
          customerSegment: 'High-pain operational buyers',
          taxMatch,
          model: 'b2b',
          geo,
          locationLabel,
          requiredResources: ['Structured problem discovery guide', 'Manual concierge pilot workflow before automation'],
          startupReqs: ['10+ documented buyer interviews separating opinion vs observed behaviour', 'Quantified current workaround cost'],
          differentiation: ['Direct measurable ROI vs current workaround', 'Zero-friction onboarding during pilot'],
          risks: ['Complained-about problem may be low-priority ("vitamin" vs "painkiller")', 'Buying decision maker differs from end user'],
          assumptions: ['Customers currently lose tangible money or compliance standing due to this problem'],
          questions: ['How much money/staff-hours did this exact failure cost the buyer over the past 30 days?'],
          signals: signals.slice(0, 1),
        }),
      );
    } else {
      // opportunity_based — uses real Phase 03 signals when present
      const topSignal = signals[0];
      const signalFocus = topSignal?.headline ?? opportunityKeywords[0] ?? `Emerging Policy & Infrastructure Shift in ${geo.countryName}`;
      candidates.push(
        this.makeCandidate({
          method,
          name: `Opportunity Alignment: ${signalFocus.slice(0, 62)}`,
          description: `Venture exploration triggered by real policy, macroeconomic, or structural demand signals in ${geo.countryName} (${geo.m49Region}), framed strictly as research requiring local validation.`,
          problem: `Existing SMEs struggle to adapt quickly when public procurement, compliance rules, or input economics shift.`,
          solution: `Compliance-ready enablement, localized supply, or transition service aligned to verified institutional developments.`,
          targetCustomers: `SMEs and mid-market firms in ${locationLabel} impacted by evolving market rules.`,
          customerSegment: 'Policy- & transition-affected enterprises',
          taxMatch,
          model: 'consulting',
          geo,
          locationLabel,
          requiredResources: ['Continuous monitoring of official portals (Phase 03/04)', 'Domain practitioner partnerships'],
          startupReqs: ['Verify primary official portal notice before committing capital', 'Pilot with 3–5 affected enterprises'],
          differentiation: ['Source-verified alignment with current regulations', 'Speed to market before commoditization'],
          risks: ['Policy timelines or subsidy disbursements frequently slip', 'Headline opportunity may require high certification cost'],
          assumptions: ['Target buyers have budget and urgency to act within the next 6 months'],
          questions: ['Is buyer adoption driven by statutory mandate or optional incentive?'],
          signals: signals.slice(0, 3),
        }),
      );
    }

    return {
      method,
      candidates,
      methodologyNote:
        'Candidates are generated deterministically from your inputs, @vepari/global-registry country/currency baselines, Phase 05 industry taxonomy, and verified Phase 03 public signals where available. All items begin as unvalidated concepts requiring primary research.',
    };
  }

  private makeCandidate(params: {
    readonly method: DiscoveryMethod;
    readonly name: string;
    readonly description: string;
    readonly problem: string;
    readonly solution: string;
    readonly targetCustomers: string;
    readonly customerSegment: string;
    readonly taxMatch: ReturnType<typeof findMatchingTaxonomy>;
    readonly model: BusinessModelType;
    readonly geo: ReturnType<typeof resolveCountryAndCurrency>;
    readonly locationLabel: string;
    readonly requiredResources: readonly string[];
    readonly startupReqs: readonly string[];
    readonly differentiation: readonly string[];
    readonly risks: readonly string[];
    readonly assumptions: readonly string[];
    readonly questions: readonly string[];
    readonly signals: readonly IntelligenceSignalInput[];
  }): DiscoveryCandidateIdea {
    const safeModel: BusinessModelType =
      params.model === ('service_provider' as unknown as BusinessModelType)
        ? 'professional_services'
        : params.model;
    return {
      candidateId: `cand_${crypto.randomUUID().slice(0, 10)}`,
      method: params.method,
      name: params.name,
      description: params.description,
      problem: params.problem,
      solution: params.solution,
      targetCustomers: params.targetCustomers,
      customerSegment: params.customerSegment,
      industryTaxonomyId: params.taxMatch.primary?.id ?? null,
      industryTaxonomyName: params.taxMatch.primary?.canonicalName ?? null,
      productServiceIds: params.taxMatch.products.map((p: { readonly id: string }) => p.id),
      suggestedRevenueModel: safeModel,
      countryCode: params.geo.countryCode,
      currencyCode: params.geo.currencyCode,
      locationLabel: params.locationLabel,
      requiredResources: params.requiredResources,
      indicativeStartupRequirements: params.startupReqs,
      differentiationAngles: params.differentiation,
      initialRisks: params.risks,
      explicitAssumptions: params.assumptions,
      unresolvedQuestions: params.questions,
      groundedSignals: params.signals.map((s) => ({
        title: s.headline,
        sourceName: s.sourceName,
        sourceUrl: s.sourceUrl,
        evidenceCategory: 'official_fact',
      })),
      discoveryOrigin: 'deterministic_opportunity_synthesis',
    };
  }
}

export const sharedIdeaDiscoveryEngine = new IdeaDiscoveryEngine();
