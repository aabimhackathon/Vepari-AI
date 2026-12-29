import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  EmailNotificationAdapter,
  InAppNotificationAdapter,
  MobilePushNotificationAdapter,
  WebPushNotificationAdapter,
} from '../server/monitoring/dist/channels/channelAdapters.js';
import {
  PermanentDeliveryError,
  TransientDeliveryError,
  buildDigestBatch,
  computeNotificationDedupKey,
  executeWithBoundedBackoff,
  isRuleInCooldown,
  isWithinQuietHours,
} from '../server/monitoring/dist/notifications/deliveryAndDigest.js';
import {
  classifyRelevanceBand,
  evaluateRecordRelevance,
} from '../server/monitoring/dist/relevance/relevanceEngine.js';
import { handleMonitoringRequest } from '../server/monitoring/dist/routes/monitoringHttpHandlers.js';
import {
  MONITORING_PRESETS,
  validateAndBuildMonitoringRule,
} from '../server/monitoring/dist/rules/monitoringRules.js';
import {
  INITIAL_BROAD_SECTOR_CATALOG,
  SectorCatalogRegistry,
} from '../server/monitoring/dist/sectors/sectorCatalog.js';
import {
  EndpointRateLimiter,
  MonitoringError,
  sanitizePlainText,
  validateSafePushEndpointUrl,
} from '../server/monitoring/dist/security/monitoringSecurity.js';
import { createIsolatedMonitoringService } from '../server/monitoring/dist/services/monitoringService.js';
import { InMemoryMonitoringRepository } from '../server/monitoring/dist/store/monitoringRepository.js';

const REPO_ROOT = process.cwd();

function buildFixtureRecord(overrides = {}) {
  return {
    id: 'rec-msme-pli-001',
    headline: 'Ministry of MSME notifies revised Credit Guarantee (CGTMSE) & Textile PLI support for small manufacturers in Maharashtra',
    summary:
      'Government of India expanded MSME collateral-free credit limits and PLI incentives for garment and textile manufacturing exporters.',
    sourceName: 'PIB India',
    sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090001',
    officialSourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090001',
    publishedAt: new Date().toISOString(),
    retrievedAt: new Date().toISOString(),
    updatedAt: null,
    countryCodes: ['IN'],
    countryNames: ['India'],
    region: 'Southern Asia',
    category: 'government_and_policy',
    subcategory: 'msme_policy',
    institution: 'Ministry of MSME',
    language: 'en',
    contentType: 'official_announcement',
    reliabilityTier: 'official_government_or_central_bank',
    verificationStatus: 'officially_confirmed',
    importance: 'high',
    relatedIndicators: [],
    relatedEntities: ['Ministry of MSME', 'CGTMSE'],
    sectors: ['textiles_apparel', 'manufacturing'],
    effectiveDate: null,
    deadlineDate: null,
    recordNature: 'enacted_policy',
    attribution: {
      providerId: 'pib-india-rss',
      providerName: 'PIB India',
      attributionText: 'Government of India — Press Information Bureau',
      sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090001',
      licenceStatus: 'godl_india',
      fullTextStored: false,
      modificationNotice: null,
    },
    canonicalUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090001',
    duplicateGroupId: 'grp-msme-pli-001',
    canonicalSourceId: null,
    freshness: 'live_recent',
    freshnessNote: 'Published recently',
    businessRelevance: {
      confirmedFacts: ['CGTMSE credit limit expanded'],
      reasonableImplications: ['Lower collateral burden for small manufacturers'],
      unknownsAndConditions: ['Bank-level processing timelines vary'],
      recommendedOfficialSource: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090001',
      disclaimer: 'Verify official notification text.',
    },
    ...overrides,
  };
}

function buildVerifiedTokenStub(uid = 'user-alpha', email = 'founder@example.in') {
  return async (authHeader) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { caller: null, error: { code: 'UNAUTHORIZED', message: 'Missing bearer token.' } };
    }
    if (authHeader === 'Bearer token-beta') {
      return { caller: { uid: 'user-beta', email: 'beta@example.in', emailVerified: true }, error: null };
    }
    return { caller: { uid, email, emailVerified: true }, error: null };
  };
}

