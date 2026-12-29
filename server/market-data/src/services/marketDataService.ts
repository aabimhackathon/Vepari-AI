import {
  ACTIVE_FIAT_CURRENCIES,
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_REFERENCE_CURRENCY,
} from '../../../../packages/global-registry/dist/index.js';
import { MARKET_DATA_PROVIDER_REGISTER } from '../attribution/providerRegister.js';
import { MarketDataCache, sharedMarketCache } from '../caching/marketCache.js';
import type {
  CryptoAssetMarketRecord,
  FxConversionResult,
  FxHistoryResponse,
  FxRateObservation,
  ProviderHealthSnapshot,
  ProviderRegisterEntry,
  SecurityQuoteObservation,
} from '../contracts/types.js';
import {
  CoinGeckoCommercialAdapter,
  type CoinGeckoAdapterConfig,
} from '../providers/crypto/coinGeckoAdapter.js';
import {
  FrankfurterFxProvider,
  type FrankfurterProviderOptions,
} from '../providers/fx/frankfurterProvider.js';
import {
  AlphaVantageCommercialAdapter,
  computeExchangeMarketStatus,
  type AlphaVantageAdapterConfig,
} from '../providers/securities/alphaVantageAdapter.js';
import { MarketDataError } from '../security/authAndLimits.js';
import { convertMinorUnits } from '../validation/decimalMath.js';
import {
  validateIsoFiatCode,
  validatePositiveAmountForCurrency,
} from '../validation/marketValidation.js';

export const DEFAULT_MAJOR_QUOTES: readonly string[] = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AED',
  'SGD',
  'CAD',
  'AUD',
  'CHF',
  'CNY',
  'HKD',
];

export interface MarketOverviewPayload {
  readonly defaultBusinessCurrency: string;
  readonly defaultReferenceCurrency: string;
  readonly supportedFiatCount: number;
  readonly fx: {
    readonly status: 'active' | 'degraded' | 'unavailable';
    readonly base: string;
    readonly rates: readonly FxRateObservation[];
    readonly error: string | null;
  };
  readonly crypto: {
    readonly status: 'active' | 'blocked_by_external_dependency';
    readonly assets: readonly CryptoAssetMarketRecord[];
    readonly message: string | null;
    readonly requiredAction: string | null;
  };
  readonly securities: {
    readonly status: 'active' | 'blocked_by_external_dependency';
    readonly marketSessions: readonly {
      readonly exchangeCode: string;
      readonly countryCode: string;
      readonly timezone: string;
      readonly sessionStatus: string;
    }[];
    readonly trackedIndicesCatalog: readonly {
      readonly id: string;
      readonly name: string;
      readonly exchangeCode: string;
      readonly countryCode: string;
      readonly tradingCurrency: string;
      readonly status: 'blocked_by_external_dependency';
    }[];
    readonly message: string | null;
    readonly requiredAction: string | null;
  };
  readonly providers: readonly ProviderRegisterEntry[];
  readonly health: readonly ProviderHealthSnapshot[];
}

export class MarketDataService {
  private readonly fxProvider: FrankfurterFxProvider;
  private readonly cryptoAdapter: CoinGeckoCommercialAdapter;
  private readonly securitiesAdapter: AlphaVantageCommercialAdapter;
  private readonly cache: MarketDataCache;

  constructor(options?: {
    readonly fx?: FrankfurterProviderOptions;
    readonly crypto?: CoinGeckoAdapterConfig;
    readonly securities?: AlphaVantageAdapterConfig;
    readonly cache?: MarketDataCache;
  }) {
    this.cache = options?.cache ?? sharedMarketCache;
    this.fxProvider = new FrankfurterFxProvider({ ...options?.fx, cache: this.cache });
    this.cryptoAdapter = new CoinGeckoCommercialAdapter({ ...options?.crypto, cache: this.cache });
    this.securitiesAdapter = new AlphaVantageCommercialAdapter({
      ...options?.securities,
      cache: this.cache,
    });
  }

  getProviderRegister(): readonly ProviderRegisterEntry[] {
    return MARKET_DATA_PROVIDER_REGISTER.map((entry) => {
      if (entry.id === 'coingecko-commercial' && this.cryptoAdapter.isConfigured()) {
        return { ...entry, commercialUseAllowed: true, status: 'active' as const };
      }
      if (entry.id === 'alpha-vantage-commercial' && this.securitiesAdapter.isConfigured()) {
        return { ...entry, commercialUseAllowed: true, status: 'active' as const };
      }
      return entry;
    });
  }

  getProviderHealth(): readonly ProviderHealthSnapshot[] {
    return this.getProviderRegister().map((entry) =>
      this.cache.getHealthSnapshot(entry.id, entry.status),
    );
  }

