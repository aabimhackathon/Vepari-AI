import {
  BASELINE_COUNTRIES,
  INDIA_SUBDIVISIONS,
  getCountryByAlpha2,
} from '../../../../packages/global-registry/dist/index.js';
import type { CountryTaxonomyExtension } from '../contracts/types.js';

/**
 * Country & Local Terminology Extensions grounded in Phase 01 (@vepari/global-registry).
 * Surfaces authentic Indian MSME/informal phrases alongside global country equivalents
 * without guessing statutory tax rules or compliance filings.
 */
export const COUNTRY_TAXONOMY_EXTENSIONS: readonly CountryTaxonomyExtension[] = [
  {
    id: 'ext-in-kirana',
    countryCode: 'IN',
    countryName: getCountryByAlpha2('IN')?.commonName ?? 'India',
    canonicalNodeId: 'vep.act.retail_grocery_kirana',
    localTerminology: ['Kirana Dukaan', 'Parchun Shop', 'ONDC Neighbourhood Merchant'],
    localEnterpriseExamples: ['Family-run provision store with local UPI QR & khata credit'],
    nationalStandardReference: 'NIC-2008 Division 47 / Udyam Retail Registration',
    nationalCodeNote: 'Eligible for Udyam Micro/Retail Trader registration via Ministry of MSME portal.',
    officialPortalReference: 'https://udyamregistration.gov.in/',
  },
  {
    id: 'ext-in-tiffin',
    countryCode: 'IN',
    countryName: getCountryByAlpha2('IN')?.commonName ?? 'India',
    canonicalNodeId: 'vep.act.tiffin_cloud_kitchen_service',
    localTerminology: ['Dabba / Tiffin Service', 'Home Kitchen', 'Dhaba / Bhojanalay'],
    localEnterpriseExamples: ['Home-based monthly tiffin provider serving hostel & office subscribers'],
    nationalStandardReference: 'NIC-2008 Division 56 / FSSAI Petty Food Operator or State License',
    nationalCodeNote: 'Home kitchens typically begin with FSSAI Registration below ₹12L annual turnover.',
    officialPortalReference: 'https://foscos.fssai.gov.in/',
  },
  {
    id: 'ext-in-handloom',
    countryCode: 'IN',
    countryName: getCountryByAlpha2('IN')?.commonName ?? 'India',
    canonicalNodeId: 'vep.act.handloom_weaving',
    localTerminology: ['Hathkargha Bunkar', 'Khadi Weaver', 'Artisan Pit-Loom Cluster'],
    localEnterpriseExamples: ['Weaver family / master-weaver SHG producing handloom sarees & cloth'],
    nationalStandardReference: 'NIC-2008 Division 13 / Handloom Weaver ID (Pehchan)',
    nationalCodeNote: 'Distinct from powerloom factories for Handloom Mark & ODOP cluster benefits.',
    officialPortalReference: 'https://handlooms.nic.in/',
  },
  {
    id: 'ext-in-jobwork',
    countryCode: 'IN',
    countryName: getCountryByAlpha2('IN')?.commonName ?? 'India',
    canonicalNodeId: 'vep.act.metal_fabrication_job_work',
    localTerminology: ['Karkhana Workshop', 'Job-Work Challan Shop', 'Kharad / Lathe Unit'],
    localEnterpriseExamples: ['MSME contract turning & sheet-metal enclosure workshop in industrial estates'],
    nationalStandardReference: 'NIC-2008 Division 25 / GST Job-Work SAC 9988',
    nationalCodeNote: 'Manufacturing job-work carries separate GST SAC 9988 classification from own-material sales.',
    officialPortalReference: 'https://www.gst.gov.in/',
  },
  {
    id: 'ext-us-software',
    countryCode: 'US',
    countryName: getCountryByAlpha2('US')?.commonName ?? 'United States',
    canonicalNodeId: 'vep.act.custom_software_saas',
    localTerminology: ['SaaS Startup LLC', 'Independent Software Consultancy', 'Dev Studio'],
    localEnterpriseExamples: ['Delaware C-Corp or single-member LLC shipping B2B web software'],
    nationalStandardReference: 'NAICS 2022 Sector 54 (Custom Programming) / Sector 51 (Software Publishers)',
    nationalCodeNote: '6-digit NAICS selected for IRS Schedule C / corporate tax filings.',
    officialPortalReference: 'https://www.census.gov/naics/',
  },
  {
    id: 'ext-gb-marketing',
    countryCode: 'GB',
    countryName: getCountryByAlpha2('GB')?.commonName ?? 'United Kingdom',
    canonicalNodeId: 'vep.act.digital_marketing_agency',
    localTerminology: ['Digital Growth Consultancy', 'Performance Marketing Ltd', 'Sole Trader Agency'],
    localEnterpriseExamples: ['UK boutique SEO & paid acquisition consultancy billed via retainers'],
    nationalStandardReference: 'UK SIC 2007 (derived from Eurostat NACE Rev. 2 Division 73)',
    nationalCodeNote: 'Companies House registration records up to four 5-digit UK SIC codes.',
    officialPortalReference: 'https://www.gov.uk/government/organisations/companies-house',
  },
  {
    id: 'ext-ae-trade',
    countryCode: 'AE',
    countryName: getCountryByAlpha2('AE')?.commonName ?? 'United Arab Emirates',
    canonicalNodeId: 'vep.act.merchant_export_import',
    localTerminology: ['General Trading LLC', 'Free Zone Re-Export House'],
    localEnterpriseExamples: ['Dubai/Abu Dhabi import-export commercial trading license holder'],
    nationalStandardReference: 'ISIC Rev. 4 aligned UAE Economic Activity Register (Section G Div 46)',
    nationalCodeNote: 'Commercial trading activities require specific DED or Free Zone license codes.',
    officialPortalReference: null,
  },
  {
    id: 'ext-sg-saas',
    countryCode: 'SG',
    countryName: getCountryByAlpha2('SG')?.commonName ?? 'Singapore',
    canonicalNodeId: 'vep.act.ai_ml_cybersecurity_labs',
    localTerminology: ['AI & Cybersecurity Engineering Pte Ltd', 'Tech Lab'],
    localEnterpriseExamples: ['Singapore ACRA-registered enterprise AI and managed SOC firm'],
    nationalStandardReference: 'SSIC (aligned with ISIC Rev. 4 Division 62)',
    nationalCodeNote: 'ACRA BizFile records primary and secondary 5-digit SSIC activity codes.',
    officialPortalReference: null,
  },
  {
    id: 'ext-de-mfg',
    countryCode: 'DE',
    countryName: getCountryByAlpha2('DE')?.commonName ?? 'Germany',
    canonicalNodeId: 'vep.act.electronics_semiconductor_manufacturing',
    localTerminology: ['Mittelstand Elektronikfertigung', 'ESDM & Sensorik GmbH'],
    localEnterpriseExamples: ['Precision industrial sensor and controller board manufacturer'],
    nationalStandardReference: 'WZ 2008 / NACE Rev. 2 Division 26',
    nationalCodeNote: 'German WZ 2008 extends Eurostat NACE Rev. 2 with 5-digit statistical detail.',
    officialPortalReference: 'https://www.destatis.de/',
  },
  {
    id: 'ext-jp-bakery',
    countryCode: 'JP',
    countryName: getCountryByAlpha2('JP')?.commonName ?? 'Japan',
    canonicalNodeId: 'vep.act.bakery_confectionery',
    localTerminology: ['Artisanal Bakery & Confectionery Shop', 'Patisserie Unit'],
    localEnterpriseExamples: ['Independent neighbourhood bakery and confectionery counter'],
    nationalStandardReference: 'JSIC (Japan Standard Industrial Classification, aligned macro with ISIC)',
    nationalCodeNote: 'Food sanitation permit governed locally under Japan Ministry of Health, Labour and Welfare.',
    officialPortalReference: null,
  },
] as const;

export function getSupportedExtensionCountries() {
  const codeSet = new Set(COUNTRY_TAXONOMY_EXTENSIONS.map((e) => e.countryCode));
  return BASELINE_COUNTRIES.filter((c) => codeSet.has(c.alpha2)).map((c) => ({
    alpha2Code: c.alpha2,
    shortName: c.commonName,
    currencyCode: c.primaryCurrency,
    region: c.m49.regionName,
    subdivisionCount: c.alpha2 === 'IN' ? INDIA_SUBDIVISIONS.length : 0,
  }));
}

export function listCountryExtensionsForNode(
  nodeId: string,
  countryCode?: string,
): readonly CountryTaxonomyExtension[] {
  const cc = countryCode?.trim().toUpperCase();
  return COUNTRY_TAXONOMY_EXTENSIONS.filter(
    (e) => e.canonicalNodeId === nodeId && (!cc || e.countryCode === cc),
  );
}
