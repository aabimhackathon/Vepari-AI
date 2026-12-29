import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { NonGenerativeIntelligenceAiService } from '../server/intelligence/dist/ai/intelligenceAiService.js';
import {
  INTELLIGENCE_PROVIDER_REGISTER,
  getIntelligenceProviderEntry,
} from '../server/intelligence/dist/attribution/providerRegister.js';
import { IntelligenceCache } from '../server/intelligence/dist/caching/intelligenceCache.js';
import {
  buildCautiousBusinessImpact,
  dedupeAndGroupIntelligenceRecords,
} from '../server/intelligence/dist/normalization/dedupeAndClassifier.js';
import {
  FredIndicatorsAdapter,
  ImfDataMapperAdapter,
  normalizeImfDataMapperSeries,
} from '../server/intelligence/dist/providers/indicators/imfAndFredAdapters.js';
import {
  MospiIndiaProvider,
  normalizeMospiCpiPayload,
  normalizeMospiWpiPayload,
} from '../server/intelligence/dist/providers/indicators/mospiIndiaProvider.js';
import {
  WORLD_BANK_INDICATOR_SPECS,
  WorldBankIndicatorsProvider,
  normalizeWorldBankIndicatorResponse,
} from '../server/intelligence/dist/providers/indicators/worldBankIndicatorsProvider.js';
import {
  GNewsCommercialAdapter,
  normalizeGNewsArticle,
} from '../server/intelligence/dist/providers/news/commercialNewsAdapters.js';
import {
  APPROVED_PUBLIC_RSS_FEEDS,
  GatedIndianRegulatorRssAdapter,
  RssIntelligenceProvider,
  normalizeRssItemToIntelligenceRecord,
} from '../server/intelligence/dist/providers/news/rssFeedProviders.js';
import { WorldBankNewsProvider } from '../server/intelligence/dist/providers/news/worldBankNewsProvider.js';
import {
  OFFICIAL_POLICY_PORTAL_DIRECTORY,
  derivePoliciesFromOfficialRecords,
} from '../server/intelligence/dist/providers/policy/governmentPolicyNormalizer.js';
import { handleIntelligenceRequest } from '../server/intelligence/dist/routes/httpHandlers.js';
import {
  EndpointRateLimiter,
  assertAllowedOutboundUrl,
  sanitizeErrorMessage,
  sanitizeExternalReferenceUrl,
  verifyFirebaseIdToken,
} from '../server/intelligence/dist/security/authAndLimits.js';
import { IntelligenceService } from '../server/intelligence/dist/services/intelligenceService.js';
import {
  formatFixedDecimal,
  normalizeCanonicalUrl,
  normalizeCountryFilter,
  parseFeedTimestampToIso,
  parseSafeRssOrAtomXml,
  stripHtmlAndControlChars,
  validatePolicyStatus,
} from '../server/intelligence/dist/validation/xmlAndDataValidation.js';

const REPO_ROOT = process.cwd();

// ============================================================================
// PART A: FIXTURE / DETERMINISTIC CONTRACT, LICENSING & SECURITY TESTS
// Strictly separated from [LIVE] integration tests below.
// ============================================================================

