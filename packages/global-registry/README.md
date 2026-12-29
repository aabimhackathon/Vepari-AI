# `@vepari/global-registry`

Authoritative, offline, zero-dependency reference registry for countries, geographical jurisdictions, and ISO 4217 currencies used across VEPARI AI.

## Purpose & Phase 01 Scope

`@vepari/global-registry` provides the shared foundational data model required for future global modules while strictly preserving VEPARI AI's existing India-first runtime behavior (`IN` / `INR`).

Included in Phase 01:
- **ISO 3166-1 Countries, Territories & Special Areas** (249 assigned entries)
- **UN M49 Regions & Subregions**
- **IANA Time Zones** generated directly from `/usr/share/zoneinfo/zone1970.tab`
- **Geographical Jurisdictions** with complete **ISO 3166-2:IN** subdivisions (28 states + 8 union territories)
- **ISO 4217 Currencies** separating active fiat, fund codes, precious-metal codes, special non-fiat codes, and historical/withdrawn codes
- **Default Country & Currency Policy** (`IN`, `INR`, `USD`)
- **Lookup & Exact Minor-Unit Validation Helpers**

Explicitly excluded from Phase 01:
- Live exchange rates or FX conversions
- Crypto assets, stock market data, or news feeds
- Legal entity structures, tax rules, or statutory filing logic
- Firebase, Firestore, backend APIs, or network calls

## Data Sources & Provenance

Dataset version: **`2026.01.1`** (verified `2026-12-27`). Programmatically accessible via `DATASET_PROVENANCE` and `getProvenanceById(id)`.

| Source ID | Standard | Maintainer | Notes & Limitations |
| --- | --- | --- | --- |
| `iso-3166-1` | ISO 3166-1 (249 entries) | ISO 3166/MA | No licensed ISO XML/CSV dump bundled in container; cross-checked against IANA `zone1970.tab` and UN M49. |
| `un-members-m49` | UN 193 Members + 2 Observers & M49 Rev. 4 | UN Statistics Division | `AQ` uses custom Antarctica grouping; status reflects UN membership/observer status only. |
| `iso-3166-2-in` | ISO 3166-2:IN (28 states + 8 UTs) | ISO 3166/MA | Includes `IN-LA`, `IN-DH`, and Nov 23, 2023 updates (`IN-CG`, `IN-OD`, `IN-TS`, `IN-UK`). Legacy codes (`IN-TG`, `IN-CT`, `IN-OR`, `IN-UT`, `IN-DN`, `IN-DD`) retained solely in `legacyCodes`. Subdivisions for other countries return `[]` until verified imports occur. |
| `iso-4217-six` | ISO 4217 through Amendment No. 180 (`2026-01-01`) | SIX Financial Information AG | Includes `ZWG`, `XCG`, `SLE`, and Bulgaria's adoption of `EUR` effective `2026-01-01` (`BGN` moved to historical). Unconfirmed `effectiveFrom` dates are `null`. Historical list covers major modern transitions rather than every pre-1990 withdrawn code. |
| `iana-tzdata` | IANA `zone1970.tab` | IANA | 247 unique alpha-2 codes. Uninhabited territories `BV` and `HM` have no assigned tzdata zone (`[]`). |
| `itu-e164` | ITU-T E.164 calling codes | ITU | Unassigned/uninhabited territories (`AQ`, `BV`, `HM`, `GS`, `TF`, `UM`) use `null`. |

## Classifications

### Countries (`CountryClassification` & `SovereigntyStatus`)
- **`country` (195 baseline state records):**
  - `un_member_state` — **193** UN Member States
  - `un_observer_state` — **2** UN Non-Member Observer States (`VA` Holy See, `PS` State of Palestine)
- **`territory` / `special_area` (54 assigned ISO 3166-1 entries):**
  - Kept separately queryable via `TERRITORIES_AND_SPECIAL_AREAS` and excluded when `isValidCountryCode(code, { includeTerritories: false })`.

### Currencies (`CurrencyClassification` & `CurrencyStatus`)
- **`ACTIVE_FIAT_CURRENCIES` (`classification: 'fiat'`, `status: 'active'`)** — Active ISO 4217 List One circulating fiat currencies.
- **`FUND_CODES` (`classification: 'fund'`, `status: 'active'`)** — `BOV`, `CHE`, `CHW`, `CLF`, `COU`, `MXV`, `USN`, `UYI`, `UYW`.
- **`PRECIOUS_METAL_CODES` (`classification: 'precious_metal'`, `status: 'active'`)** — `XAG`, `XAU`, `XPD`, `XPT` (`minorUnit: null`).
- **`SPECIAL_CURRENCY_CODES` (`classification: 'special'`, `status: 'active'`)** — `XBA`, `XBB`, `XBC`, `XBD`, `XDR`, `XSU`, `XTS`, `XUA`, `XXX` (`minorUnit: null`).
- **`HISTORICAL_CURRENCIES` (`classification: 'historical'`, `status: 'historical'`)** — Withdrawn List Three codes (including `BGN`, `ANG`, `ZWL`, `HRK`, `SLL`, and Euro-legacy currencies). Excluded by default from `getCurrencyByCode()` and `isValidCurrencyCode()`.

