import type {
  MatchFactorExplanation,
  MenteeProfileRecord,
  MentorMatchRecommendation,
  PublicMentorProfileView,
} from '../contracts/types.js';

function normalizeSet(values: readonly string[]): Set<string> {
  return new Set(values.map((v) => v.trim().toLowerCase()).filter(Boolean));
}

function overlapCount(a: readonly string[], b: readonly string[]): string[] {
  const setB = normalizeSet(b);
  const seen = new Set<string>();
  const matches: string[] = [];
  for (const item of a) {
    const key = item.trim().toLowerCase();
    if (key && setB.has(key) && !seen.has(key)) {
      seen.add(key);
      matches.push(item);
    }
  }
  return matches;
}

/**
 * Deterministic, explainable mentor matching.
 * Never fabricates ratings, availability, or black-box AI confidence scores.
 */
export function rankMentorsForMentee(
  mentee: MenteeProfileRecord,
  mentors: readonly PublicMentorProfileView[],
): MentorMatchRecommendation[] {
  const results: MentorMatchRecommendation[] = [];

  for (const mentor of mentors) {
    // Do not match a user with themselves or mentors closed to new mentees
    if (mentor.userId === mentee.userId || !mentor.acceptingMentees) continue;

    const factors: MatchFactorExplanation[] = [];
    const limitations: string[] = [];

    // 1. Sector / Industry overlap (25 pts)
    const sectorMatches = overlapCount(mentee.sectors, mentor.industries);
    const sectorPts = sectorMatches.length > 0 ? Math.min(25, 12 + sectorMatches.length * 6) : 0;
    factors.push({
      factor: 'Sector / Industry',
      matched: sectorMatches.length > 0,
      detail:
        sectorMatches.length > 0
          ? `Shared sector focus: ${sectorMatches.join(', ')}`
          : 'No direct industry label overlap with mentee profile.',
      points: sectorPts,
      maxPoints: 25,
    });

    // 2. Taxonomy node alignment (10 pts)
    const taxMatches = overlapCount(mentee.taxonomyNodeIds ?? [], mentor.taxonomyNodeIds);
    const taxPts = taxMatches.length > 0 ? 10 : 0;
    factors.push({
      factor: 'Canonical Taxonomy Alignment',
      matched: taxMatches.length > 0,
      detail:
        taxMatches.length > 0
          ? `${taxMatches.length} shared Phase 05 taxonomy classification node(s).`
          : 'No shared canonical taxonomy node IDs specified.',
      points: taxPts,
      maxPoints: 10,
    });

    // 3. Expertise overlap (25 pts)
    const expMatches = overlapCount(mentee.preferredExpertise, mentor.expertiseAreas);
    const expPts = expMatches.length > 0 ? Math.min(25, 10 + expMatches.length * 5) : 0;
    factors.push({
      factor: 'Expertise Areas',
      matched: expMatches.length > 0,
      detail:
        expMatches.length > 0
          ? `Matching expertise: ${expMatches.join(', ')}`
          : 'No direct expertise overlap with requested skills.',
      points: expPts,
      maxPoints: 25,
    });

    // 4. Language overlap (15 pts)
    const langMatches = overlapCount(mentee.languages, mentor.languages);
    const langPts = langMatches.length > 0 ? 15 : 0;
    if (langMatches.length === 0) {
      limitations.push('No shared working language listed between mentor and mentee.');
    }
    factors.push({
      factor: 'Language Compatibility',
      matched: langMatches.length > 0,
      detail:
        langMatches.length > 0
          ? `Common language(s): ${langMatches.join(', ')}`
          : 'No overlapping language listed.',
      points: langPts,
      maxPoints: 15,
    });

    // 5. Country / Jurisdiction (10 pts)
    const sameCountry = mentor.countryCode === mentee.countryCode;
    const sameJurisdiction =
      sameCountry && mentor.jurisdiction.toLowerCase() === mentee.jurisdiction.toLowerCase();
    const geoPts = sameJurisdiction ? 10 : sameCountry ? 7 : 0;
    factors.push({
      factor: 'Geography & Jurisdiction',
      matched: sameCountry,
      detail: sameJurisdiction
        ? `Same country (${mentor.countryCode}) and jurisdiction (${mentor.jurisdiction}).`
        : sameCountry
          ? `Same country (${mentor.countryCode}), different jurisdiction (${mentor.jurisdiction}).`
          : `Cross-border mentor (${mentor.countryCode} vs ${mentee.countryCode}).`,
      points: geoPts,
      maxPoints: 10,
    });

    // 6. Format compatibility (5 pts)
    const formatMatches = overlapCount(mentee.preferredFormats, mentor.mentorshipFormats);
    const formatPts = formatMatches.length > 0 ? 5 : 0;
    if (formatMatches.length === 0) {
      limitations.push('No overlapping mentorship delivery format.');
    }
    factors.push({
      factor: 'Delivery Format',
      matched: formatMatches.length > 0,
      detail:
        formatMatches.length > 0
          ? `Compatible format(s): ${formatMatches.join(', ')}`
          : 'Preferred delivery format differs.',
      points: formatPts,
      maxPoints: 5,
    });

    // 7. Pricing / Budget compatibility (5 pts)
    const isFree =
      mentor.pricingModel === 'FREE' ||
      mentor.pricingModel === 'PRO_BONO' ||
      mentor.pricingModel === 'INSTITUTIONAL' ||
      mentor.sessionFeeMinor === 0;
    const sameCurrencyBudget =
      mentor.currencyCode === mentee.budgetCurrencyCode &&
      mentor.sessionFeeMinor <= mentee.maxBudgetMinor;
    const budgetOk = isFree || sameCurrencyBudget;
    if (!budgetOk && mentor.currencyCode !== mentee.budgetCurrencyCode) {
      limitations.push(
        `Fee currency (${mentor.currencyCode}) differs from mentee budget currency (${mentee.budgetCurrencyCode}); manual comparison required.`,
      );
    } else if (!budgetOk) {
      limitations.push('Mentor session fee exceeds mentee stated maximum budget.');
    }
    factors.push({
      factor: 'Pricing & Budget',
      matched: budgetOk,
      detail: isFree
        ? `No direct session fee (${mentor.pricingModel}).`
        : sameCurrencyBudget
          ? `Within stated budget (${mentor.currencyCode} ${mentor.sessionFeeMinor} minor units).`
          : `Requires budget check (${mentor.currencyCode} ${mentor.sessionFeeMinor} minor units).`,
      points: budgetOk ? 5 : 0,
      maxPoints: 5,
    });

    // 8. Verification status transparency (5 pts)
    const isVerified =
      mentor.verificationStatus === 'VERIFIED' ||
      mentor.verificationStatus === 'PARTIALLY_VERIFIED';
    if (!isVerified) {
      limitations.push(`Mentor verification status is ${mentor.verificationStatus}.`);
    }
    if (mentor.feedbackCount === 0) {
      limitations.push('No verified engagement feedback has been submitted yet.');
    }
    if (mentor.availabilityWindows.length === 0) {
      limitations.push('Mentor has not published structured recurring availability windows.');
    }
    factors.push({
      factor: 'Verification Status',
      matched: isVerified,
      detail: `Current verification status: ${mentor.verificationStatus}.`,
      points: mentor.verificationStatus === 'VERIFIED' ? 5 : mentor.verificationStatus === 'PARTIALLY_VERIFIED' ? 3 : 0,
      maxPoints: 5,
    });

    const deterministicScore = factors.reduce((sum, f) => sum + f.points, 0);
    const maxPossibleScore = factors.reduce((sum, f) => sum + f.maxPoints, 0);

    results.push({
      mentor,
      deterministicScore,
      maxPossibleScore,
      matchedFactors: factors,
      limitations,
      basis: 'DETERMINISTIC_PROFILE_MATCH',
    });
  }

  return results.sort((a, b) => {
    if (b.deterministicScore !== a.deterministicScore) {
      return b.deterministicScore - a.deterministicScore;
    }
    return b.mentor.completedSessionsCount - a.mentor.completedSessionsCount;
  });
}
