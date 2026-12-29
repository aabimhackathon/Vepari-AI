import { buildAttribution } from '../../attribution/providerRegister.js';
import { MarketDataCache, sharedMarketCache } from '../../caching/marketCache.js';
import type {
  CryptoAssetMarketRecord,
  MarketObservationEnvelope,
} from '../../contracts/types.js';
import { MarketDataError, assertAllowedOutboundUrl } from '../../security/authAndLimits.js';
import { parseDecimalToScaled } from '../../validation/decimalMath.js';
import { validateBoundedInteger, validateCryptoAssetId, validateSearchQuery } from '../../validation/marketValidation.js';

const PRO_BASE_URL = 'https://pro-api.coingecko.com/api/v3';
const MARKETS_TTL_MS = 5 * 60 * 1_000;
const MARKETS_MAX_STALE_MS = 30 * 60 * 1_000;
const RISK_DISCLOSURE =
  'Cryptocurrency prices are highly volatile and unregulated in many jurisdictions. Informational reference only; not investment advice or an endorsement.';

export interface CoinGeckoAdapterConfig {
  readonly apiKey?: string;
  readonly baseUrl?: string;
  readonly commercialLicenseConfirmed?: boolean;
  readonly cache?: MarketDataCache;
  readonly fetcher?: typeof fetch;
}

interface RawCoinGeckoMarketRow {
  id?: unknown;
  symbol?: unknown;
  name?: unknown;
  image?: unknown;
  current_price?: unknown;
  market_cap?: unknown;
  market_cap_rank?: unknown;
  total_volume?: unknown;
  price_change_percentage_24h?: unknown;
  price_change_percentage_7d_in_currency?: unknown;
  price_change_percentage_30d_in_currency?: unknown;
  circulating_supply?: unknown;
  total_supply?: unknown;
  max_supply?: unknown;
  last_updated?: unknown;
}

function asNonNegativeDecimal(value: unknown, scale: number = 8): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return parseDecimalToScaled(value, scale)?.decimal ?? null;
}

function asSignedDecimal(value: unknown, scale: number = 2): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return parseDecimalToScaled(value, scale)?.decimal ?? null;
}

export function normalizeCoinGeckoMarketRow(
  row: unknown,
  vsCurrency: 'usd' | 'inr',
  retrievedAt: string,
  sourceReference: string,
  stale: boolean = false,
): CryptoAssetMarketRecord | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const raw = row as RawCoinGeckoMarketRow;

  const assetId = validateCryptoAssetId(raw.id);
  const symbol = typeof raw.symbol === 'string' && raw.symbol.trim() ? raw.symbol.trim().toUpperCase() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  const priceScaled =
    typeof raw.current_price === 'number' && Number.isFinite(raw.current_price) && raw.current_price > 0
      ? parseDecimalToScaled(raw.current_price, 8)
      : null;

  if (!assetId || !symbol || !name || !priceScaled) return null;

  const obsTime =
    typeof raw.last_updated === 'string' && !Number.isNaN(Date.parse(raw.last_updated))
      ? raw.last_updated
      : retrievedAt;
  const attribution = buildAttribution('coingecko-commercial');
  const quoteCode = vsCurrency.toUpperCase();

  const envelope: MarketObservationEnvelope = Object.freeze({
    instrumentId: `crypto:${assetId}`,
    instrumentType: 'crypto_asset',
    providerId: 'coingecko-commercial',
    providerSymbol: symbol,
    baseCurrency: symbol,
    quoteCurrency: quoteCode,
    valueScaled: priceScaled.valueScaled,
    scale: priceScaled.scale,
    valueDecimal: priceScaled.decimal,
    unit: `${quoteCode} per 1 ${symbol}`,
    observationTime: obsTime,
    retrievedAt,
    publishedAt: obsTime,
    freshness: stale ? 'stale' : 'fresh',
    dataClassification: 'market_quote',
    marketStatus: 'open',
    attribution,
    licenceStatus: 'commercial_permitted_with_attribution',
    sourceReference,
    staleWarning: stale
      ? 'Serving last-known-good cached crypto quote due to temporary provider unavailability.'
      : null,
  });

  const imageUrl =
    typeof raw.image === 'string' && raw.image.startsWith('https://') ? raw.image : null;

  return Object.freeze({
    envelope,
    assetId,
    name,
    symbol,
    imageUrl,
    network: null,
    contractAddress: null,
    assetClassification:
      symbol === 'USDT' || symbol === 'USDC' || symbol === 'DAI'
        ? 'stablecoin'
        : assetId === 'bitcoin' || assetId === 'ethereum' || assetId === 'solana'
          ? 'layer_1'
          : 'unknown',
    tradingPairs: Object.freeze([`${symbol}/USD`, `${symbol}/INR`]),
    exchangeAvailability: Object.freeze([]),
    priceUsdDecimal: vsCurrency === 'usd' ? priceScaled.decimal : null,
    priceInrDecimal: vsCurrency === 'inr' ? priceScaled.decimal : null,
    marketCapUsdDecimal: vsCurrency === 'usd' ? asNonNegativeDecimal(raw.market_cap, 2) : null,
    volume24hUsdDecimal: vsCurrency === 'usd' ? asNonNegativeDecimal(raw.total_volume, 2) : null,
    change24hPercent: asSignedDecimal(raw.price_change_percentage_24h, 2),
    change7dPercent: asSignedDecimal(raw.price_change_percentage_7d_in_currency, 2),
    change30dPercent: asSignedDecimal(raw.price_change_percentage_30d_in_currency, 2),
    circulatingSupplyDecimal: asNonNegativeDecimal(raw.circulating_supply, 4),
    totalSupplyDecimal: asNonNegativeDecimal(raw.total_supply, 4),
    maxSupplyDecimal: asNonNegativeDecimal(raw.max_supply, 4),
    marketCapRank:
      typeof raw.market_cap_rank === 'number' && Number.isInteger(raw.market_cap_rank) && raw.market_cap_rank > 0
        ? raw.market_cap_rank
        : null,
    riskDisclosure: RISK_DISCLOSURE,
  });
}

