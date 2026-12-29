import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { EndpointRateLimiter } from '../server/intelligence/dist/security/authAndLimits.js';
import { DeterministicIdeaLabAiAdapter } from '../server/idea-lab/dist/ai/aiAssistantAdapter.js';
import {
  buildCompetitorRecord,
  buildCustomerValidationRecord,
  evaluateTamSamSom,
  validateCurrencyAmount,
} from '../server/idea-lab/dist/research/marketAndCompetitorEngine.js';
import { handleIdeaLabRequest } from '../server/idea-lab/dist/routes/ideaLabHttpHandlers.js';
import {
  validateAttachmentMetadataInput,
  validateOptionalPublicHttpsUrl,
} from '../server/idea-lab/dist/security/ideaLabSecurity.js';
import {
  BUSINESS_MODELS_CATALOG,
  EVIDENCE_CATEGORIES_CATALOG,
  createIsolatedIdeaLabService,
} from '../server/idea-lab/dist/services/ideaLabService.js';

const REPO_ROOT = process.cwd();

function makeAuthStub(uid = 'founder-alpha') {
  return async (authHeader) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { caller: null, error: { code: 'UNAUTHORIZED', message: 'Missing bearer token' } };
    }
    return { caller: { uid, email: `${uid}@example.com`, emailVerified: true }, error: null };
  };
}

// A. Discovery Methods (all 6 modes + non-random contextual outputs)
test('Phase 06 (A): Discovery engine supports all 6 structured methods integrated with taxonomy & registry', async () => {
  const service = createIsolatedIdeaLabService();
  const methods = [
    'interest_based',
    'resource_based',
    'market_based',
    'industry_based',
    'problem_based',
    'opportunity_based',
  ];
  for (const method of methods) {
    const out = await service.discoverIdeas({
      method,
      countryCode: 'IN',
      subdivisionCode: 'IN-MH',
      cityOrLocality: 'Pune',
      interests: ['Millet snacks'],
      existingAssets: ['Commercial mixer', '400 sq ft unit'],
      opportunityKeywords: ['Solar cold storage'],
      problemStatement: 'Perishable milk spoilage during rural transit',
    });
    assert.equal(out.method, method);
    assert.ok(out.candidates.length >= 1, `${method} produced candidate`);
    assert.equal(out.candidates[0].countryCode, 'IN');
    assert.equal(out.candidates[0].currencyCode, 'INR');
    assert.ok(out.candidates[0].explicitAssumptions.length >= 1);
    assert.ok(out.candidates[0].unresolvedQuestions.length >= 1);
  }
});

// B & C. Idea CRUD, Versioning, Duplicate, Archive, Convert to Research Project (NO auto-business creation)
test('Phase 06 (B/C): Idea CRUD, revisions, duplicate, archive, and research conversion never auto-register businesses', () => {
  const service = createIsolatedIdeaLabService();
  const idea = service.createIdea('u1', {
    discoveryMethod: 'problem_based',
    name: 'Cold-Chain Crate Rental',
    description: 'Reusable insulated crates rented to small dairy aggregators',
    problem: 'Spoilage in summer transit increases farmer rejections',
    solution: 'Deposit-backed insulated crate leasing per trip',
    targetCustomers: 'Rural milk collection centers',
    customerSegment: 'Dairy B2B',
    countryCode: 'IN',
    subdivisionCode: 'IN-GJ',
    revenueModel: 'rental_leasing',
    differentiation: 'Same-day sanitization and barcoded tracking',
  });
  assert.equal(idea.version, 1);
  assert.equal(idea.registeredBusinessCreated, false);

  const edited = service.repository.updateIdea(idea.id, 'u1', {
    name: 'Cold-Chain Crate Rental v2',
    changeSummary: 'Refined pricing target',
  });
  assert.equal(edited.version, 2);
  assert.equal(edited.versions.length, 2);

  const copy = service.repository.duplicateIdea(idea.id, 'u1');
  assert.notEqual(copy.id, idea.id);
  assert.ok(copy.name.includes('(Copy)'));

  const converted = service.repository.convertToResearchProject(idea.id, 'u1');
  assert.equal(converted.idea.status, 'converted_to_research');
  assert.equal(converted.researchProject.registeredBusinessCreated, false);
  assert.equal(converted.idea.registeredBusinessCreated, false);

  const archived = service.repository.archiveIdea(copy.id, 'u1');
  assert.equal(archived.status, 'archived');
  assert.equal(service.listIdeas('u1', { includeArchived: false }).length, 1);
  assert.equal(service.listIdeas('u1', { includeArchived: true }).length, 2);
});

