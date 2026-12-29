import type {
  EnterpriseOperationMode,
  MacroSectorTier,
  TaxonomyLevel,
  TaxonomyNode,
  TaxonomyNodeStatus,
} from '../contracts/types.js';
import {
  CANONICAL_TAXONOMY_NODES,
  TAXONOMY_CHANGELOG,
  TAXONOMY_DATASET_VERSION,
} from './vepariTaxonomyData.js';

export interface HierarchyPathStep {
  readonly id: string;
  readonly code: string;
  readonly level: TaxonomyLevel;
  readonly canonicalName: string;
}

export interface TaxonomyIntegrityReport {
  readonly valid: boolean;
  readonly nodeCount: number;
  readonly uniqueCodeCount: number;
  readonly cyclesDetected: readonly string[];
  readonly errors: readonly string[];
}

export class CanonicalTaxonomyRegistry {
  private readonly nodesById = new Map<string, TaxonomyNode>();
  private readonly nodesByCode = new Map<string, TaxonomyNode>();
  private readonly childrenByParent = new Map<string | null, TaxonomyNode[]>();

  constructor(nodes: readonly TaxonomyNode[] = CANONICAL_TAXONOMY_NODES) {
    for (const node of nodes) {
      this.nodesById.set(node.id, node);
      this.nodesByCode.set(node.code.toUpperCase(), node);
      const list = this.childrenByParent.get(node.parentId) ?? [];
      list.push(node);
      this.childrenByParent.set(node.parentId, list);
    }
  }

  getDatasetVersion(): string {
    return TAXONOMY_DATASET_VERSION;
  }

  getChangelog() {
    return TAXONOMY_CHANGELOG;
  }

  listAll(options?: {
    readonly includeDeprecated?: boolean;
    readonly level?: TaxonomyLevel;
    readonly macroSectorTier?: MacroSectorTier;
    readonly countryCode?: string;
    readonly enterpriseMode?: EnterpriseOperationMode;
  }): readonly TaxonomyNode[] {
    const includeDeprecated = options?.includeDeprecated ?? false;
    const country = options?.countryCode?.trim().toUpperCase();
    return Array.from(this.nodesById.values()).filter((n) => {
      if (!includeDeprecated && n.status !== 'active') return false;
      if (options?.level && n.level !== options.level) return false;
      if (options?.macroSectorTier && n.macroSectorTier !== options.macroSectorTier) return false;
      if (options?.enterpriseMode && !n.enterpriseModes.includes(options.enterpriseMode)) return false;
      if (country && n.countryApplicability !== 'global') {
        if (!n.countryApplicability.includes(country)) return false;
      }
      return true;
    });
  }

  getById(id: string): TaxonomyNode | null {
    return this.nodesById.get(id.trim()) ?? null;
  }

  getByCode(code: string): TaxonomyNode | null {
    return this.nodesByCode.get(code.trim().toUpperCase()) ?? null;
  }

  /**
   * Resolves deprecated or retired nodes safely while preserving historical lineage.
   */
  resolveWithReplacement(idOrCode: string): {
    readonly requested: TaxonomyNode | null;
    readonly activeReplacement: TaxonomyNode | null;
    readonly isDeprecatedOrRetired: boolean;
  } {
    const found = this.getById(idOrCode) ?? this.getByCode(idOrCode);
    if (!found) {
      return { requested: null, activeReplacement: null, isDeprecatedOrRetired: false };
    }
    if (found.status === 'active') {
      return { requested: found, activeReplacement: found, isDeprecatedOrRetired: false };
    }
    let current: TaxonomyNode | null = found;
    const visited = new Set<string>([found.id]);
    while (current && current.status !== 'active' && current.replacedById) {
      if (visited.has(current.replacedById)) break;
      visited.add(current.replacedById);
      current = this.getById(current.replacedById);
    }
    return {
      requested: found,
      activeReplacement: current && current.status === 'active' ? current : null,
      isDeprecatedOrRetired: true,
    };
  }

  getChildren(parentId: string | null, includeDeprecated = false): readonly TaxonomyNode[] {
    const raw = this.childrenByParent.get(parentId) ?? [];
    return includeDeprecated ? raw : raw.filter((n) => n.status === 'active');
  }

  getAncestors(nodeId: string): readonly HierarchyPathStep[] {
    const chain: HierarchyPathStep[] = [];
    const seen = new Set<string>();
    let cursor = this.getById(nodeId);
    while (cursor) {
      if (seen.has(cursor.id)) break;
      seen.add(cursor.id);
      chain.unshift({
        id: cursor.id,
        code: cursor.code,
        level: cursor.level,
        canonicalName: cursor.canonicalName,
      });
      cursor = cursor.parentId ? this.getById(cursor.parentId) : null;
    }
    return chain;
  }

