import {
  INITIAL_BROAD_SECTOR_CATALOG,
  sharedSectorCatalog,
} from '../../../../server/monitoring/dist/sectors/sectorCatalog.js';
import type { Phase04CompatibilityResolution } from '../contracts/types.js';
import {
  CanonicalTaxonomyRegistry,
  sharedTaxonomyRegistry,
} from '../canonical/taxonomyRegistry.js';

/**
 * Authoritative compatibility bridge from Phase 04's 18 BroadSectorIds and legacy
 * `businesses/{id}/profile/memory.sector` free-text fields into Phase 05's canonical
 * 7-level taxonomy without mutating or breaking existing Phase 04 profiles/rules.
 */
const PHASE04_PRIMARY_NODE_MAP: Record<string, string> = {
  agriculture_allied: 'vep.act.dairy_farming',
  manufacturing: 'vep.act.metal_fabrication_job_work',
  retail_wholesale: 'vep.act.retail_grocery_kirana',
  food_beverages: 'vep.act.bakery_confectionery',
  textiles_apparel: 'vep.act.cotton_textile_manufacturing',
  construction_real_estate: 'vep.act.building_construction_contracting',
  transportation_logistics: 'vep.act.freight_courier_warehousing',
  education_training: 'vep.act.skill_training_edtech',
  healthcare_wellness: 'vep.act.diagnostic_clinic_pharmacy',
  financial_services: 'vep.act.fintech_payment_advisory',
  information_technology: 'vep.act.custom_software_saas',
  professional_services: 'vep.act.accounting_tax_bookkeeping',
  hospitality_tourism: 'vep.act.tiffin_cloud_kitchen_service',
  energy_sustainability: 'vep.act.solar_epc_ev_installation',
  ecommerce_digital: 'vep.act.online_clothing_store',
  export_import_trade: 'vep.act.merchant_export_import',
  creative_media: 'vep.act.creative_artisan_studio',
  other_general: 'vep.act.multi_sector_shg_enterprise',
};

export function resolvePhase04Compatibility(
  legacyInput: string,
  registry: CanonicalTaxonomyRegistry = sharedTaxonomyRegistry,
): Phase04CompatibilityResolution {
  const clean = legacyInput.trim();
  const matchedSector = sharedSectorCatalog.resolveFlexibleSector(clean);
  const candidates = registry
    .listNodesByPhase04Sector(matchedSector.id)
    .filter((n) => n.level === 5);

  const fallbackPrimaryId = PHASE04_PRIMARY_NODE_MAP[matchedSector.id] ?? 'vep.act.multi_sector_shg_enterprise';
  const primaryNode =
    registry.getById(fallbackPrimaryId) ?? candidates[0] ?? registry.getById('vep.act.multi_sector_shg_enterprise')!;

  // Multi-match ambiguity check: broad sectors spanning multiple sub-activities
  // (e.g. retail_wholesale -> kirana OR wholesale OR ecommerce, text ambiguous like "trade" or "food")
  const candidateDtos = candidates.map((n) => ({
    id: n.id,
    code: n.code,
    canonicalName: n.canonicalName,
    level: n.level,
  }));
  const isAmbiguous = candidateDtos.length > 1 || matchedSector.id === 'other_general';

  return {
    legacyInput: clean || matchedSector.id,
    matchedPhase04SectorId: matchedSector.id,
    matchedPhase04Label: matchedSector.label,
    legacyPreserved: true,
    primaryCanonicalNodeId: primaryNode.id,
    candidateCanonicalNodes:
      candidateDtos.length > 0
        ? candidateDtos
        : [
            {
              id: primaryNode.id,
              code: primaryNode.code,
              canonicalName: primaryNode.canonicalName,
              level: primaryNode.level,
            },
          ],
    isAmbiguous,
    requiresUserConfirmation: isAmbiguous,
    migrationNote: isAmbiguous
      ? `Legacy sector "${clean || matchedSector.id}" maps across ${Math.max(candidateDtos.length, 1)} Phase 05 business activities under "${matchedSector.label}". Legacy monitoring records stay intact; confirm exact activity before locking primary classification.`
      : `Cleanly mapped "${matchedSector.label}" to Phase 05 activity "${primaryNode.canonicalName}" (${primaryNode.code}) while preserving legacy Phase 04 links.`,
  };
}

export function listAllPhase04Mappings(
  registry: CanonicalTaxonomyRegistry = sharedTaxonomyRegistry,
): readonly Phase04CompatibilityResolution[] {
  return INITIAL_BROAD_SECTOR_CATALOG.map((s) => resolvePhase04Compatibility(s.id, registry));
}