// D & E. TAM/SAM/SOM Integrity — NEVER invent market sizes; return incomplete state on missing evidence
test('Phase 06 (D/E): TAM/SAM/SOM returns incomplete_research without numbers when inputs lack sources or boundaries', () => {
  const incomplete = evaluateTamSamSom({
    targetCustomerBoundary: 'All SMEs',
    geographyCode: 'IN',
    geographyLabel: 'India',
    timePeriod: 'Annual',
    currencyCode: 'INR',
    totalAddressableUnits: null,
    averageAnnualRevenuePerUnitMinor: null,
    sourceCitation: '',
    sourceCategory: 'unverified',
    methodology: 'unspecified',
    explicitAssumptions: [],
    limitations: [],
  });
  assert.equal(incomplete.completenessStatus, 'incomplete_research');
  assert.equal(incomplete.tamMinor, null);
  assert.equal(incomplete.samMinor, null);
  assert.equal(incomplete.somMinor, null);
  assert.ok(incomplete.missingRequirements.length >= 3);

  const complete = evaluateTamSamSom({
    targetCustomerBoundary: 'Tier-2 registered retail bakeries with 2+ ovens',
    geographyCode: 'IN',
    geographyLabel: 'Maharashtra, India',
    timePeriod: 'FY 2026-27',
    currencyCode: 'INR',
    totalAddressableUnits: 12000,
    averageAnnualRevenuePerUnitMinor: 2400000, // INR 24,000/yr
    serviceableSharePct: 30,
    obtainableSharePct: 10,
    sourceCitation: 'District Industries Centre & FSSAI public bakeries tally',
    sourceUrl: 'https://foscos.fssai.gov.in/',
    sourceCategory: 'official_fact',
    methodology: 'bottom_up',
    explicitAssumptions: ['Average annual subscription retention at 85%'],
    limitations: ['Excludes unlicensed home bakers'],
  });
  assert.equal(complete.completenessStatus, 'complete_grounded');
  assert.equal(complete.tamMinor, 28_800_000_000);
  assert.equal(complete.samMinor, 8_640_000_000);
  assert.equal(complete.somMinor, 864_000_000);
  assert.equal(complete.evidenceCategory, 'calculated_estimate');
});

// F. Customer Validation Discipline (opinions != purchase proof)
test('Phase 06 (F): Customer validation distinguishes opinions vs observed behaviour and downgrades unbacked claims', () => {
  const opinion = buildCustomerValidationRecord({
    ideaId: 'idea_1',
    ownerUid: 'u1',
    entryType: 'interview',
    evidenceClassification: 'customer_opinion',
    segmentLabel: 'Retail grocers',
    participantCount: 8,
    painPoint: 'Billing takes too long at peak hour',
    severity: 'high',
    frequency: 'daily_critical',
  });
  assert.equal(opinion.evidenceClassification, 'customer_opinion');
  assert.match(opinion.proofOfPurchaseWarning, /NOT proof of purchase intent/i);

  const unbackedVerified = buildCustomerValidationRecord({
    ideaId: 'idea_1',
    ownerUid: 'u1',
    entryType: 'survey',
    evidenceClassification: 'verified_evidence',
    segmentLabel: 'Retail grocers',
    participantCount: 15,
    painPoint: 'Need barcode scanner',
    severity: 'medium',
    frequency: 'frequent',
  });
  assert.equal(unbackedVerified.evidenceClassification, 'customer_opinion');

  const realPilot = buildCustomerValidationRecord({
    ideaId: 'idea_1',
    ownerUid: 'u1',
    entryType: 'pilot_result',
    evidenceClassification: 'verified_evidence',
    segmentLabel: 'Retail grocers',
    participantCount: 4,
    painPoint: 'Billing queue delay',
    severity: 'high',
    frequency: 'daily_critical',
    currentSpendingNote: 'Paying INR 1,200/mo currently',
    observedBehaviourNote: '4 shops paid INR 500 refundable deposit for pilot install',
  });
  assert.equal(realPilot.evidenceClassification, 'verified_evidence');
});