## Minor-Unit Rules

Monetary amounts validated via `validateCurrencyMinorUnit(currencyCode, amount)` enforce ISO 4217 minor-unit precision without floating-point arithmetic:
- **0 decimals:** e.g. `JPY`, `KRW`, `CLP`, `VND`, `UGX`, `XAF`, `XOF`, `XPF`, `UYI`
- **2 decimals:** e.g. `INR`, `USD`, `EUR`, `GBP`, `SLE`, `ZWG`, `XCG`
- **3 decimals:** `BHD`, `IQD`, `JOD`, `KWD`, `LYD`, `OMR`, `TND`
- **4 decimals:** `CLF`, `UYW`
- **`null` (N.A.):** precious metals and special non-monetary codes (`NON_MONETARY_CURRENCY` error)

Converted integer minor units are checked via `BigInt` against `[Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]`.

## Default Policy

```ts
export const DEFAULT_BUSINESS_CURRENCY = 'INR';
export const DEFAULT_REFERENCE_CURRENCY = 'USD';
export const DEFAULT_COUNTRY = 'IN';
```

All existing VEPARI AI Indian business records continue to store `baseCurrency: 'INR'` unchanged. `USD` is designated only as the neutral global reference currency for future phases.

## Public Exports

- **Defaults:** `DEFAULT_BUSINESS_CURRENCY`, `DEFAULT_REFERENCE_CURRENCY`, `DEFAULT_COUNTRY`
- **Datasets:** `ALL_ISO_COUNTRIES`, `BASELINE_COUNTRIES`, `TERRITORIES_AND_SPECIAL_AREAS`, `COUNTRY_JURISDICTIONS`, `INDIA_SUBDIVISIONS`, `SUBDIVISIONS_BY_COUNTRY`, `ACTIVE_FIAT_CURRENCIES`, `FUND_CODES`, `PRECIOUS_METAL_CODES`, `SPECIAL_CURRENCY_CODES`, `ALL_ACTIVE_CURRENCY_CODES`, `HISTORICAL_CURRENCIES`, `ALL_CURRENCIES`
- **Lookups:** `getCountryByAlpha2`, `getCountryByAlpha3`, `getCountryByNumericCode`, `getCurrencyByCode`, `getHistoricalCurrencyByCode`, `getCurrenciesForCountry`, `getCountryJurisdiction`, `getSubdivisionsForCountry`, `getSubdivisionByCode`, `getDefaultBusinessCurrency`, `getDefaultBusinessCurrencyRecord`, `getDefaultReferenceCurrency`, `getDefaultReferenceCurrencyRecord`, `getDefaultCountry`, `getRegistrySummary`
- **Validation:** `isValidCountryCode`, `isValidCurrencyCode`, `validateCurrencyMinorUnit`
- **Provenance:** `DATASET_PROVENANCE`, `REGISTRY_DATASET_VERSION`, `REGISTRY_VERIFIED_DATE`, `getProvenanceById`

## Consumption Example

```ts
import {
  DEFAULT_BUSINESS_CURRENCY,
  getCountryByAlpha2,
  getCurrenciesForCountry,
  getSubdivisionsForCountry,
  validateCurrencyMinorUnit,
} from '@vepari/global-registry';

const india = getCountryByAlpha2('IN');
const currencies = getCurrenciesForCountry('ZW'); // primary: ZWG, other: [USD]
const indiaSubdivisions = getSubdivisionsForCountry('IN'); // 28 states + 8 UTs
const check = validateCurrencyMinorUnit(DEFAULT_BUSINESS_CURRENCY, '1250.50');
// { valid: true, currencyCode: 'INR', minorUnit: 2, normalizedMinorUnits: 125050, ... }
```

## Update Procedure

1. Monitor official maintenance agencies:
   - ISO 3166/MA (Online Browsing Platform) for country/subdivision changes.
   - SIX Financial Information ISO 4217 Amendment Bulletins for currency additions/withdrawals.
   - UN Statistics Division M49 updates.
   - IANA tzdata (`zone1970.tab`) releases.
2. When withdrawing a currency, move it out of `RAW_ACTIVE_FIAT` into `RAW_HISTORICAL_CURRENCIES` with `withdrawnDate` and `replacedBy`, and update affected countries' `primaryCurrency`/`otherCurrencies` and `effectiveDate`.
3. When updating an ISO 3166-2 subdivision code, place the superseded code in `legacyCodes` with the official `effectiveDate`.
4. Bump `REGISTRY_DATASET_VERSION` and `REGISTRY_VERIFIED_DATE` in `src/provenance.ts`.
5. Run `corepack pnpm --filter @vepari/global-registry build` and `corepack pnpm test` to verify zero duplicates, zero dangling references, and full backward compatibility.