// ============================================================================
// PART A: FIXTURE / DETERMINISTIC PHASE 04 TESTS (Items A–Z)
// ============================================================================

test('[FIXTURE] A & B: 18 broad sectors catalog + extensible resolution + business profile lifecycle', () => {
  assert.equal(INITIAL_BROAD_SECTOR_CATALOG.length, 18);

  const catalog = new SectorCatalogRegistry();
  assert.equal(catalog.resolveFlexibleSector('Garment stitching unit').id, 'textiles_apparel');
  assert.equal(catalog.resolveFlexibleSector('SaaS software agency').id, 'information_technology');

  const extended = catalog.registerExtensibleSector({
    id: 'aerospace_defense_components',
    label: 'Aerospace Components',
    description: 'Precision aerospace manufacturing parts',
    isExtensibleSlot: true,
    parentSectorId: 'manufacturing',
    keywords: ['aerospace', 'avionics'],
    typicalActivities: ['precision machining'],
    regulatoryThemes: ['DGCA certification'],
    relevantIntelligenceCategories: ['business_and_industry'],
    countryApplicability: 'india_and_global',
  });
  assert.equal(extended.isExtensibleSlot, true);
  assert.equal(catalog.getById('aerospace_defense_components')?.label, 'Aerospace Components');

  const service = createIsolatedMonitoringService();
  const profile = service.upsertProfile('biz-001', 'user-1', {
    countryCode: 'IN',
    jurisdictionOrState: 'Maharashtra',
    cityOrLocality: 'Pune',
    businessSize: 'small',
    primarySector: 'textiles_apparel',
    secondarySectors: ['manufacturing', 'export_import_trade'],
    businessActivities: ['garment stitching', 'cotton yarn sourcing'],
    productsAndServices: ['cotton apparel'],
    exportImportInvolvement: 'exporter',
    targetMarkets: ['IN', 'US', 'AE'],
    regulatoryAndPolicyInterests: ['CGTMSE', 'PLI', 'RoDTEP'],
  });

  assert.equal(profile.businessId, 'biz-001');
  assert.equal(profile.primarySector, 'textiles_apparel');
  assert.equal(profile.exportImportInvolvement, 'exporter');
});

test('[FIXTURE] C–H: Multi-factor relevance scoring, geo/sector/keyword matching & explainable output', () => {
  const service = createIsolatedMonitoringService();
  const profile = service.upsertProfile('biz-score', 'user-1', {
    countryCode: 'IN',
    jurisdictionOrState: 'Maharashtra',
    businessSize: 'small',
    primarySector: 'textiles_apparel',
    secondarySectors: ['manufacturing'],
    businessActivities: ['garment'],
    productsAndServices: ['cotton apparel'],
    exportImportInvolvement: 'exporter',
    regulatoryAndPolicyInterests: ['CGTMSE', 'PLI'],
  });

  const matchingRecord = buildFixtureRecord();
  const unrelatedRecord = buildFixtureRecord({
    id: 'rec-unrelated-us-coal',
    headline: 'Regional coal mining permit update in Wyoming',
    summary: 'Routine municipal update on Wyoming coal mine permits.',
    countryCodes: ['US'],
    countryNames: ['United States'],
    region: 'Northern America',
    category: 'business_and_industry',
    subcategory: 'sector_development',
    sectors: ['energy_sustainability'],
    reliabilityTier: 'reputable_news_publisher',
    verificationStatus: 'reported_reputable',
    importance: 'low',
    publishedAt: null,
  });

  const highRes = evaluateRecordRelevance({ record: matchingRecord, profile });
  const lowRes = evaluateRecordRelevance({ record: unrelatedRecord, profile });

  assert.ok(highRes.overallScore >= 70, `Expected highly relevant score, got ${highRes.overallScore}`);
  assert.equal(highRes.band, 'highly_relevant');
  assert.ok(highRes.matchedCountries.includes('IN'));
  assert.ok(highRes.matchedSectors.includes('textiles_apparel'));
  assert.ok(highRes.explanationReasons.length >= 3);

  assert.ok(lowRes.overallScore < 35, `Expected low relevance score, got ${lowRes.overallScore}`);
  assert.equal(classifyRelevanceBand(lowRes.overallScore), lowRes.band);
  assert.ok(
    lowRes.confidenceLimitations.some((l) => l.includes('publication timestamp') || l.includes('Secondary news report')),
  );
});

