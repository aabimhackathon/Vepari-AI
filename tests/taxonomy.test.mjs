import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { INITIAL_BROAD_SECTOR_CATALOG } from '../server/monitoring/dist/sectors/sectorCatalog.js';
import { EndpointRateLimiter } from '../server/intelligence/dist/security/authAndLimits.js';
import {
  listAllPhase04Mappings,
  resolvePhase04Compatibility,
} from '../server/taxonomy/dist/bridge/phase04Compatibility.js';
import {
  COUNTRY_TAXONOMY_EXTENSIONS,
  getSupportedExtensionCountries,
} from '../server/taxonomy/dist/canonical/countryExtensions.js';
import {
  CanonicalTaxonomyRegistry,
  isValidNodeStatusTransition,
} from '../server/taxonomy/dist/canonical/taxonomyRegistry.js';
import {
  CANONICAL_TAXONOMY_NODES,
  TAXONOMY_CHANGELOG,
  TAXONOMY_DATASET_VERSION,
} from '../server/taxonomy/dist/canonical/vepariTaxonomyData.js';
import {
  listSupportedTaxonomyLanguages,
  resolveLocalizedTaxonomyLabel,
} from '../server/taxonomy/dist/localization/multilingualTaxonomy.js';
import { CrossStandardMapper } from '../server/taxonomy/dist/mappings/crossStandardMapper.js';
import { ProductAndServiceRegistry } from '../server/taxonomy/dist/products/productServiceRegistry.js';
import { handleTaxonomyRequest } from '../server/taxonomy/dist/routes/taxonomyHttpHandlers.js';
import { TaxonomySearchEngine } from '../server/taxonomy/dist/search/taxonomySearchEngine.js';
import { createIsolatedTaxonomyService } from '../server/taxonomy/dist/services/taxonomyService.js';
import {
  CLASSIFICATION_STANDARDS_REGISTER,
  validateExternalCodeSyntax,
} from '../server/taxonomy/dist/standards/standardsRegistry.js';

const REPO_ROOT = process.cwd();

// =========================================================================
// A. Authoritative Standards Register & Licensing Governance
// =========================================================================
test('Phase 05 (A): Standards register covers all 10 standards without proprietary code copying', () => {
  assert.equal(CLASSIFICATION_STANDARDS_REGISTER.length, 10);
  const ids = new Set(CLASSIFICATION_STANDARDS_REGISTER.map((s) => s.id));
  for (const required of [
    'ISIC_REV4',
    'NIC_2008',
    'NAICS_2022',
    'NACE_REV2',
    'UNSPSC',
    'CPC_2_1',
    'HS_2022',
    'NPCMS_SAC_IN',
    'GICS',
    'ICB',
  ]) {
    assert.ok(ids.has(required), `Missing standard ${required}`);
  }

  for (const std of CLASSIFICATION_STANDARDS_REGISTER) {
    assert.equal(std.fullDatasetBundled, false, `${std.id} must honestly set fullDatasetBundled=false`);
    assert.ok(std.licensingConditions.length > 10);
    assert.ok(std.officialSourceUrl.startsWith('https://'));
  }

  const gics = CLASSIFICATION_STANDARDS_REGISTER.find((s) => s.id === 'GICS');
  const icb = CLASSIFICATION_STANDARDS_REGISTER.find((s) => s.id === 'ICB');
  const unspsc = CLASSIFICATION_STANDARDS_REGISTER.find((s) => s.id === 'UNSPSC');
  const nic = CLASSIFICATION_STANDARDS_REGISTER.find((s) => s.id === 'NIC_2008');
  assert.equal(gics.datasetStatus, 'REQUIRES_LICENSE');
  assert.equal(icb.datasetStatus, 'REQUIRES_LICENSE');
  assert.equal(unspsc.datasetStatus, 'REQUIRES_LICENSE');
  assert.equal(nic.datasetStatus, 'ACTIVE_WITH_LIMITATIONS');

  assert.equal(validateExternalCodeSyntax('NIC_2008', '47111').valid, true);
  assert.equal(validateExternalCodeSyntax('NIC_2008', 'INVALID!').valid, false);
  assert.equal(validateExternalCodeSyntax('NACE_REV2', '47.91').valid, true);
});