/**
 * Commercial CoinGecko Pro adapter.
 *
 * Strictly enforces commercial license confirmation + paid Pro API key + host allowlist.
 * Never silently falls back to CoinGecko's free Demo tier (which prohibits commercial use).
 */
export class CoinGeckoCommercialAdapter {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly commercialLicenseConfirmed: boolean;
  private readonly cache: MarketDataCache;
  private readonly fetcher: typeof fetch;

  constructor(config: CoinGeckoAdapterConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.COINGECKO_API_KEY ?? '').trim();
    this.baseUrl = (config.baseUrl ?? process.env.COINGECKO_API_BASE_URL ?? PRO_BASE_URL).replace(
      /\/+$/,
      '',
    );
    this.commercialLicenseConfirmed =
      config.commercialLicenseConfirmed ??
      process.env.COINGECKO_COMMERCIAL_LICENSE_CONFIRMED === 'true';
    this.cache = config.cache ?? sharedMarketCache;
    this.fetcher = config.fetcher ?? fetch;
  }

  private assertCommercialAccess(): void {
    if (!this.apiKey || !this.commercialLicenseConfirmed) {
      throw new MarketDataError(
        {
          code: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
          providerId: 'coingecko-commercial',
          message:
            'Cryptocurrency market feed is disabled: CoinGecko free Demo plans exclude commercial production use. Provide a paid commercial API key and license confirmation.',
          requiredAction:
            'Set COINGECKO_API_KEY and COINGECKO_COMMERCIAL_LICENSE_CONFIRMED=true in server environment variables.',
        },
        503,
      );
    }
    assertAllowedOutboundUrl(`${this.baseUrl}/ping`);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.commercialLicenseConfirmed);
  }

  async getTopMarkets(options?: {
    readonly vsCurrency?: 'usd' | 'inr';
    readonly page?: number;
    readonly perPage?: number;
  }): Promise<{ readonly assets: readonly CryptoAssetMarketRecord[]; readonly cacheHit: boolean; readonly stale: boolean }> {
    this.assertCommercialAccess();
    const vsCurrency: 'usd' | 'inr' = options?.vsCurrency === 'inr' ? 'inr' : 'usd';
    const page = validateBoundedInteger(options?.page, 1, 1, 10);
    const perPage = validateBoundedInteger(options?.perPage, 20, 1, 50);

    const cacheKey = `crypto:markets:${vsCurrency}:${page}:${perPage}`;
    const result = await this.cache.getOrFetch(
      {
        providerId: 'coingecko-commercial',
        key: cacheKey,
        ttlMs: MARKETS_TTL_MS,
        maxStaleMs: MARKETS_MAX_STALE_MS,
      },
      async () => {
        const url = new URL(`${this.baseUrl}/coins/markets`);
        url.searchParams.set('vs_currency', vsCurrency);
        url.searchParams.set('order', 'market_cap_desc');
        url.searchParams.set('per_page', String(perPage));
        url.searchParams.set('page', String(page));
        url.searchParams.set('price_change_percentage', '24h,7d,30d');
        assertAllowedOutboundUrl(url.toString());

        const res = await this.fetcher(url.toString(), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'x-cg-pro-api-key': this.apiKey,
          },
          signal: AbortSignal.timeout(8_000),
        });
        if (res.status === 429) {
          throw new MarketDataError(
            { code: 'RATE_LIMITED', providerId: 'coingecko-commercial', message: 'CoinGecko rate limit reached.', retryAfterSeconds: 60 },
            429,
          );
        }
        if (!res.ok) {
          throw new MarketDataError(
            { code: 'PROVIDER_OUTAGE', providerId: 'coingecko-commercial', message: `CoinGecko returned HTTP ${res.status}.` },
            502,
          );
        }
        const payload = (await res.json()) as unknown;
        if (!Array.isArray(payload)) {
          throw new MarketDataError(
            { code: 'INVALID_PROVIDER_RESPONSE', providerId: 'coingecko-commercial', message: 'Malformed crypto markets payload.' },
            502,
          );
        }
        const retrievedAt = new Date().toISOString();
        const normalized = payload
          .map((row) => normalizeCoinGeckoMarketRow(row, vsCurrency, retrievedAt, url.toString(), false))
          .filter((item): item is CryptoAssetMarketRecord => item !== null);
        if (payload.length > 0 && normalized.length === 0) {
          throw new MarketDataError(
            { code: 'INVALID_PROVIDER_RESPONSE', providerId: 'coingecko-commercial', message: 'No valid crypto assets in provider response.' },
            502,
          );
        }
        return normalized;
      },
    );

    const assets = result.stale
      ? result.value.map((a) => ({
          ...a,
          envelope: { ...a.envelope, freshness: 'stale' as const, staleWarning: 'Serving cached crypto market snapshot.' },
        }))
      : result.value;

    return { assets, cacheHit: result.cacheHit, stale: result.stale };
  }

  async getAssetById(assetIdInput: string): Promise<CryptoAssetMarketRecord> {
    this.assertCommercialAccess();
    const assetId = validateCryptoAssetId(assetIdInput);
    if (!assetId) {
      throw new MarketDataError({ code: 'INVALID_PARAMETER', message: 'Invalid crypto asset ID.' }, 400);
    }
    const { assets } = await this.getTopMarkets({ vsCurrency: 'usd', page: 1, perPage: 50 });
    const match = assets.find((a) => a.assetId === assetId);
    if (!match) {
      throw new MarketDataError(
        { code: 'NOT_FOUND', providerId: 'coingecko-commercial', message: `Crypto asset ${assetId} not found in top market snapshot.` },
        404,
      );
    }
    return match;
  }

  async searchAssets(queryInput: string): Promise<readonly CryptoAssetMarketRecord[]> {
    this.assertCommercialAccess();
    const query = validateSearchQuery(queryInput);
    if (!query) {
      throw new MarketDataError({ code: 'INVALID_PARAMETER', message: 'Invalid search query.' }, 400);
    }
    const lowered = query.toLowerCase();
    const { assets } = await this.getTopMarkets({ vsCurrency: 'usd', page: 1, perPage: 50 });
    return assets.filter(
      (a) =>
        a.assetId.includes(lowered) ||
        a.name.toLowerCase().includes(lowered) ||
        a.symbol.toLowerCase().includes(lowered),
    );
  }
}