test('[FIXTURE] I & J: Preset initialization, custom rule validation, pause/delete & catch-all rejection', () => {
  assert.equal(MONITORING_PRESETS.length, 8);
  const service = createIsolatedMonitoringService();
  const profile = service.getOrInitializeProfile('biz-rules', 'user-1');

  assert.throws(
    () =>
      validateAndBuildMonitoringRule({
        input: {
          name: 'Catch Everything Rule',
          countries: [],
          sectors: [],
          categories: [],
          keywords: [],
        },
        businessId: 'biz-rules',
        ownerUid: 'user-1',
        existingRuleCount: 0,
      }),
    (err) => err instanceof MonitoringError && err.httpStatus === 400,
  );

  const presets = service.enablePresets('biz-rules', 'user-1', [
    'my_business_sector',
    'government_and_msme',
  ]);
  assert.equal(presets.length, 2);

  const custom = service.createRule('biz-rules', 'user-1', {
    name: '<script>alert(1)</script> Export Tariffs',
    countries: ['IN', 'AE'],
    keywords: ['tariff', 'customs'],
    minimumRelevanceScore: 45,
    cooldownMinutes: 60,
  });
  assert.ok(!custom.name.includes('<script>'));

  const paused = service.updateRule('biz-rules', 'user-1', custom.id, { isPaused: true });
  assert.equal(paused.isPaused, true);

  const deleted = service.deleteRule('biz-rules', 'user-1', custom.id);
  assert.equal(deleted, true);
  assert.equal(service.listRules('biz-rules', 'user-1').length, 2);
  assert.ok(profile.businessId === 'biz-rules');
});

test('[FIXTURE] K, L, M, N: Duplicate suppression, cooldown enforcement, stale skip & read/unread idempotency', async () => {
  const service = createIsolatedMonitoringService();
  service.upsertProfile('biz-dedup', 'user-1', {
    countryCode: 'IN',
    primarySector: 'textiles_apparel',
    businessSize: 'small',
  });
  service.createRule('biz-dedup', 'user-1', {
    name: 'India Textiles & MSME',
    countries: ['IN'],
    sectors: ['textiles_apparel'],
    keywords: ['msme', 'pli'],
    minimumRelevanceScore: 40,
    cooldownMinutes: 180,
  });
  service.updatePreferences('biz-dedup', 'user-1', {
    quietHours: {
      enabled: false,
      startHourLocal: 22,
      startMinuteLocal: 0,
      endHourLocal: 7,
      endMinuteLocal: 0,
      bypassForHighUrgency: true,
    },
  });

  const rec1 = buildFixtureRecord({ id: 'rec-same-1' });
  const rec2 = buildFixtureRecord({
    id: 'rec-second-same-rule',
    headline: 'Second PIB MSME & Textile PLI release shortly after first',
    sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090002',
    officialSourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2090002',
  });
  const staleOldRecord = buildFixtureRecord({
    id: 'rec-stale-old-45d',
    freshness: 'stale',
    publishedAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
  });

  const firstRun = await service.runMonitoringEvaluation({
    businessId: 'biz-dedup',
    ownerUid: 'user-1',
    recordsOverride: [rec1, rec2, staleOldRecord],
  });

  assert.equal(firstRun.summary.notificationsCreated, 1);
  assert.equal(firstRun.summary.cooldownSuppressed, 1);
  assert.equal(firstRun.summary.staleRecordsSkipped, 1);

  // Re-evaluating exact same record again suppresses duplicate creation cleanly
  const secondRun = await service.runMonitoringEvaluation({
    businessId: 'biz-dedup',
    ownerUid: 'user-1',
    recordsOverride: [rec1],
  });
  assert.equal(secondRun.summary.duplicatesSuppressed, 1);
  assert.equal(secondRun.summary.notificationsCreated, 0);

  const inbox = service.listNotifications({ businessId: 'biz-dedup', ownerUid: 'user-1' });
  assert.equal(inbox.total, 1);
  assert.equal(inbox.unreadCount, 1);

  const notifId = inbox.items[0].id;
  service.markNotificationRead('biz-dedup', 'user-1', notifId);
  const afterRead = service.listNotifications({ businessId: 'biz-dedup', ownerUid: 'user-1', filter: 'unread' });
  assert.equal(afterRead.unreadCount, 0);
  assert.equal(afterRead.total, 0);

  const keyA = computeNotificationDedupKey({ businessId: 'b1', ownerUid: 'u1', intelligenceRecordId: 'r1' });
  const keyB = computeNotificationDedupKey({ businessId: 'b1', ownerUid: 'u1', intelligenceRecordId: 'r1' });
  assert.equal(keyA, keyB);
  assert.equal(
    isRuleInCooldown({ lastTriggeredAt: new Date().toISOString(), cooldownMinutes: 60 }, Date.now()),
    true,
  );
});

