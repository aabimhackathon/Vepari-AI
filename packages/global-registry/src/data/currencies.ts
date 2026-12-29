import { REGISTRY_DATASET_VERSION } from '../provenance.js';
import type {
  CurrencyClassification,
  CurrencyRecord,
  CurrencyStatus,
} from '../types.js';
import { ALL_ISO_COUNTRIES } from './countries.js';

interface RawCurrencySpec {
  readonly code: string;
  readonly numericCode: string | null;
  readonly name: string;
  readonly symbol: string | null;
  readonly minorUnit: number | null;
  readonly effectiveFrom?: string | null;
  readonly withdrawnDate?: string | null;
  readonly replacedBy?: string | null;
  readonly countryCodes?: readonly string[];
  readonly note?: string;
}

const FIAT_PROVENANCE: readonly string[] = ['iso-4217-six'];

/**
 * Derive country associations directly from ALL_ISO_COUNTRIES so country <-> currency
 * links stay guaranteed consistent.
 */
function deriveCountryCodesByCurrency(): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, Set<string>>();
  for (const country of ALL_ISO_COUNTRIES) {
    if (country.primaryCurrency) {
      let set = map.get(country.primaryCurrency);
      if (!set) {
        set = new Set<string>();
        map.set(country.primaryCurrency, set);
      }
      set.add(country.alpha2);
    }
    for (const code of country.otherCurrencies) {
      let set = map.get(code);
      if (!set) {
        set = new Set<string>();
        map.set(code, set);
      }
      set.add(country.alpha2);
    }
  }
  const result = new Map<string, readonly string[]>();
  for (const [code, set] of map.entries()) {
    result.set(code, Object.freeze([...set].sort()));
  }
  return result;
}

const DERIVED_COUNTRIES = deriveCountryCodesByCurrency();

function freezeCurrency(
  spec: RawCurrencySpec,
  classification: CurrencyClassification,
  status: CurrencyStatus,
): CurrencyRecord {
  const countryCodes =
    spec.countryCodes !== undefined
      ? Object.freeze([...spec.countryCodes])
      : DERIVED_COUNTRIES.get(spec.code) ?? Object.freeze([]);
  const record: CurrencyRecord = {
    code: spec.code,
    numericCode: spec.numericCode,
    name: spec.name,
    symbol: spec.symbol,
    minorUnit: spec.minorUnit,
    classification,
    status,
    countryCodes,
    effectiveFrom: spec.effectiveFrom ?? null,
    withdrawnDate: spec.withdrawnDate ?? null,
    replacedBy: spec.replacedBy ?? null,
    provenanceIds: FIAT_PROVENANCE,
    datasetVersion: REGISTRY_DATASET_VERSION,
    ...(spec.note !== undefined ? { note: spec.note } : {}),
  };
  return Object.freeze(record);
}

/**
 * ISO 4217 List One — Active fiat currencies (including amendments through #180, 2026-01-01).
 */
