import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MARKET_DATA_PROVIDER_REGISTER,
  getProviderRegisterEntry,
} from '../server/market-data/dist/attribution/providerRegister.js';
import { MarketDataCache } from '../server/market-data/dist/caching/marketCache.js';
import {
  CoinGeckoCommercialAdapter,
  normalizeCoinGeckoMarketRow,
} from '../server/market-data/dist/providers/crypto/coinGeckoAdapter.js';
import {
  FrankfurterFxProvider,
  assessDailyFxFreshness,
} from '../server/market-data/dist/providers/fx/frankfurterProvider.js';
import {
  AlphaVantageCommercialAdapter,
  computeExchangeMarketStatus,
  normalizeAlphaVantageGlobalQuote,
} from '../server/market-data/dist/providers/securities/alphaVantageAdapter.js';
import { handleMarketDataRequest } from '../server/market-data/dist/routes/httpHandlers.js';
import {
  EndpointRateLimiter,
  assertAllowedOutboundUrl,
  sanitizeErrorMessage,
  verifyFirebaseIdToken,
} from '../server/market-data/dist/security/authAndLimits.js';
import { MarketDataService } from '../server/market-data/dist/services/marketDataService.js';
import {
  computePercentChange,
  convertMinorUnits,
  dividePositiveDecimals,
  parseDecimalToScaled,
} from '../server/market-data/dist/validation/decimalMath.js';
import {
  validateDateRange,
  validateIsoDate,
  validateIsoFiatCode,
} from '../server/market-data/dist/validation/marketValidation.js';

const REPO_ROOT = process.cwd();

// ============================================================================
// PART A: FIXTURE / DETERMINISTIC CONTRACT & SECURITY TESTS
// (Strictly separated from live-provider tests below)
// ============================================================================

test('[FIXTURE] decimal math computes exact scaled rates, conversions, and percent movements', () => {
  const scaled = parseDecimalToScaled('92.89', 8);
  assert.equal(scaled?.valueScaled, '9289000000');
  assert.equal(scaled?.decimal, '92.89');

  const inv = dividePositiveDecimals('1', '92.89', 8);
  assert.equal(inv?.decimal, '0.01076542');

  // Convert 100.00 USD (10000 minor) to INR (2 decimals) at 92.89
  const usdToInr = convertMinorUnits(10_000n, 2, 2, '92.89');
  assert.equal(usdToInr?.convertedMinorUnits, 928_900n);
  assert.equal(usdToInr?.convertedDecimal, '9289');
  assert.equal(usdToInr?.roundingApplied, false);

  // Convert 100.00 INR (10000 minor, 2 decimals) to JPY (0 decimals) at 1.7434
  const inrToJpy = convertMinorUnits(10_000n, 2, 0, '1.7434');
  assert.equal(inrToJpy?.convertedMinorUnits, 174n);
  assert.equal(inrToJpy?.convertedDecimal, '174');
  assert.equal(inrToJpy?.roundingApplied, true);

  // Convert 10.000 KWD (10000 minor, 3 decimals) to INR (2 decimals) at 270.5
  const kwdToInr = convertMinorUnits(10_000n, 3, 2, '270.5');
  assert.equal(kwdToInr?.convertedMinorUnits, 270_500n);
  assert.equal(kwdToInr?.convertedDecimal, '2705');

  assert.equal(computePercentChange('100', '105'), '5');
  assert.equal(computePercentChange('100', '97.25'), '-2.75');
  assert.equal(computePercentChange('0', '10'), null);
});