test('[FIXTURE] O & P: Quiet hours timezone wrap-around + daily/weekly digest sorting & empty suppression', async () => {
  const service = createIsolatedMonitoringService();
  const prefs = service.updatePreferences('biz-quiet', 'user-1', {
    timezone: 'Asia/Kolkata',
    quietHours: {
      enabled: true,
      startHourLocal: 22,
      startMinuteLocal: 0,
      endHourLocal: 7,
      endMinuteLocal: 0,
      bypassForHighUrgency: false,
    },
  });

  // 18:00 UTC = 23:30 IST (inside 22:00–07:00 quiet hours)
  assert.equal(
    isWithinQuietHours({
      preferences: prefs,
      urgency: 'medium',
      now: new Date('2026-12-27T18:00:00Z'),
    }),
    true,
  );
  // 04:00 UTC = 09:30 IST (outside 22:00–07:00 quiet hours)
  assert.equal(
    isWithinQuietHours({
      preferences: prefs,
      urgency: 'medium',
      now: new Date('2026-12-27T04:00:00Z'),
    }),
    false,
  );

  // Empty digest strictly suppressed (null)
  const emptyDigest = service.generateDigest({
    businessId: 'biz-quiet',
    ownerUid: 'user-1',
    cadence: 'daily_digest',
  });
  assert.equal(emptyDigest.suppressed, true);
  assert.equal(emptyDigest.digest, null);

  // Digest ranking: official high-importance ahead of secondary report
  const digestNow = new Date('2026-12-27T10:00:00Z');
  const batch = buildDigestBatch({
    businessId: 'biz-quiet',
    ownerUid: 'user-1',
    cadence: 'daily_digest',
    timezone: 'Asia/Kolkata',
    now: digestNow,
    notifications: [
      {
        id: 'n-news',
        businessId: 'biz-quiet',
        ownerUid: 'user-1',
        ruleId: null,
        intelligenceRecordId: 'r-news',
        dedupKey: 'k1',
        title: 'Secondary Industry Commentary',
        summary: 'Report summary',
        whyMatched: ['Sector match'],
        sourceName: 'Reputable Press',
        sourceUrl: 'https://gnews.io/article/123',
        category: 'business_and_industry',
        sectors: ['textiles_apparel'],
        countries: ['IN'],
        urgency: 'low',
        relevanceScore: 55,
        relevanceBand: 'relevant',
        verificationStatus: 'reported_reputable',
        publishedAt: '2026-12-27T08:00:00Z',
        retrievedAt: '2026-12-27T08:05:00Z',
        isRead: false,
        readAt: null,
        deliveryStatus: 'delivered',
        suppressedReason: null,
        createdAt: '2026-12-27T08:10:00Z',
      },
      {
        id: 'n-official',
        businessId: 'biz-quiet',
        ownerUid: 'user-1',
        ruleId: null,
        intelligenceRecordId: 'r-official',
        dedupKey: 'k2',
        title: 'PIB MSME Guarantee Expansion Notification',
        summary: 'Official announcement',
        whyMatched: ['MSME official match'],
        sourceName: 'PIB India',
        sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=999',
        category: 'government_and_policy',
        sectors: ['textiles_apparel'],
        countries: ['IN'],
        urgency: 'high',
        relevanceScore: 88,
        relevanceBand: 'highly_relevant',
        verificationStatus: 'officially_confirmed',
        publishedAt: '2026-12-27T07:00:00Z',
        retrievedAt: '2026-12-27T07:05:00Z',
        isRead: false,
        readAt: null,
        deliveryStatus: 'delivered',
        suppressedReason: null,
        createdAt: '2026-12-27T07:10:00Z',
      },
    ],
  });
  assert.ok(batch);
  assert.equal(batch.totalItems, 2);
  assert.equal(batch.entries[0].notificationId, 'n-official');
});