// =========================================================================
// B & C. Canonical 7-Level Taxonomy Tree Integrity & Traversal
// =========================================================================
test('Phase 05 (B-C): Canonical 7-level taxonomy passes strict structural & cycle validation', () => {
  const registry = new CanonicalTaxonomyRegistry();
  const integrity = registry.validateIntegrity();
  assert.equal(integrity.valid, true, `Integrity errors: ${integrity.errors.join('; ')}`);
  assert.equal(integrity.cyclesDetected.length, 0);
  assert.equal(integrity.nodeCount, CANONICAL_TAXONOMY_NODES.length);
  assert.equal(integrity.uniqueCodeCount, CANONICAL_TAXONOMY_NODES.length);

  // Covers all 7 levels cleanly
  const stats = registry.getSummaryStats();
  for (const lvl of [1, 2, 3, 4, 5, 6, 7]) {
    assert.ok(stats.byLevel[lvl] >= 1, `Expected nodes at taxonomy level ${lvl}`);
  }
  assert.ok(stats.byMacroTier.primary > 0);
  assert.ok(stats.byMacroTier.secondary > 0);
  assert.ok(stats.byMacroTier.tertiary > 0);
  assert.ok(stats.byMacroTier.quaternary > 0);
  assert.ok(stats.byMacroTier.cross_sector > 0);

  // Ancestor path check L1 -> L7
  const leaf = registry.getById('vep.spec.breads_biscuits_cakes');
  assert.ok(leaf);
  const pathSteps = registry.getAncestors(leaf.id);
  assert.equal(pathSteps.length, 7);
  assert.deepEqual(
    pathSteps.map((s) => s.level),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.equal(pathSteps[0].id, 'vep.sec.food_beverage');
  assert.equal(pathSteps[4].id, 'vep.act.bakery_confectionery');

  // Cycle detector catches synthetic cycles cleanly
  const brokenIntegrity = registry.validateIntegrity([
    { ...CANONICAL_TAXONOMY_NODES[0], id: 'cycle.a', code: 'C-A', parentId: 'cycle.b', level: 2 },
    { ...CANONICAL_TAXONOMY_NODES[0], id: 'cycle.b', code: 'C-B', parentId: 'cycle.a', level: 1 },
  ]);
  assert.equal(brokenIntegrity.valid, false);
  assert.ok(brokenIntegrity.cyclesDetected.length >= 1);
});

// =========================================================================
// D. Separate Products & Services Registry
// =========================================================================
test('Phase 05 (D): Separate Product & Service registry covers product/service families without HS misuse', () => {
  const ps = new ProductAndServiceRegistry();
  const products = ps.listAll({ kind: 'product' });
  const services = ps.listAll({ kind: 'service' });
  assert.ok(products.length >= 10);
  assert.ok(services.length >= 11);

  const productFamilies = new Set(products.map((p) => p.family));
  for (const fam of [
    'physical_goods',
    'manufactured_goods',
    'raw_materials',
    'agricultural_products',
    'consumer_products',
    'industrial_goods',
    'equipment',
    'components',
    'digital_products',
  ]) {
    assert.ok(productFamilies.has(fam), `Missing product family ${fam}`);
  }

  const serviceFamilies = new Set(services.map((s) => s.family));
  for (const fam of [
    'professional_services',
    'financial_services',
    'education_services',
    'healthcare_services',
    'technical_services',
    'maintenance_services',
    'logistics_services',
    'hospitality_services',
    'consulting_services',
    'digital_services',
  ]) {
    assert.ok(serviceFamilies.has(fam), `Missing service family ${fam}`);
  }

  // Digital SaaS must never use HS_2022 customs tariff for physical trade
  const saasProd = ps.getById('ps.prod.saas_software');
  assert.ok(saasProd);
  assert.equal(
    saasProd.externalStandardRefs.some((r) => r.standard === 'HS_2022'),
    false,
  );
});

// =========================================================================
// E. Bidirectional Cross-Standard Mapping Engine
// =========================================================================
test('Phase 05 (E): Cross-standard mapper supports 1-to-many, many-to-1, reverse lookup, and GICS/ICB gates', () => {
  const mapper = new CrossStandardMapper();

  // 1-to-many: bakery links to NIC Division 10 (manufacture) and ISIC Division 47 (retail counter)
  const bakeryMaps = mapper.getMappingsForVepariCode('VEP-L5-0201010101');
  assert.ok(bakeryMaps.some((m) => m.targetStandard === 'NIC_2008' && m.targetCode === '10'));
  assert.ok(bakeryMaps.some((m) => m.targetStandard === 'ISIC_REV4' && m.targetCode === '47'));

  // Many-to-1: both Cotton Manufacturing and Handloom Weaving link cleanly to NIC Division 13
  const nic13Reverse = mapper.reverseLookupExternalCode('NIC_2008', '13');
  const mappedCodes = new Set(nic13Reverse.map((r) => r.sourceCode));
  assert.ok(mappedCodes.has('VEP-L5-0301010101'));
  assert.ok(mappedCodes.has('VEP-L5-0301010102'));

  // Reverse lookup NIC 95 -> Mobile Phone Repair
  const nic95Reverse = mapper.reverseLookupExternalCode('NIC_2008', '95');
  assert.ok(nic95Reverse.some((r) => r.sourceCode === 'VEP-L5-0801010101'));

  // GICS & ICB never invent codes
  const techSectorMaps = mapper.getMappingsForVepariCode('VEP-L1-10');
  const gicsMap = techSectorMaps.find((m) => m.targetStandard === 'GICS');
  const icbMap = techSectorMaps.find((m) => m.targetStandard === 'ICB');
  assert.equal(gicsMap.verificationStatus, 'proprietary_license_required');
  assert.equal(gicsMap.relationship, 'no_reliable_mapping');
  assert.equal(icbMap.verificationStatus, 'proprietary_license_required');
});

// =========================================================================
// F. Deterministic Search & Discovery Benchmark Queries
// =========================================================================
test('Phase 05 (F): Deterministic keyword, alias, synonym, and code search resolves all benchmark terms', () => {
  const search = new TaxonomySearchEngine();

  const expectedByQuery = [
    ['bakery', 'vep.act.bakery_confectionery'],
    ['mobile phone repair', 'vep.act.mobile_phone_repair'],
    ['cotton textile manufacturing', 'vep.act.cotton_textile_manufacturing'],
    ['wholesale grocery', 'vep.act.wholesale_grocery'],
    ['software development', 'vep.act.custom_software_saas'],
    ['online clothing store', 'vep.act.online_clothing_store'],
    ['dairy farming', 'vep.act.dairy_farming'],
    ['digital marketing agency', 'vep.act.digital_marketing_agency'],
    ['kirana', 'vep.act.retail_grocery_kirana'],
    ['handloom', 'vep.act.handloom_weaving'],
    ['tiffin', 'vep.act.tiffin_cloud_kitchen_service'],
  ];

  for (const [query, expectedNodeId] of expectedByQuery) {
    const res = search.search({ query });
    assert.equal(res.searchMode, 'deterministic_keyword_and_alias');
    assert.ok(res.hits.length > 0, `Expected search hits for "${query}"`);
    assert.equal(
      res.hits[0].node.id,
      expectedNodeId,
      `Expected top hit "${expectedNodeId}" for query "${query}", got "${res.hits[0].node.id}"`,
    );
    assert.equal(res.hits[0].requiresUserConfirmation, true);
    assert.ok(res.hits[0].hierarchyPath.length >= 5);
  }
});

// =========================================================================
// G & H. Multilingual Fallback & Country Extensions
// =========================================================================
test('Phase 05 (G-H): Multilingual labels preserve immutable IDs with honest English fallback & country extensions', () => {
  const languages = listSupportedTaxonomyLanguages();
  assert.equal(languages.length, 23);

  const registry = new CanonicalTaxonomyRegistry();
  const kirana = registry.getById('vep.act.retail_grocery_kirana');
  assert.ok(kirana);

  const hiLabel = resolveLocalizedTaxonomyLabel(kirana, 'hi');
  assert.equal(hiLabel.languageCode, 'hi');
  assert.equal(hiLabel.status, 'common_transliteration');
  assert.ok(hiLabel.label.includes('किराना'));

  const bnFallback = resolveLocalizedTaxonomyLabel(kirana, 'bn');
  assert.equal(bnFallback.languageCode, 'bn');
  assert.equal(bnFallback.status, 'english_fallback');
  assert.equal(bnFallback.label, kirana.canonicalName);

  const countries = getSupportedExtensionCountries();
  assert.ok(countries.some((c) => c.alpha2Code === 'IN' && c.subdivisionCount === 36));
  assert.ok(COUNTRY_TAXONOMY_EXTENSIONS.some((e) => e.countryCode === 'US'));
  assert.ok(COUNTRY_TAXONOMY_EXTENSIONS.some((e) => e.countryCode === 'GB'));
});

// =========================================================================
// I. Phase 04 Compatibility Bridge
// =========================================================================
test('Phase 05 (I): Phase 04 Compatibility Bridge maps all 18 sectors safely and flags ambiguity', () => {
  const allMappings = listAllPhase04Mappings();
  assert.equal(allMappings.length, INITIAL_BROAD_SECTOR_CATALOG.length);
  for (const m of allMappings) {
    assert.equal(m.legacyPreserved, true);
    assert.ok(m.primaryCanonicalNodeId.startsWith('vep.'));
    assert.ok(m.candidateCanonicalNodes.length >= 1);
  }

  const retailBridge = resolvePhase04Compatibility('retail_wholesale');
  assert.equal(retailBridge.isAmbiguous, true);
  assert.equal(retailBridge.requiresUserConfirmation, true);
  assert.ok(retailBridge.candidateCanonicalNodes.length >= 2);
});

// =========================================================================
// J, K, L. Multi-Activity Business Persistence, Governance & Lifecycle
// =========================================================================
test('Phase 05 (J-L): Multi-activity business associations, deprecation resolution, and node deletion protection', () => {
  const service = createIsolatedTaxonomyService();

  // Deprecation & retired replacement resolution
  const dep = service.registry.resolveWithReplacement('vep.act.legacy_hardware_assembly');
  assert.equal(dep.isDeprecatedOrRetired, true);
  assert.equal(dep.activeReplacement.id, 'vep.act.electronics_semiconductor_manufacturing');

  assert.equal(isValidNodeStatusTransition('active', 'deprecated'), true);
  assert.equal(isValidNodeStatusTransition('retired', 'active'), false);
  assert.ok(TAXONOMY_CHANGELOG.some((c) => c.version === TAXONOMY_DATASET_VERSION));

  // Unconfirmed save rejected
  assert.throws(
    () =>
      service.saveBusinessClassifications({
        businessId: 'biz-alpha',
        callerUid: 'owner-1',
        userConfirmed: false,
        associations: [
          {
            classificationNodeId: 'vep.act.wholesale_grocery',
            isPrimary: true,
            activityRole: 'trading_wholesale',
          },
        ],
      }),
    /user confirmation/i,
  );

  // Retired node cannot be newly assigned
  assert.throws(
    () =>
      service.saveBusinessClassifications({
        businessId: 'biz-alpha',
        callerUid: 'owner-1',
        userConfirmed: true,
        associations: [
          {
            classificationNodeId: 'vep.act.retired_manual_typewriter_repair',
            isPrimary: true,
            activityRole: 'services',
          },
        ],
      }),
    /retired/i,
  );

  // Valid multi-activity save (1 primary + 1 secondary + product link + user_provided NIC code)
  const saved = service.saveBusinessClassifications({
    businessId: 'biz-alpha',
    callerUid: 'owner-1',
    userConfirmed: true,
    associations: [
      {
        classificationNodeId: 'vep.act.wholesale_grocery',
        isPrimary: true,
        activityRole: 'trading_wholesale',
        productServiceIds: ['ps.prod.grocery_staples'],
        countryCode: 'IN',
        locationLabel: 'Pune APMC Yard',
        enterpriseMode: 'trader',
        externalCountryCodes: [{ standard: 'NIC_2008', code: '46' }],
        startDate: '2024-04-01',
      },
      {
        classificationNodeId: 'vep.act.retail_grocery_kirana',
        isPrimary: false,
        activityRole: 'trading_retail',
        productServiceIds: ['ps.prod.grocery_staples'],
        countryCode: 'IN',
        enterpriseMode: 'small_shop',
      },
    ],
  });

  assert.equal(saved.length, 2);
  assert.equal(saved[0].isPrimary, true);
  assert.equal(saved[0].externalCountryCodes[0].source, 'user_provided');
  assert.equal(saved[0].verificationStatus, 'user_provided');

  // Cannot delete taxonomy node actively referenced by biz-alpha
  const delCheck = service.canDeleteNode('vep.act.wholesale_grocery');
  assert.equal(delCheck.allowed, false);

  // Suggest flags unverified_suggestion and preserves confirmation requirement
  const sug = service.suggestForBusiness({
    businessId: 'biz-alpha',
    callerUid: 'owner-1',
    description: 'Home bakery making celebration cakes',
  });
  assert.equal(sug.requiresUserConfirmation, true);
  assert.equal(sug.suggestions[0].classificationOrigin, 'unverified_suggestion');
  assert.equal(sug.suggestions[0].node.id, 'vep.act.bakery_confectionery');
});

// =========================================================================
// M & N. HTTP Security: Unauthenticated 401, Cross-Tenant 403, Rate Limit 429
// =========================================================================
test('Phase 05 (M-N): HTTP gateway enforces 401 unauthenticated, 403 cross-tenant, sanitization, and rate limit', async () => {
  const service = createIsolatedTaxonomyService();
  const fakeVerify = async (authHeader) => {
    if (authHeader === 'Bearer token-u1') {
      return { caller: { uid: 'owner-1', email: 'one@example.com' }, error: null };
    }
    if (authHeader === 'Bearer token-u2') {
      return { caller: { uid: 'owner-2', email: 'two@example.com' }, error: null };
    }
    return { caller: null, error: { code: 'UNAUTHORIZED', message: 'Missing or invalid token.' } };
  };

  // Public overview succeeds unauthenticated with zero tenant data
  const pubRes = await handleTaxonomyRequest(
    {
      method: 'GET',
      pathname: '/api/taxonomy/overview',
      searchParams: new URLSearchParams(),
      headers: {},
    },
    { service, verifyToken: fakeVerify },
  );
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.body.ok, true);

  // Unauthenticated private write fails 401
  const unauthRes = await handleTaxonomyRequest(
    {
      method: 'GET',
      pathname: '/api/taxonomy/business-activities',
      searchParams: new URLSearchParams({ businessId: 'biz-1' }),
      headers: {},
    },
    { service, verifyToken: fakeVerify },
  );
  assert.equal(unauthRes.status, 401);

  // Owner 1 saves business activity with XSS in locationLabel -> sanitized
  const saveRes = await handleTaxonomyRequest(
    {
      method: 'PUT',
      pathname: '/api/taxonomy/business-activities',
      searchParams: new URLSearchParams({ businessId: 'biz-1' }),
      headers: { authorization: 'Bearer token-u1' },
      body: {
        businessId: 'biz-1',
        userConfirmed: true,
        associations: [
          {
            classificationNodeId: 'vep.act.mobile_phone_repair',
            isPrimary: true,
            activityRole: 'services',
            locationLabel: '<script>alert(1)</script> Surat Shop',
            countryCode: 'IN',
            enterpriseMode: 'small_shop',
          },
        ],
      },
    },
    { service, verifyToken: fakeVerify },
  );
  assert.equal(saveRes.status, 200);
  assert.equal(saveRes.body.data.associations[0].locationLabel.includes('<script>'), false);

  // Cross-tenant Owner 2 attempting to read biz-1 receives 403 FORBIDDEN
  const crossTenantRes = await handleTaxonomyRequest(
    {
      method: 'GET',
      pathname: '/api/taxonomy/business-activities',
      searchParams: new URLSearchParams({ businessId: 'biz-1' }),
      headers: { authorization: 'Bearer token-u2' },
    },
    { service, verifyToken: fakeVerify },
  );
  assert.equal(crossTenantRes.status, 403);

  // Tight rate limiter returns 429 cleanly
  const limiter = new EndpointRateLimiter(100);
  for (let i = 0; i < 91; i += 1) {
    const r = await handleTaxonomyRequest(
      {
        method: 'GET',
        pathname: '/api/taxonomy/overview',
        searchParams: new URLSearchParams(),
        headers: {},
        clientIp: '198.51.100.77',
      },
      { service, rateLimiter: limiter, verifyToken: fakeVerify },
    );
    if (i === 90) {
      assert.equal(r.status, 429);
    }
  }
});

// =========================================================================
// O–W. Repository & Frontend Wiring Integrity Checks
// =========================================================================
test('Phase 05 (O-W): Frontend Industry Directory route, Vercel API handler, and security boundaries verified', () => {
  const appTsx = fs.readFileSync(path.join(REPO_ROOT, 'apps/web/src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes('/app/industry-directory'));
  assert.ok(appTsx.includes('IndustryDirectoryPage'));

  const layoutTsx = fs.readFileSync(path.join(REPO_ROOT, 'apps/web/src/components/WorkspaceLayout.tsx'), 'utf8');
  assert.ok(layoutTsx.includes('/app/industry-directory'));
  assert.ok(layoutTsx.includes('Industry Directory'));

  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'api/taxonomy/[...route].ts')), true);
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'apps/web/src/pages/app/IndustryDirectoryPage.tsx')), true);
});
