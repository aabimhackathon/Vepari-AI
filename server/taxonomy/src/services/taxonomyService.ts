import {
  listAllPhase04Mappings,
  resolvePhase04Compatibility,
} from '../bridge/phase04Compatibility.js';
import {
  COUNTRY_TAXONOMY_EXTENSIONS,
  getSupportedExtensionCountries,
  listCountryExtensionsForNode,
} from '../canonical/countryExtensions.js';
import {
  CanonicalTaxonomyRegistry,
  sharedTaxonomyRegistry,
} from '../canonical/taxonomyRegistry.js';
import type {
  BusinessActivityAssociation,
  CrossStandardMappingRecord,
  EnterpriseOperationMode,
  ExternalStandardId,
  Phase04CompatibilityResolution,
  ProductOrServiceCategory,
  ProductOrServiceFamily,
  ProductOrServiceKind,
  TaxonomyLevel,
  TaxonomyNode,
  TaxonomySearchHit,
} from '../contracts/types.js';
import {
  listSupportedTaxonomyLanguages,
  resolveLocalizedTaxonomyLabel,
} from '../localization/multilingualTaxonomy.js';
import {
  CrossStandardMapper,
  sharedCrossStandardMapper,
} from '../mappings/crossStandardMapper.js';
import {
  ProductAndServiceRegistry,
  sharedProductServiceRegistry,
} from '../products/productServiceRegistry.js';
import {
  TaxonomySearchEngine,
  sharedTaxonomySearchEngine,
} from '../search/taxonomySearchEngine.js';
import {
  CLASSIFICATION_STANDARDS_REGISTER,
  validateExternalCodeSyntax,
} from '../standards/standardsRegistry.js';
import {
  InMemoryBusinessClassificationRepository,
  type SaveBusinessActivityInput,
} from '../store/businessClassificationRepository.js';
import { MonitoringError, sanitizePlainText } from '../../../../server/monitoring/dist/security/monitoringSecurity.js';

export class TaxonomyService {
  readonly registry: CanonicalTaxonomyRegistry;
  readonly products: ProductAndServiceRegistry;
  readonly mapper: CrossStandardMapper;
  readonly searchEngine: TaxonomySearchEngine;
  readonly repository: InMemoryBusinessClassificationRepository;

  constructor(deps?: {
    readonly registry?: CanonicalTaxonomyRegistry;
    readonly products?: ProductAndServiceRegistry;
    readonly mapper?: CrossStandardMapper;
    readonly repository?: InMemoryBusinessClassificationRepository;
  }) {
    this.registry = deps?.registry ?? sharedTaxonomyRegistry;
    this.products = deps?.products ?? sharedProductServiceRegistry;
    this.mapper = deps?.mapper ?? sharedCrossStandardMapper;
    this.searchEngine = new TaxonomySearchEngine(this.registry, this.mapper, this.products);
    this.repository =
      deps?.repository ?? new InMemoryBusinessClassificationRepository(this.registry, this.products);
  }

  getOverview(languageCode?: string) {
    const sectors = this.registry.listAll({ level: 1 });
    return {
      stats: this.registry.getSummaryStats(),
      integrity: this.registry.validateIntegrity(),
      standards: CLASSIFICATION_STANDARDS_REGISTER,
      supportedLanguages: listSupportedTaxonomyLanguages(),
      supportedExtensionCountries: getSupportedExtensionCountries(),
      topSectors: sectors.map((node) => ({
        node,
        localizedLabel: resolveLocalizedTaxonomyLabel(node, languageCode),
        childCount: this.registry.getChildren(node.id).length,
        externalMappings: this.mapper.getMappingsForVepariCode(node.code),
      })),
      phase04CompatibilityCount: listAllPhase04Mappings(this.registry).length,
      changelog: this.registry.getChangelog(),
    };
  }