test('[FIXTURE] Q, R, S, T, U: Channel capability disclosure, Web Push SSRF guard, backoff retries & channel failure isolation', async () => {
  // Default unconfigured channels must honestly report REQUIRES_CREDENTIALS / NOT_IMPLEMENTED
  const webPushNoCreds = new WebPushNotificationAdapter({
    vapidPublicKey: '',
    vapidPrivateKey: '',
    contactSubject: '',
  });
  const emailNoCreds = new EmailNotificationAdapter({
    enabled: false,
    providerName: '',
    apiKey: '',
    fromAddress: '',
  });
  const mobileStub = new MobilePushNotificationAdapter();
  const inApp = new InAppNotificationAdapter();

  assert.equal(inApp.getCapabilityStatus().status, 'ACTIVE');
  assert.equal(webPushNoCreds.getCapabilityStatus().status, 'REQUIRES_CREDENTIALS');
  assert.equal(emailNoCreds.getCapabilityStatus().status, 'REQUIRES_CREDENTIALS');
  assert.equal(mobileStub.getCapabilityStatus().status, 'NOT_IMPLEMENTED');

  // Unsafe SSRF endpoints blocked strictly
  for (const unsafeEndpoint of [
    'http://push.example.com/sub',
    'https://localhost:8080/push',
    'https://127.0.0.1/push',
    'https://169.254.169.254/latest/meta-data',
    'https://10.0.0.5/internal',
  ]) {
    assert.throws(() => validateSafePushEndpointUrl(unsafeEndpoint), MonitoringError);
  }
  assert.equal(
    validateSafePushEndpointUrl('https://fcm.googleapis.com/fcm/send/sample-token-12345').hostname,
    'fcm.googleapis.com',
  );

  // Backoff retries transient failure up to maxAttempts, stops immediately on permanent error
  let transientCalls = 0;
  const retrySuccess = await executeWithBoundedBackoff(
    async () => {
      transientCalls += 1;
      if (transientCalls < 3) throw new TransientDeliveryError('HTTP 503');
      return 'sent-ok';
    },
    { maxAttempts: 3, baseDelayMs: 1, sleep: async () => {} },
  );
  assert.equal(retrySuccess.ok, true);
  assert.equal(retrySuccess.attempts, 3);

  let permCalls = 0;
  const permStop = await executeWithBoundedBackoff(
    async () => {
      permCalls += 1;
      throw new PermanentDeliveryError('HTTP 410 Gone');
    },
    { maxAttempts: 3, baseDelayMs: 1, sleep: async () => {} },
  );
  assert.equal(permStop.ok, false);
  assert.equal(permStop.permanentFailure, true);
  assert.equal(permCalls, 1);

  // Channel isolation: Failing push/email must NOT stop in-app notification creation & delivery
  const isolatedService = createIsolatedMonitoringService({
    webPushChannel: new WebPushNotificationAdapter({
      vapidPublicKey: 'pub',
      vapidPrivateKey: 'priv',
      contactSubject: 'mailto:ops@example.com',
      transport: {
        send: async () => ({ statusCode: 503 }),
      },
    }),
    emailChannel: emailNoCreds,
  });

  isolatedService.upsertProfile('biz-iso', 'user-1', {
    countryCode: 'IN',
    primarySector: 'textiles_apparel',
    businessSize: 'small',
  });
  isolatedService.updatePreferences('biz-iso', 'user-1', {
    enabledChannels: ['in_app', 'web_push', 'email'],
    quietHours: {
      enabled: false,
      startHourLocal: 22,
      startMinuteLocal: 0,
      endHourLocal: 7,
      endMinuteLocal: 0,
      bypassForHighUrgency: true,
    },
  });
  isolatedService.registerPushSubscription({
    businessId: 'biz-iso',
    ownerUid: 'user-1',
    endpoint: 'https://fcm.googleapis.com/fcm/send/device-sub-abc123',
    p256dh: 'BOr7fakeKeyBase64EncodedValueForTest123456',
    auth: 'AuthSecretValue123',
    userConsentConfirmed: true,
  });

  const evalRes = await isolatedService.runMonitoringEvaluation({
    businessId: 'biz-iso',
    ownerUid: 'user-1',
    recipientEmail: 'founder@example.in',
    recordsOverride: [buildFixtureRecord({ id: 'rec-iso-1' })],
  });

  assert.equal(evalRes.summary.notificationsCreated, 1);
  assert.ok(evalRes.summary.channelErrors.length >= 1);
  const attempts = isolatedService.repository.listDeliveryAttempts('biz-iso', 'user-1');
  const inAppAttempt = attempts.find((a) => a.channel === 'in_app');
  const emailAttempt = attempts.find((a) => a.channel === 'email');
  assert.equal(inAppAttempt?.status, 'delivered');
  assert.equal(emailAttempt?.status, 'failed');
});