const RAW_ACTIVE_FIAT: readonly RawCurrencySpec[] = [
  { code: 'AED', numericCode: '784', name: 'UAE Dirham', symbol: 'د.إ', minorUnit: 2 },
  { code: 'AFN', numericCode: '971', name: 'Afghani', symbol: '؋', minorUnit: 2 },
  { code: 'ALL', numericCode: '008', name: 'Lek', symbol: 'L', minorUnit: 2 },
  { code: 'AMD', numericCode: '051', name: 'Armenian Dram', symbol: '֏', minorUnit: 2 },
  { code: 'AOA', numericCode: '973', name: 'Kwanza', symbol: 'Kz', minorUnit: 2 },
  { code: 'ARS', numericCode: '032', name: 'Argentine Peso', symbol: '$', minorUnit: 2 },
  { code: 'AUD', numericCode: '036', name: 'Australian Dollar', symbol: 'A$', minorUnit: 2 },
  { code: 'AWG', numericCode: '533', name: 'Aruban Florin', symbol: 'ƒ', minorUnit: 2 },
  { code: 'AZN', numericCode: '944', name: 'Azerbaijan Manat', symbol: '₼', minorUnit: 2 },
  { code: 'BAM', numericCode: '977', name: 'Convertible Mark', symbol: 'KM', minorUnit: 2 },
  { code: 'BBD', numericCode: '052', name: 'Barbados Dollar', symbol: 'Bds$', minorUnit: 2 },
  { code: 'BDT', numericCode: '050', name: 'Taka', symbol: '৳', minorUnit: 2 },
  { code: 'BHD', numericCode: '048', name: 'Bahraini Dinar', symbol: '.د.ب', minorUnit: 3 },
  { code: 'BIF', numericCode: '108', name: 'Burundi Franc', symbol: null, minorUnit: 0 },
  { code: 'BMD', numericCode: '060', name: 'Bermudian Dollar', symbol: '$', minorUnit: 2 },
  { code: 'BND', numericCode: '096', name: 'Brunei Dollar', symbol: 'B$', minorUnit: 2 },
  { code: 'BOB', numericCode: '068', name: 'Boliviano', symbol: 'Bs.', minorUnit: 2 },
  { code: 'BRL', numericCode: '986', name: 'Brazilian Real', symbol: 'R$', minorUnit: 2 },
  { code: 'BSD', numericCode: '044', name: 'Bahamian Dollar', symbol: '$', minorUnit: 2 },
  { code: 'BTN', numericCode: '064', name: 'Ngultrum', symbol: 'Nu.', minorUnit: 2 },
  { code: 'BWP', numericCode: '072', name: 'Pula', symbol: 'P', minorUnit: 2 },
  { code: 'BYN', numericCode: '933', name: 'Belarusian Ruble', symbol: 'Br', minorUnit: 2 },
  { code: 'BZD', numericCode: '084', name: 'Belize Dollar', symbol: 'BZ$', minorUnit: 2 },
  { code: 'CAD', numericCode: '124', name: 'Canadian Dollar', symbol: 'C$', minorUnit: 2 },
  { code: 'CDF', numericCode: '976', name: 'Congolese Franc', symbol: 'FC', minorUnit: 2 },
  { code: 'CHF', numericCode: '756', name: 'Swiss Franc', symbol: 'CHF', minorUnit: 2 },
  { code: 'CLP', numericCode: '152', name: 'Chilean Peso', symbol: '$', minorUnit: 0 },
  { code: 'CNY', numericCode: '156', name: 'Yuan Renminbi', symbol: '¥', minorUnit: 2 },
  { code: 'COP', numericCode: '170', name: 'Colombian Peso', symbol: '$', minorUnit: 2 },
  { code: 'CRC', numericCode: '188', name: 'Costa Rican Colon', symbol: '₡', minorUnit: 2 },
  { code: 'CUP', numericCode: '192', name: 'Cuban Peso', symbol: '$', minorUnit: 2 },
  { code: 'CVE', numericCode: '132', name: 'Cabo Verde Escudo', symbol: '$', minorUnit: 2 },
  { code: 'CZK', numericCode: '203', name: 'Czech Koruna', symbol: 'Kč', minorUnit: 2 },
  { code: 'DJF', numericCode: '262', name: 'Djibouti Franc', symbol: null, minorUnit: 0 },
  { code: 'DKK', numericCode: '208', name: 'Danish Krone', symbol: 'kr', minorUnit: 2 },
  { code: 'DOP', numericCode: '214', name: 'Dominican Peso', symbol: 'RD$', minorUnit: 2 },
  { code: 'DZD', numericCode: '012', name: 'Algerian Dinar', symbol: 'د.ج', minorUnit: 2 },
  { code: 'EGP', numericCode: '818', name: 'Egyptian Pound', symbol: 'E£', minorUnit: 2 },
  { code: 'ERN', numericCode: '232', name: 'Nakfa', symbol: 'Nfk', minorUnit: 2 },
  { code: 'ETB', numericCode: '230', name: 'Ethiopian Birr', symbol: 'Br', minorUnit: 2 },
  { code: 'EUR', numericCode: '978', name: 'Euro', symbol: '€', minorUnit: 2, effectiveFrom: '1999-01-01', note: 'Includes Bulgaria (BG) effective 2026-01-01 per ISO 4217 Amendment No. 180.' },
  { code: 'FJD', numericCode: '242', name: 'Fiji Dollar', symbol: 'FJ$', minorUnit: 2 },
  { code: 'FKP', numericCode: '238', name: 'Falkland Islands Pound', symbol: '£', minorUnit: 2 },
  { code: 'GBP', numericCode: '826', name: 'Pound Sterling', symbol: '£', minorUnit: 2 },
  { code: 'GEL', numericCode: '981', name: 'Lari', symbol: '₾', minorUnit: 2 },
  { code: 'GHS', numericCode: '936', name: 'Ghana Cedi', symbol: '₵', minorUnit: 2 },
  { code: 'GIP', numericCode: '292', name: 'Gibraltar Pound', symbol: '£', minorUnit: 2 },
  { code: 'GMD', numericCode: '270', name: 'Dalasi', symbol: 'D', minorUnit: 2 },
  { code: 'GNF', numericCode: '324', name: 'Guinean Franc', symbol: null, minorUnit: 0 },
  { code: 'GTQ', numericCode: '320', name: 'Quetzal', symbol: 'Q', minorUnit: 2 },
  { code: 'GYD', numericCode: '328', name: 'Guyana Dollar', symbol: 'G$', minorUnit: 2 },
  { code: 'HKD', numericCode: '344', name: 'Hong Kong Dollar', symbol: 'HK$', minorUnit: 2 },
  { code: 'HNL', numericCode: '340', name: 'Lempira', symbol: 'L', minorUnit: 2 },
  { code: 'HTG', numericCode: '332', name: 'Gourde', symbol: 'G', minorUnit: 2 },
  { code: 'HUF', numericCode: '348', name: 'Forint', symbol: 'Ft', minorUnit: 2 },
  { code: 'IDR', numericCode: '360', name: 'Rupiah', symbol: 'Rp', minorUnit: 2 },
  { code: 'ILS', numericCode: '376', name: 'New Israeli Sheqel', symbol: '₪', minorUnit: 2 },
  { code: 'INR', numericCode: '356', name: 'Indian Rupee', symbol: '₹', minorUnit: 2, note: 'VEPARI AI default business currency.' },
  { code: 'IQD', numericCode: '368', name: 'Iraqi Dinar', symbol: 'ع.د', minorUnit: 3 },
  { code: 'IRR', numericCode: '364', name: 'Iranian Rial', symbol: '﷼', minorUnit: 2 },
  { code: 'ISK', numericCode: '352', name: 'Iceland Krona', symbol: 'kr', minorUnit: 0 },
  { code: 'JMD', numericCode: '388', name: 'Jamaican Dollar', symbol: 'J$', minorUnit: 2 },
  { code: 'JOD', numericCode: '400', name: 'Jordanian Dinar', symbol: null, minorUnit: 3 },
  { code: 'JPY', numericCode: '392', name: 'Yen', symbol: '¥', minorUnit: 0 },
  { code: 'KES', numericCode: '404', name: 'Kenyan Shilling', symbol: 'KSh', minorUnit: 2 },
  { code: 'KGS', numericCode: '417', name: 'Som', symbol: 'с', minorUnit: 2 },
  { code: 'KHR', numericCode: '116', name: 'Riel', symbol: '៛', minorUnit: 2 },
  { code: 'KMF', numericCode: '174', name: 'Comorian Franc', symbol: null, minorUnit: 0 },
  { code: 'KPW', numericCode: '408', name: 'North Korean Won', symbol: '₩', minorUnit: 2 },
  { code: 'KRW', numericCode: '410', name: 'Won', symbol: '₩', minorUnit: 0 },
  { code: 'KWD', numericCode: '414', name: 'Kuwaiti Dinar', symbol: 'د.ك', minorUnit: 3 },
  { code: 'KYD', numericCode: '136', name: 'Cayman Islands Dollar', symbol: 'CI$', minorUnit: 2 },
  { code: 'KZT', numericCode: '398', name: 'Tenge', symbol: '₸', minorUnit: 2 },
  { code: 'LAK', numericCode: '418', name: 'Lao Kip', symbol: '₭', minorUnit: 2 },
  { code: 'LBP', numericCode: '422', name: 'Lebanese Pound', symbol: 'ل.ل', minorUnit: 2 },
  { code: 'LKR', numericCode: '144', name: 'Sri Lanka Rupee', symbol: 'Rs', minorUnit: 2 },
  { code: 'LRD', numericCode: '430', name: 'Liberian Dollar', symbol: 'L$', minorUnit: 2 },
  { code: 'LSL', numericCode: '426', name: 'Loti', symbol: 'L', minorUnit: 2 },
  { code: 'LYD', numericCode: '434', name: 'Libyan Dinar', symbol: 'ل.د', minorUnit: 3 },
  { code: 'MAD', numericCode: '504', name: 'Moroccan Dirham', symbol: 'د.م.', minorUnit: 2 },
  { code: 'MDL', numericCode: '498', name: 'Moldovan Leu', symbol: 'L', minorUnit: 2 },
  { code: 'MGA', numericCode: '969', name: 'Malagasy Ariary', symbol: 'Ar', minorUnit: 2, note: 'ISO 4217 minor unit is 2; subdivides into 5 iraimbilanja in practice.' },
  { code: 'MKD', numericCode: '807', name: 'Denar', symbol: 'ден', minorUnit: 2 },
  { code: 'MMK', numericCode: '104', name: 'Kyat', symbol: 'K', minorUnit: 2 },
  { code: 'MNT', numericCode: '496', name: 'Tugrik', symbol: '₮', minorUnit: 2 },
  { code: 'MOP', numericCode: '446', name: 'Pataca', symbol: 'MOP$', minorUnit: 2 },
  { code: 'MRU', numericCode: '929', name: 'Ouguiya', symbol: 'UM', minorUnit: 2, effectiveFrom: '2018-01-01', note: 'ISO 4217 minor unit is 2; subdivides into 5 khoums in practice.' },
  { code: 'MUR', numericCode: '480', name: 'Mauritius Rupee', symbol: '₨', minorUnit: 2 },
  { code: 'MVR', numericCode: '462', name: 'Rufiyaa', symbol: null, minorUnit: 2 },
  { code: 'MWK', numericCode: '454', name: 'Malawi Kwacha', symbol: 'MK', minorUnit: 2 },
  { code: 'MXN', numericCode: '484', name: 'Mexican Peso', symbol: '$', minorUnit: 2 },
  { code: 'MYR', numericCode: '458', name: 'Malaysian Ringgit', symbol: 'RM', minorUnit: 2 },
  { code: 'MZN', numericCode: '943', name: 'Mozambique Metical', symbol: 'MT', minorUnit: 2 },
  { code: 'NAD', numericCode: '516', name: 'Namibia Dollar', symbol: 'N$', minorUnit: 2 },
  { code: 'NGN', numericCode: '566', name: 'Naira', symbol: '₦', minorUnit: 2 },
  { code: 'NIO', numericCode: '558', name: 'Cordoba Oro', symbol: 'C$', minorUnit: 2 },
  { code: 'NOK', numericCode: '578', name: 'Norwegian Krone', symbol: 'kr', minorUnit: 2 },
  { code: 'NPR', numericCode: '524', name: 'Nepalese Rupee', symbol: 'रू', minorUnit: 2 },
  { code: 'NZD', numericCode: '554', name: 'New Zealand Dollar', symbol: 'NZ$', minorUnit: 2 },
  { code: 'OMR', numericCode: '512', name: 'Rial Omani', symbol: 'ر.ع.', minorUnit: 3 },
  { code: 'PAB', numericCode: '590', name: 'Balboa', symbol: 'B/.', minorUnit: 2 },
  { code: 'PEN', numericCode: '604', name: 'Sol', symbol: 'S/', minorUnit: 2 },
  { code: 'PGK', numericCode: '598', name: 'Kina', symbol: 'K', minorUnit: 2 },
  { code: 'PHP', numericCode: '608', name: 'Philippine Peso', symbol: '₱', minorUnit: 2 },
  { code: 'PKR', numericCode: '586', name: 'Pakistan Rupee', symbol: '₨', minorUnit: 2 },
  { code: 'PLN', numericCode: '985', name: 'Zloty', symbol: 'zł', minorUnit: 2 },
  { code: 'PYG', numericCode: '600', name: 'Guarani', symbol: '₲', minorUnit: 0 },
  { code: 'QAR', numericCode: '634', name: 'Qatari Rial', symbol: 'ر.ق', minorUnit: 2 },
  { code: 'RON', numericCode: '946', name: 'Romanian Leu', symbol: 'lei', minorUnit: 2 },
  { code: 'RSD', numericCode: '941', name: 'Serbian Dinar', symbol: 'din', minorUnit: 2 },
  { code: 'RUB', numericCode: '643', name: 'Russian Ruble', symbol: '₽', minorUnit: 2 },
  { code: 'RWF', numericCode: '646', name: 'Rwanda Franc', symbol: 'RF', minorUnit: 0 },
  { code: 'SAR', numericCode: '682', name: 'Saudi Riyal', symbol: 'ر.س', minorUnit: 2 },
  { code: 'SBD', numericCode: '090', name: 'Solomon Islands Dollar', symbol: 'SI$', minorUnit: 2 },
  { code: 'SCR', numericCode: '690', name: 'Seychelles Rupee', symbol: null, minorUnit: 2 },
  { code: 'SDG', numericCode: '938', name: 'Sudanese Pound', symbol: null, minorUnit: 2 },
  { code: 'SEK', numericCode: '752', name: 'Swedish Krona', symbol: 'kr', minorUnit: 2 },
  { code: 'SGD', numericCode: '702', name: 'Singapore Dollar', symbol: 'S$', minorUnit: 2 },
  { code: 'SHP', numericCode: '654', name: 'Saint Helena Pound', symbol: '£', minorUnit: 2 },
  { code: 'SLE', numericCode: '925', name: 'Leone', symbol: 'Le', minorUnit: 2, effectiveFrom: '2022-07-01', note: 'Replaced SLL.' },
  { code: 'SOS', numericCode: '706', name: 'Somali Shilling', symbol: 'Sh', minorUnit: 2 },
  { code: 'SRD', numericCode: '968', name: 'Surinam Dollar', symbol: '$', minorUnit: 2 },
  { code: 'SSP', numericCode: '728', name: 'South Sudanese Pound', symbol: null, minorUnit: 2 },
  { code: 'STN', numericCode: '930', name: 'Dobra', symbol: 'Db', minorUnit: 2, effectiveFrom: '2018-01-01', note: 'Replaced STD.' },
  { code: 'SVC', numericCode: '222', name: 'El Salvador Colon', symbol: '₡', minorUnit: 2, note: 'Retained in ISO 4217 List One alongside USD.' },
  { code: 'SYP', numericCode: '760', name: 'Syrian Pound', symbol: '£S', minorUnit: 2 },
  { code: 'SZL', numericCode: '748', name: 'Lilangeni', symbol: 'E', minorUnit: 2 },
  { code: 'THB', numericCode: '764', name: 'Baht', symbol: '฿', minorUnit: 2 },
  { code: 'TJS', numericCode: '972', name: 'Somoni', symbol: null, minorUnit: 2 },
  { code: 'TMT', numericCode: '934', name: 'Turkmenistan New Manat', symbol: 'm', minorUnit: 2 },
  { code: 'TND', numericCode: '788', name: 'Tunisian Dinar', symbol: 'د.ت', minorUnit: 3 },
  { code: 'TOP', numericCode: '776', name: "Pa'anga", symbol: 'T$', minorUnit: 2 },
  { code: 'TRY', numericCode: '949', name: 'Turkish Lira', symbol: '₺', minorUnit: 2 },
  { code: 'TTD', numericCode: '780', name: 'Trinidad and Tobago Dollar', symbol: 'TT$', minorUnit: 2 },
  { code: 'TWD', numericCode: '901', name: 'New Taiwan Dollar', symbol: 'NT$', minorUnit: 2 },
  { code: 'TZS', numericCode: '834', name: 'Tanzanian Shilling', symbol: 'TSh', minorUnit: 2 },
  { code: 'UAH', numericCode: '980', name: 'Hryvnia', symbol: '₴', minorUnit: 2 },
  { code: 'UGX', numericCode: '800', name: 'Uganda Shilling', symbol: 'USh', minorUnit: 0 },
  { code: 'USD', numericCode: '840', name: 'US Dollar', symbol: '$', minorUnit: 2, note: 'VEPARI AI global reference currency.' },
  { code: 'UYU', numericCode: '858', name: 'Peso Uruguayo', symbol: '$U', minorUnit: 2 },
  { code: 'UZS', numericCode: '860', name: 'Uzbekistan Sum', symbol: null, minorUnit: 2 },
  { code: 'VED', numericCode: '926', name: 'Bolívar Soberano (Digital)', symbol: 'Bs.D', minorUnit: 2, effectiveFrom: '2021-10-01', note: 'Parallel digital bolívar unit listed in ISO 4217 alongside VES.' },
  { code: 'VES', numericCode: '928', name: 'Bolívar Soberano', symbol: 'Bs.S', minorUnit: 2, effectiveFrom: '2018-08-20' },
  { code: 'VND', numericCode: '704', name: 'Dong', symbol: '₫', minorUnit: 0 },
  { code: 'VUV', numericCode: '548', name: 'Vatu', symbol: 'VT', minorUnit: 0 },
  { code: 'WST', numericCode: '882', name: 'Tala', symbol: 'WS$', minorUnit: 2 },
  { code: 'XAF', numericCode: '950', name: 'CFA Franc BEAC', symbol: 'FCFA', minorUnit: 0 },
  { code: 'XCD', numericCode: '951', name: 'East Caribbean Dollar', symbol: 'EC$', minorUnit: 2 },
  { code: 'XCG', numericCode: '532', name: 'Caribbean Guilder', symbol: 'Cg', minorUnit: 2, effectiveFrom: '2025-03-31', note: 'Replaced ANG for Curaçao (CW) and Sint Maarten (SX).' },
  { code: 'XOF', numericCode: '952', name: 'CFA Franc BCEAO', symbol: 'CFA', minorUnit: 0 },
  { code: 'XPF', numericCode: '953', name: 'CFP Franc', symbol: '₣', minorUnit: 0 },
  { code: 'YER', numericCode: '886', name: 'Yemeni Rial', symbol: '﷼', minorUnit: 2 },
  { code: 'ZAR', numericCode: '710', name: 'Rand', symbol: 'R', minorUnit: 2 },
  { code: 'ZMW', numericCode: '967', name: 'Zambian Kwacha', symbol: 'ZK', minorUnit: 2 },
  { code: 'ZWG', numericCode: '924', name: 'Zimbabwe Gold', symbol: 'ZiG', minorUnit: 2, effectiveFrom: '2024-06-25', note: 'Replaced ZWL per ISO 4217 Amendment No. 177.' },
];

