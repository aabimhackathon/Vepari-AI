import type { DatasetProvenance } from './types.js';

export const REGISTRY_DATASET_VERSION = '2026.01.1';
export const REGISTRY_VERIFIED_DATE = '2026-12-27';

/**
 * Authoritative provenance catalog documenting exact sources, verification
 * status, and known limitations for Phase 01 reference data.
 */
export const DATASET_PROVENANCE: readonly DatasetProvenance[] = [
  {
    id: 'iso-3166-1',
    sourceName: 'ISO 3166-1 Country Codes (assigned alpha-2, alpha-3, numeric)',
    maintainer: 'International Organization for Standardization (ISO 3166/MA)',
    referenceUrl: 'https://www.iso.org/iso-3166-country-codes.html',
    datasetVersion: 'ISO 3166-1 (249 officially assigned entries)',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: 'All 249 officially assigned ISO 3166-1 alpha-2, alpha-3, and numeric codes.',
    limitations: [
      'No licensed ISO machine-readable XML/CSV dump was bundled in the container; records are authored from ISO 3166-1 standards knowledge and cross-checked against IANA tzdata zone1970.tab (247 entries) and UN M49 classifications.',
      'Re-verify official full country names against the ISO Online Browsing Platform (OBP) during scheduled registry updates.',
    ],
  },
  {
    id: 'un-members-m49',
    sourceName: 'UN Member States, Observer States & M49 Standard Area Codes',
    maintainer: 'United Nations Statistics Division',
    referenceUrl: 'https://unstats.un.org/unsd/methodology/m49/',
    datasetVersion: 'UN 193 members + 2 observers + M49 Rev. 4',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: '193 UN Member States, 2 UN Non-Member Observer States (Holy See, State of Palestine), and UN M49 region/subregion mappings.',
    limitations: [
      'Antarctica (AQ) is mapped to an Antarctica custom grouping because UN M49 does not assign it to one of the five continental regions.',
      'Sovereignty classifications reflect UN membership/observer status only and do not imply political endorsement.',
    ],
  },
  {
    id: 'iso-3166-2-in',
    sourceName: 'ISO 3166-2:IN Subdivisions of India',
    maintainer: 'International Organization for Standardization (ISO 3166/MA)',
    referenceUrl: 'https://www.iso.org/obp/ui/#iso:code:3166:IN',
    datasetVersion: 'ISO 3166-2:IN post-2023-11-23 update',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: 'All 28 States and 8 Union Territories of India, including IN-DH, IN-LA, and Nov 2023 updates (IN-CG, IN-OD, IN-TS, IN-UK) with legacy aliases preserved.',
    limitations: [
      'Subdivisions for countries other than India are intentionally not fabricated in Phase 01 and return empty arrays until verified ISO 3166-2 datasets are imported.',
      'Legacy aliases (IN-TG, IN-CT, IN-OR, IN-UT, IN-DN, IN-DD) are retained for reference only and are not emitted as active ISO 3166-2 codes.',
    ],
  },
  {
    id: 'iso-4217-six',
    sourceName: 'ISO 4217 Currency Codes (List One & List Three)',
    maintainer: 'SIX Financial Information AG (ISO 4217 Maintenance Agency)',
    referenceUrl: 'https://www.six-group.com/en/products-services/financial-information/data-standards.html',
    datasetVersion: 'ISO 4217 through Amendment No. 180 (effective 2026-01-01)',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: 'Active fiat currencies, fund codes, precious-metal codes, special non-fiat codes, and selected historical currencies (kept separate).',
    limitations: [
      'Individual historical effectiveFrom dates that were not individually confirmed are stored as null rather than guessed.',
      'List Three historical coverage focuses on major modern transitions and superseded national currencies (including BGN effective 2026-01-01, ANG, ZWL, HRK, SLL, and Euro-legacy currencies); it is not an exhaustive archive of every pre-1990 withdrawn code.',
      'Currency display symbols are provided only where reliably established and fallback to null otherwise.',
    ],
  },
  {
    id: 'iana-tzdata',
    sourceName: 'IANA Time Zone Database (zone1970.tab)',
    maintainer: 'Internet Assigned Numbers Authority (IANA)',
    referenceUrl: 'https://www.iana.org/time-zones',
    datasetVersion: 'Container /usr/share/zoneinfo/zone1970.tab',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: 'Canonical IANA time-zone identifiers mapped to ISO 3166-1 alpha-2 codes.',
    limitations: [
      'zone1970.tab contains 247 unique alpha-2 codes; uninhabited territories BV (Bouvet Island) and HM (Heard Island and McDonald Islands) have no assigned tzdata zone.',
      'zone1970.tab links certain small territories to shared primary zones (e.g., Europe/Zurich or Pacific/Auckland) rather than historical alias names.',
    ],
  },
  {
    id: 'itu-e164',
    sourceName: 'ITU-T E.164 International Public Telecommunication Numbering Plan',
    maintainer: 'International Telecommunication Union (ITU)',
    referenceUrl: 'https://www.itu.int/rec/T-REC-E.164',
    datasetVersion: 'E.164 country calling codes reference',
    verifiedDate: REGISTRY_VERIFIED_DATE,
    scope: 'Country calling codes for countries and territories with assigned numbering prefixes.',
    limitations: [
      'Territories without independent/unambiguous E.164 prefixes (such as AQ, BV, HM, GS, TF, UM) are stored as null.',
      'NANP territories share "+1"; full area-code level dialing plans are outside Phase 01 scope.',
    ],
  },
];

export function getProvenanceById(id: string): DatasetProvenance | undefined {
  return DATASET_PROVENANCE.find((entry) => entry.id === id);
}