test('[FIXTURE] V, W, X, Y: Auth enforcement, cross-tenant RBAC isolation, sanitization, rate limiting & browser hygiene', async () => {
  const repo = new InMemoryMonitoringRepository();
  const service = createIsolatedMonitoringService({ repository: repo });
  const limiter = new EndpointRateLimiter(100);
  const verifyToken = buildVerifiedTokenStub('user-alpha', 'alpha@example.in');

  // Public catalog endpoints succeed without auth and contain zero tenant data
  const pubSectors = await handleMonitoringRequest(
    { method: 'GET', pathname: '/api/monitoring/sectors', searchParams: new URLSearchParams(), headers: {} },
    { service, rateLimiter: limiter, verifyToken },
  );
  assert.equal(pubSectors.status, 200);
  assert.equal(pubSectors.body.data.sectors.length, 18);

  // Unauthenticated private monitoring route -> 401
  const unauthProfile = await handleMonitoringRequest(
    {
      method: 'GET',
      pathname: '/api/monitoring/overview',
      searchParams: new URLSearchParams('businessId=biz-alpha'),
      headers: {},
    },
    { service, rateLimiter: limiter, verifyToken },
  );
  assert.equal(unauthProfile.status, 401);

  // User Alpha initializes biz-alpha
  const alphaOverview = await handleMonitoringRequest(
    {
      method: 'GET',
      pathname: '/api/monitoring/overview',
      searchParams: new URLSearchParams('businessId=biz-alpha'),
      headers: { authorization: 'Bearer token-alpha' },
    },
    { service, rateLimiter: limiter, verifyToken },
  );
  assert.equal(alphaOverview.status, 200);

  // User Beta tries to access biz-alpha -> 403 FORBIDDEN
  const betaTamper = await handleMonitoringRequest(
    {
      method: 'GET',
      pathname: '/api/monitoring/overview',
      searchParams: new URLSearchParams('businessId=biz-alpha'),
      headers: { authorization: 'Bearer token-beta' },
    },
    { service, rateLimiter: limiter, verifyToken },
  );
  assert.equal(betaTamper.status, 403);

  // XSS & unsafe protocol sanitization
  assert.equal(sanitizePlainText('<img src=x onerror=alert(1)>Safe Title', 80), 'Safe Title');

  // Rate limiting triggers HTTP 429 cleanly
  const tightLimiter = new EndpointRateLimiter(10);
  const nowMs = Date.now();
  for (let i = 0; i < 90; i += 1) {
    tightLimiter.check('10.1.1.1', 'mon:GET:sectors', 90, 60_000, nowMs);
  }
  const blockedRate = await handleMonitoringRequest(
    {
      method: 'GET',
      pathname: '/api/monitoring/sectors',
      searchParams: new URLSearchParams(),
      headers: {},
      clientIp: '10.1.1.1',
    },
    { service, rateLimiter: tightLimiter, verifyToken },
  );
  assert.equal(blockedRate.status, 429);

  // Browser static safety checks: no hardcoded secrets, same-origin SW check, explicit consent push flow
  const swContent = fs.readFileSync(path.join(REPO_ROOT, 'public/vepari-push-sw.js'), 'utf8');
  assert.match(swContent, /self\.location\.origin/);
  assert.match(swContent, /startsWith\('\/app'\)/);

  const clientApiContent = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/services/monitoring/monitoringApiClient.ts'),
    'utf8',
  );
  assert.equal(/WEB_PUSH_VAPID_PRIVATE_KEY|EMAIL_API_KEY/.test(clientApiContent), false);
  assert.match(clientApiContent, /userConsentConfirmed:\s*true/);
});