/**
 * ISO 4217 List One — Fund codes (kept separate from circulating fiat currencies).
 */
const RAW_FUND_CODES: readonly RawCurrencySpec[] = [
  { code: 'BOV', numericCode: '984', name: 'Mvdol', symbol: null, minorUnit: 2, countryCodes: ['BO'] },
  { code: 'CHE', numericCode: '947', name: 'WIR Euro', symbol: null, minorUnit: 2, countryCodes: ['CH'] },
  { code: 'CHW', numericCode: '948', name: 'WIR Franc', symbol: null, minorUnit: 2, countryCodes: ['CH'] },
  { code: 'CLF', numericCode: '990', name: 'Unidad de Fomento', symbol: 'UF', minorUnit: 4, countryCodes: ['CL'] },
  { code: 'COU', numericCode: '970', name: 'Unidad de Valor Real', symbol: null, minorUnit: 2, countryCodes: ['CO'] },
  { code: 'MXV', numericCode: '979', name: 'Mexican Unidad de Inversion (UDI)', symbol: null, minorUnit: 2, countryCodes: ['MX'] },
  { code: 'USN', numericCode: '997', name: 'US Dollar (Next day)', symbol: null, minorUnit: 2, countryCodes: ['US'] },
  { code: 'UYI', numericCode: '940', name: 'Uruguay Peso en Unidades Indexadas (UI)', symbol: null, minorUnit: 0, countryCodes: ['UY'] },
  { code: 'UYW', numericCode: '927', name: 'Unidad Previsional', symbol: null, minorUnit: 4, countryCodes: ['UY'] },
];