  listNodes(options?: {
    readonly parentId?: string | null;
    readonly level?: TaxonomyLevel;
    readonly countryCode?: string;
    readonly enterpriseMode?: EnterpriseOperationMode;
    readonly includeDeprecated?: boolean;
    readonly languageCode?: string;
  }) {
    const nodes =
      options?.parentId !== undefined
        ? this.registry.getChildren(options.parentId, options.includeDeprecated ?? false)
        : this.registry.listAll({
            includeDeprecated: options?.includeDeprecated ?? false,
            level: options?.level,
            countryCode: options?.countryCode,
            enterpriseMode: options?.enterpriseMode,
          });

    return nodes.map((node) => ({
      node,
      localizedLabel: resolveLocalizedTaxonomyLabel(node, options?.languageCode),
      childCount: this.registry.getChildren(node.id, options?.includeDeprecated ?? false).length,
    }));
  }

  getNodeDetails(idOrCode: string, options?: { readonly countryCode?: string; readonly languageCode?: string }) {
    const resolved = this.registry.resolveWithReplacement(idOrCode);
    if (!resolved.requested) {
      throw new MonitoringError(
        { code: 'NOT_FOUND', message: `Taxonomy node "${sanitizePlainText(idOrCode, 80)}" not found.` },
        404,
      );
    }
    const node = resolved.requested;
    return {
      node,
      localizedLabel: resolveLocalizedTaxonomyLabel(node, options?.languageCode),
      hierarchyPath: this.registry.getAncestors(node.id),
      children: this.registry.getChildren(node.id).map((child) => ({
        node: child,
        localizedLabel: resolveLocalizedTaxonomyLabel(child, options?.languageCode),
      })),
      relatedActivities: this.registry.getSiblingOrRelatedActivities(node.id, 6),
      relatedProductsServices: this.products.listForNode(node.id, node.relatedProductServiceIds),
      externalMappings: this.mapper.getMappingsForVepariCode(node.code),
      countryExtensions: listCountryExtensionsForNode(node.id, options?.countryCode),
      lifecycle: {
        isDeprecatedOrRetired: resolved.isDeprecatedOrRetired,
        activeReplacement: resolved.activeReplacement,
      },
    };
  }

  search(options: {
    readonly query: string;
    readonly countryCode?: string;
    readonly languageCode?: string;
    readonly level?: TaxonomyLevel;
    readonly enterpriseMode?: EnterpriseOperationMode;
    readonly includeDeprecated?: boolean;
    readonly limit?: number;
  }) {
    return this.searchEngine.search(options);
  }

  listProductsAndServices(options?: {
    readonly kind?: ProductOrServiceKind;
    readonly family?: ProductOrServiceFamily;
    readonly query?: string;
  }): {
    readonly items: readonly ProductOrServiceCategory[];
    readonly separationPolicyNote: string;
  } {
    return {
      items: this.products.listAll(options),
      separationPolicyNote:
        'Products and Services are maintained separately from Business Activity classifications. Harmonized System (HS 2022) codes apply strictly to physical trade goods and never replace service activity codes.',
    };
  }

  getStandardsAndGovernance() {
    return {
      standards: CLASSIFICATION_STANDARDS_REGISTER,
      countryExtensions: COUNTRY_TAXONOMY_EXTENSIONS,
      changelog: this.registry.getChangelog(),
      datasetVersion: this.registry.getDatasetVersion(),
    };
  }

  lookupMappings(params: {
    readonly vepariCode?: string;
    readonly externalStandard?: ExternalStandardId;
    readonly externalCode?: string;
  }): {
    readonly mappings: readonly CrossStandardMappingRecord[];
    readonly syntaxValidation: {
      readonly valid: boolean;
      readonly normalizedCode: string;
      readonly reason: string | null;
    } | null;
  } {
    if (params.vepariCode) {
      return {
        mappings: this.mapper.getMappingsForVepariCode(params.vepariCode),
        syntaxValidation: null,
      };
    }
    if (params.externalStandard && params.externalCode) {
      const syntaxValidation = validateExternalCodeSyntax(params.externalStandard, params.externalCode);
      const mappings = syntaxValidation.valid
        ? this.mapper.reverseLookupExternalCode(params.externalStandard, syntaxValidation.normalizedCode)
        : [];
      return { mappings, syntaxValidation };
    }
    throw new MonitoringError(
      {
        code: 'INVALID_PARAMETER',
        message: 'Provide either vepariCode or (externalStandard + externalCode) for mapping lookup.',
      },
      400,
    );
  }

