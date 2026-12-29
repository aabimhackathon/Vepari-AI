import {
  COMPLIANCE_LEGAL_DISCLAIMER,
  type ApplicabilityMatchDetail,
  type ComplianceProfileRecord,
  type ComplianceRequirementRecord,
} from '../contracts/types.js';

export const APPLICABILITY_ENGINE_VERSION = '2026.12.1';

/**
 * Deterministic, explainable compliance applicability engine.
 * Evaluates a user-declared ComplianceProfile against canonical verified requirements
 * without claiming legal advice or statutory compliance certification.
 */
export function evaluateComplianceApplicability(
  profile: ComplianceProfileRecord,
  requirements: readonly ComplianceRequirementRecord[],
): {
  readonly engineVersion: string;
  readonly matches: readonly ApplicabilityMatchDetail[];
  readonly matchedRequirementIds: readonly string[];
  readonly conditionalRequirementIds: readonly string[];
  readonly summary: string;
  readonly disclaimer: string;
} {
  const activeCountryReqs = requirements.filter(
    (r) => r.status === 'ACTIVE' && r.countryCode === profile.countryCode,
  );
  const profileFlags = new Set(profile.flags.map((f) => f.toUpperCase()));
  const hasEmployees =
    profile.employeeBand !== 'SOLO' || profileFlags.has('HAS_EMPLOYEES');
  const turnoverAbove20L =
    profile.annualTurnoverBand === 'BETWEEN_20L_40L' ||
    profile.annualTurnoverBand === 'BETWEEN_40L_1CR' ||
    profile.annualTurnoverBand === 'BETWEEN_1CR_5CR' ||
    profile.annualTurnoverBand === 'BETWEEN_5CR_25CR' ||
    profile.annualTurnoverBand === 'OVER_25CR';

  if (hasEmployees) profileFlags.add('HAS_EMPLOYEES');
  if (turnoverAbove20L) profileFlags.add('TAXABLE_SUPPLIES');

  const matches: ApplicabilityMatchDetail[] = [];
  const matchedRequirementIds: string[] = [];
  const conditionalRequirementIds: string[] = [];

  for (const req of activeCountryReqs) {
    const entityMatches =
      req.applicableEntityTypes.length === 0 ||
      req.applicableEntityTypes.includes(profile.entityType);

    if (!entityMatches) continue;

    const triggerFlags = req.triggerFlags.map((f) => f.toUpperCase());
    const matchedFlags = triggerFlags.filter((f) => profileFlags.has(f));
    const rationale: string[] = [
      `Matches jurisdiction ${profile.countryCode} (${req.jurisdictionScope}).`,
      `Applies to declared entity type: ${profile.entityType.replace(/_/g, ' ')}.`,
    ];

    if (triggerFlags.length === 0) {
      rationale.push('Core entity-level requirement based on declared business profile.');
      matchedRequirementIds.push(req.requirementId);
      matches.push({
        requirementId: req.requirementId,
        title: req.title,
        category: req.category,
        authorityName: req.authorityName,
        officialSourceUrl: req.officialSourceUrl,
        applicability: 'LIKELY_APPLICABLE',
        rationale,
        provenanceType: req.provenanceType,
        verificationStatus: req.verificationStatus,
        lastVerifiedDate: req.lastVerifiedDate,
        requiredDocumentHints: req.requiredDocumentHints,
      });
    } else if (matchedFlags.length > 0) {
      rationale.push(`Triggered by declared flags: ${matchedFlags.join(', ')}.`);
      if (req.requirementId === 'in_epfo_pf' || req.requirementId === 'in_esic_social_security') {
        rationale.push(
          'Exact statutory headcount/wage thresholds must be confirmed on the official authority portal.',
        );
        conditionalRequirementIds.push(req.requirementId);
        matches.push({
          requirementId: req.requirementId,
          title: req.title,
          category: req.category,
          authorityName: req.authorityName,
          officialSourceUrl: req.officialSourceUrl,
          applicability: 'CONDITIONAL_CHECK_REQUIRED',
          rationale,
          provenanceType: req.provenanceType,
          verificationStatus: req.verificationStatus,
          lastVerifiedDate: req.lastVerifiedDate,
          requiredDocumentHints: req.requiredDocumentHints,
        });
      } else {
        matchedRequirementIds.push(req.requirementId);
        matches.push({
          requirementId: req.requirementId,
          title: req.title,
          category: req.category,
          authorityName: req.authorityName,
          officialSourceUrl: req.officialSourceUrl,
          applicability: 'LIKELY_APPLICABLE',
          rationale,
          provenanceType: req.provenanceType,
          verificationStatus: req.verificationStatus,
          lastVerifiedDate: req.lastVerifiedDate,
          requiredDocumentHints: req.requiredDocumentHints,
        });
      }
    } else {
      rationale.push(
        `Requires threshold/activity verification (${triggerFlags.join(', ')}).`,
      );
      conditionalRequirementIds.push(req.requirementId);
      matches.push({
        requirementId: req.requirementId,
        title: req.title,
        category: req.category,
        authorityName: req.authorityName,
        officialSourceUrl: req.officialSourceUrl,
        applicability: 'CONDITIONAL_CHECK_REQUIRED',
        rationale,
        provenanceType: req.provenanceType,
        verificationStatus: req.verificationStatus,
        lastVerifiedDate: req.lastVerifiedDate,
        requiredDocumentHints: req.requiredDocumentHints,
      });
    }
  }

  const summary =
    activeCountryReqs.length === 0
      ? `No curated jurisdiction-specific compliance requirements are currently seeded for ${profile.countryCode}. Check official local government registries or consult a licensed advisor.`
      : `Evaluated ${activeCountryReqs.length} curated requirements for ${profile.countryCode}: ${matchedRequirementIds.length} likely applicable and ${conditionalRequirementIds.length} requiring threshold verification based on your declared profile.`;

  return {
    engineVersion: APPLICABILITY_ENGINE_VERSION,
    matches,
    matchedRequirementIds,
    conditionalRequirementIds,
    summary,
    disclaimer: COMPLIANCE_LEGAL_DISCLAIMER,
  };
}