/**
 * ISO 4217 List One — Precious-metal codes (one troy ounce; minorUnit = null / N.A.).
 */
const RAW_PRECIOUS_METAL_CODES: readonly RawCurrencySpec[] = [
  { code: 'XAG', numericCode: '961', name: 'Silver', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XAU', numericCode: '959', name: 'Gold', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XPD', numericCode: '964', name: 'Palladium', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XPT', numericCode: '962', name: 'Platinum', symbol: null, minorUnit: null, countryCodes: [] },
];

/**
 * ISO 4217 List One — Bond markets, supranational, testing, and no-currency special codes.
 */
const RAW_SPECIAL_CODES: readonly RawCurrencySpec[] = [
  { code: 'XBA', numericCode: '955', name: 'Bond Markets Unit European Composite Unit (EURCO)', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XBB', numericCode: '956', name: 'Bond Markets Unit European Monetary Unit (E.M.U.-6)', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XBC', numericCode: '957', name: 'Bond Markets Unit European Unit of Account 9 (E.U.A.-9)', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XBD', numericCode: '958', name: 'Bond Markets Unit European Unit of Account 17 (E.U.A.-17)', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XDR', numericCode: '960', name: 'SDR (Special Drawing Right)', symbol: 'SDR', minorUnit: null, countryCodes: [] },
  { code: 'XSU', numericCode: '994', name: 'Sucre', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XTS', numericCode: '963', name: 'Codes specifically reserved for testing purposes', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XUA', numericCode: '965', name: 'ADB Unit of Account', symbol: null, minorUnit: null, countryCodes: [] },
  { code: 'XXX', numericCode: '999', name: 'The codes assigned for transactions where no currency is involved', symbol: null, minorUnit: null, countryCodes: [] },
];

/**
 * ISO 4217 List Three — Selected historical/withdrawn currencies.
 * Strictly separated from active currencies so retired codes cannot be
 * accidentally selected for live business records.
 */
const RAW_HISTORICAL_CURRENCIES: readonly RawCurrencySpec[] = [
  { code: 'BGN', numericCode: '975', name: 'Bulgarian Lev', symbol: 'лв', minorUnit: 2, withdrawnDate: '2025-12-31', replacedBy: 'EUR', countryCodes: ['BG'], note: 'Withdrawn effective 2026-01-01 when Bulgaria adopted EUR (ISO 4217 Amendment No. 180).' },
  { code: 'ANG', numericCode: '532', name: 'Netherlands Antillean Guilder', symbol: 'ƒ', minorUnit: 2, withdrawnDate: '2025-03-31', replacedBy: 'XCG', countryCodes: ['CW', 'SX'], note: 'Replaced by XCG (Caribbean Guilder).' },
  { code: 'ZWL', numericCode: '932', name: 'Zimbabwe Dollar', symbol: 'Z$', minorUnit: 2, withdrawnDate: '2024-06-25', replacedBy: 'ZWG', countryCodes: ['ZW'], note: 'Replaced by ZWG (Zimbabwe Gold) per ISO 4217 Amendment No. 177.' },
  { code: 'HRK', numericCode: '191', name: 'Kuna', symbol: 'kn', minorUnit: 2, withdrawnDate: '2022-12-31', replacedBy: 'EUR', countryCodes: ['HR'] },
  { code: 'SLL', numericCode: '694', name: 'Leone (old)', symbol: 'Le', minorUnit: 2, withdrawnDate: '2022-07-01', replacedBy: 'SLE', countryCodes: ['SL'] },
  { code: 'CUC', numericCode: '931', name: 'Peso Convertible', symbol: 'CUC$', minorUnit: 2, withdrawnDate: '2021-06-30', replacedBy: 'CUP', countryCodes: ['CU'] },
  { code: 'VEF', numericCode: '937', name: 'Bolívar', symbol: 'Bs', minorUnit: 2, withdrawnDate: '2018-08-20', replacedBy: 'VES', countryCodes: ['VE'] },
  { code: 'STD', numericCode: '678', name: 'Dobra (old)', symbol: 'Db', minorUnit: 2, withdrawnDate: '2018-01-01', replacedBy: 'STN', countryCodes: ['ST'] },
  { code: 'MRO', numericCode: '478', name: 'Ouguiya (old)', symbol: 'UM', minorUnit: 2, withdrawnDate: '2018-01-01', replacedBy: 'MRU', countryCodes: ['MR'] },
  { code: 'BYR', numericCode: '974', name: 'Belarusian Ruble (old)', symbol: 'Br', minorUnit: 0, withdrawnDate: '2016-07-01', replacedBy: 'BYN', countryCodes: ['BY'] },
  { code: 'LTL', numericCode: '440', name: 'Lithuanian Litas', symbol: 'Lt', minorUnit: 2, withdrawnDate: '2014-12-31', replacedBy: 'EUR', countryCodes: ['LT'] },
  { code: 'LVL', numericCode: '428', name: 'Latvian Lats', symbol: 'Ls', minorUnit: 2, withdrawnDate: '2013-12-31', replacedBy: 'EUR', countryCodes: ['LV'] },
  { code: 'ZMK', numericCode: '894', name: 'Zambian Kwacha (old)', symbol: 'ZK', minorUnit: 2, withdrawnDate: '2013-01-01', replacedBy: 'ZMW', countryCodes: ['ZM'] },
  { code: 'EEK', numericCode: '233', name: 'Kroon', symbol: 'kr', minorUnit: 2, withdrawnDate: '2010-12-31', replacedBy: 'EUR', countryCodes: ['EE'] },
  { code: 'SKK', numericCode: '703', name: 'Slovak Koruna', symbol: 'Sk', minorUnit: 2, withdrawnDate: '2008-12-31', replacedBy: 'EUR', countryCodes: ['SK'] },
  { code: 'CYP', numericCode: '196', name: 'Cyprus Pound', symbol: '£', minorUnit: 2, withdrawnDate: '2007-12-31', replacedBy: 'EUR', countryCodes: ['CY'] },
  { code: 'MTL', numericCode: '470', name: 'Maltese Lira', symbol: 'Lm', minorUnit: 2, withdrawnDate: '2007-12-31', replacedBy: 'EUR', countryCodes: ['MT'] },
  { code: 'SIT', numericCode: '705', name: 'Tolar', symbol: 'SIT', minorUnit: 2, withdrawnDate: '2006-12-31', replacedBy: 'EUR', countryCodes: ['SI'] },
  { code: 'ATS', numericCode: '040', name: 'Schilling', symbol: null, minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['AT'] },
  { code: 'BEF', numericCode: '056', name: 'Belgian Franc', symbol: null, minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['BE'] },
  { code: 'DEM', numericCode: '276', name: 'Deutsche Mark', symbol: 'DM', minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['DE'] },
  { code: 'ESP', numericCode: '724', name: 'Spanish Peseta', symbol: '₧', minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['ES'] },
  { code: 'FIM', numericCode: '246', name: 'Markka', symbol: null, minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['FI'] },
  { code: 'FRF', numericCode: '250', name: 'French Franc', symbol: '₣', minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['FR'] },
  { code: 'GRD', numericCode: '300', name: 'Drachma', symbol: '₯', minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['GR'] },
  { code: 'IEP', numericCode: '372', name: 'Irish Pound', symbol: '£', minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['IE'] },
  { code: 'ITL', numericCode: '380', name: 'Italian Lira', symbol: '₤', minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['IT'] },
  { code: 'LUF', numericCode: '442', name: 'Luxembourg Franc', symbol: null, minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['LU'] },
  { code: 'NLG', numericCode: '528', name: 'Netherlands Guilder', symbol: 'ƒ', minorUnit: 2, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['NL'] },
  { code: 'PTE', numericCode: '620', name: 'Portuguese Escudo', symbol: null, minorUnit: 0, withdrawnDate: '2002-02-28', replacedBy: 'EUR', countryCodes: ['PT'] },
  { code: 'TRL', numericCode: '792', name: 'Old Turkish Lira', symbol: '₤', minorUnit: 0, withdrawnDate: '2005-01-01', replacedBy: 'TRY', countryCodes: ['TR'] },
  { code: 'ROL', numericCode: '642', name: 'Old Leu', symbol: null, minorUnit: 0, withdrawnDate: '2005-07-01', replacedBy: 'RON', countryCodes: ['RO'] },
  { code: 'GHC', numericCode: '288', name: 'Ghana Cedi (old)', symbol: '₵', minorUnit: 2, withdrawnDate: '2007-07-01', replacedBy: 'GHS', countryCodes: ['GH'] },
  { code: 'RUR', numericCode: '810', name: 'Russian Ruble (pre-1998)', symbol: null, minorUnit: 2, withdrawnDate: '1998-01-01', replacedBy: 'RUB', countryCodes: ['RU'] },
];

export const ACTIVE_FIAT_CURRENCIES: readonly CurrencyRecord[] = Object.freeze(
  RAW_ACTIVE_FIAT.map((spec) => freezeCurrency(spec, 'fiat', 'active')),
);

export const FUND_CODES: readonly CurrencyRecord[] = Object.freeze(
  RAW_FUND_CODES.map((spec) => freezeCurrency(spec, 'fund', 'active')),
);

export const PRECIOUS_METAL_CODES: readonly CurrencyRecord[] = Object.freeze(
  RAW_PRECIOUS_METAL_CODES.map((spec) => freezeCurrency(spec, 'precious_metal', 'active')),
);

export const SPECIAL_CURRENCY_CODES: readonly CurrencyRecord[] = Object.freeze(
  RAW_SPECIAL_CODES.map((spec) => freezeCurrency(spec, 'special', 'active')),
);

export const HISTORICAL_CURRENCIES: readonly CurrencyRecord[] = Object.freeze(
  RAW_HISTORICAL_CURRENCIES.map((spec) => freezeCurrency(spec, 'historical', 'historical')),
);

/**
 * All active ISO 4217 List One entries (fiat + fund + precious metals + special).
 * Excludes historical List Three currencies.
 */
export const ALL_ACTIVE_CURRENCY_CODES: readonly CurrencyRecord[] = Object.freeze([
  ...ACTIVE_FIAT_CURRENCIES,
  ...FUND_CODES,
  ...PRECIOUS_METAL_CODES,
  ...SPECIAL_CURRENCY_CODES,
]);

/**
 * Complete registry union (active + historical). Use classification/status filters
 * or getCurrencyByCode() defaults to avoid treating historical codes as active.
 */
export const ALL_CURRENCIES: readonly CurrencyRecord[] = Object.freeze([
  ...ALL_ACTIVE_CURRENCY_CODES,
  ...HISTORICAL_CURRENCIES,
]);