  getSupportedCurrencies(): readonly {
    readonly code: string;
    readonly name: string;
    readonly symbol: string | null;
    readonly minorUnit: number | null;
  }[] {
    return ACTIVE_FIAT_CURRENCIES.map((c) => ({
      code: c.code,
      name: c.name,
      symbol: c.symbol,
      minorUnit: c.minorUnit,
    }));
  }

  async getFxLatest(baseInput?: string, quotesInput?: readonly string[]): Promise<readonly FxRateObservation[]> {
    const base = baseInput ?? DEFAULT_BUSINESS_CURRENCY;
    const quotes = quotesInput && quotesInput.length > 0 ? quotesInput : DEFAULT_MAJOR_QUOTES;
    return this.fxProvider.getLatestTable(base, quotes);
  }

  async getFxRate(base: string, quote: string, date?: string | null): Promise<FxRateObservation> {
    return this.fxProvider.getRate(base, quote, date);
  }

  async getFxHistory(base: string, quote: string, from: string, to: string): Promise<FxHistoryResponse> {
    return this.fxProvider.getHistory(base, quote, from, to);
  }

  async convertFxAmount(
    fromInput: string,
    toInput: string,
    amountInput: string | number,
    dateInput?: string | null,
  ): Promise<FxConversionResult> {
    const fromCurrency = validateIsoFiatCode(fromInput);
    const toCurrency = validateIsoFiatCode(toInput);
    if (!fromCurrency || !toCurrency) {
      throw new MarketDataError(
        { code: 'UNSUPPORTED_CURRENCY', message: 'Both source and target must be active ISO 4217 fiat currencies.' },
        400,
      );
    }

    const parsedAmount = validatePositiveAmountForCurrency(fromCurrency, amountInput);
    if (!parsedAmount) {
      throw new MarketDataError(
        {
          code: 'INVALID_PARAMETER',
          message: `Amount is invalid or exceeds minor-unit precision for ${fromCurrency}.`,
        },
        400,
      );
    }

    const toRecord = ACTIVE_FIAT_CURRENCIES.find((c) => c.code === toCurrency);
    const toMinorUnit = toRecord?.minorUnit ?? 2;

    const rate = await this.fxProvider.getRate(fromCurrency, toCurrency, dateInput);
    const converted = convertMinorUnits(
      parsedAmount.minorUnits,
      parsedAmount.minorUnit,
      toMinorUnit,
      rate.rateDecimal,
    );
    if (!converted) {
      throw new MarketDataError(
        { code: 'INVALID_PROVIDER_RESPONSE', message: 'Conversion failed due to invalid rate.' },
        502,
      );
    }

    return Object.freeze({
      fromCurrency,
      toCurrency,
      fromMinorUnit: parsedAmount.minorUnit,
      toMinorUnit,
      inputAmountDecimal: parsedAmount.decimal,
      inputMinorUnits: parsedAmount.minorUnits.toString(),
      convertedAmountDecimal: converted.convertedDecimal,
      convertedMinorUnits: converted.convertedMinorUnits.toString(),
      roundingApplied: converted.roundingApplied,
      rate,
    });
  }

  async getCryptoMarkets(options?: {
    readonly vsCurrency?: 'usd' | 'inr';
    readonly page?: number;
    readonly perPage?: number;
  }): Promise<{ readonly assets: readonly CryptoAssetMarketRecord[]; readonly cacheHit: boolean; readonly stale: boolean }> {
    return this.cryptoAdapter.getTopMarkets(options);
  }

  async getCryptoAsset(assetId: string): Promise<CryptoAssetMarketRecord> {
    return this.cryptoAdapter.getAssetById(assetId);
  }

  async searchCrypto(query: string): Promise<readonly CryptoAssetMarketRecord[]> {
    return this.cryptoAdapter.searchAssets(query);
  }

  async getSecurityQuote(symbol: string): Promise<SecurityQuoteObservation> {
    return this.securitiesAdapter.getGlobalQuote(symbol);
  }

  getMarketSessions(): MarketOverviewPayload['securities']['marketSessions'] {
    const now = new Date();
    const exchanges = [
      { exchangeCode: 'NSE', countryCode: 'IN' },
      { exchangeCode: 'BSE', countryCode: 'IN' },
      { exchangeCode: 'NYSE', countryCode: 'US' },
      { exchangeCode: 'LSE', countryCode: 'GB' },
      { exchangeCode: 'TSE', countryCode: 'JP' },
    ];
    return exchanges.map((ex) => {
      const { status, timezone } = computeExchangeMarketStatus(ex.exchangeCode, now);
      return {
        exchangeCode: ex.exchangeCode,
        countryCode: ex.countryCode,
        timezone,
        sessionStatus: status,
      };
    });
  }