test('[FIXTURE] FX validation rejects historical, non-fiat, and invalid currency codes/dates', () => {
  assert.equal(validateIsoFiatCode('INR'), 'INR');
  assert.equal(validateIsoFiatCode('usd'), 'USD');
  assert.equal(validateIsoFiatCode('XCG'), 'XCG');
  assert.equal(validateIsoFiatCode('ZWG'), 'ZWG');
  assert.equal(validateIsoFiatCode('BGN'), null); // retired 2026-01-01
  assert.equal(validateIsoFiatCode('ANG'), null); // retired
  assert.equal(validateIsoFiatCode('XAU'), null); // precious metal
  assert.equal(validateIsoFiatCode('ZZZ'), null);

  assert.equal(validateIsoDate('2026-01-15'), '2026-01-15');
  assert.equal(validateIsoDate('2026-02-30'), null);
  assert.equal(validateIsoDate('1990-01-01'), null);
  assert.ok(validateDateRange('2025-12-01', '2025-12-05'));
  assert.equal(validateDateRange('2025-12-05', '2025-12-01'), null);
  assert.equal(validateDateRange('2020-01-01', '2025-01-01'), null); // >366 days

  // Freshness classification
  const fresh = assessDailyFxFreshness('2026-12-24', Date.parse('2026-12-27T12:00:00Z'));
  assert.equal(fresh.freshness, 'fresh');
  const stale = assessDailyFxFreshness('2026-12-15', Date.parse('2026-12-27T12:00:00Z'));
  assert.equal(stale.freshness, 'stale');
  assert.ok(stale.staleWarning);
});

test('[FIXTURE] provider register accurately documents commercial licensing and blockers', () => {
  assert.ok(MARKET_DATA_PROVIDER_REGISTER.length >= 8);
  assert.equal(getProviderRegisterEntry('frankfurter-ecb')?.commercialUseAllowed, true);
  assert.equal(getProviderRegisterEntry('frankfurter-ecb')?.status, 'active');
  assert.equal(getProviderRegisterEntry('coingecko-commercial')?.commercialUseAllowed, false);
  assert.equal(getProviderRegisterEntry('coingecko-commercial')?.status, 'blocked_by_external_dependency');
  assert.equal(getProviderRegisterEntry('alpha-vantage-commercial')?.commercialUseAllowed, false);
  assert.equal(getProviderRegisterEntry('alpha-vantage-commercial')?.status, 'blocked_by_external_dependency');
  assert.equal(getProviderRegisterEntry('fbil-reference')?.status, 'blocked_by_external_dependency');
  assert.equal(getProviderRegisterEntry('nse-bse-authorised-vendor')?.status, 'blocked_by_external_dependency');
});

test('[FIXTURE] crypto adapter gates commercial access and normalizes valid/invalid payloads', async () => {
  const blocked = new CoinGeckoCommercialAdapter({ apiKey: '', commercialLicenseConfirmed: false });
  assert.equal(blocked.isConfigured(), false);
  await assert.rejects(
    () => blocked.getTopMarkets(),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );

  // Even with API key, must confirm commercial license (blocks free Demo abuse)
  const unconfirmed = new CoinGeckoCommercialAdapter({ apiKey: 'demo-key', commercialLicenseConfirmed: false });
  await assert.rejects(
    () => unconfirmed.getTopMarkets(),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );

  const normalized = normalizeCoinGeckoMarketRow(
    {
      id: 'bitcoin',
      symbol: 'btc',
      name: 'Bitcoin',
      image: 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png',
      current_price: 95123.45,
      market_cap: 1880000000000,
      market_cap_rank: 1,
      total_volume: 42000000000,
      price_change_percentage_24h: 2.34,
      circulating_supply: 19800000,
      max_supply: 21000000,
      last_updated: '2026-12-27T12:00:00Z',
    },
    'usd',
    '2026-12-27T12:01:00Z',
    'https://pro-api.coingecko.com/api/v3/coins/markets',
  );
  assert.equal(normalized?.assetId, 'bitcoin');
  assert.equal(normalized?.symbol, 'BTC');
  assert.equal(normalized?.priceUsdDecimal, '95123.45');
  assert.equal(normalized?.marketCapRank, 1);
  assert.equal(normalized?.envelope.instrumentType, 'crypto_asset');

  // Invalid/negative prices must be rejected
  assert.equal(
    normalizeCoinGeckoMarketRow(
      { id: 'bad', symbol: 'BAD', name: 'Bad', current_price: -5 },
      'usd',
      '2026-12-27T12:01:00Z',
      'test',
    ),
    null,
  );
});