  resolvePhase04Bridge(legacySectorInput?: string): {
    readonly resolved: Phase04CompatibilityResolution | null;
    readonly allPhase04Sectors: readonly Phase04CompatibilityResolution[];
  } {
    return {
      resolved: legacySectorInput
        ? resolvePhase04Compatibility(sanitizePlainText(legacySectorInput, 120), this.registry)
        : null,
      allPhase04Sectors: listAllPhase04Mappings(this.registry),
    };
  }

  listBusinessClassifications(businessId: string, callerUid: string): readonly (BusinessActivityAssociation & {
    readonly node: TaxonomyNode | null;
    readonly hierarchyPath: readonly {
      readonly id: string;
      readonly code: string;
      readonly level: TaxonomyLevel;
      readonly canonicalName: string;
    }[];
  })[] {
    const items = this.repository.listForBusiness(businessId, callerUid);
    return items.map((item) => ({
      ...item,
      node: this.registry.getById(item.classificationNodeId),
      hierarchyPath: this.registry.getAncestors(item.classificationNodeId),
    }));
  }

  saveBusinessClassifications(params: {
    readonly businessId: string;
    readonly callerUid: string;
    readonly associations: readonly SaveBusinessActivityInput[];
    readonly userConfirmed: boolean;
  }) {
    const saved = this.repository.replaceForBusiness(
      params.businessId,
      params.callerUid,
      params.associations,
      params.userConfirmed,
    );
    return saved.map((item) => ({
      ...item,
      node: this.registry.getById(item.classificationNodeId),
      hierarchyPath: this.registry.getAncestors(item.classificationNodeId),
    }));
  }

  /**
   * Produces candidate classification suggestions from user-entered description /
   * legacy Phase 04 sector without auto-mutating saved records. Explicitly flags
   * every item with `classificationOrigin: 'unverified_suggestion'` and requires
   * explicit confirmation before saving.
   */
  suggestForBusiness(params: {
    readonly businessId: string;
    readonly callerUid: string;
    readonly description: string;
    readonly countryCode?: string;
    readonly languageCode?: string;
  }): {
    readonly suggestions: readonly (TaxonomySearchHit & {
      readonly classificationOrigin: 'unverified_suggestion';
    })[];
    readonly requiresUserConfirmation: true;
    readonly disclaimer: string;
  } {
    // Enforce tenant check so authenticated callers cannot probe across restricted context
    this.repository.listForBusiness(params.businessId, params.callerUid);
    const cleanDesc = sanitizePlainText(params.description, 240);
    if (cleanDesc.length < 2) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Provide at least 2 characters of business description to suggest classifications.',
        },
        400,
      );
    }
    const res = this.searchEngine.search({
      query: cleanDesc,
      countryCode: params.countryCode,
      languageCode: params.languageCode,
      limit: 6,
    });
    return {
      suggestions: res.hits.map((h) => ({
        ...h,
        classificationOrigin: 'unverified_suggestion' as const,
      })),
      requiresUserConfirmation: true,
      disclaimer:
        'Unverified suggestions ranked deterministically by keyword & alias matching. Review hierarchy and confirm manually before saving.',
    };
  }

  /**
   * Governance safety gate preventing removal of taxonomy nodes referenced by business profiles.
   */
  canDeleteNode(nodeId: string): { readonly allowed: boolean; readonly reason: string } {
    if (this.repository.isNodeReferencedByBusinesses(nodeId)) {
      return {
        allowed: false,
        reason: `Taxonomy node "${nodeId}" is actively referenced by business classification records and cannot be deleted; mark as deprecated with replacedById instead.`,
      };
    }
    return {
      allowed: true,
      reason: 'Node has zero active business associations; lifecycle deprecation is still preferred for version history.',
    };
  }
}

export function createIsolatedTaxonomyService(): TaxonomyService {
  return new TaxonomyService();
}

export const sharedTaxonomyService = new TaxonomyService();
