import type { BroadSectorId, SectorGroupDefinition } from '../contracts/types.js';

/**
 * Phase 04 Initial Broad Business Sector Groupings (18 foundational sectors).
 *
 * Designed as an extensible registry layer: each grouping stores neutral classification
 * attributes, typical activities, keywords, regulatory themes, and supported intelligence
 * categories without locking out the full multi-level Phase 05 industry taxonomy.
 */
export const INITIAL_BROAD_SECTOR_CATALOG: readonly SectorGroupDefinition[] = [
  {
    id: 'agriculture_allied',
    label: 'Agriculture & Allied Activities',
    description: 'Crop farming, dairy, fisheries, agri-inputs, cold chain, and farm produce processing.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['agriculture', 'agri', 'farm', 'fertilizer', 'msp', 'mandi', 'crop', 'dairy', 'fisheries', 'kisan'],
    typicalActivities: ['crop cultivation', 'horticulture', 'dairy farming', 'agri-input supply', 'cold storage'],
    regulatoryThemes: ['MSP support', 'FPO schemes', 'agri credit', 'export quotas'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'global_developments'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'manufacturing',
    label: 'Manufacturing & Industrial Production',
    description: 'Discrete and process manufacturing, components, machinery, packaging, and industrial MSMEs.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['manufacturing', 'factory', 'industrial', 'pli', 'machinery', 'production', 'msme', 'iip', 'steel', 'electronics'],
    typicalActivities: ['contract manufacturing', 'metal fabrication', 'electronics assembly', 'packaging'],
    regulatoryThemes: ['PLI incentives', 'environmental clearances', 'factory compliance', 'industrial credit'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'retail_wholesale',
    label: 'Retail & Wholesale Trade',
    description: 'Physical stores, FMCG distribution, wholesale dealers, kirana, and general merchandising.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['retail', 'wholesale', 'trader', 'distribution', 'fmcg', 'kirana', 'gst', 'consumer', 'cpi'],
    typicalActivities: ['wholesale distribution', 'retail store operations', 'inventory trade'],
    regulatoryThemes: ['GST compliance', 'consumer protection', 'food & weight standards'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'food_beverages',
    label: 'Food & Beverages Processing',
    description: 'Packaged foods, bakery, spices, beverages, catering, and FSSAI-regulated production.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['food', 'beverage', 'fssai', 'agro', 'spice', 'bakery', 'packaged food', 'cpi food'],
    typicalActivities: ['food processing', 'beverage bottling', 'cloud kitchen', 'packaged snacks'],
    regulatoryThemes: ['FSSAI licensing', 'cold chain subsidies', 'inflation & commodity costs'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'textiles_apparel',
    label: 'Textiles & Apparel',
    description: 'Spinning, weaving, garment manufacturing, handloom, leather goods, and fashion export.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['textile', 'apparel', 'garment', 'handloom', 'cotton', 'yarn', 'fabric', 'pm mitra'],
    typicalActivities: ['garment stitching', 'fabric dyeing', 'apparel export', 'handloom craft'],
    regulatoryThemes: ['PM MITRA parks', 'duty drawback', 'export promotion'],
    relevantIntelligenceCategories: ['government_and_policy', 'business_and_industry', 'global_developments'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'construction_real_estate',
    label: 'Construction & Real Estate',
    description: 'Civil contracting, housing infrastructure, building materials, commercial spaces, and RERA projects.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['construction', 'real estate', 'infrastructure', 'cement', 'rera', 'housing', 'urban', 'highway'],
    typicalActivities: ['civil contracting', 'property development', 'building material supply'],
    regulatoryThemes: ['RERA rules', 'public tenders', 'steel/cement pricing', 'interest rates'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'financial_and_regulatory'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'transportation_logistics',
    label: 'Transportation & Logistics',
    description: 'Freight forwarding, fleet operators, warehousing, courier delivery, ports, and supply chains.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['logistics', 'transport', 'freight', 'shipping', 'warehousing', 'port', 'supply chain', 'diesel', 'eway'],
    typicalActivities: ['road freight', 'warehousing', 'last-mile delivery', 'customs brokerage'],
    regulatoryThemes: ['e-Way Bill rules', 'PM Gati Shakti', 'fuel prices', 'shipping corridors'],
    relevantIntelligenceCategories: ['economy', 'business_and_industry', 'global_developments'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'education_training',
    label: 'Education & Skill Training',
    description: 'Schools, coaching centres, vocational skill institutes, EdTech, and corporate training.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['education', 'skill', 'training', 'edtech', 'university', 'vocational', 'edp'],
    typicalActivities: ['skill development', 'vocational coaching', 'digital learning content'],
    regulatoryThemes: ['NSDC grants', 'UGC/AICTE policy', 'GST exemptions on education'],
    relevantIntelligenceCategories: ['government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'healthcare_wellness',
    label: 'Healthcare & Wellness',
    description: 'Clinics, pharmacies, diagnostic labs, medical devices, pharma, and wellness centres.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['health', 'healthcare', 'pharma', 'pharmacy', 'diagnostic', 'medical', 'hospital', 'ayush'],
    typicalActivities: ['retail pharmacy', 'diagnostic laboratory', 'medical equipment supply'],
    regulatoryThemes: ['CDSCO drug standards', 'medical device PLI', 'health insurance policy'],
    relevantIntelligenceCategories: ['government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'financial_services',
    label: 'Financial Services & Fintech',
    description: 'NBFC partners, wealth advisors, insurance brokers, payments, and treasury services.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['finance', 'fintech', 'nbfc', 'banking', 'rbi', 'sebi', 'upi', 'payment', 'credit', 'insurance', 'repo rate'],
    typicalActivities: ['financial advisory', 'payment facilitation', 'insurance distribution', 'credit intermediation'],
    regulatoryThemes: ['RBI circulars', 'UPI & payment mandates', 'SEBI norms', 'KYC/AML'],
    relevantIntelligenceCategories: ['financial_and_regulatory', 'economy', 'government_and_policy'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'information_technology',
    label: 'Information Technology & Software',
    description: 'SaaS startups, custom software agencies, cloud engineering, cybersecurity, and AI products.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['software', 'saas', 'it', 'ai', 'cloud', 'cybersecurity', 'digital', 'startup', 'dpiit', 'dpdp', 'tech'],
    typicalActivities: ['software development', 'SaaS subscriptions', 'IT consulting', 'digital automation'],
    regulatoryThemes: ['DPDP privacy rules', 'startup tax incentives', 'software export LUT', 'AI governance'],
    relevantIntelligenceCategories: ['business_and_industry', 'government_and_policy', 'global_developments'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'professional_services',
    label: 'Professional & Consulting Services',
    description: 'Chartered accountants, legal firms, company secretaries, marketing agencies, and B2B advisors.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['consulting', 'accounting', 'audit', 'tax', 'gst', 'legal', 'advisory', 'ca', 'compliance', 'mca'],
    typicalActivities: ['tax compliance', 'bookkeeping', 'legal advisory', 'management consulting'],
    regulatoryThemes: ['CBDT & GST Council notifications', 'MCA filings', 'TDS rates'],
    relevantIntelligenceCategories: ['financial_and_regulatory', 'government_and_policy'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'hospitality_tourism',
    label: 'Hospitality & Tourism',
    description: 'Hotels, homestays, restaurants, travel operators, event venues, and eco-tourism.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['hospitality', 'hotel', 'tourism', 'restaurant', 'travel', 'aviation', 'visa', 'tourism board'],
    typicalActivities: ['hotel operations', 'restaurant service', 'tour packaging', 'event catering'],
    regulatoryThemes: ['GST slab on rooms', 'tourism subsidies', 'municipal licensing'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'business_and_industry'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'energy_sustainability',
    label: 'Energy, Renewables & Sustainability',
    description: 'Solar EPC, EV charging infrastructure, biomass, energy efficiency, and green transition firms.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['solar', 'renewable', 'energy', 'ev', 'electric vehicle', 'power', 'carbon', 'green', 'climate', 'oil'],
    typicalActivities: ['rooftop solar installation', 'EV infrastructure', 'energy auditing'],
    regulatoryThemes: ['PM Surya Ghar / MNRE schemes', 'green credit', 'tariff policies'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'global_developments'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'ecommerce_digital',
    label: 'E-Commerce & Digital Commerce',
    description: 'D2C brands, marketplace sellers, ONDC participants, and omnichannel retail.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['ecommerce', 'e-commerce', 'ondc', 'd2c', 'marketplace', 'online retail', 'tcs', 'seller'],
    typicalActivities: ['D2C brand sales', 'ONDC merchant selling', 'marketplace fulfilment'],
    regulatoryThemes: ['e-commerce GST TCS', 'consumer protection rules', 'cross-border parcel rules'],
    relevantIntelligenceCategories: ['business_and_industry', 'government_and_policy', 'financial_and_regulatory'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'export_import_trade',
    label: 'Export & Import Trade',
    description: 'Merchant exporters, manufacturers shipping globally, DGFT IEC holders, and cross-border sourcing.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['export', 'import', 'tariff', 'customs', 'dgft', 'wto', 'forex', 'fx', 'fta', 'trade', 'remittance'],
    typicalActivities: ['merchandise export', 'service export', 'raw material import', 'customs documentation'],
    regulatoryThemes: ['DGFT foreign trade policy', 'RoDTEP', 'FX rates', 'WTO tariffs', 'CBAM'],
    relevantIntelligenceCategories: ['global_developments', 'government_and_policy', 'economy'],
    countryApplicability: 'global',
  },
  {
    id: 'creative_media',
    label: 'Creative, Handicrafts & Media Industries',
    description: 'Design studios, handicrafts, audio-video production, publishing, and cultural enterprises.',
    isExtensibleSlot: false,
    parentSectorId: null,
    keywords: ['creative', 'design', 'handicraft', 'media', 'publishing', 'artisan', 'gi tag', 'ip', 'trademark'],
    typicalActivities: ['artisan crafts', 'brand design studio', 'digital media production'],
    regulatoryThemes: ['GI tags', 'ODOP schemes', 'IP & copyright protection'],
    relevantIntelligenceCategories: ['business_and_industry', 'government_and_policy'],
    countryApplicability: 'india_and_global',
  },
  {
    id: 'other_general',
    label: 'Other & Multi-Sector MSME',
    description: 'General cross-sector small businesses, community collectives, and early-stage ventures.',
    isExtensibleSlot: true,
    parentSectorId: null,
    keywords: ['msme', 'udyam', 'enterprise', 'business', 'startup', 'shg', 'cooperative'],
    typicalActivities: ['general trade', 'local services', 'multi-sector venture'],
    regulatoryThemes: ['Udyam registration', 'CGTMSE credit guarantee', 'GST basic compliance'],
    relevantIntelligenceCategories: ['economy', 'government_and_policy', 'financial_and_regulatory'],
    countryApplicability: 'india_and_global',
  },
] as const;

export class SectorCatalogRegistry {
  private readonly customSectors = new Map<string, SectorGroupDefinition>();

  listAll(): readonly SectorGroupDefinition[] {
    return [...INITIAL_BROAD_SECTOR_CATALOG, ...this.customSectors.values()];
  }

  getById(sectorId: string): SectorGroupDefinition | null {
    const clean = sectorId.trim().toLowerCase();
    return (
      INITIAL_BROAD_SECTOR_CATALOG.find((s) => s.id === clean) ??
      this.customSectors.get(clean) ??
      null
    );
  }

  /**
   * Resolves either an exact broad sector ID or a free-text sector string (such as
   * `businesses/{id}/profile/memory.sector`) to the closest Phase 04 sector grouping.
   */
  resolveFlexibleSector(input: string | null | undefined): SectorGroupDefinition {
    const clean = (input ?? '').trim().toLowerCase();
    if (!clean) {
      return INITIAL_BROAD_SECTOR_CATALOG[INITIAL_BROAD_SECTOR_CATALOG.length - 1]!;
    }

    const exact = this.getById(clean);
    if (exact) return exact;

    let bestMatch: SectorGroupDefinition | null = null;
    let bestHits = 0;
    for (const sector of this.listAll()) {
      if (sector.label.toLowerCase().includes(clean) || clean.includes(sector.label.toLowerCase())) {
        return sector;
      }
      let hits = 0;
      for (const kw of sector.keywords) {
        if (clean.includes(kw)) hits += 1;
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestMatch = sector;
      }
    }

    return bestMatch ?? INITIAL_BROAD_SECTOR_CATALOG[INITIAL_BROAD_SECTOR_CATALOG.length - 1]!;
  }

  /**
   * Extensibility hook for future domain packs (Phase 05 will expand granular activities
   * cleanly atop this flexible registry without rewriting Phase 04 interfaces).
   */
  registerExtensibleSector(definition: SectorGroupDefinition): SectorGroupDefinition {
    if (!/^[a-z0-9_]{3,64}$/.test(definition.id)) {
      throw new Error('Extensible sector ID must be 3–64 lowercase alphanumeric or underscore characters.');
    }
    if (INITIAL_BROAD_SECTOR_CATALOG.some((s) => s.id === definition.id)) {
      throw new Error(`Cannot overwrite built-in broad sector "${definition.id}".`);
    }
    this.customSectors.set(definition.id, {
      ...definition,
      isExtensibleSlot: true,
    });
    return this.customSectors.get(definition.id)!;
  }

  isKnownBroadSector(sectorId: string): sectorId is BroadSectorId {
    return INITIAL_BROAD_SECTOR_CATALOG.some((s) => s.id === sectorId);
  }
}

export const sharedSectorCatalog = new SectorCatalogRegistry();