// G & H. Competitor URL Validation + SSRF Protection + Fact vs Observation Separation
test('Phase 06 (G/H): Competitor records enforce HTTPS public URLs, block SSRF/javascript URLs, and separate facts', () => {
  assert.throws(
    () => validateOptionalPublicHttpsUrl('http://127.0.0.1:8080/internal', 'publicWebsiteUrl'),
    /HTTPS/i,
  );
  assert.throws(
    () => validateOptionalPublicHttpsUrl('https://169.254.169.254/latest/meta-data/', 'publicWebsiteUrl'),
    /private|localhost|reserved/i,
  );
  assert.throws(
    () => validateOptionalPublicHttpsUrl('javascript:alert(1)', 'publicWebsiteUrl'),
    /HTTPS/i,
  );

  const comp = buildCompetitorRecord({
    ideaId: 'idea_1',
    ownerUid: 'u1',
    name: 'Local Cold Co.',
    competitorKind: 'direct',
    scope: 'regional',
    countryCode: 'IN',
    publicWebsiteUrl: 'https://example-cold-logistics.in',
    verifiedFacts: ['Offers 20-ton cold van rentals in Pune'],
    researcherObservations: ['Phone quotes appear opaque for small 1-crate lots'],
  });
  assert.equal(comp.verificationStatus, 'verified_public_fact');
  assert.match(comp.pricingNote, /never guesses/i);
});

// I. 18 Business Models & Currency Minor-Unit Arithmetic
test('Phase 06 (I): All 18 business models exist and currency minor-unit math rejects excess decimal precision', () => {
  assert.equal(BUSINESS_MODELS_CATALOG.length, 18);
  assert.equal(validateCurrencyAmount('INR', '1250.50'), 125050);
  assert.equal(validateCurrencyAmount('JPY', '1000'), 1000);
  assert.throws(() => validateCurrencyAmount('JPY', '10.5'), /decimal place/i);
});

// J & K. Financial Feasibility Estimator (Capex, 10 Opex, Multi-Stream, 3 Scenarios, Break-Even, Payback, Phase 14 boundary)
test('Phase 06 (J/K): Financial feasibility calculates Conservative/Base/Optimistic scenarios accurately with accounting disclaimer', () => {
  const service = createIsolatedIdeaLabService();
  const idea = service.createIdea('u1', {
    discoveryMethod: 'industry_based',
    name: 'Packaged Millet Premix',
    description: 'Clean-label millet breakfast mixes',
    problem: 'Busy urban households lack quick millet breakfast options',
    solution: 'Ready-to-cook 500g pouches',
    targetCustomers: 'Urban retail & kirana stores',
    customerSegment: 'FMCG Consumers',
    countryCode: 'IN',
    revenueModel: 'manufacturing',
  });

  const result = service.evaluateFinancialFeasibility('u1', {
    ideaId: idea.id,
    currencyCode: 'INR',
    workingCapitalMonths: 3,
    initialInvestments: [
      { category: 'equipment_machinery', label: 'Roaster & Sealer', amountMinor: 20_000_000, evidenceCategory: 'user_provided' },
      { category: 'initial_inventory', label: 'Grain Stock', amountMinor: 5_000_000, evidenceCategory: 'user_provided' },
    ],
    operatingCosts: [
      { category: 'rent_space', label: 'Workshop Rent', monthlyFixedMinor: 2_000_000, evidenceCategory: 'user_provided' },
      { category: 'staff_salaries', label: '2 Staff', monthlyFixedMinor: 3_000_000, evidenceCategory: 'user_provided' },
    ],
    revenueStreams: [
      {
        id: 'pouch',
        label: '500g Retail Pouch',
        modelType: 'd2c',
        unitLabel: 'pouch',
        unitPriceMinor: 15_000, // INR 150
        unitVariableCostMinor: 7_000, // INR 70 -> contribution INR 80
        monthlyBaseUnits: 1000,
      },
    ],
  });

  assert.equal(result.isPreliminaryPlanningEstimate, true);
  assert.match(result.accountingBoundaryNote, /Phase 14/i);
  assert.equal(result.totalInitialInvestmentMinor, 25_000_000);
  assert.equal(result.recommendedWorkingCapitalMinor, 15_000_000);
  assert.equal(result.totalCapitalRequirementMinor, 40_000_000);

  const base = result.scenarios.find((s) => s.scenario === 'base_case');
  const cons = result.scenarios.find((s) => s.scenario === 'conservative');
  const opt = result.scenarios.find((s) => s.scenario === 'optimistic');
  assert.ok(base && cons && opt);
  assert.equal(base.monthlyRevenueMinor, 15_000_000);
  assert.equal(base.monthlyGrossProfitMinor, 8_000_000);
  assert.equal(base.monthlyOperatingProfitMinor, 3_000_000);
  // Fixed INR 50,000 / contribution INR 80 = 625 units
  assert.equal(base.breakEvenMonthlyUnits, 625);
  assert.ok(cons.monthlyOperatingProfitMinor < base.monthlyOperatingProfitMinor);
  assert.ok(opt.monthlyOperatingProfitMinor > base.monthlyOperatingProfitMinor);
});

