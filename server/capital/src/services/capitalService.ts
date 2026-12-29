import { capitalRepository } from '../store/capitalRepository.js';
import type {
  CapitalAssessmentProfile,
  CapitalEstimationResult,
  FundingMatchResult,
  FundingApplication,
  FundingReadinessReport,
  FinancingComparisonItem,
  CapitalStructurePlan,
} from '../contracts/types.js';
import { CapitalError } from '../security/capitalSecurity.js';

export class CapitalService {
  async assessCapitalRequirements(
    userId: string,
    profileData: Omit<CapitalAssessmentProfile, 'assessmentId' | 'userId' | 'updatedAt'>,
  ): Promise<CapitalAssessmentProfile> {
    const assessmentId = `assess-cap-${userId}`;
    const profile: CapitalAssessmentProfile = {
      ...profileData,
      assessmentId,
      userId,
      updatedAt: new Date().toISOString(),
    };
    capitalRepository.upsertAssessment(profile);

    const totalCost = profile.currentRevenueMinor * 2 + 1_000_000_00;
    const promoter = profile.availableWorkingCapitalMinor + profile.existingAssetsMinor;
    const gap = Math.max(0, totalCost - promoter);

    const estimation: CapitalEstimationResult = {
      estimationId: `est-${userId}`,
      userId,
      totalProjectCostMinor: totalCost,
      promoterContributionMinor: promoter,
      existingFundsMinor: profile.availableWorkingCapitalMinor,
      fundingGapMinor: gap,
      requiredLoanAmountMinor: Math.round(gap * 0.7),
      requiredEquityAmountMinor: Math.round(gap * 0.3),
      workingCapitalRequirementMinor: Math.round(totalCost * 0.25),
      contingencyMinor: Math.round(totalCost * 0.1),
      currencyCode: profile.currencyCode,
      estimatedTimelineMonths: 6,
      feasibilityLinked: true,
      calculatedAt: new Date().toISOString(),
    };
    capitalRepository.upsertEstimation(estimation);

    return profile;
  }

  matchOpportunities(userId: string): readonly FundingMatchResult[] {
    const profile = capitalRepository.getAssessment(userId);
    // Only match against ACTIVE opportunities (exclude EXPIRED/CLOSED)
    const opportunities = capitalRepository.listOpportunities().filter((o) => o.status === 'ACTIVE');

    return opportunities.map((opp) => {
      let score = 65;
      const matchingCriteria: string[] = [];
      const missingCriteria: string[] = [];
      const disqualifiers: string[] = [];

      if (!profile) {
        return {
          opportunityId: opp.opportunityId,
          programmeName: opp.programmeName,
          fundingOrganisation: opp.fundingOrganisation,
          fundingCategory: opp.fundingCategory,
          compatibilityScore: 50,
          matchCategory: 'CONDITIONAL_MATCH' as const,
          matchExplanation: 'Complete your capital assessment profile for precise deterministic matching.',
          matchingCriteria: ['General availability'],
          missingCriteria: ['Profile assessment required'],
          disqualifiers: [],
          requiredDocuments: opp.requiredDocuments,
          officialUrl: opp.officialApplicationUrl,
        };
      }

      if (opp.countryCode === 'GLOBAL' || opp.countryCode === profile.countryCode) {
        score += 20;
        matchingCriteria.push(`Matches country compatibility (${profile.countryCode})`);
      } else {
        score -= 40;
        disqualifiers.push(`Jurisdiction restricted to ${opp.countryCode}`);
      }

      if (opp.eligibleBusinessStages.includes(profile.businessStage)) {
        score += 15;
        matchingCriteria.push(`Stage compatibility: ${profile.businessStage}`);
      } else {
        missingCriteria.push(`Stage mismatch (Eligible: ${opp.eligibleBusinessStages.join(', ')})`);
      }

      let matchCategory: FundingMatchResult['matchCategory'] = 'CONDITIONAL_MATCH';
      if (score >= 80) matchCategory = 'STRONG_MATCH';
      else if (score >= 65) matchCategory = 'POSSIBLE_MATCH';
      else if (score >= 40) matchCategory = 'CONDITIONAL_MATCH';
      else matchCategory = 'NOT_ELIGIBLE';

      return {
        opportunityId: opp.opportunityId,
        programmeName: opp.programmeName,
        fundingOrganisation: opp.fundingOrganisation,
        fundingCategory: opp.fundingCategory,
        compatibilityScore: Math.min(100, Math.max(10, score)),
        matchCategory,
        matchExplanation: `Determined via deterministic rules matching your stage (${profile.businessStage}) and country (${profile.countryCode}).`,
        matchingCriteria,
        missingCriteria,
        disqualifiers,
        requiredDocuments: opp.requiredDocuments,
        officialUrl: opp.officialApplicationUrl,
      };
    });
  }