test('[FIXTURE] securities adapter gates commercial access, labels EOD, and computes exchange session status', async () => {
  const blocked = new AlphaVantageCommercialAdapter({ apiKey: '', commercialLicenseConfirmed: false });
  assert.equal(blocked.isConfigured(), false);
  await assert.rejects(
    () => blocked.getGlobalQuote('RELIANCE.BSE'),
    (err) => err?.payload?.code === 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  );

  // NSE weekday 10:30 IST = 05:00 UTC -> open
  assert.equal(
    computeExchangeMarketStatus('NSE', new Date('2026-12-28T05:00:00Z')).status,
    'open',
  );
  // NSE Sunday -> closed
  assert.equal(
    computeExchangeMarketStatus('NSE', new Date('2026-12-27T05:00:00Z')).status,
    'closed',
  );

  const normalized = normalizeAlphaVantageGlobalQuote(
    {
      'Global Quote': {
        '01. symbol': 'RELIANCE.BSE',
        '02. open': '1250.0000',
        '03. high': '1265.5000',
        '04. low': '1245.1000',
        '05. price': '1260.2500',
        '06. volume': '4512300',
        '07. latest trading day': '2026-12-24',
        '08. previous close': '1248.0000',
        '09. change': '12.2500',
        '10. change percent': '0.9816%',
      },
    },
    { symbol: 'RELIANCE.BSE', name: 'Reliance Industries', exchangeCode: 'BSE', countryCode: 'IN', tradingCurrency: 'INR' },
    '2026-12-27T12:00:00Z',
    'https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=RELIANCE.BSE',
  );
  assert.equal(normalized?.envelope.dataClassification, 'end_of_day');
  assert.equal(normalized?.envelope.valueDecimal, '1260.25');
  assert.equal(normalized?.tradingCurrency, 'INR');
  assert.equal(normalized?.exchangeCode, 'BSE');
  assert.equal(normalized?.changePercent, '0.98');
});

test('[FIXTURE] cache deduplicates concurrent requests, serves explicit stale fallback on outage, and trips circuit breaker', async () => {
  const cache = new MarketDataCache({ maxEntries: 10, failureThreshold: 2, circuitCooldownMs: 60_000 });
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return { rate: '92.89' };
  };

  // Concurrent stampede -> exactly 1 upstream fetch
  const [a, b, c] = await Promise.all([
    cache.getOrFetch({ providerId: 'fx-test', key: 'k1', ttlMs: 100, maxStaleMs: 5_000 }, fetcher),
    cache.getOrFetch({ providerId: 'fx-test', key: 'k1', ttlMs: 100, maxStaleMs: 5_000 }, fetcher),
    cache.getOrFetch({ providerId: 'fx-test', key: 'k1', ttlMs: 100, maxStaleMs: 5_000 }, fetcher),
  ]);
  assert.equal(calls, 1);
  assert.equal(a.value.rate, '92.89');
  assert.equal(b.value.rate, '92.89');
  assert.equal(c.value.rate, '92.89');

  // After TTL expires, upstream failure serves last-known-good marked stale=true
  await new Promise((r) => setTimeout(r, 120));
  const failFetcher = async () => {
    throw Object.assign(new Error('upstream 503'), { code: 'PROVIDER_OUTAGE' });
  };
  const staleRes = await cache.getOrFetch(
    { providerId: 'fx-test', key: 'k1', ttlMs: 100, maxStaleMs: 5_000 },
    failFetcher,
  );
  assert.equal(staleRes.stale, true);
  assert.equal(staleRes.value.rate, '92.89');

  // Second failure opens circuit breaker
  await assert.rejects(() =>
    cache.getOrFetch({ providerId: 'fx-test', key: 'k-missing', ttlMs: 100, maxStaleMs: 100 }, failFetcher),
  );
  const health = cache.getHealthSnapshot('fx-test', 'active');
  assert.equal(health.circuitState, 'open');
  assert.equal(health.status, 'unavailable');
});

