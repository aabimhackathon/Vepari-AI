import {
  COMPLIANCE_LEGAL_DISCLAIMER,
  type ApplicabilityMatchDetail,
  type ComplianceProfileRecord,
  type ComplianceRegulatoryChangeRecord,
  type ComplianceRequirementRecord,
} from '../contracts/types.js';

export const APPLICABILITY_ENGINE_VERSION = '2026.12.2';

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
  readonly notApplicableMatches: readonly ApplicabilityMatchDetail[];
  readonly matchedRequirementIds: readonly string[];
  readonly conditionalRequirementIds: readonly string[];
  readonly notApplicableRequirementIds: readonly string[];
  readonly missingInformation: readonly string[];
  readonly summary: string;
  readonly disclaimer: string;
} {
  const activeCountryReqs = requirements.filter(
    (r) => r.status === 'ACTIVE' && r.countryCode === profile.countryCode,
  );
  const profileFlags = new Set(profile.flags.map((f) => f.toUpperCase()));
  const existingRegs = new Set((profile.existingRegistrations ?? []).map((r) => r.toUpperCase()));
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

  // Identify profile-level missing information that limits precision
  const missingInformation: string[] = [];
  if (profile.countryCode === 'IN' && !profile.subdivisionCode) {
    missingInformation.push(
      'State / Union Territory ISO 3166-2 subdivision code is not set; state-specific licences (e.g., Shops & Establishment, Professional Tax, Trade Licence) require state/municipal confirmation.',
    );
  }
  if (!profile.localJurisdiction || profile.localJurisdiction.trim().length === 0) {
    missingInformation.push(
      'Local jurisdiction / city / municipal authority is not specified; municipal trade licence and local signage rules cannot be scoped automatically.',
    );
  }
  if (
    (!profile.businessActivity || profile.businessActivity.trim().length === 0) &&
    (!profile.industryLabels || profile.industryLabels.length === 0)
  ) {
    missingInformation.push(
      'Primary business activity and industry sector labels are not filled; sector-specific licences (food, pollution, drugs, telecom, financial services) may require manual review.',
    );
  }
  if (profile.annualTurnoverBand === 'OTHER_CURRENCY') {
    missingInformation.push(
      'Annual turnover is recorded in OTHER_CURRENCY; verify local statutory tax/audit thresholds directly in the country currency on official portals.',
    );
  }
  if (profile.lifecycleStage === 'PRE_REGISTRATION') {
    missingInformation.push(
      'Lifecycle stage is PRE_REGISTRATION; confirm entity structure choices and pre-commencement registrations before commercial operations begin (entity formation execution is outside Phase 11).',
    );
  }
  if (!profile.existingRegistrations || profile.existingRegistrations.length === 0) {
    missingInformation.push(
      'Existing registrations (e.g., PAN, GSTIN, Udyam, IEC, CIN/LLPIN) are not listed; add them to distinguish new registration tasks from ongoing return/renewal obligations.',
    );
  }

  const matches: ApplicabilityMatchDetail[] = [];
  const notApplicableMatches: ApplicabilityMatchDetail[] = [];
  const matchedRequirementIds: string[] = [];
  const conditionalRequirementIds: string[] = [];
  const notApplicableRequirementIds: string[] = [];

  for (const req of activeCountryReqs) {
    const entityMatches =
      req.applicableEntityTypes.length === 0 ||
      req.applicableEntityTypes.includes(profile.entityType);

    const stateScoped = Array.isArray(req.stateCodes) && req.stateCodes.length > 0;
    const stateMatches =
      !stateScoped ||
      (profile.subdivisionCode !== undefined &&
        req.stateCodes!.map((s) => s.toUpperCase()).includes(profile.subdivisionCode.toUpperCase()));

    if (!entityMatches) {
      notApplicableRequirementIds.push(req.requirementId);
      notApplicableMatches.push({
        requirementId: req.requirementId,
        title: req.title,
        category: req.category,
        authorityName: req.authorityName,
        officialSourceUrl: req.officialSourceUrl,
        applicability: 'NOT_APPLICABLE',
        rationale: [
          `Not applicable to declared entity structure (${profile.entityType.replace(/_/g, ' ')}).`,
          `Requirement applies to: ${req.applicableEntityTypes.map((e) => e.replace(/_/g, ' ')).join(', ')}.`,
        ],
        triggeredByInputs: [`entityType=${profile.entityType}`],
        missingInformation: [],
        deadlineRule: req.deadlineRule,
        renewalRule: req.renewalRule,
        dependsOnRequirementIds: req.dependsOnRequirementIds,
        provenanceType: req.provenanceType,
        verificationStatus: req.verificationStatus,
        lastVerifiedDate: req.lastVerifiedDate,
        requiredDocumentHints: req.requiredDocumentHints,
      });
      continue;
    }

    if (stateScoped && profile.subdivisionCode && !stateMatches) {
      notApplicableRequirementIds.push(req.requirementId);
      notApplicableMatches.push({
        requirementId: req.requirementId,
        title: req.title,
        category: req.category,
        authorityName: req.authorityName,
        officialSourceUrl: req.officialSourceUrl,
        applicability: 'NOT_APPLICABLE',
        rationale: [
          `Scoped to subdivisions ${req.stateCodes!.join(', ')}; declared subdivision is ${profile.subdivisionCode}.`,
        ],
        triggeredByInputs: [`subdivisionCode=${profile.subdivisionCode}`],
        missingInformation: [],
        deadlineRule: req.deadlineRule,
        renewalRule: req.renewalRule,
        dependsOnRequirementIds: req.dependsOnRequirementIds,
        provenanceType: req.provenanceType,
        verificationStatus: req.verificationStatus,
        lastVerifiedDate: req.lastVerifiedDate,
        requiredDocumentHints: req.requiredDocumentHints,
      });
      continue;
    }

    const triggerFlags = req.triggerFlags.map((f) => f.toUpperCase());
    const matchedFlags = triggerFlags.filter((f) => profileFlags.has(f));
    const triggeredByInputs: string[] = [
      `countryCode=${profile.countryCode}`,
      `entityType=${profile.entityType}`,
    ];
    if (profile.subdivisionCode) {
      triggeredByInputs.push(`subdivisionCode=${profile.subdivisionCode}`);
    }
    if (hasEmployees && triggerFlags.includes('HAS_EMPLOYEES')) {
      triggeredByInputs.push(`employeeBand=${profile.employeeBand}`);
    }
    if (turnoverAbove20L && triggerFlags.includes('TAXABLE_SUPPLIES')) {
      triggeredByInputs.push(`annualTurnoverBand=${profile.annualTurnoverBand}`);
    }
    for (const flag of matchedFlags) {
      triggeredByInputs.push(`flag:${flag}`);
    }

    const reqMissingInfo: string[] = [];
    if (stateScoped && !profile.subdivisionCode) {
      reqMissingInfo.push('State/UT subdivision code is missing to confirm exact state applicability.');
    }

    const rationale: string[] = [
      `Matches jurisdiction ${profile.countryCode} (${req.jurisdictionScope}).`,
      `Applies to declared entity type: ${profile.entityType.replace(/_/g, ' ')}.`,
    ];

    // Cross-reference existing registrations transparently without skipping ongoing filings
    if (existingRegs.size > 0) {
      const regHint =
        (req.requirementId === 'in_gst_registration' && existingRegs.has('GSTIN')) ||
        (req.requirementId === 'in_udyam_msme' && existingRegs.has('UDYAM')) ||
        (req.requirementId === 'in_dgft_iec' && existingRegs.has('IEC')) ||
        (req.requirementId === 'in_fssai_licence' && existingRegs.has('FSSAI')) ||
        (req.requirementId === 'in_epfo_pf' && existingRegs.has('EPFO')) ||
        (req.requirementId === 'in_esic_social_security' && existingRegs.has('ESIC')) ||
        (req.requirementId === 'in_income_tax_pan_itr' && existingRegs.has('PAN'));
      if (regHint) {
        rationale.push(
          'Profile already declares this registration; verify ongoing return filings, amendments, or renewal dates rather than duplicate initial registration.',
        );
      }
    }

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
        triggeredByInputs,
        missingInformation: reqMissingInfo,
        deadlineRule: req.deadlineRule,
        renewalRule: req.renewalRule,
        dependsOnRequirementIds: req.dependsOnRequirementIds,
        provenanceType: req.provenanceType,
        verificationStatus: req.verificationStatus,
        lastVerifiedDate: req.lastVerifiedDate,
        requiredDocumentHints: req.requiredDocumentHints,
      });
    } else if (matchedFlags.length > 0) {
      rationale.push(`Triggered by declared flags: ${matchedFlags.join(', ')}.`);
      if (
        req.requirementId === 'in_epfo_pf' ||
        req.requirementId === 'in_esic_social_security' ||
        req.requirementId === 'in_shram_suvidha_labour'
      ) {
        rationale.push(
          'Exact statutory headcount/wage thresholds must be confirmed on the official authority portal.',
        );
        reqMissingInfo.push('Exact covered employee headcount and monthly wage ceiling per statutory notification.');
        conditionalRequirementIds.push(req.requirementId);
        matches.push({
          requirementId: req.requirementId,
          title: req.title,
          category: req.category,
          authorityName: req.authorityName,
          officialSourceUrl: req.officialSourceUrl,
          applicability: 'CONDITIONAL_CHECK_REQUIRED',
          rationale,
          triggeredByInputs,
          missingInformation: reqMissingInfo,
          deadlineRule: req.deadlineRule,
          renewalRule: req.renewalRule,
          dependsOnRequirementIds: req.dependsOnRequirementIds,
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
          triggeredByInputs,
          missingInformation: reqMissingInfo,
          deadlineRule: req.deadlineRule,
          renewalRule: req.renewalRule,
          dependsOnRequirementIds: req.dependsOnRequirementIds,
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
      reqMissingInfo.push(
        `Confirm whether your business triggers any of: ${triggerFlags.join(', ')}.`,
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
        triggeredByInputs,
        missingInformation: reqMissingInfo,
        deadlineRule: req.deadlineRule,
        renewalRule: req.renewalRule,
        dependsOnRequirementIds: req.dependsOnRequirementIds,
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
      : `Evaluated ${activeCountryReqs.length} curated requirements for ${profile.countryCode}: ${matchedRequirementIds.length} likely applicable, ${conditionalRequirementIds.length} requiring threshold verification, and ${notApplicableRequirementIds.length} not applicable based on your declared profile.`;

  return {
    engineVersion: APPLICABILITY_ENGINE_VERSION,
    matches,
    notApplicableMatches,
    matchedRequirementIds,
    conditionalRequirementIds,
    notApplicableRequirementIds,
    missingInformation,
    summary,
    disclaimer: COMPLIANCE_LEGAL_DISCLAIMER,
  };
}

/**
 * Deterministic business-specific relevance assessment for a regulatory change record.
 */
export function evaluateRegulatoryChangeRelevance(
  change: ComplianceRegulatoryChangeRecord,
  profile: ComplianceProfileRecord | undefined,
  applicableRequirementIds: ReadonlySet<string>,
): {
  readonly businessRelevance: 'HIGH' | 'MEDIUM' | 'LOW' | 'GENERAL';
  readonly relevanceReasons: readonly string[];
} {
  if (!profile) {
    return {
      businessRelevance: 'GENERAL',
      relevanceReasons: [
        'Create and select a business compliance profile to calculate business-specific relevance.',
      ],
    };
  }

  const reasons: string[] = [];
  if (change.countryCode !== profile.countryCode) {
    return {
      businessRelevance: 'LOW',
      relevanceReasons: [
        `Applies to ${change.countryCode}, whereas your selected profile operates in ${profile.countryCode}.`,
      ],
    };
  }

  reasons.push(`Matches your business country (${profile.countryCode}).`);

  const affectedReqs = change.affectedRequirementIds ?? [];
  const matchingReqs = affectedReqs.filter((id) => applicableRequirementIds.has(id));
  if (matchingReqs.length > 0) {
    reasons.push(`Directly affects requirements linked to your profile (${matchingReqs.join(', ')}).`);
  }

  const industryText = [
    profile.businessActivity ?? '',
    ...(profile.industryLabels ?? []),
    ...profile.flags,
  ]
    .join(' ')
    .toLowerCase();
  const affectedIndustries = change.affectedIndustries ?? [];
  const matchedIndustry = affectedIndustries.find(
    (ind) =>
      ind.toLowerCase().includes('all') ||
      industryText.includes(ind.toLowerCase().split(' ')[0] ?? ''),
  );
  if (matchedIndustry) {
    reasons.push(`Scope covers: ${matchedIndustry}.`);
  }

  if (matchingReqs.length > 0 || change.severity === 'HIGH_IMPACT') {
    return { businessRelevance: 'HIGH', relevanceReasons: reasons };
  }
  if (change.severity === 'ACTION_NEEDED' || matchedIndustry) {
    return { businessRelevance: 'MEDIUM', relevanceReasons: reasons };
  }
  return { businessRelevance: 'LOW', relevanceReasons: reasons };
}