// ============================================================================
// PART B: LIVE UPSTREAM INTEGRATION TEST (Phase 03 -> Phase 04 End-to-End)
// ============================================================================

test('[LIVE] Z: Phase 03 real official feeds evaluate cleanly through Phase 04 Relevance Engine & Notification pipeline', async () => {
  const service = createIsolatedMonitoringService();
  service.upsertProfile('biz-live-in', 'user-live', {
    countryCode: 'IN',
    jurisdictionOrState: 'Maharashtra',
    businessSize: 'small',
    primarySector: 'export_import_trade',
    secondarySectors: ['manufacturing'],
    exportImportInvolvement: 'both',
    targetMarkets: ['IN', 'US', 'WLD'],
    regulatoryAndPolicyInterests: ['inflation', 'policy', 'trade', 'economy'],
  });
  service.updatePreferences('biz-live-in', 'user-live', {
    minimumRelevanceScore: 30,
    quietHours: {
      enabled: false,
      startHourLocal: 22,
      startMinuteLocal: 0,
      endHourLocal: 7,
      endMinuteLocal: 0,
      bypassForHighUrgency: true,
    },
  });
  service.createRule('biz-live-in', 'user-live', {
    name: 'Live Official Global & India Macro Watch',
    countries: ['IN', 'WLD', 'US'],
    minimumImportance: 'low',
    minimumRelevanceScore: 30,
    officialSourcesOnly: false,
    cooldownMinutes: 15,
  });

  const sectorFeed = await service.evaluateSectorIntelligenceFeed({
    businessId: 'biz-live-in',
    ownerUid: 'user-live',
    sectorId: 'export_import_trade',
  });

  assert.ok(sectorFeed.items.length > 0, 'Expected live Phase 03 records to evaluate against Phase 04 profile');
  for (const item of sectorFeed.items) {
    assert.ok(item.sourceUrl.startsWith('https://'));
    assert.ok(item.relevance.overallScore >= 0 && item.relevance.overallScore <= 100);
    assert.ok(item.relevance.explanationReasons.length >= 1);
  }

  const execution = await service.runMonitoringEvaluation({
    businessId: 'biz-live-in',
    ownerUid: 'user-live',
  });
  assert.ok(execution.summary.recordsInspected > 0);
  assert.ok(execution.summary.notificationsCreated >= 0);
});