  async getOverview(): Promise<MarketOverviewPayload> {
    let fxRates: readonly FxRateObservation[] = [];
    let fxStatus: 'active' | 'degraded' | 'unavailable' = 'active';
    let fxError: string | null = null;

    try {
      fxRates = await this.getFxLatest(DEFAULT_BUSINESS_CURRENCY, DEFAULT_MAJOR_QUOTES);
      if (fxRates.some((r) => r.envelope.freshness === 'stale')) fxStatus = 'degraded';
    } catch (error) {
      fxStatus = 'unavailable';
      fxError = error instanceof MarketDataError ? error.payload.message : 'FX provider temporarily unavailable.';
    }

    const cryptoConfigured = this.cryptoAdapter.isConfigured();
    let cryptoAssets: readonly CryptoAssetMarketRecord[] = [];
    let cryptoMessage: string | null =
      'Blocked by external dependency: CoinGecko free Demo tier excludes commercial production use. Supply a commercial API key and license confirmation to activate.';
    let cryptoAction: string | null =
      'Set COINGECKO_API_KEY and COINGECKO_COMMERCIAL_LICENSE_CONFIRMED=true in server environment variables.';

    if (cryptoConfigured) {
      try {
        const res = await this.getCryptoMarkets({ vsCurrency: 'usd', page: 1, perPage: 10 });
        cryptoAssets = res.assets;
        cryptoMessage = null;
        cryptoAction = null;
      } catch (error) {
        cryptoMessage =
          error instanceof MarketDataError ? error.payload.message : 'Crypto provider temporarily unavailable.';
      }
    }

    const secConfigured = this.securitiesAdapter.isConfigured();

    return Object.freeze({
      defaultBusinessCurrency: DEFAULT_BUSINESS_CURRENCY,
      defaultReferenceCurrency: DEFAULT_REFERENCE_CURRENCY,
      supportedFiatCount: ACTIVE_FIAT_CURRENCIES.length,
      fx: {
        status: fxStatus,
        base: DEFAULT_BUSINESS_CURRENCY,
        rates: fxRates,
        error: fxError,
      },
      crypto: {
        status: cryptoConfigured ? ('active' as const) : ('blocked_by_external_dependency' as const),
        assets: cryptoAssets,
        message: cryptoMessage,
        requiredAction: cryptoAction,
      },
      securities: {
        status: secConfigured ? ('active' as const) : ('blocked_by_external_dependency' as const),
        marketSessions: this.getMarketSessions(),
        trackedIndicesCatalog: Object.freeze([
          { id: 'NSE:NIFTY50', name: 'NIFTY 50', exchangeCode: 'NSE', countryCode: 'IN', tradingCurrency: 'INR', status: 'blocked_by_external_dependency' as const },
          { id: 'BSE:SENSEX', name: 'S&P BSE SENSEX', exchangeCode: 'BSE', countryCode: 'IN', tradingCurrency: 'INR', status: 'blocked_by_external_dependency' as const },
          { id: 'NYSE:SPX', name: 'S&P 500', exchangeCode: 'NYSE', countryCode: 'US', tradingCurrency: 'USD', status: 'blocked_by_external_dependency' as const },
          { id: 'NASDAQ:IXIC', name: 'NASDAQ Composite', exchangeCode: 'NASDAQ', countryCode: 'US', tradingCurrency: 'USD', status: 'blocked_by_external_dependency' as const },
          { id: 'LSE:UKX', name: 'FTSE 100', exchangeCode: 'LSE', countryCode: 'GB', tradingCurrency: 'GBP', status: 'blocked_by_external_dependency' as const },
          { id: 'TSE:N225', name: 'Nikkei 225', exchangeCode: 'TSE', countryCode: 'JP', tradingCurrency: 'JPY', status: 'blocked_by_external_dependency' as const },
        ]),
        message: secConfigured
          ? 'Global EOD quotes enabled via commercial Alpha Vantage key. Real-time NSE/BSE index feeds remain blocked until an exchange-authorised vendor contract is connected.'
          : 'Blocked by external dependency: Real-time NSE/BSE feeds require exchange-authorised vendor licensing, and Alpha Vantage free tier is non-commercial only. No values are fabricated.',
        requiredAction:
          'Contract an exchange-authorised vendor (e.g. TrueData / Global Datafeeds) for NSE/BSE real-time feeds, or provide a commercial Alpha Vantage key for global EOD quotes.',
      },
      providers: this.getProviderRegister(),
      health: this.getProviderHealth(),
    });
  }
}

export const sharedMarketDataService = new MarketDataService();