test('[FIXTURE] security controls block arbitrary URLs, rate-limit floods, verify tokens, and prevent secret leakage', async () => {
  // Outbound host allowlist
  assert.ok(assertAllowedOutboundUrl('https://api.frankfurter.dev/v2/rate/INR/USD'));
  assert.throws(() => assertAllowedOutboundUrl('http://api.frankfurter.dev/v2/rate/INR/USD'));
  assert.throws(() => assertAllowedOutboundUrl('https://169.254.169.254/latest/meta-data'));
  assert.throws(() => assertAllowedOutboundUrl('https://evil.example.com/steal'));

  // Secret redaction
  const redacted = sanitizeErrorMessage('GET https://www.alphavantage.co/query?apikey=SECRET123 failed with Bearer eyJhbGc.abc.def');
  assert.equal(redacted.includes('SECRET123'), false);
  assert.equal(redacted.includes('eyJhbGc'), false);

  // Rate limiter
  const limiter = new EndpointRateLimiter(10);
  assert.equal(limiter.check('1.2.3.4', 'fx/latest', 2, 60_000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 'fx/latest', 2, 60_000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 'fx/latest', 2, 60_000).allowed, false);

  // Missing / malformed / invalid token checks on private endpoint
  assert.equal((await verifyFirebaseIdToken(undefined)).error?.code, 'UNAUTHORIZED');
  assert.equal((await verifyFirebaseIdToken('Bearer not-a-jwt')).error?.code, 'UNAUTHORIZED');

  const svc = new MarketDataService({
    fx: { cache: new MarketDataCache(), enableCbuaeFallback: false },
    crypto: { apiKey: '', commercialLicenseConfirmed: false },
    securities: { apiKey: '', commercialLicenseConfirmed: false },
  });

  // HTTP handler blocks arbitrary URL/key injection params
  const injectRes = await handleMarketDataRequest(
    {
      method: 'GET',
      pathname: '/api/market/fx/latest',
      searchParams: new URLSearchParams({ url: 'https://evil.example.com' }),
      headers: {},
      clientIp: '10.0.0.1',
    },
    { service: svc, rateLimiter: new EndpointRateLimiter() },
  );
  assert.equal(injectRes.status, 400);
  assert.equal(injectRes.body.error?.code, 'INVALID_PARAMETER');

  // Private endpoint rejects unauthenticated caller
  const privRes = await handleMarketDataRequest(
    {
      method: 'GET',
      pathname: '/api/market/private/session',
      searchParams: new URLSearchParams(),
      headers: {},
      clientIp: '10.0.0.1',
    },
    { service: svc, rateLimiter: new EndpointRateLimiter() },
  );
  assert.equal(privRes.status, 401);

  // Ensure no server-only secret env names appear in browser code
  const webMarketFiles = [
    'apps/web/src/services/market/marketApiClient.ts',
    'apps/web/src/components/market/MarketAttributionBanner.tsx',
    'apps/web/src/components/market/FxPanel.tsx',
    'apps/web/src/components/market/CryptoPanel.tsx',
    'apps/web/src/components/market/SecuritiesPanel.tsx',
    'apps/web/src/pages/app/MarketsPage.tsx',
  ];
  for (const rel of webMarketFiles) {
    const content = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.doesNotMatch(
      content,
      /COINGECKO_API_KEY|ALPHA_VANTAGE_API_KEY|COINMARKETCAP_API_KEY|api\.frankfurter\.dev|pro-api\.coingecko\.com|alphavantage\.co|dangerouslySetInnerHTML/i,
      `Disallowed secret/direct provider reference in browser file ${rel}`,
    );
  }

  // Ensure .env.example defines market keys without VITE_ prefix
  const envExample = fs.readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8');
  assert.doesNotMatch(envExample, /^VITE_.*(COINGECKO|ALPHA_VANTAGE|COINMARKETCAP|INDIA_SECURITIES)/m);
  assert.match(envExample, /^COINGECKO_API_KEY=$/m);
  assert.match(envExample, /^ALPHA_VANTAGE_API_KEY=$/m);
});

