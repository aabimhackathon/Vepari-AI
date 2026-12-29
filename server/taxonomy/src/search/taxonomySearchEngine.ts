import type {
  EnterpriseOperationMode,
  TaxonomyLevel,
  TaxonomyNode,
  TaxonomySearchHit,
} from '../contracts/types.js';
import {
  CanonicalTaxonomyRegistry,
  sharedTaxonomyRegistry,
} from '../canonical/taxonomyRegistry.js';
import { listCountryExtensionsForNode } from '../canonical/countryExtensions.js';
import { resolveLocalizedTaxonomyLabel } from '../localization/multilingualTaxonomy.js';
import {
  CrossStandardMapper,
  sharedCrossStandardMapper,
} from '../mappings/crossStandardMapper.js';
import {
  ProductAndServiceRegistry,
  sharedProductServiceRegistry,
} from '../products/productServiceRegistry.js';

export interface TaxonomySearchOptions {
  readonly query: string;
  readonly countryCode?: string;
  readonly languageCode?: string;
  readonly level?: TaxonomyLevel;
  readonly enterpriseMode?: EnterpriseOperationMode;
  readonly includeDeprecated?: boolean;
  readonly limit?: number;
}

const STOP_WORDS = new Set(['and', 'or', 'of', 'the', 'in', 'for', 'with', 'a', 'an', 'to']);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export class TaxonomySearchEngine {
  constructor(
    private readonly registry: CanonicalTaxonomyRegistry = sharedTaxonomyRegistry,
    private readonly mapper: CrossStandardMapper = sharedCrossStandardMapper,
    private readonly products: ProductAndServiceRegistry = sharedProductServiceRegistry,
  ) {}

  search(options: TaxonomySearchOptions): {
    readonly hits: readonly TaxonomySearchHit[];
    readonly query: string;
    readonly searchMode: 'deterministic_keyword_and_alias';
    readonly semanticSearchNote: string;
  } {
    const rawQuery = options.query.trim();
    const qLower = rawQuery.toLowerCase();
    const tokens = tokenize(rawQuery);
    const limit = Math.min(Math.max(options.limit ?? 12, 1), 30);

    const candidates = this.registry.listAll({
      includeDeprecated: options.includeDeprecated ?? false,
      level: options.level,
      countryCode: options.countryCode,
      enterpriseMode: options.enterpriseMode,
    });

    const externalCodeHits = new Set<string>();
    const codeHint = rawQuery.match(/\b([a-z0-9.]{1,10})\b/gi) ?? [];
    for (const part of codeHint) {
      for (const std of ['ISIC_REV4', 'NIC_2008', 'NAICS_2022', 'NACE_REV2'] as const) {
        const rev = this.mapper.reverseLookupExternalCode(std, part);
        for (const rec of rev) {
          externalCodeHits.add(rec.sourceCode.toUpperCase());
        }
      }
    }

    const scored: { readonly node: TaxonomyNode; readonly score: number; readonly reasons: string[] }[] = [];

    for (const node of candidates) {
      const reasons: string[] = [];
      let score = 0;

      const nameLower = node.canonicalName.toLowerCase();
      const codeLower = node.code.toLowerCase();
      const altLower = node.alternativeNames.map((a) => a.toLowerCase());
      const kwLower = node.keywords.map((k) => k.toLowerCase());
      const synLower = node.searchSynonyms.map((s) => s.toLowerCase());
      const descLower = node.description.toLowerCase();
      const extensions = listCountryExtensionsForNode(node.id, options.countryCode);
      const extText = extensions
        .flatMap((e) => [...e.localTerminology, ...e.localEnterpriseExamples])
        .join(' ')
        .toLowerCase();
      const linkedPs = this.products.listForNode(node.id, node.relatedProductServiceIds);
      const psText = linkedPs
        .flatMap((p) => [p.name, ...p.keywords, ...p.aliases])
        .join(' ')
        .toLowerCase();

      if (!rawQuery) {
        // Browse mode ordered gently with business activities & sectors prioritized
        score = node.level === 5 ? 30 : node.level === 1 ? 25 : 15;
        reasons.push('Directory browse listing');
      } else {
        if (codeLower === qLower) {
          score += 120;
          reasons.push(`Exact canonical code match (${node.code})`);
        } else if (externalCodeHits.has(node.code.toUpperCase())) {
          score += 95;
          reasons.push('Matched cross-standard statistical code mapping');
        }

        if (nameLower === qLower) {
          score += 100;
          reasons.push('Exact canonical activity/industry name match');
        } else if (nameLower.includes(qLower)) {
          score += 65;
          reasons.push('Canonical name phrase match');
        }

        if (altLower.some((a) => a === qLower || a.includes(qLower))) {
          score += 55;
          reasons.push('Alternative business title match');
        }
        if (kwLower.some((k) => k === qLower || k.includes(qLower))) {
          score += 55;
          reasons.push('Exact keyword match');
        }
        if (synLower.some((s) => s === qLower || s.includes(qLower))) {
          score += 52;
          reasons.push('Matched local term / MSME synonym');
        }
        if (extText && extText.includes(qLower)) {
          score += 48;
          reasons.push('Matched country local terminology');
        }
        if (psText && psText.includes(qLower)) {
          score += 36;
          reasons.push('Matched linked product or service');
        }

        // Token-level scoring for multi-word queries like "mobile phone repair" or "cotton textile manufacturing"
        if (tokens.length > 0) {
          let tokenMatches = 0;
          const haystack = `${nameLower} ${altLower.join(' ')} ${kwLower.join(' ')} ${synLower.join(' ')} ${extText} ${psText} ${descLower}`;
          for (const tok of tokens) {
            if (haystack.includes(tok)) tokenMatches += 1;
          }
          if (tokenMatches === tokens.length) {
            score += 40;
            reasons.push(`All ${tokens.length} search keywords matched`);
          } else if (tokenMatches > 0) {
            score += Math.round((tokenMatches / tokens.length) * 24);
            reasons.push(`Matched ${tokenMatches} of ${tokens.length} search terms`);
          }
        }

        // Slight natural prioritization of Level 5 Business Activities for user selection flows
        if (score > 0 && node.level === 5) {
          score += 18;
        } else if (score > 0 && node.level >= 3 && node.level <= 4) {
          score += 6;
        }
      }

      if (score > 0) {
        scored.push({ node, score, reasons });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.node.level - b.node.level || a.node.code.localeCompare(b.node.code));

    const hits: TaxonomySearchHit[] = scored.slice(0, limit).map(({ node, score, reasons }) => ({
      node,
      localizedLabel: resolveLocalizedTaxonomyLabel(node, options.languageCode),
      hierarchyPath: this.registry.getAncestors(node.id),
      relatedActivities: this.registry
        .getSiblingOrRelatedActivities(node.id, 4)
        .map((r) => ({ id: r.id, code: r.code, canonicalName: r.canonicalName })),
      relatedProductsServices: this.products.listForNode(node.id, node.relatedProductServiceIds),
      externalMappings: this.mapper.getMappingsForVepariCode(node.code),
      countryExtensions: listCountryExtensionsForNode(node.id, options.countryCode),
      score,
      matchExplanation: reasons.length > 0 ? reasons : ['Keyword & synonym similarity'],
      searchMode: 'deterministic_keyword_and_alias',
      semanticSearchNote:
        'Deterministic keyword, alias, synonym, and code matching (neural semantic embeddings not enabled in this phase).',
      requiresUserConfirmation: true,
    }));

    return {
      hits,
      query: rawQuery,
      searchMode: 'deterministic_keyword_and_alias',
      semanticSearchNote:
        'Matches are ranked deterministically using canonical names, MSME aliases, regional terminology, linked products/services, and statistical crosswalks. Confirm before applying to your business record.',
    };
  }
}

export const sharedTaxonomySearchEngine = new TaxonomySearchEngine();
