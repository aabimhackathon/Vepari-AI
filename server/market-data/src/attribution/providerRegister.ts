import type { ProviderAttribution, ProviderRegisterEntry } from '../contracts/types.js';

/**
 * Authoritative Phase 02 Provider Register documenting licensing, commercial
 * rights, attribution rules, rate limits, and operational status.
 *
 * Verified against official documentation and live reachability on 2026-12-27.
 */
export const MARKET_DATA_PROVIDER_REGISTER: readonly ProviderRegisterEntry[] = Object.freeze([
  {
    id: 'frankfurter-ecb',
    name: 'Frankfurter v2 (European Central Bank Feed)',
    category: 'fx',
    apiEndpoint: 'https://api.frankfurter.dev/v2',
    authenticationMethod: 'none',
    pricingTier: 'Free / Open Source (MIT API code; underlying ECB stats free)',
    rateLimits: 'No fixed daily quota; fair-use rate limiting enforced by Frankfurter host',
    updateFrequency: 'Once per TARGET business day (~16:00 CET) for ECB reference rates',
    historicalCoverage: 'Daily from 1999-01-04 (varies by currency; BGN ended 2025-12-31)',
    commercialUseAllowed: true,
    redistributionRestrictions:
      'Allowed under ESCB/ECB free reuse policy provided data is not altered without explicit disclosure and source is cited.',
    attributionRequirement:
      'Cite European Central Bank (ECB) and Frankfurter; explicitly disclose derived inversions or cross-rates from EUR base.',
    apiKeyRequired: false,
    envVarsRequired: ['MARKET_FX_FRANKFURTER_BASE_URL'],
    requiredUserAction: 'None required for default public reference rates. Optional self-hosting for heavy traffic.',
    status: 'active',
    licenceStatus: 'commercial_permitted_with_attribution',
    termsUrl: 'https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html',
  },
  {
    id: 'frankfurter-cbuae',
    name: 'Frankfurter v2 (Central Bank of the UAE Feed)',
    category: 'fx',
    apiEndpoint: 'https://api.frankfurter.dev/v2',
    authenticationMethod: 'none',
    pricingTier: 'Free (used selectively for AED pairs not published by ECB)',
    rateLimits: 'No fixed daily quota; fair-use rate limiting enforced by Frankfurter host',
    updateFrequency: 'Daily Mon–Fri (~18:00 UAE time mid-rates)',
    historicalCoverage: 'Daily historical rates via Frankfurter v2',
    commercialUseAllowed: true,
    redistributionRestrictions:
      'CBUAE open data policy permits commercial reuse with source attribution and link; note CBUAE publishes mid-rates sourced from Thomson Reuters, so verify downstream redistribution rights for large-scale syndication.',
    attributionRequirement: 'Cite Central Bank of the UAE (CBUAE) with link to centralbank.ae.',
    apiKeyRequired: false,
    envVarsRequired: ['MARKET_FX_ENABLE_CBUAE_FALLBACK'],
    requiredUserAction: 'Legal review recommended before large-scale commercial redistribution of Thomson Reuters–sourced AED mid-rates.',
    status: 'active',
    licenceStatus: 'commercial_permitted_with_third_party_notice',
    termsUrl: 'https://centralbank.ae/en/open-data-landing/open-data-policy/',
  },
  {
    id: 'ecb-sdmx-direct',
    name: 'European Central Bank SDMX REST API',
    category: 'fx',
    apiEndpoint: 'https://data-api.ecb.europa.eu/service/data/EXR',
    authenticationMethod: 'none',
    pricingTier: 'Free public good',
    rateLimits: 'Fair-use limits; no formal SLA',
    updateFrequency: 'Once per TARGET business day (~16:00 CET)',
    historicalCoverage: 'Daily from 1999-01-04',
    commercialUseAllowed: true,
    redistributionRestrictions: 'ESCB free reuse policy requires source citation and unaltered statistics.',
    attributionRequirement: 'Source: European Central Bank (ECB).',
    apiKeyRequired: false,
    envVarsRequired: [],
    requiredUserAction: 'None; retained as secondary direct reference. Container probe timed out during Phase 02 verification.',
    status: 'unavailable',
    licenceStatus: 'commercial_permitted_with_attribution',
    termsUrl: 'https://data.ecb.europa.eu/',
  },
  {
    id: 'fbil-reference',
    name: 'Financial Benchmarks India Pvt. Ltd. (FBIL)',
    category: 'fx',
    apiEndpoint: 'https://www.fbil.org.in',
    authenticationMethod: 'licensed_vendor_credentials',
    pricingTier: 'Paid end-user / redistribution license required',
    rateLimits: 'Per executed FBIL license agreement',
    updateFrequency: 'Daily Indian business days (~13:30 IST)',
    historicalCoverage: 'Per license tier',
    commercialUseAllowed: false,
    redistributionRestrictions:
      'FBIL explicitly prohibits unauthorized commercial use, website/app display, or redistribution without prior written license and annual fees.',
    attributionRequirement: 'Per executed FBIL agreement.',
    apiKeyRequired: true,
    envVarsRequired: ['FBIL_LICENSE_ACTIVE'],
    requiredUserAction: 'Execute an FBIL End-User/Redistribution License Agreement before enabling INR benchmark feeds.',
    status: 'blocked_by_external_dependency',
    licenceStatus: 'commercial_license_required',
    termsUrl: 'https://www.fbil.org.in/#/termsandcondition',
  },
  {
    id: 'coingecko-commercial',
    name: 'CoinGecko Pro Commercial API',
    category: 'crypto',
    apiEndpoint: 'https://pro-api.coingecko.com/api/v3',
    authenticationMethod: 'api_key_header',
    pricingTier: 'Paid commercial plan required (Basic/Analyst/Lite/Pro/Enterprise)',
    rateLimits: 'Plan-dependent (e.g. 250–1,000+ calls/min on paid plans)',
    updateFrequency: 'Near real-time to 1–5 min depending on endpoint/plan',
    historicalCoverage: 'Full historical range on paid Analyst+ tiers',
    commercialUseAllowed: false,
    redistributionRestrictions:
      'Free Demo/keyless plan EXCLUDES commercial production use. Standard paid plans allow display with attribution but prohibit reselling raw API feeds.',
    attributionRequirement: 'Display "Data provided by CoinGecko" with link to https://www.coingecko.com/en/api.',
    apiKeyRequired: true,
    envVarsRequired: [
      'COINGECKO_API_KEY',
      'COINGECKO_API_BASE_URL',
      'COINGECKO_COMMERCIAL_LICENSE_CONFIRMED',
    ],
    requiredUserAction:
      'Purchase a commercial CoinGecko API plan and set COINGECKO_API_KEY + COINGECKO_COMMERCIAL_LICENSE_CONFIRMED=true in server environment.',
    status: 'blocked_by_external_dependency',
    licenceStatus: 'commercial_license_required',
    termsUrl: 'https://www.coingecko.com/en/api/pricing',
  },
  {
    id: 'coinmarketcap-commercial',
    name: 'CoinMarketCap Commercial API',
    category: 'crypto',
    apiEndpoint: 'https://pro-api.coinmarketcap.com/v1',
    authenticationMethod: 'api_key_header',
    pricingTier: 'Paid commercial tier required',
    rateLimits: 'Credit-based per plan',
    updateFrequency: 'Minutes on paid plans',
    historicalCoverage: 'Tier-dependent',
    commercialUseAllowed: false,
    redistributionRestrictions: 'Free Basic tier prohibits commercial redistribution and requires paid licensing.',
    attributionRequirement: 'Per CoinMarketCap commercial agreement.',
    apiKeyRequired: true,
    envVarsRequired: ['COINMARKETCAP_API_KEY', 'COINMARKETCAP_COMMERCIAL_LICENSE_CONFIRMED'],
    requiredUserAction: 'Optional alternative to CoinGecko; requires paid commercial subscription.',
    status: 'blocked_by_external_dependency',
    licenceStatus: 'commercial_license_required',
    termsUrl: 'https://coinmarketcap.com/api/pricing/',
  },
  {
    id: 'alpha-vantage-commercial',
    name: 'Alpha Vantage Commercial API',
    category: 'securities',
    apiEndpoint: 'https://www.alphavantage.co/query',
    authenticationMethod: 'api_key_query',
    pricingTier: 'Paid commercial plan required (free 25 req/day tier is non-commercial only)',
    rateLimits: 'Plan-dependent (75–1,200+ req/min on paid plans)',
    updateFrequency: 'EOD / delayed / intraday depending on plan & exchange',
    historicalCoverage: 'Up to 20+ years daily EOD on paid tiers',
    commercialUseAllowed: false,
    redistributionRestrictions:
      'Free API key is strictly restricted to personal, non-commercial use. Commercial/third-party apps require a paid commercial agreement.',
    attributionRequirement: 'Display "Data provided by Alpha Vantage" and accurate EOD/delayed status.',
    apiKeyRequired: true,
    envVarsRequired: [
      'ALPHA_VANTAGE_API_KEY',
      'ALPHA_VANTAGE_COMMERCIAL_LICENSE_CONFIRMED',
    ],
    requiredUserAction:
      'Obtain a commercial Alpha Vantage license and set ALPHA_VANTAGE_API_KEY + ALPHA_VANTAGE_COMMERCIAL_LICENSE_CONFIRMED=true in server environment.',
    status: 'blocked_by_external_dependency',
    licenceStatus: 'non_commercial_only',
    termsUrl: 'https://www.alphavantage.co/terms_of_service/',
  },
  {
    id: 'nse-bse-authorised-vendor',
    name: 'NSE / BSE Exchange-Authorised Data Vendor',
    category: 'securities',
    apiEndpoint: 'vendor-contract-required',
    authenticationMethod: 'licensed_vendor_credentials',
    pricingTier: 'Paid exchange redistribution & vendor feed license',
    rateLimits: 'Per executed vendor/exchange contract',
    updateFrequency: 'Real-time / delayed snapshot / EOD per license tier',
    historicalCoverage: 'Per contract',
    commercialUseAllowed: false,
    redistributionRestrictions:
      'Scraping NSE/BSE websites and unauthorized redistribution are strictly prohibited by exchange data policies.',
    attributionRequirement: 'Mandatory exchange & vendor disclaimers per contract.',
    apiKeyRequired: true,
    envVarsRequired: ['INDIA_SECURITIES_VENDOR_ID', 'INDIA_SECURITIES_VENDOR_API_KEY'],
    requiredUserAction:
      'Contract directly with NSE Data & Analytics / BSE or an exchange-authorised vendor (e.g. TrueData, Global Datafeeds, Accord Fintech).',
    status: 'blocked_by_external_dependency',
    licenceStatus: 'exchange_license_required',
    termsUrl: 'https://www.nseindia.com/static/market-data',
  },
]);

export function getProviderRegisterEntry(id: string): ProviderRegisterEntry | undefined {
  return MARKET_DATA_PROVIDER_REGISTER.find((entry) => entry.id === id);
}

export function buildAttribution(
  providerId: string,
  modificationNotice: string | null = null,
): ProviderAttribution {
  const entry = getProviderRegisterEntry(providerId);
  if (!entry) {
    throw new Error(`Unknown market-data provider ID: ${providerId}`);
  }
  return Object.freeze({
    providerId: entry.id,
    providerName: entry.name,
    text: entry.attributionRequirement,
    url: entry.termsUrl,
    licenceStatus: entry.licenceStatus,
    modificationNotice,
  });
}
