import crypto from 'node:crypto';
import type {
  BusinessActivityAssociation,
  BusinessActivityRole,
  ClassificationOrigin,
  EnterpriseOperationMode,
  ExternalStandardId,
} from '../contracts/types.js';
import { CanonicalTaxonomyRegistry, sharedTaxonomyRegistry } from '../canonical/taxonomyRegistry.js';
import { ProductAndServiceRegistry, sharedProductServiceRegistry } from '../products/productServiceRegistry.js';
import { validateExternalCodeSyntax } from '../standards/standardsRegistry.js';
import { isValidCountryCode } from '../../../../packages/global-registry/dist/index.js';
import { MonitoringError, sanitizePlainText } from '../../../../server/monitoring/dist/security/monitoringSecurity.js';

export interface SaveBusinessActivityInput {
  readonly id?: string;
  readonly classificationNodeId: string;
  readonly isPrimary: boolean;
  readonly activityRole: BusinessActivityRole;
  readonly productServiceIds?: readonly string[];
  readonly countryCode?: string;
  readonly locationLabel?: string | null;
  readonly enterpriseMode?: EnterpriseOperationMode;
  readonly externalCountryCodes?: readonly {
    readonly standard: ExternalStandardId;
    readonly code: string;
    readonly source?: 'user_provided' | 'officially_verified';
  }[];
  readonly startDate?: string | null;
  readonly endDate?: string | null;
  readonly status?: 'active' | 'inactive';
  readonly verificationStatus?: 'user_provided' | 'officially_verified';
  readonly userConfirmed?: boolean;
}

const VALID_ROLES = new Set<BusinessActivityRole>([
  'manufacturing',
  'trading_wholesale',
  'trading_retail',
  'services',
  'digital_platform',
  'export_import',
  'artisan_home_based',
  'freelance_consulting',
  'research_development',
]);