  assessReadiness(userId: string): FundingReadinessReport {
    const profile = capitalRepository.getAssessment(userId);
    const score = profile ? 82 : 65;

    const report: FundingReadinessReport = {
      readinessId: `readiness-${userId}`,
      userId,
      overallScore: score,
      businessReadinessScore: 85,
      financialReadinessScore: 78,
      documentReadinessScore: 80,
      investmentReadinessScore: 85,
      missingElements: profile ? [] : ['Comprehensive capital requirement assessment profile'],
      recommendations: [
        'Maintain separate business bank accounts with clean 6-month statements.',
        'Keep Udyam or corporate registration certificates updated in vault.',
        'Prepare detailed projected cash-flow statement for 3 years.',
      ],
      assessedAt: new Date().toISOString(),
    };

    capitalRepository.upsertReadinessReport(report);
    return report;
  }

  async createApplication(userId: string, opportunityId: string, requestedAmountMinor: number, currencyCode: string): Promise<FundingApplication> {
    const opp = capitalRepository.getOpportunity(opportunityId);
    if (!opp) {
      throw new CapitalError({ code: 'NOT_FOUND', message: `Funding opportunity "${opportunityId}" not found.` }, 404);
    }
    if (opp.status !== 'ACTIVE') {
      throw new CapitalError({ code: 'CONFLICT', message: `Cannot apply to opportunity "${opp.programmeName}" because its status is ${opp.status}.` }, 409);
    }

    const applicationId = `app-${opportunityId}-${userId}`;
    const existing = capitalRepository.getApplication(applicationId);
    if (existing) return existing;

    const app: FundingApplication = {
      applicationId,
      userId,
      opportunityId,
      programmeName: opp.programmeName,
      institutionName: opp.fundingOrganisation,
      requestedAmountMinor,
      currencyCode,
      status: 'DRAFT',
      referenceNumber: `VEP-APP-${Math.floor(100000 + Math.random() * 900000)}`,
      statusHistory: [
        { status: 'DRAFT', timestamp: new Date().toISOString(), notes: 'Application draft created in Vepari Capital vault.' },
      ],
      pendingDocuments: opp.requiredDocuments,
      updatedAt: new Date().toISOString(),
    };

    capitalRepository.upsertApplication(app);
    return app;
  }

  calculateFinancingComparison(
    principalMinor: number,
    currencyCode: string,
    annualRatePct: number,
    tenureMonths: number,
    processingFeeMinor: number,
  ): FinancingComparisonItem {
    const monthlyRate = annualRatePct / 100 / 12;
    let emi = 0;
    if (monthlyRate === 0) {
      emi = Math.round(principalMinor / tenureMonths);
    } else {
      const pow = Math.pow(1 + monthlyRate, tenureMonths);
      emi = Math.round((principalMinor * monthlyRate * pow) / (pow - 1));
    }

    const totalRepayment = emi * tenureMonths;
    const totalCostOfCapital = totalRepayment + processingFeeMinor - principalMinor;

    return {
      comparisonId: `comp-${Date.now()}`,
      optionLabel: `Term Loan (${annualRatePct}% over ${tenureMonths}m)`,
      fundingType: 'TERM_LOAN',
      principalAmountMinor: principalMinor,
      currencyCode,
      interestRateAnnualPct: annualRatePct,
      tenureMonths,
      processingFeeMinor,
      monthlyEmiMinor: emi,
      totalRepaymentMinor: totalRepayment,
      totalCostOfCapitalMinor: totalCostOfCapital,
      collateralRequired: true,
      equityDilutionPct: 0,
    };
  }
}

export const capitalService = new CapitalService();