test('[FIXTURE] provider register accurately documents all 18 sources, licensing rights, and blockers', () => {
  assert.equal(INTELLIGENCE_PROVIDER_REGISTER.length, 18);

  const allowedStatuses = new Set([
    'ACTIVE',
    'ACTIVE_WITH_LIMITATIONS',
    'REQUIRES_CREDENTIALS',
    'BLOCKED_BY_EXTERNAL_DEPENDENCY',
    'UNAVAILABLE',
    'NOT_IMPLEMENTED',
  ]);
  for (const entry of INTELLIGENCE_PROVIDER_REGISTER) {
    assert.ok(allowedStatuses.has(entry.integrationStatus), `Unexpected status for ${entry.id}`);
  }

  assert.equal(getIntelligenceProviderEntry('worldbank-indicators-v2')?.integrationStatus, 'ACTIVE');
  assert.equal(getIntelligenceProviderEntry('worldbank-indicators-v2')?.commercialUseAllowed, true);
  assert.equal(getIntelligenceProviderEntry('federal-reserve-rss')?.integrationStatus, 'ACTIVE');
  assert.equal(getIntelligenceProviderEntry('mospi-esankhyiki-api')?.integrationStatus, 'ACTIVE_WITH_LIMITATIONS');
  assert.equal(getIntelligenceProviderEntry('pib-india-rss')?.integrationStatus, 'ACTIVE_WITH_LIMITATIONS');

  assert.equal(
    getIntelligenceProviderEntry('rbi-official-rss')?.integrationStatus,
    'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );
  assert.equal(
    getIntelligenceProviderEntry('sebi-official-rss')?.integrationStatus,
    'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );
  assert.equal(
    getIntelligenceProviderEntry('imf-datamapper-v1')?.integrationStatus,
    'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );
  assert.equal(getIntelligenceProviderEntry('stlouisfed-fred-api')?.integrationStatus, 'REQUIRES_CREDENTIALS');
  assert.equal(getIntelligenceProviderEntry('gnews-commercial')?.integrationStatus, 'REQUIRES_CREDENTIALS');
  assert.equal(getIntelligenceProviderEntry('gdelt-doc-api')?.integrationStatus, 'UNAVAILABLE');
});

test('[FIXTURE] World Bank and MoSPI normalizers preserve units, revisions, and historical series', () => {
  const wbSpec = WORLD_BANK_INDICATOR_SPECS[0];
  const wbRecord = normalizeWorldBankIndicatorResponse(
    [
      { lastupdated: '2026-12-16' },
      [
        { date: '2023', value: 8.15 },
        { date: '2024', value: 6.48, obs_status: 'R' },
        { date: '2025', value: null },
      ],
    ],
    wbSpec,
    { alpha2: 'IN', alpha3: 'IND', name: 'India' },
    '2026-12-27T10:00:00.000Z',
    'https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG?locations=IN',
  );
  assert.ok(wbRecord);
  assert.equal(wbRecord.actualValueDecimal, '6.48');
  assert.equal(wbRecord.previousValueDecimal, '8.15');
  assert.equal(wbRecord.observationPeriod, '2024');
  assert.equal(wbRecord.publicationDate, '2026-12-16');
  assert.equal(wbRecord.unit, '%');
  assert.equal(wbRecord.revisionStatus, 'revised');
  assert.equal(wbRecord.isForecastSeries, false);
  assert.equal(wbRecord.history.length, 2);

  // Reject all-null series cleanly
  assert.equal(
    normalizeWorldBankIndicatorResponse(
      [{ lastupdated: '2026-12-16' }, [{ date: '2024', value: null }]],
      wbSpec,
      { alpha2: 'IN', alpha3: 'IND', name: 'India' },
      '2026-12-27T10:00:00.000Z',
      'https://data.worldbank.org/',
    ),
    null,
  );

  // MoSPI CPI & WPI fixture
  const cpiRecords = normalizeMospiCpiPayload(
    {
      data: [
        {
          baseyear: '2012',
          year: 2025,
          month: 'November',
          subgroup: 'Consumer Food Price-Overall',
          index: 194.2,
          inflation: -1.8,
          status: 'F',
        },
        {
          baseyear: '2012',
          year: 2025,
          month: 'December',
          subgroup: 'Consumer Food Price-Overall',
          index: 192.9,
          inflation: -2.71,
          status: 'P',
        },
      ],
    },
    '2026-12-27T10:00:00.000Z',
  );
  assert.equal(cpiRecords.length, 1);
  assert.equal(cpiRecords[0].actualValueDecimal, '-2.71');
  assert.equal(cpiRecords[0].previousValueDecimal, '-1.8');
  assert.equal(cpiRecords[0].revisionStatus, 'provisional');
  assert.equal(cpiRecords[0].history.length, 2);

  const wpiRecord = normalizeMospiWpiPayload(
    {
      data: [
        { base_year: '2011-12', year: '2026', month: 'November', majorgroup: 'Wholesale price index', group: null, index_value: 167.0 },
        { base_year: '2011-12', year: '2026', month: 'October', majorgroup: 'Wholesale price index', group: null, index_value: 166.2 },
      ],
    },
    '2026-12-27T10:00:00.000Z',
  );
  assert.equal(wpiRecord?.actualValueDecimal, '167');
  assert.equal(wpiRecord?.previousValueDecimal, '166.2');
});

test('[FIXTURE] IMF/FRED/RBI/SEBI/GNews gates enforce compliance and separate forecasts from actuals', async () => {
  const imfBlocked = new ImfDataMapperAdapter({ commercialPermissionConfirmed: false });
  await assert.rejects(
    () => imfBlocked.getWeoGrowthForecast('IN'),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );

  // When normalized, IMF WEO strictly marks current/future projection years as forecasts
  const imfSeries = normalizeImfDataMapperSeries(
    { values: { NGDP_RPCH: { IND: { '2024': 6.5, '2026': 6.4 } } } },
    'NGDP_RPCH',
    'Real GDP Growth',
    '% annual',
    { alpha2: 'IN', alpha3: 'IND', name: 'India' },
    2026,
    '2026-12-27T10:00:00.000Z',
  );
  assert.ok(imfSeries);
  assert.equal(imfSeries.actualValueDecimal, '6.5');
  assert.equal(imfSeries.forecastValueDecimal, '6.4');
  assert.equal(imfSeries.isForecastSeries, true);
  assert.equal(imfSeries.verificationStatus, 'forecast_or_projection');

  const fredBlocked = new FredIndicatorsAdapter({ apiKey: 'test-key-1234567890', termsAccepted: false });
  await assert.rejects(
    () => fredBlocked.getSeriesLatest('FEDFUNDS'),
    (err) => err?.payload?.code === 'REQUIRES_CREDENTIALS',
  );

  const regulatorsBlocked = new GatedIndianRegulatorRssAdapter({ rbiPermitted: false, sebiPermitted: false });
  await assert.rejects(
    () => regulatorsBlocked.getRbiPressReleases(),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );
  await assert.rejects(
    () => regulatorsBlocked.getSebiUpdates(),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );

  const gnewsBlocked = new GNewsCommercialAdapter({ apiKey: 'key12345678901234', commercialLicenseConfirmed: false });
  await assert.rejects(
    () => gnewsBlocked.searchBusinessNews(),
    (err) => err?.payload?.code === 'REQUIRES_CREDENTIALS',
  );

  const gnewsRecord = normalizeGNewsArticle(
    {
      title: 'Indian MSMEs expand export orders in Q3 <script>alert(1)</script>',
      description: 'Manufacturing clusters in Pune and Coimbatore report steady demand.',
      url: 'https://example-business-press.test/msme-exports?utm_source=test',
      publishedAt: '2026-12-26T08:30:00Z',
      source: { name: 'Example Financial Daily' },
    },
    '2026-12-27T10:00:00.000Z',
  );
  assert.ok(gnewsRecord);
  assert.equal(gnewsRecord.headline.includes('<script>'), false);
  assert.equal(gnewsRecord.attribution.fullTextStored, false);
  assert.equal(gnewsRecord.verificationStatus, 'reported_reputable');
  assert.equal(gnewsRecord.canonicalUrl, 'https://example-business-press.test/msme-exports');
});

test('[FIXTURE] XML/RSS parser rejects XXE/XSS, preserves null dates, and handles canonical dedupe + event grouping', () => {
  // XXE attempt must fail
  assert.throws(
    () =>
      parseSafeRssOrAtomXml(
        '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><rss><channel></channel></rss>',
      ),
    (err) => err?.payload?.code === 'INVALID_PROVIDER_RESPONSE',
  );

  // PIB-style feed with missing pubDate must return publishedAt: null (never fabricated!)
  const pibXml = `<?xml version="1.0"?>
    <rss version="2.0"><channel>
      <item>
        <title>एमएसएमई उद्यम पोर्टल अपडेट &amp; <script>evil()</script> दिशा-निर्देश</title>
        <link>https://pib.gov.in/PressReleasePage.aspx?PRID=123456&amp;utm_source=rss</link>
      </item>
    </channel></rss>`;
  const parsedPib = parseSafeRssOrAtomXml(pibXml);
  assert.equal(parsedPib.length, 1);
  assert.equal(parsedPib[0].publishedAt, null);
  assert.equal(parsedPib[0].title.includes('<script>'), false);

  // Safe HTTP->HTTPS upgrade only for explicit allowed host
  const wtoXml = `<?xml version="1.0"?><rss version="2.0"><channel><item>
    <title>WTO Goods Trade Barometer signals modest expansion</title>
    <link>http://www.wto.org/english/news_e/news26_e/trade_barometer.htm</link>
    <pubDate>Tue, 22 Dec 2026 11:00:00 GMT</pubDate>
  </item></channel></rss>`;
  const parsedWto = parseSafeRssOrAtomXml(wtoXml, { upgradeHttpForHosts: ['www.wto.org'] });
  assert.equal(parsedWto[0].link, 'https://www.wto.org/english/news_e/news26_e/trade_barometer.htm');
  assert.equal(parsedWto[0].publishedAt, '2026-12-22T11:00:00.000Z');

  // Unsafe javascript:/data:/http links dropped cleanly
  assert.equal(sanitizeExternalReferenceUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalReferenceUrl('data:text/html,<svg onload=alert(1)>'), null);
  assert.equal(sanitizeExternalReferenceUrl('https://127.0.0.1/admin'), null);
  assert.equal(stripHtmlAndControlChars('<p>Hello &amp; <b>World</b></p>'), 'Hello & World');
  assert.equal(parseFeedTimestampToIso('not-a-date'), null);
  assert.equal(normalizeCanonicalUrl('https://www.wto.org/news?a=1&utm_campaign=x#top'), 'https://www.wto.org/news?a=1');

  // Deduplication removes exact duplicate per provider, while grouping distinct publishers reporting the same event
  const baseCfg = APPROVED_PUBLIC_RSS_FEEDS[4]; // WTO
  const officialItem = normalizeRssItemToIntelligenceRecord(parsedWto[0], baseCfg, '2026-12-27T10:00:00.000Z');
  const duplicateOfficial = { ...officialItem };
  const pressReport = normalizeGNewsArticle(
    {
      title: 'WTO Goods Trade Barometer signals modest expansion',
      url: 'https://business-press.test/wto-goods-trade-barometer',
      publishedAt: '2026-12-22T14:00:00Z',
      source: { name: 'Business Wire Test' },
    },
    '2026-12-27T10:00:00.000Z',
  );
  assert.ok(pressReport);

  const grouped = dedupeAndGroupIntelligenceRecords([officialItem, duplicateOfficial, pressReport]);
  assert.equal(grouped.length, 2); // distinct publishers both preserved!
  assert.equal(grouped[0].duplicateGroupId, grouped[1].duplicateGroupId);
  assert.equal(grouped[1].canonicalSourceId, grouped[0].id); // secondary linked to official record
});

test('[FIXTURE] policy normalizer enforces 12 lifecycle states, incomplete disclosure, and cautious AI fallback', async () => {
  const allTwelve = [
    'draft',
    'proposed',
    'announced',
    'notified',
    'open_for_applications',
    'active',
    'temporarily_suspended',
    'closed',
    'expired',
    'withdrawn',
    'superseded',
    'unknown',
  ];
  for (const st of allTwelve) {
    assert.equal(validatePolicyStatus(st), st);
  }
  assert.equal(validatePolicyStatus('guaranteed_approved'), 'unknown');
  assert.ok(OFFICIAL_POLICY_PORTAL_DIRECTORY.some((p) => p.id === 'portal-udyam-msme'));

  const pibRec = normalizeRssItemToIntelligenceRecord(
    {
      title: 'Ministry of MSME notifies Credit Guarantee Scheme guidelines for micro enterprises',
      link: 'https://pib.gov.in/PressReleasePage.aspx?PRID=999001',
      description: 'Updated guidelines issued for MSME credit guarantees.',
      publishedAt: '2026-12-20T09:00:00.000Z',
      categories: ['MSME'],
      guid: null,
    },
    APPROVED_PUBLIC_RSS_FEEDS[0],
    '2026-12-27T10:00:00.000Z',
  );
  const policies = derivePoliciesFromOfficialRecords([pibRec]);
  assert.equal(policies.length, 1);
  assert.equal(policies[0].isIncomplete, true);
  assert.ok(policies[0].incompleteFields.includes('eligibilityCriteria'));
  assert.ok(policies[0].incompleteFields.includes('applicationEndDate'));
  assert.equal(policies[0].eligibilityCriteria, null);

  // Non-generative source-grounded AI extraction
  const ai = new NonGenerativeIntelligenceAiService();
  const analysis = await ai.analyzeRecord(pibRec);
  assert.equal(analysis.generativeAiAvailable, false);
  assert.equal(analysis.analysisMode, 'non_generative_source_grounded');
  assert.ok(analysis.businessImpact.confirmedFacts.length >= 1);
  assert.ok(analysis.businessImpact.unknownsAndConditions.length >= 1);
  assert.equal(analysis.supportingSourceUrl, pibRec.sourceUrl);

  const impact = buildCautiousBusinessImpact({
    category: 'government_and_policy',
    subcategory: 'msme_policy',
    headline: 'Sample policy update',
    institution: 'Ministry of MSME',
    verificationStatus: 'officially_confirmed',
    officialUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=999001',
    countryNames: ['India'],
  });
  assert.match(impact.disclaimer, /not legal, tax, credit-approval/i);
});

test('[FIXTURE] cache stampede protection, stale fallback, circuit breaker, and HTTP security gates', async () => {
  const cache = new IntelligenceCache({ maxEntries: 20, failureThreshold: 2, circuitCooldownMs: 60_000 });
  let upstreamCalls = 0;
  const loader = async () => {
    upstreamCalls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return ['ok'];
  };

  // Concurrent stampede triggers exactly 1 upstream fetch
  const [r1, r2, r3] = await Promise.all([
    cache.getOrFetch({ providerId: 'test-prov', key: 'k', ttlMs: 80, maxStaleMs: 5_000 }, loader),
    cache.getOrFetch({ providerId: 'test-prov', key: 'k', ttlMs: 80, maxStaleMs: 5_000 }, loader),
    cache.getOrFetch({ providerId: 'test-prov', key: 'k', ttlMs: 80, maxStaleMs: 5_000 }, loader),
  ]);
  assert.equal(upstreamCalls, 1);
  assert.deepEqual(r1.value, ['ok']);
  assert.equal(r2.cacheHit, true);
  assert.equal(r3.value[0], 'ok');

  // After expiry, upstream outage falls back to cached stale record
  await new Promise((r) => setTimeout(r, 100));
  const failLoader = async () => {
    throw Object.assign(new Error('timeout'), { code: 'PROVIDER_OUTAGE' });
  };
  const staleFallback = await cache.getOrFetch(
    { providerId: 'test-prov', key: 'k', ttlMs: 80, maxStaleMs: 5_000 },
    failLoader,
  );
  assert.equal(staleFallback.stale, true);

  // Second failure trips circuit breaker open
  await assert.rejects(() =>
    cache.getOrFetch({ providerId: 'test-prov', key: 'missing', ttlMs: 80, maxStaleMs: 80 }, failLoader),
  );
  assert.equal(cache.getHealthSnapshot('test-prov', 'ACTIVE').circuitState, 'open');

  // Outbound URL allowlist & secret redaction
  assert.ok(assertAllowedOutboundUrl('https://api.worldbank.org/v2/country/IND/indicator/NY.GDP.MKTP.KD.ZG'));
  assert.throws(() => assertAllowedOutboundUrl('http://api.worldbank.org/v2/news'));
  assert.throws(() => assertAllowedOutboundUrl('https://169.254.169.254/latest/meta-data/'));
  assert.throws(() => assertAllowedOutboundUrl('https://evil.example.net/exfil'));

  const sanitizedErr = sanitizeErrorMessage(
    'GET https://gnews.io/api/v4/search?apikey=GNEWSSECRET999 failed Authorization: Bearer eyJhbGciOi.abc.def',
  );
  assert.equal(sanitizedErr.includes('GNEWSSECRET999'), false);
  assert.equal(sanitizedErr.includes('eyJhbGciOi'), false);

  // Country & decimal normalization
  assert.equal(normalizeCountryFilter('IND')?.alpha2, 'IN');
  assert.equal(normalizeCountryFilter('global')?.alpha2, 'WLD');
  assert.equal(normalizeCountryFilter('ZZZ'), null);
  assert.equal(formatFixedDecimal('7.8249', 2), '7.82');
  assert.equal(formatFixedDecimal('NaN', 2), null);

  // HTTP handler validations, SSRF param blocks, rate limits & auth enforcement
  const mockSvc = new IntelligenceService({ cache: new IntelligenceCache() });
  const limiter = new EndpointRateLimiter();

  const methodRes = await handleIntelligenceRequest(
    { method: 'POST', pathname: '/api/intelligence/overview', searchParams: new URLSearchParams(), headers: {}, clientIp: '1.1.1.1' },
    { service: mockSvc, rateLimiter: limiter },
  );
  assert.equal(methodRes.status, 405);

  const ssrfRes = await handleIntelligenceRequest(
    {
      method: 'GET',
      pathname: '/api/intelligence/feed',
      searchParams: new URLSearchParams({ url: 'https://evil.test/steal' }),
      headers: {},
      clientIp: '1.1.1.2',
    },
    { service: mockSvc, rateLimiter: limiter },
  );
  assert.equal(ssrfRes.status, 400);

  const badDateRes = await handleIntelligenceRequest(
    {
      method: 'GET',
      pathname: '/api/intelligence/feed',
      searchParams: new URLSearchParams({ dateFrom: '2026-02-31' }),
      headers: {},
      clientIp: '1.1.1.3',
    },
    { service: mockSvc, rateLimiter: limiter },
  );
  assert.equal(badDateRes.status, 400);

  const unauthPriv = await handleIntelligenceRequest(
    {
      method: 'GET',
      pathname: '/api/intelligence/private/briefing',
      searchParams: new URLSearchParams(),
      headers: {},
      clientIp: '1.1.1.4',
    },
    { service: mockSvc, rateLimiter: limiter },
  );
  assert.equal(unauthPriv.status, 401);
  assert.equal((await verifyFirebaseIdToken('Bearer invalid.token')).error?.code, 'UNAUTHORIZED');

  // Bad businessId rejected with 400 even for verified token
  const badTenant = await handleIntelligenceRequest(
    {
      method: 'GET',
      pathname: '/api/intelligence/private/briefing',
      searchParams: new URLSearchParams({ businessId: '../etc/passwd' }),
      headers: { authorization: 'Bearer test-valid' },
      clientIp: '1.1.1.5',
    },
    {
      service: mockSvc,
      rateLimiter: limiter,
      verifyToken: async () => ({ caller: { uid: 'uid-test', email: 'founder@test.example' } }),
    },
  );
  assert.equal(badTenant.status, 400);

  // Flood triggers HTTP 429
  const floodLimiter = new EndpointRateLimiter(10);
  for (let i = 0; i < 45; i += 1) {
    assert.equal(floodLimiter.check('9.9.9.9', 'countries', 45, 60_000).allowed, true);
  }
  const blocked429 = await handleIntelligenceRequest(
    {
      method: 'GET',
      pathname: '/api/intelligence/countries',
      searchParams: new URLSearchParams(),
      headers: {},
      clientIp: '9.9.9.9',
    },
    { service: mockSvc, rateLimiter: floodLimiter },
  );
  assert.equal(blocked429.status, 429);
  assert.ok(blocked429.headers['Retry-After']);
});

test('[FIXTURE] browser intelligence code contains zero server secrets, direct upstream URLs, or unsafe HTML injection', () => {
  const webFiles = [
    'apps/web/src/services/intelligence/intelligenceApiClient.ts',
    'apps/web/src/components/intelligence/IntelligenceRecordCard.tsx',
    'apps/web/src/components/intelligence/EconomyIndicatorsPanel.tsx',
    'apps/web/src/components/intelligence/GovernmentPolicyPanel.tsx',
    'apps/web/src/components/intelligence/SourceTransparencyPanel.tsx',
    'apps/web/src/pages/app/IntelligencePage.tsx',
  ];

  for (const rel of webFiles) {
    const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.doesNotMatch(
      src,
      /MOSPI_API_TOKEN|FRED_API_KEY|GNEWS_API_KEY|NEWSDATA_API_KEY|DATA_GOV_IN_API_KEY|api\.worldbank\.org|api\.mospi\.gov\.in|pib\.gov\.in\/RssMain|federalreserve\.gov\/feeds|dangerouslySetInnerHTML|innerHTML/i,
      `Disallowed secret or direct upstream reference in ${rel}`,
    );
  }

  const pageSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/pages/app/IntelligencePage.tsx'),
    'utf8',
  );
  assert.match(pageSrc, /EmptyStateCard/);
  assert.match(pageSrc, /Loader2/);

  const envExample = fs.readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8');
  assert.doesNotMatch(envExample, /^VITE_.*(MOSPI|FRED|GNEWS|NEWSDATA|DATA_GOV_IN)/m);
  assert.match(envExample, /^FRED_API_KEY=$/m);
  assert.match(envExample, /^GNEWS_API_KEY=$/m);
});

// ============================================================================
// PART B: LIVE PROVIDER INTEGRATION TESTS (Real external HTTP calls — no mocks)
// ============================================================================

test('[LIVE] World Bank Indicators API v2 returns genuine India and Global macroeconomic series', async () => {
  const wb = new WorldBankIndicatorsProvider({ cache: new IntelligenceCache() });

  const india = await wb.getCountryIndicators('IN');
  assert.equal(india.country.alpha2, 'IN');
  assert.ok(india.indicators.length >= 6);
  const gdp = india.indicators.find((i) => i.indicatorCode === 'NY.GDP.MKTP.KD.ZG');
  assert.ok(gdp?.actualValueDecimal);
  assert.ok(gdp.history.length >= 4);
  assert.equal(gdp.attribution.providerId, 'worldbank-indicators-v2');

  const global = await wb.getCountryIndicators('WLD');
  assert.equal(global.country.alpha2, 'WLD');
  assert.ok(global.indicators.length >= 4);
});

test('[LIVE] MoSPI eSankhyiki Government of India API returns real live CPI and WPI observations', async () => {
  const mospi = new MospiIndiaProvider({ cache: new IntelligenceCache() });
  const res = await mospi.getIndiaPriceIndices();
  assert.ok(res.indicators.length >= 4);
  const wpi = res.indicators.find((i) => i.indicatorCode === 'MOSPI_WPI_OVERALL');
  assert.ok(wpi?.actualValueDecimal);
  assert.equal(wpi.countryCode, 'IN');
  assert.equal(wpi.attribution.providerId, 'mospi-esankhyiki-api');
});

test('[LIVE] World Bank Open News v2 and public official RSS feeds return valid attributed developments', async () => {
  const wbNews = new WorldBankNewsProvider({ cache: new IntelligenceCache() });
  const wbIndia = await wbNews.fetchNews({ countryNameExact: 'India', rows: 4 });
  assert.ok(wbIndia.records.length >= 1);
  assert.ok(wbIndia.records[0].sourceUrl.startsWith('https://'));

  const rss = new RssIntelligenceProvider({ cache: new IntelligenceCache() });
  for (const cfg of APPROVED_PUBLIC_RSS_FEEDS) {
    const res = await rss.fetchFeed(cfg, 4);
    assert.ok(Array.isArray(res.records), `Expected array from ${cfg.providerId}`);
    if (res.records.length > 0) {
      assert.ok(res.records[0].sourceUrl.startsWith('https://'), `Expected https link for ${cfg.providerId}`);
      assert.equal(res.records[0].attribution.fullTextStored, false);
    }
  }
});

test('[LIVE] IntelligenceService end-to-end overview, feed pagination, policies, and AI fallback work cohesively', async () => {
  const svc = new IntelligenceService({ cache: new IntelligenceCache() });
  const ov = await svc.getOverview();
  assert.equal(ov.defaultCountryCode, 'IN');
  assert.ok(ov.featuredIndicators.india.length >= 8);
  assert.ok(ov.featuredIndicators.global.length >= 4);
  assert.ok(ov.recentDevelopments.length >= 10);
  assert.equal(ov.aiCapabilityStatus.generativeAiAvailable, false);
  assert.equal(ov.businessNewsStatus.status, 'REQUIRES_CREDENTIALS');

  const feedPage1 = await svc.queryFeed({ page: 1, pageSize: 10 });
  assert.ok(feedPage1.total >= 20);
  assert.equal(feedPage1.items.length, 10);

  const analysis = await svc.analyzeRecordById(feedPage1.items[0].id);
  assert.equal(analysis.generativeAiAvailable, false);
  assert.equal(analysis.recordId, feedPage1.items[0].id);
  assert.ok(analysis.supportingSourceUrl.startsWith('https://'));
});