  getSiblingOrRelatedActivities(nodeId: string, limit = 6): readonly TaxonomyNode[] {
    const node = this.getById(nodeId);
    if (!node) return [];
    const siblings = this.getChildren(node.parentId).filter(
      (n) => n.id !== node.id && n.status === 'active',
    );
    if (siblings.length >= limit) return siblings.slice(0, limit);

    const sameSectorActivities = Array.from(this.nodesById.values()).filter(
      (n) =>
        n.id !== node.id &&
        n.status === 'active' &&
        n.level === 5 &&
        n.phase04SectorIds.some((sec) => node.phase04SectorIds.includes(sec)) &&
        !siblings.some((s) => s.id === n.id),
    );
    return [...siblings, ...sameSectorActivities].slice(0, limit);
  }

  listNodesByPhase04Sector(sectorId: string): readonly TaxonomyNode[] {
    const clean = sectorId.trim().toLowerCase();
    return Array.from(this.nodesById.values()).filter(
      (n) => n.status === 'active' && n.phase04SectorIds.includes(clean),
    );
  }

  getSummaryStats(): {
    readonly datasetVersion: string;
    readonly totalNodes: number;
    readonly activeNodes: number;
    readonly deprecatedOrRetiredNodes: number;
    readonly byLevel: Record<TaxonomyLevel, number>;
    readonly byMacroTier: Record<MacroSectorTier, number>;
  } {
    const byLevel: Record<TaxonomyLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
    const byMacroTier: Record<MacroSectorTier, number> = {
      primary: 0,
      secondary: 0,
      tertiary: 0,
      quaternary: 0,
      cross_sector: 0,
    };
    let activeNodes = 0;
    let deprecatedOrRetiredNodes = 0;
    for (const node of this.nodesById.values()) {
      if (node.status === 'active') activeNodes += 1;
      else deprecatedOrRetiredNodes += 1;
      byLevel[node.level] += 1;
      byMacroTier[node.macroSectorTier] += 1;
    }
    return {
      datasetVersion: TAXONOMY_DATASET_VERSION,
      totalNodes: this.nodesById.size,
      activeNodes,
      deprecatedOrRetiredNodes,
      byLevel,
      byMacroTier,
    };
  }

  /**
   * Verifies tree integrity: unique IDs & codes, strictly sequential parent levels,
   * valid replacement references on deprecated/retired nodes, and zero parent cycles.
   */
  validateIntegrity(nodes: readonly TaxonomyNode[] = Array.from(this.nodesById.values())): TaxonomyIntegrityReport {
    const errors: string[] = [];
    const ids = new Set<string>();
    const codes = new Set<string>();
    const localMap = new Map<string, TaxonomyNode>();

    for (const n of nodes) {
      if (ids.has(n.id)) errors.push(`Duplicate taxonomy node ID "${n.id}".`);
      ids.add(n.id);
      const upperCode = n.code.toUpperCase();
      if (codes.has(upperCode)) errors.push(`Duplicate taxonomy code "${n.code}".`);
      codes.add(upperCode);
      localMap.set(n.id, n);
    }

    const cycles: string[] = [];
    for (const n of nodes) {
      if (n.level === 1 && n.parentId !== null) {
        errors.push(`Level 1 node "${n.id}" must have parentId = null.`);
      }
      if (n.level > 1) {
        if (!n.parentId) {
          errors.push(`Level ${n.level} node "${n.id}" is missing a parentId.`);
        } else {
          const parent = localMap.get(n.parentId);
          if (!parent) {
            errors.push(`Node "${n.id}" references missing parentId "${n.parentId}".`);
          } else if (parent.level !== n.level - 1) {
            errors.push(
              `Node "${n.id}" (level ${n.level}) must link directly to level ${n.level - 1}, got "${parent.id}" (level ${parent.level}).`,
            );
          }
        }
      }
      if ((n.status === 'deprecated' || n.status === 'retired') && n.replacedById) {
        if (!localMap.has(n.replacedById)) {
          errors.push(`Deprecated/retired node "${n.id}" points to missing replacedById "${n.replacedById}".`);
        }
      }

      // Cycle detection
      const visited = new Set<string>();
      let curr: TaxonomyNode | undefined = n;
      while (curr?.parentId) {
        if (visited.has(curr.id)) {
          cycles.push(n.id);
          errors.push(`Cycle detected in parent chain starting at "${n.id}".`);
          break;
        }
        visited.add(curr.id);
        curr = localMap.get(curr.parentId);
      }
    }

    return {
      valid: errors.length === 0,
      nodeCount: nodes.length,
      uniqueCodeCount: codes.size,
      cyclesDetected: cycles,
      errors,
    };
  }
}

export const sharedTaxonomyRegistry = new CanonicalTaxonomyRegistry();

export function isValidNodeStatusTransition(
  fromStatus: TaxonomyNodeStatus,
  toStatus: TaxonomyNodeStatus,
): boolean {
  if (fromStatus === toStatus) return true;
  if (fromStatus === 'active') return toStatus === 'deprecated' || toStatus === 'retired';
  if (fromStatus === 'deprecated') return toStatus === 'retired' || toStatus === 'active';
  return false;
}