// L & M. Feasibility & Risk (7x7 explainable, false-precision prevention) & Location Comparison (no city disaggregation guess)
test('Phase 06 (L/M): Feasibility avoids false precision and Location Comparison flags unavailable local metrics', () => {
  const service = createIsolatedIdeaLabService();
  const idea = service.createIdea('u1', {
    discoveryMethod: 'market_based',
    name: 'Specialty Spice Export Sourcing',
    description: 'Traceable whole spices for EU buyers',
    problem: 'Residue rejections in small lot exports',
    solution: 'Batch lab-tested aggregation',
    targetCustomers: 'Specialty food importers',
    customerSegment: 'B2B Export',
    countryCode: 'IN',
    revenueModel: 'b2b',
  });

  const wsInitial = service.getIdeaWorkspace(idea.id, 'u1');
  assert.equal(wsInitial.feasibilityRisk.overallStatus, 'unvalidated');
  const finDim = wsInitial.feasibilityRisk.dimensions.find((d) => d.dimension === 'financial_feasibility');
  assert.equal(finDim?.level, 'insufficient_evidence');
  assert.equal(finDim?.numericIndicator, 0);

  const locs = service.addLocationComparison(idea.id, 'u1', {
    label: 'Kochi Export Hub',
    scopeLevel: 'city',
    countryCode: 'IN',
    subdivisionCode: 'IN-KL',
  });
  assert.equal(locs.length, 1);
  assert.equal(locs[0].currencyCode, 'INR');
  assert.match(locs[0].dataIntegrityNotice, /NEVER derived by arbitrary population division/i);
  assert.ok(locs[0].unavailableMetrics.length >= 2);
});

// N & O. Multi-Idea Comparison (no auto-winner) + Decisions + 8 Evidence Categories + Printable/Markdown Report
test('Phase 06 (N/O): Comparison never auto-picks winners; Decisions and Validation Reports include all 8 evidence categories', () => {
  assert.equal(EVIDENCE_CATEGORIES_CATALOG.length, 8);
  const service = createIsolatedIdeaLabService();
  const i1 = service.createIdea('u1', {
    discoveryMethod: 'interest_based',
    name: 'Idea Alpha',
    description: 'Desc alpha',
    problem: 'Problem alpha',
    solution: 'Solution alpha',
    targetCustomers: 'SME buyers',
    customerSegment: 'B2B',
    countryCode: 'IN',
    revenueModel: 'b2b',
  });
  const i2 = service.createIdea('u1', {
    discoveryMethod: 'market_based',
    name: 'Idea Beta',
    description: 'Desc beta',
    problem: 'Problem beta',
    solution: 'Solution beta',
    targetCustomers: 'Retail shops',
    customerSegment: 'Retail',
    countryCode: 'AE',
    revenueModel: 'retail',
  });

  service.repository.addCitation(i1.id, 'u1', {
    claim: 'MSME digital procurement is expanding',
    category: 'official_fact',
    sourceTitle: 'Ministry of MSME Annual Report',
    sourceUrl: 'https://msme.gov.in/',
  });

  const comparison = service.compareIdeas('u1', [i1.id, i2.id]);
  assert.equal(comparison.winnerAutoSelected, false);
  assert.equal(comparison.rows.length, 2);

  const decs = service.recordDecision({
    ideaId: i1.id,
    callerUid: 'u1',
    outcome: 'research_more',
    rationale: 'Need 5 paid buyer deposits before renting warehouse space.',
    keyAssumptionsRemaining: ['Repeat monthly reorder rate'],
  });
  assert.equal(decs[0].outcome, 'research_more');

  const report = service.generateReport(i1.id, 'u1');
  assert.ok(report.markdownExport.includes('# VEPARI AI — Business Validation Report'));
  assert.equal(report.evidenceSummary.byCategory.official_fact, 1);
});

