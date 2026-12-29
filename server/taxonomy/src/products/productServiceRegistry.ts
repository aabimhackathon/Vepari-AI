import type {
  ProductOrServiceCategory,
  ProductOrServiceFamily,
  ProductOrServiceKind,
} from '../contracts/types.js';
import { TAXONOMY_DATASET_VERSION } from '../canonical/vepariTaxonomyData.js';

/**
 * Separate Products & Services Registry (§9).
 * Deliberately separated from Business Activity classification so a single
 * manufacturer, trader, or service firm can offer multiple goods and services.
 * HS 2022 codes apply strictly to physical merchandise (never services).
 */
export const PRODUCT_AND_SERVICE_CATALOG: readonly ProductOrServiceCategory[] = [
  // =========================================================================
  // PRODUCTS (Agricultural, Raw Materials, Manufactured, Industrial, Consumer, Digital)
  // =========================================================================
  {
    id: 'ps.prod.raw_milk',
    code: 'VEP-PS-P01',
    kind: 'product',
    family: 'agricultural_products',
    name: 'Farm-Fresh & Chilled Raw Milk',
    description: 'Primary unprocessed cow and buffalo milk collected daily at farm gates or village chilling centres.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.agriculture', 'vep.ind.dairy_production'],
    relatedActivityIds: ['vep.act.dairy_farming'],
    countryApplicability: 'global',
    keywords: ['raw milk', 'chilled milk', 'cow milk', 'buffalo milk', 'dairy produce'],
    aliases: ['taaza doodh', 'farm milk'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '04',
        referenceNote: 'HS Chapter 04 covers Dairy produce & natural milk; exact 6/8-digit tariff requires official customs lookup.',
        verificationStatus: 'verified_structural_reference',
      },
      {
        standard: 'CPC_2_1',
        sectionOrChapterCode: '02',
        referenceNote: 'UN CPC Division 02 — Live animals and animal products (structural reference).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.grains_pulses',
    code: 'VEP-PS-P02',
    kind: 'product',
    family: 'raw_materials',
    name: 'Food Grains, Pulses & Farm Harvest Commodities',
    description: 'Primary cereal grains, pulses, spices, and cleaned agricultural harvest lots sold raw.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.agriculture', 'vep.ind.food_grain_horticulture'],
    relatedActivityIds: ['vep.act.crop_horticulture_farming', 'vep.act.merchant_export_import'],
    countryApplicability: 'global',
    keywords: ['grains', 'wheat', 'rice', 'pulses', 'raw farm produce'],
    aliases: ['anaaj', 'mandi produce'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '10',
        referenceNote: 'HS Chapter 10 covers Cereals (Chapter 07 edible vegetables/pulses); physical merchandise only.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.bakery_goods',
    code: 'VEP-PS-P03',
    kind: 'product',
    family: 'consumer_products',
    name: 'Baked Breads, Cakes, Biscuits & Confectionery',
    description: 'Ready-to-eat freshly baked goods and confectionery packaged for retail or wholesale buyers.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.food_beverage', 'vep.ind.bakery_products'],
    relatedActivityIds: ['vep.act.bakery_confectionery'],
    countryApplicability: 'global',
    keywords: ['bread', 'cake', 'biscuit', 'bakery goods', 'pastry', 'confectionery'],
    aliases: ['pav', 'khari', 'rusk'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '19',
        referenceNote: 'HS Chapter 19 covers Preparations of cereals, flour, pastrycooks products (physical goods only).',
        verificationStatus: 'verified_structural_reference',
      },
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: null,
        referenceNote: 'Classified under India HSN physical food schedules via CBIC tariff lookup (full table not bundled).',
        verificationStatus: 'requires_full_dataset_import',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.spices_snacks',
    code: 'VEP-PS-P04',
    kind: 'product',
    family: 'physical_goods',
    name: 'Packaged Ground Spices, Pickles, Papad & Namkeen',
    description: 'Processed condiments, blended masalas, and regional savoury snack pouches.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.food_beverage', 'vep.sec.other_msme_frontier'],
    relatedActivityIds: ['vep.act.spice_masala_processing', 'vep.act.multi_sector_shg_enterprise'],
    countryApplicability: 'global',
    keywords: ['spices', 'masala', 'namkeen', 'papad', 'snacks', 'pickle'],
    aliases: ['farsan', 'gruh udyog snacks'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '09',
        referenceNote: 'HS Chapter 09 covers Coffee, tea, maté and spices (Chapter 21 miscellaneous edible preparations).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.cotton_fabric',
    code: 'VEP-PS-P05',
    kind: 'product',
    family: 'manufactured_goods',
    name: 'Woven Cotton Fabrics, Handloom Cloth & Cotton Yarn',
    description: 'Spun cotton yarns, grey/dyed woven fabrics, and handloom textiles manufactured for garment makers or retail.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.textiles_leather', 'vep.ind.cotton_textile_mills'],
    relatedActivityIds: ['vep.act.cotton_textile_manufacturing', 'vep.act.handloom_weaving'],
    countryApplicability: 'global',
    keywords: ['cotton fabric', 'cotton yarn', 'handloom cloth', 'textile rolls'],
    aliases: ['kora kapda', 'khadi cloth'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '52',
        referenceNote: 'HS Chapter 52 covers Cotton yarn and woven cotton fabrics (physical merchandise only).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.apparel',
    code: 'VEP-PS-P06',
    kind: 'product',
    family: 'consumer_products',
    name: 'Readymade Clothing, Ethnic Wear & Finished Apparel',
    description: 'Stitched garments sold through workshops, boutiques, or online D2C clothing stores.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.textiles_leather', 'vep.ind.online_apparel_d2c_retail'],
    relatedActivityIds: ['vep.act.garment_tailoring_manufacturing', 'vep.act.online_clothing_store', 'vep.act.handloom_weaving'],
    countryApplicability: 'global',
    keywords: ['clothing', 'apparel', 'garments', 'saree', 'kurta', 'fashion'],
    aliases: ['readymade kapda', 'wearables'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '62',
        referenceNote: 'HS Chapters 61 & 62 cover knitted and non-knitted articles of apparel (physical goods only).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.metal_components',
    code: 'VEP-PS-P07',
    kind: 'product',
    family: 'industrial_goods',
    name: 'Precision Machined Metal Parts, Fasteners & Enclosures',
    description: 'Fabricated brackets, CNC-turned shafts, and industrial sheet-metal sub-assemblies.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.manufacturing', 'vep.ind.precision_metal_machinery'],
    relatedActivityIds: ['vep.act.metal_fabrication_job_work'],
    countryApplicability: 'global',
    keywords: ['metal parts', 'cnc components', 'sheet metal', 'enclosures'],
    aliases: ['industrial hardware'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '73',
        referenceNote: 'HS Chapter 73 covers Articles of iron or steel (physical industrial goods only).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.electronics_pcb',
    code: 'VEP-PS-P08',
    kind: 'product',
    family: 'components',
    name: 'Assembled PCBs, Industrial Sensors & Electronic Modules',
    description: 'Mounted circuit boards, embedded robotics controllers, and semiconductor sub-assemblies.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.manufacturing', 'vep.ind.semiconductor_pcb_assembly'],
    relatedActivityIds: ['vep.act.electronics_semiconductor_manufacturing', 'vep.act.legacy_hardware_assembly'],
    countryApplicability: 'global',
    keywords: ['pcb', 'semiconductors', 'sensors', 'electronic components', 'robotics modules'],
    aliases: ['pcba', 'chip modules'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '85',
        referenceNote: 'HS Chapter 85 covers Electrical machinery, electronic integrated circuits & PCBs.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.solar_ev_kit',
    code: 'VEP-PS-P09',
    kind: 'product',
    family: 'equipment',
    name: 'Rooftop Solar PV Kits & EV Charging Equipment',
    description: 'Photovoltaic module arrays, grid inverters, and AC/DC EV supply equipment hardware.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.construction_energy', 'vep.ind.solar_ev_charging'],
    relatedActivityIds: ['vep.act.solar_epc_ev_installation'],
    countryApplicability: 'global',
    keywords: ['solar kit', 'inverter', 'ev charger', 'clean energy equipment'],
    aliases: ['pv array'],
    externalStandardRefs: [
      {
        standard: 'HS_2022',
        sectionOrChapterCode: '85',
        referenceNote: 'HS Chapter 85 covers solar photovoltaic cells, inverters & electrical charging gear.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.grocery_staples',
    code: 'VEP-PS-P10',
    kind: 'product',
    family: 'consumer_products',
    name: 'Packaged FMCG Groceries, Edible Oils & Daily Provisions',
    description: 'Retail & wholesale packaged household food staples, soaps, beverages, and everyday FMCG goods.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.trade_commerce', 'vep.ind.fmcg_grocery_wholesale', 'vep.ind.neighbourhood_grocery_retail'],
    relatedActivityIds: ['vep.act.wholesale_grocery', 'vep.act.retail_grocery_kirana'],
    countryApplicability: 'global',
    keywords: ['grocery', 'fmcg', 'provisions', 'kirana stock', 'staples'],
    aliases: ['ration', 'daily essentials'],
    externalStandardRefs: [
      {
        standard: 'UNSPSC',
        sectionOrChapterCode: null,
        referenceNote: 'UNSPSC Food Beverage & Tobacco segment schema interface (commercial table requires GS1/UNSPSC license).',
        verificationStatus: 'requires_full_dataset_import',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.prod.saas_software',
    code: 'VEP-PS-P11',
    kind: 'product',
    family: 'digital_products',
    name: 'Cloud SaaS Subscriptions & Packaged Software Licenses',
    description: 'Subscription digital tools, cloud applications, and downloadable software licenses (NOT physical customs HS goods).',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.it_digital', 'vep.ind.software_saas_engineering'],
    relatedActivityIds: ['vep.act.custom_software_saas', 'vep.act.ai_ml_cybersecurity_labs'],
    countryApplicability: 'global',
    keywords: ['saas', 'software license', 'digital product', 'cloud software'],
    aliases: ['subscription software'],
    externalStandardRefs: [
      {
        standard: 'CPC_2_1',
        sectionOrChapterCode: '84',
        referenceNote: 'UN CPC Division 84 — Telecommunications, broadcasting and information supply / software originals.',
        verificationStatus: 'verified_structural_reference',
      },
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9983',
        referenceNote: 'India SAC Heading 9983 covers IT software & information technology services (not physical HS goods).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },

  // =========================================================================
  // SERVICES (All 11 Service Families Explicitly Covered)
  // =========================================================================
  {
    id: 'ps.serv.software_engineering',
    code: 'VEP-PS-S01',
    kind: 'service',
    family: 'digital_services',
    name: 'Custom Software Development, Cloud & Cybersecurity Engineering',
    description: 'Bespoke application programming, API integration, AI/ML deployment, and managed cyber defence services.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.it_digital', 'vep.ind.software_saas_engineering'],
    relatedActivityIds: ['vep.act.custom_software_saas', 'vep.act.ai_ml_cybersecurity_labs'],
    countryApplicability: 'global',
    keywords: ['software development service', 'web app service', 'cybersecurity audit', 'ai integration'],
    aliases: ['it engineering service'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9983',
        referenceNote: 'India SAC 9983 — Other professional, technical & business services including IT design/development.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.device_repair',
    code: 'VEP-PS-S02',
    kind: 'service',
    family: 'maintenance_services',
    name: 'Mobile Phone, Laptop & Consumer Electronics Repair Service',
    description: 'Hardware diagnosis, cracked display swaps, battery replacement, and circuit board servicing.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.hospitality_repair', 'vep.ind.consumer_electronics_repair'],
    relatedActivityIds: ['vep.act.mobile_phone_repair', 'vep.act.retired_manual_typewriter_repair'],
    countryApplicability: 'global',
    keywords: ['mobile phone repair', 'screen repair', 'battery replacement', 'maintenance service'],
    aliases: ['handset repair'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9987',
        referenceNote: 'India SAC 9987 — Maintenance, repair and installation (except construction) services.',
        verificationStatus: 'verified_structural_reference',
      },
      {
        standard: 'CPC_2_1',
        sectionOrChapterCode: '87',
        referenceNote: 'UN CPC Division 87 — Maintenance, repair and installation services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.digital_marketing',
    code: 'VEP-PS-S03',
    kind: 'service',
    family: 'creative_services',
    name: 'Digital Marketing, SEO & Performance Media Retainers',
    description: 'Search ranking, paid social media campaigns, copywriting, and analytics optimization services.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.ind.accounting_tax_marketing_agencies'],
    relatedActivityIds: ['vep.act.digital_marketing_agency'],
    countryApplicability: 'global',
    keywords: ['digital marketing', 'seo', 'performance ads', 'social media management'],
    aliases: ['growth marketing retainer'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9983',
        referenceNote: 'India SAC Heading 9983 — Advertising and marketing consulting services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.accounting_advisory',
    code: 'VEP-PS-S04',
    kind: 'service',
    family: 'professional_services',
    name: 'Accounting, Bookkeeping, Tax & Statutory Advisory',
    description: 'Financial ledger upkeep, tax filing preparation, audit coordination, and management accounting.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.ind.accounting_tax_marketing_agencies'],
    relatedActivityIds: ['vep.act.accounting_tax_bookkeeping'],
    countryApplicability: 'global',
    keywords: ['accounting', 'bookkeeping', 'tax consulting', 'ca advisory'],
    aliases: ['compliance retainer'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9982',
        referenceNote: 'India SAC 9982 — Legal and accounting services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.financial_advisory',
    code: 'VEP-PS-S05',
    kind: 'service',
    family: 'financial_services',
    name: 'Financial Intermediation, Payments & Wealth Advisory',
    description: 'Regulated distribution of mutual funds/insurance, merchant payment facilitation, and credit advisory.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.ind.clinics_edtech_fintech_ops'],
    relatedActivityIds: ['vep.act.fintech_payment_advisory'],
    countryApplicability: 'global',
    keywords: ['financial advisory', 'payment facilitation', 'insurance broking'],
    aliases: ['wealth distribution'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9971',
        referenceNote: 'India SAC 9971 — Financial and related services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.vocational_edtech',
    code: 'VEP-PS-S06',
    kind: 'service',
    family: 'education_services',
    name: 'Vocational Training, EDP Coaching & Online Courses',
    description: 'Structured in-person or digital entrepreneurship training, skill certifications, and tutoring.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.ind.clinics_edtech_fintech_ops'],
    relatedActivityIds: ['vep.act.skill_training_edtech'],
    countryApplicability: 'global',
    keywords: ['skill training', 'education service', 'coaching', 'edtech'],
    aliases: ['edp workshop'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9992',
        referenceNote: 'India SAC 9992 — Education services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.healthcare_clinic',
    code: 'VEP-PS-S07',
    kind: 'service',
    family: 'healthcare_services',
    name: 'Outpatient Clinic Consultations & Diagnostic Testing',
    description: 'Clinical consultations, pathology sample diagnostics, and wellness therapies.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.ind.clinics_edtech_fintech_ops'],
    relatedActivityIds: ['vep.act.diagnostic_clinic_pharmacy'],
    countryApplicability: 'global',
    keywords: ['healthcare', 'clinic consultation', 'diagnostic testing'],
    aliases: ['medical consultation'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9993',
        referenceNote: 'India SAC 9993 — Human health and social care services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.civil_contracting',
    code: 'VEP-PS-S08',
    kind: 'service',
    family: 'technical_services',
    name: 'Civil Construction, Solar Installation & Engineering Works',
    description: 'Site engineering, solar rooftop erection, MEP installation, and commercial interior fitout services.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.construction_energy', 'vep.ind.building_renovation_civil', 'vep.ind.solar_ev_charging'],
    relatedActivityIds: ['vep.act.building_construction_contracting', 'vep.act.solar_epc_ev_installation'],
    countryApplicability: 'global',
    keywords: ['civil contracting', 'solar installation', 'technical engineering service'],
    aliases: ['epc works'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9954',
        referenceNote: 'India SAC 9954 — Construction services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.freight_warehousing',
    code: 'VEP-PS-S09',
    kind: 'service',
    family: 'logistics_services',
    name: 'Road Freight Transport, Parcel Delivery & Cold Warehousing',
    description: 'Consignment cargo movement, last-mile fulfilment, and temperature-controlled inventory storage.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.logistics', 'vep.ind.road_freight_fulfilment'],
    relatedActivityIds: ['vep.act.freight_courier_warehousing'],
    countryApplicability: 'global',
    keywords: ['freight service', 'courier', 'warehousing', 'logistics'],
    aliases: ['3pl storage'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9965',
        referenceNote: 'India SAC 9965 — Goods transport services (9967 supporting/storage services).',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.catering_hospitality',
    code: 'VEP-PS-S10',
    kind: 'service',
    family: 'hospitality_services',
    name: 'Daily Tiffin Meal Plans, Catering & Homestay Hospitality',
    description: 'Prepared daily meal box subscriptions, cloud kitchen catering, and short-term lodging services.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.hospitality_repair', 'vep.ind.tiffin_cloud_kitchen_hotels'],
    relatedActivityIds: ['vep.act.tiffin_cloud_kitchen_service'],
    countryApplicability: 'global',
    keywords: ['tiffin service', 'catering', 'cloud kitchen meals', 'hospitality'],
    aliases: ['dabba subscription'],
    externalStandardRefs: [
      {
        standard: 'NPCMS_SAC_IN',
        sectionOrChapterCode: '9963',
        referenceNote: 'India SAC 9963 — Accommodation, food and beverage services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
  {
    id: 'ps.serv.creative_design',
    code: 'VEP-PS-S11',
    kind: 'service',
    family: 'consulting_services',
    name: 'Brand Design, Business Consulting & Craft Curation',
    description: 'Visual identity creation, packaging design, and business/growth advisory consulting.',
    parentCategoryId: null,
    relatedIndustryIds: ['vep.sec.finance_professional', 'vep.sec.other_msme_frontier'],
    relatedActivityIds: ['vep.act.creative_artisan_studio', 'vep.act.multi_sector_shg_enterprise'],
    countryApplicability: 'global',
    keywords: ['brand design', 'consulting service', 'craft curation'],
    aliases: ['design advisory'],
    externalStandardRefs: [
      {
        standard: 'CPC_2_1',
        sectionOrChapterCode: '83',
        referenceNote: 'UN CPC Division 83 — Other professional, technical and business services.',
        verificationStatus: 'verified_structural_reference',
      },
    ],
    version: TAXONOMY_DATASET_VERSION,
    status: 'active',
  },
] as const;

export class ProductAndServiceRegistry {
  private readonly itemsById = new Map<string, ProductOrServiceCategory>();

  constructor(items: readonly ProductOrServiceCategory[] = PRODUCT_AND_SERVICE_CATALOG) {
    for (const item of items) {
      this.itemsById.set(item.id, item);
    }
  }

  listAll(options?: {
    readonly kind?: ProductOrServiceKind;
    readonly family?: ProductOrServiceFamily;
    readonly query?: string;
  }): readonly ProductOrServiceCategory[] {
    const q = options?.query?.trim().toLowerCase() ?? '';
    return Array.from(this.itemsById.values()).filter((item) => {
      if (options?.kind && item.kind !== options.kind) return false;
      if (options?.family && item.family !== options.family) return false;
      if (q) {
        const hay = `${item.name} ${item.code} ${item.description} ${item.keywords.join(' ')} ${item.aliases.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getById(id: string): ProductOrServiceCategory | null {
    return this.itemsById.get(id.trim()) ?? null;
  }

  listForNode(nodeId: string, relatedIds: readonly string[] = []): readonly ProductOrServiceCategory[] {
    const idSet = new Set(relatedIds);
    return Array.from(this.itemsById.values()).filter(
      (item) =>
        idSet.has(item.id) ||
        item.relatedActivityIds.includes(nodeId) ||
        item.relatedIndustryIds.includes(nodeId),
    );
  }
}

export const sharedProductServiceRegistry = new ProductAndServiceRegistry();
