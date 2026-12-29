import { REGISTRY_VERIFIED_DATE } from '../provenance.js';
import type { CountryJurisdiction, SubdivisionRecord } from '../types.js';
import { ALL_ISO_COUNTRIES } from './countries.js';

interface RawIndiaSubdivision {
  readonly code: string;
  readonly name: string;
  readonly category: 'state' | 'union_territory';
  readonly legacyCodes?: readonly string[];
  readonly effectiveDate?: string;
  readonly note?: string;
}

/**
 * Official ISO 3166-2:IN subdivisions of India: 28 States + 8 Union Territories (36 total).
 * Incorporates 2019 Ladakh (IN-LA), 2020 merged UT (IN-DH), and 2023-11-23 ISO code updates
 * (IN-CG, IN-OD, IN-TS, IN-UK) with superseded codes retained only in legacyCodes.
 */
const RAW_INDIA_SUBDIVISIONS: readonly RawIndiaSubdivision[] = [
  // 28 States
  { code: 'IN-AP', name: 'Andhra Pradesh', category: 'state' },
  { code: 'IN-AR', name: 'Arunachal Pradesh', category: 'state' },
  { code: 'IN-AS', name: 'Assam', category: 'state' },
  { code: 'IN-BR', name: 'Bihar', category: 'state' },
  { code: 'IN-CG', name: 'Chhattisgarh', category: 'state', legacyCodes: ['IN-CT'], effectiveDate: '2023-11-23' },
  { code: 'IN-GA', name: 'Goa', category: 'state' },
  { code: 'IN-GJ', name: 'Gujarat', category: 'state' },
  { code: 'IN-HP', name: 'Himachal Pradesh', category: 'state' },
  { code: 'IN-HR', name: 'Haryana', category: 'state' },
  { code: 'IN-JH', name: 'Jharkhand', category: 'state' },
  { code: 'IN-KA', name: 'Karnataka', category: 'state' },
  { code: 'IN-KL', name: 'Kerala', category: 'state' },
  { code: 'IN-MH', name: 'Maharashtra', category: 'state' },
  { code: 'IN-ML', name: 'Meghalaya', category: 'state' },
  { code: 'IN-MN', name: 'Manipur', category: 'state' },
  { code: 'IN-MP', name: 'Madhya Pradesh', category: 'state' },
  { code: 'IN-MZ', name: 'Mizoram', category: 'state' },
  { code: 'IN-NL', name: 'Nagaland', category: 'state' },
  { code: 'IN-OD', name: 'Odisha', category: 'state', legacyCodes: ['IN-OR'], effectiveDate: '2023-11-23' },
  { code: 'IN-PB', name: 'Punjab', category: 'state' },
  { code: 'IN-RJ', name: 'Rajasthan', category: 'state' },
  { code: 'IN-SK', name: 'Sikkim', category: 'state' },
  { code: 'IN-TN', name: 'Tamil Nadu', category: 'state' },
  { code: 'IN-TR', name: 'Tripura', category: 'state' },
  { code: 'IN-TS', name: 'Telangana', category: 'state', legacyCodes: ['IN-TG'], effectiveDate: '2023-11-23' },
  { code: 'IN-UK', name: 'Uttarakhand', category: 'state', legacyCodes: ['IN-UT'], effectiveDate: '2023-11-23' },
  { code: 'IN-UP', name: 'Uttar Pradesh', category: 'state' },
  { code: 'IN-WB', name: 'West Bengal', category: 'state' },

  // 8 Union Territories
  { code: 'IN-AN', name: 'Andaman and Nicobar Islands', category: 'union_territory' },
  { code: 'IN-CH', name: 'Chandigarh', category: 'union_territory' },
  {
    code: 'IN-DH',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    category: 'union_territory',
    legacyCodes: ['IN-DN', 'IN-DD'],
    effectiveDate: '2020-11-24',
    note: 'Merged union territory replacing former IN-DN and IN-DD.',
  },
  { code: 'IN-DL', name: 'Delhi', category: 'union_territory' },
  { code: 'IN-JK', name: 'Jammu and Kashmir', category: 'union_territory', effectiveDate: '2019-11-22' },
  { code: 'IN-LA', name: 'Ladakh', category: 'union_territory', effectiveDate: '2019-11-22' },
  { code: 'IN-LD', name: 'Lakshadweep', category: 'union_territory' },
  { code: 'IN-PY', name: 'Puducherry', category: 'union_territory' },
];

const IN_PROVENANCE: readonly string[] = ['iso-3166-2-in'];

export const INDIA_SUBDIVISIONS: readonly SubdivisionRecord[] = Object.freeze(
  RAW_INDIA_SUBDIVISIONS.map((raw): SubdivisionRecord => {
    const record: SubdivisionRecord = {
      id: `subdivision:${raw.code}`,
      code: raw.code,
      countryAlpha2: 'IN',
      parentId: 'country:IN',
      name: raw.name,
      category: raw.category,
      level: raw.category,
      legacyCodes: Object.freeze([...(raw.legacyCodes ?? [])]),
      provenanceIds: IN_PROVENANCE,
      verifiedDate: REGISTRY_VERIFIED_DATE,
      effectiveDate: raw.effectiveDate ?? null,
      ...(raw.note !== undefined ? { note: raw.note } : {}),
    };
    return Object.freeze(record);
  }),
);

/**
 * Verified subdivisions indexed by ISO 3166-1 alpha-2 country code.
 * Phase 01 loads India (ISO 3166-2:IN, 28 states + 8 UTs) only; other countries
 * return empty arrays until verified ISO 3166-2 datasets are imported.
 */
export const SUBDIVISIONS_BY_COUNTRY: Readonly<Record<string, readonly SubdivisionRecord[]>> =
  Object.freeze({
    IN: INDIA_SUBDIVISIONS,
  });

/**
 * Country-level geographical jurisdiction records for all 249 ISO 3166-1 entries.
 * Contains no legal entity structures, tax regimes, or statutory filing logic.
 */
export const COUNTRY_JURISDICTIONS: readonly CountryJurisdiction[] = Object.freeze(
  ALL_ISO_COUNTRIES.map((country): CountryJurisdiction => {
    const subdivisions = SUBDIVISIONS_BY_COUNTRY[country.alpha2] ?? [];
    return Object.freeze({
      id: `country:${country.alpha2}`,
      level: 'country',
      countryAlpha2: country.alpha2,
      countryAlpha3: country.alpha3,
      name: country.commonName,
      parentId: null,
      subdivisionStandard: country.alpha2 === 'IN' ? 'ISO 3166-2:IN' : null,
      hasLoadedSubdivisions: subdivisions.length > 0,
      subdivisionCount: subdivisions.length,
      provenanceIds:
        country.alpha2 === 'IN'
          ? Object.freeze(['iso-3166-1', 'iso-3166-2-in'])
          : Object.freeze(['iso-3166-1']),
    });
  }),
);