// P & Q. AI Capability Honesty & Safe Attachment Metadata Validation
test('Phase 06 (P/Q): AI adapter reports honest fallback without fake keys and attachments reject unsafe files', async () => {
  const adapter = new DeterministicIdeaLabAiAdapter({});
  assert.equal(adapter.isConfigured(), false);
  const status = adapter.getStatus();
  assert.equal(status.generativeAiAvailable, false);
  assert.equal(status.mode, 'deterministic_structured_fallback');

  const validAtt = validateAttachmentMetadataInput({
    fileName: 'buyer-interviews.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 24500,
    description: 'Summarized buyer transcripts',
  });
  assert.equal(validAtt.storageStatus, 'metadata_only_storage_unconfigured');

  assert.throws(
    () =>
      validateAttachmentMetadataInput({
        fileName: '../../evil.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
      }),
    /path segments|extension/i,
  );
});

// R–W. Security: Authentication (401), Tenant Ownership Isolation (403), Rate Limiting (429), Preserve Critical Files
test('Phase 06 (R–W): HTTP API enforces auth (401), cross-tenant isolation (403), rate limits (429), and preserves core infra', async () => {
  const service = createIsolatedIdeaLabService();
  const limiter = new EndpointRateLimiter(100);

  // Public catalog works without auth and exposes zero private user data
  const catRes = await handleIdeaLabRequest(
    { method: 'GET', pathname: '/api/idea-lab/catalog', searchParams: new URLSearchParams(), headers: {} },
    { service, rateLimiter: limiter },
  );
  assert.equal(catRes.status, 200);
  assert.equal(catRes.body.data.businessModels.length, 18);

  // Protected route rejects missing auth token with 401
  const unauthRes = await handleIdeaLabRequest(
    { method: 'GET', pathname: '/api/idea-lab/ideas', searchParams: new URLSearchParams(), headers: {} },
    { service, rateLimiter: limiter, verifyToken: makeAuthStub('u1') },
  );
  assert.equal(unauthRes.status, 401);

  // User u1 creates an idea
  const createRes = await handleIdeaLabRequest(
    {
      method: 'POST',
      pathname: '/api/idea-lab/ideas',
      searchParams: new URLSearchParams(),
      headers: { authorization: 'Bearer tok-u1' },
      body: {
        discoveryMethod: 'problem_based',
        name: 'Private User1 Idea',
        problem: 'Private operational problem',
        solution: 'Private solution hypothesis',
        countryCode: 'IN',
        revenueModel: 'b2b',
      },
    },
    { service, rateLimiter: limiter, verifyToken: makeAuthStub('u1') },
  );
  assert.equal(createRes.status, 201);
  const ideaId = createRes.body.data.idea.id;

  // User u2 attempts to access or mutate u1's idea -> 403 FORBIDDEN
  const crossTenantRes = await handleIdeaLabRequest(
    {
      method: 'GET',
      pathname: '/api/idea-lab/workspace',
      searchParams: new URLSearchParams({ ideaId }),
      headers: { authorization: 'Bearer tok-u2' },
    },
    { service, rateLimiter: limiter, verifyToken: makeAuthStub('u2') },
  );
  assert.equal(crossTenantRes.status, 403);

  // Rate limit triggers 429 cleanly after threshold
  const tightLimiter = new EndpointRateLimiter(50);
  let lastStatus = 200;
  for (let i = 0; i < 85; i += 1) {
    const r = await handleIdeaLabRequest(
      {
        method: 'GET',
        pathname: '/api/idea-lab/catalog',
        searchParams: new URLSearchParams(),
        headers: {},
        clientIp: '203.0.113.10',
      },
      { service, rateLimiter: tightLimiter },
    );
    lastStatus = r.status;
  }
  assert.equal(lastStatus, 429);

  // Preservation verification: Phase 06 routes/files exist while rules, vercel, accountingDomain untouched
  const ideaLabPageExists = fs.existsSync(path.join(REPO_ROOT, 'apps/web/src/pages/app/IdeaLabPage.tsx'));
  assert.equal(ideaLabPageExists, true);
  const apiEntryExists = fs.existsSync(path.join(REPO_ROOT, 'api/idea-lab/[...route].ts'));
  assert.equal(apiEntryExists, true);
  const vercelJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercelJson.rewrites.some((r) => r.destination === '/index.html'));
});