// ============================================================================
// PART B: LIVE PROVIDER INTEGRATION TESTS
// Calls genuine external https://api.frankfurter.dev/v2 (no mocking!)
// ============================================================================

test('[LIVE] Frankfurter v2 ECB returns real INR/USD, USD/INR, EUR/INR reference rates and history', async () => {
  const fx = new FrankfurterFxProvider({ cache: new MarketDataCache() });

  const inrUsd = await fx.getRate('INR', 'USD');
  assert.equal(inrUsd.base, 'INR');
  assert.equal(inrUsd.quote, 'USD');
  assert.equal(inrUsd.envelope.providerId, 'frankfurter-ecb');
  assert.equal(inrUsd.derivedCrossRate, true);
  assert.equal(inrUsd.derivedViaCurrency, 'EUR');
  assert.equal(inrUsd.envelope.dataClassification, 'derived_cross_rate');
  assert.ok(Number(inrUsd.rateDecimal) > 0 && Number(inrUsd.rateDecimal) < 1);
  assert.match(inrUsd.rateDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(inrUsd.envelope.attribution.modificationNotice?.includes('EUR'));

  const usdInr = await fx.getRate('USD', 'INR');
  assert.ok(Number(usdInr.rateDecimal) > 50 && Number(usdInr.rateDecimal) < 150);

  const eurInr = await fx.getRate('EUR', 'INR');
  assert.equal(eurInr.derivedCrossRate, false);
  assert.equal(eurInr.envelope.dataClassification, 'reference_rate');
  assert.ok(Number(eurInr.rateDecimal) > 60 && Number(eurInr.rateDecimal) < 160);

  // Historical range
  const history = await fx.getHistory('EUR', 'INR', '2025-12-01', '2025-12-05');
  assert.ok(history.points.length >= 4);
  assert.ok(history.summary);
  assert.equal(history.providerId, 'frankfurter-ecb');
});

test('[LIVE] Frankfurter v2 CBUAE fallback resolves INR/AED which ECB does not publish', async () => {
  const fx = new FrankfurterFxProvider({ cache: new MarketDataCache(), enableCbuaeFallback: true });
  const inrAed = await fx.getRate('INR', 'AED');
  assert.equal(inrAed.base, 'INR');
  assert.equal(inrAed.quote, 'AED');
  assert.equal(inrAed.envelope.providerId, 'frankfurter-cbuae');
  assert.equal(inrAed.envelope.licenceStatus, 'commercial_permitted_with_third_party_notice');
  assert.ok(Number(inrAed.rateDecimal) > 0 && Number(inrAed.rateDecimal) < 1);
});

test('[LIVE] MarketDataService end-to-end overview returns live FX plus honest blocked crypto/securities status', async () => {
  const service = new MarketDataService({
    cache: new MarketDataCache(),
    crypto: { apiKey: '', commercialLicenseConfirmed: false },
    securities: { apiKey: '', commercialLicenseConfirmed: false },
  });
  const overview = await service.getOverview();
  assert.equal(overview.defaultBusinessCurrency, 'INR');
  assert.equal(overview.defaultReferenceCurrency, 'USD');
  assert.equal(overview.fx.status, 'active');
  assert.ok(overview.fx.rates.length >= 8);
  assert.equal(overview.crypto.status, 'blocked_by_external_dependency');
  assert.equal(overview.crypto.assets.length, 0);
  assert.equal(overview.securities.status, 'blocked_by_external_dependency');
  assert.equal(overview.securities.marketSessions.length, 5);
});