const VALID_MODES = new Set<EnterpriseOperationMode>([
  'home_based',
  'small_shop',
  'trader',
  'manufacturer',
  'service_provider',
  'artisan',
  'freelancer',
  'independent_professional',
  'family_enterprise',
  'digital_entrepreneur',
  'formal_enterprise',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class InMemoryBusinessClassificationRepository {
  private readonly recordsByBusiness = new Map<string, BusinessActivityAssociation[]>();
  private readonly businessOwnerById = new Map<string, string>();

  constructor(
    private readonly taxonomy: CanonicalTaxonomyRegistry = sharedTaxonomyRegistry,
    private readonly products: ProductAndServiceRegistry = sharedProductServiceRegistry,
  ) {}

  private assertBusinessTenant(businessId: string, callerUid: string): void {
    const existingOwner = this.businessOwnerById.get(businessId);
    if (existingOwner && existingOwner !== callerUid) {
      throw new MonitoringError(
        {
          code: 'FORBIDDEN',
          message: 'Access denied: you do not have permission to view or modify classifications for another business.',
        },
        403,
      );
    }
    if (!existingOwner) {
      this.businessOwnerById.set(businessId, callerUid);
    }
  }

  listForBusiness(businessId: string, callerUid: string): readonly BusinessActivityAssociation[] {
    this.assertBusinessTenant(businessId, callerUid);
    return this.recordsByBusiness.get(businessId) ?? [];
  }

  /**
   * Governance safety gate (§14): prevents deleting any taxonomy node referenced by
   * any business association across tenants; requires deprecation + migration instead.
   */
  isNodeReferencedByBusinesses(nodeId: string): boolean {
    for (const items of this.recordsByBusiness.values()) {
      if (items.some((a) => a.classificationNodeId === nodeId)) {
        return true;
      }
    }
    return false;
  }

  replaceForBusiness(
    businessId: string,
    callerUid: string,
    rawItems: readonly SaveBusinessActivityInput[],
    userConfirmedSubmission: boolean,
  ): readonly BusinessActivityAssociation[] {
    this.assertBusinessTenant(businessId, callerUid);
    if (!userConfirmedSubmission) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Explicit user confirmation (userConfirmed: true) is required before saving business classifications.',
        },
        400,
      );
    }
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Provide at least one business activity association.',
        },
        400,
      );
    }
    if (rawItems.length > 12) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Maximum 12 business classification associations allowed per business.',
        },
        400,
      );
    }

    const now = new Date().toISOString();
    const seenNodeIds = new Set<string>();
    const normalized: BusinessActivityAssociation[] = [];

    for (const item of rawItems) {
      const resolved = this.taxonomy.resolveWithReplacement(item.classificationNodeId ?? '');
      if (!resolved.requested) {
        throw new MonitoringError(
          {
            code: 'INVALID_PARAMETER',
            message: `Unknown canonical taxonomy node "${sanitizePlainText(item.classificationNodeId, 60)}".`,
          },
          400,
        );
      }
      if (resolved.requested.status === 'retired') {
        throw new MonitoringError(
          {
            code: 'INVALID_PARAMETER',
            message: `Classification "${resolved.requested.canonicalName}" (${resolved.requested.code}) is retired. Select its active replacement instead.`,
          },
          400,
        );
      }
      if (seenNodeIds.has(resolved.requested.id)) {
        throw new MonitoringError(
          {
            code: 'INVALID_PARAMETER',
            message: `Duplicate business activity association for node "${resolved.requested.canonicalName}".`,
          },
          400,
        );
      }
      seenNodeIds.add(resolved.requested.id);

      const role = VALID_ROLES.has(item.activityRole) ? item.activityRole : 'services';
      const mode = item.enterpriseMode && VALID_MODES.has(item.enterpriseMode)
        ? item.enterpriseMode
        : 'formal_enterprise';

      const countryCode = (item.countryCode ?? 'IN').trim().toUpperCase();
      if (!isValidCountryCode(countryCode, { includeTerritories: true })) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: `Unsupported country code "${sanitizePlainText(countryCode, 10)}".` },
          400,
        );
      }

      const startDate = item.startDate && ISO_DATE_RE.test(item.startDate.trim())
        ? item.startDate.trim()
        : null;
      const endDate = item.endDate && ISO_DATE_RE.test(item.endDate.trim())
        ? item.endDate.trim()
        : null;
      if (startDate && endDate && endDate < startDate) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Activity endDate cannot precede startDate.' },
          400,
        );
      }

      const validPsIds: string[] = [];
      for (const psId of item.productServiceIds ?? []) {
        if (this.products.getById(psId)) {
          validPsIds.push(psId);
        }
      }

      const validatedExternalCodes: {
        readonly standard: ExternalStandardId;
        readonly code: string;
        readonly source: 'user_provided' | 'officially_verified';
      }[] = [];
      for (const ext of item.externalCountryCodes ?? []) {
        const check = validateExternalCodeSyntax(ext.standard, ext.code ?? '');
        if (!check.valid) {
          throw new MonitoringError(
            { code: 'INVALID_PARAMETER', message: check.reason ?? 'Invalid external classification code.' },
            400,
          );
        }
        validatedExternalCodes.push({
          standard: ext.standard,
          code: check.normalizedCode,
          // Never auto-promote unverified external input to officially_verified without statutory integration
          source: 'user_provided',
        });
      }

      const status = item.status === 'inactive' ? 'inactive' : 'active';
      const origin: ClassificationOrigin = resolved.requested.provenance;
      const locationLabel = item.locationLabel ? sanitizePlainText(item.locationLabel, 120) : null;

      normalized.push({
        id:
          item.id && /^[a-zA-Z0-9_-]{4,64}$/.test(item.id)
            ? item.id
            : `baa-${crypto.randomUUID().slice(0, 12)}`,
        businessId,
        ownerUid: callerUid,
        classificationNodeId: resolved.requested.id,
        classificationOrigin: origin,
        isPrimary: status === 'active' && Boolean(item.isPrimary),
        activityRole: role,
        productServiceIds: validPsIds,
        countryCode,
        locationLabel: locationLabel || null,
        enterpriseMode: mode,
        externalCountryCodes: validatedExternalCodes,
        startDate,
        endDate,
        status,
        verificationStatus: 'user_provided',
        userConfirmedAt: now,
        updatedAt: now,
      });
    }

    const activeItems = normalized.filter((a) => a.status === 'active');
    const activePrimaryCount = activeItems.filter((a) => a.isPrimary).length;
    if (activeItems.length > 0 && activePrimaryCount !== 1) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: `Business classifications require exactly 1 primary active activity (received ${activePrimaryCount}).`,
        },
        400,
      );
    }

    this.recordsByBusiness.set(businessId, normalized);
    return normalized;
  }
}
