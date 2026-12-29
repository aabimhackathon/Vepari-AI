import type {
  FinancialFeasibilityInput,
  FinancialFeasibilityResult,
  OperatingCostItem,
  RevenueStreamSpec,
  ScenarioFinancialProjection,
  ScenarioKind,
  StartupInvestmentItem,
} from '../contracts/types.js';
import { IdeaLabError, resolveCountryAndCurrency } from '../security/ideaLabSecurity.js';

function assertSafeNonNegativeInt(val: unknown, label: string): number {
  const num = Number(val);
  if (!Number.isSafeInteger(num) || num < 0) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a non-negative integer in currency minor units.` },
      400,
    );
  }
  return num;
}

function assertPositiveInt(val: unknown, label: string): number {
  const num = Number(val);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a positive integer.` },
      400,
    );
  }
  return num;
}

function roundPct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round(((numerator * 10000) / denominator)) / 100;
}

function computeScenario(params: {
  readonly scenario: ScenarioKind;
  readonly revFactorPct: number;
  readonly costFactorPct: number;
  readonly streams: readonly RevenueStreamSpec[];
  readonly monthlyFixedCostMinor: number;
  readonly totalCapitalReqMinor: number;
  readonly currencyCode: string;
}): ScenarioFinancialProjection {
  let monthlyRevenueMinor = 0;
  let monthlyVariableCostMinor = 0;
  let totalMonthlyUnits = 0;

  const seasonalityTotals = Array.from({ length: 12 }, () => 0);

  for (const s of params.streams) {
    const baseUnits = Math.max(0, Math.round((s.monthlyBaseUnits * params.revFactorPct) / 100));
    const rev = baseUnits * s.unitPriceMinor;
    const varUnitAdjusted = Math.round((s.unitVariableCostMinor * params.costFactorPct) / 100);
    const varCost = baseUnits * varUnitAdjusted;

    if (!Number.isSafeInteger(rev) || !Number.isSafeInteger(varCost)) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'Financial projection arithmetic overflowed safe integer bounds.' },
        400,
      );
    }

    monthlyRevenueMinor += rev;
    monthlyVariableCostMinor += varCost;
    totalMonthlyUnits += baseUnits;

    const weights =
      s.seasonalityWeights && s.seasonalityWeights.length === 12
        ? s.seasonalityWeights
        : Array.from({ length: 12 }, () => 1);

    for (let m = 0; m < 12; m += 1) {
      const w = Number.isFinite(weights[m]) && weights[m] >= 0 ? weights[m] : 1;
      seasonalityTotals[m] += Math.round(rev * w);
    }
  }

  const adjustedFixedMinor = Math.round((params.monthlyFixedCostMinor * params.costFactorPct) / 100);
  const annualRevenueMinor = seasonalityTotals.reduce((acc, v) => acc + v, 0);
  const monthlyGrossProfitMinor = monthlyRevenueMinor - monthlyVariableCostMinor;
  const monthlyOperatingProfitMinor = monthlyGrossProfitMinor - adjustedFixedMinor;

  const grossMarginPct = roundPct(monthlyGrossProfitMinor, monthlyRevenueMinor);
  const contributionMarginPct = roundPct(monthlyGrossProfitMinor, monthlyRevenueMinor);

  let breakEvenMonthlyUnits: number | null = null;
  let breakEvenMonthlyRevenueMinor: number | null = null;

  if (monthlyGrossProfitMinor > 0 && totalMonthlyUnits > 0 && monthlyRevenueMinor > 0) {
    const avgContributionPerUnit = monthlyGrossProfitMinor / totalMonthlyUnits;
    if (avgContributionPerUnit > 0) {
      breakEvenMonthlyUnits = Math.ceil(adjustedFixedMinor / avgContributionPerUnit);
      breakEvenMonthlyRevenueMinor = Math.ceil(
        (adjustedFixedMinor * 100) / Math.max(0.01, contributionMarginPct),
      );
    }
  }

  const paybackMonths =
    monthlyOperatingProfitMinor > 0 && params.totalCapitalReqMinor > 0
      ? Math.ceil((params.totalCapitalReqMinor * 10) / monthlyOperatingProfitMinor) / 10
      : null;

  const annualVarCost = Math.round((monthlyVariableCostMinor * annualRevenueMinor) / Math.max(1, monthlyRevenueMinor));
  const year1OperatingCash = annualRevenueMinor - annualVarCost - adjustedFixedMinor * 12;
  const year1NetCashFlowMinor = year1OperatingCash - params.totalCapitalReqMinor;

  const assumptionsNote =
    params.scenario === 'conservative'
      ? `Assumes ${params.revFactorPct}% of base revenue volume and ${params.costFactorPct}% cost pressure (downside stress case).`
      : params.scenario === 'optimistic'
        ? `Assumes ${params.revFactorPct}% of base revenue volume and ${params.costFactorPct}% operating cost efficiency (upside planning case).`
        : `Uses stated base unit assumptions (${params.revFactorPct}% volume, ${params.costFactorPct}% cost).`;

  return {
    scenario: params.scenario,
    assumptionsNote,
    monthlyRevenueMinor,
    annualRevenueMinor,
    monthlyVariableCostMinor,
    monthlyFixedCostMinor: adjustedFixedMinor,
    monthlyGrossProfitMinor,
    grossMarginPct,
    contributionMarginPct,
    monthlyOperatingProfitMinor,
    breakEvenMonthlyUnits,
    breakEvenMonthlyRevenueMinor,
    paybackMonths,
    year1NetCashFlowMinor,
    twelveMonthSeasonalityRevenueMinor: seasonalityTotals,
  };
}

export class FinancialFeasibilityEngine {
  evaluate(input: FinancialFeasibilityInput): FinancialFeasibilityResult {
    const geo = resolveCountryAndCurrency(undefined, input.currencyCode);
    const currencyCode = geo.currencyCode;

    if (input.revenueStreams.length === 0) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'At least one revenue stream must be provided for financial feasibility estimation.' },
        400,
      );
    }

    const workingCapitalMonths = Number(input.workingCapitalMonths);
    if (!Number.isFinite(workingCapitalMonths) || workingCapitalMonths < 0 || workingCapitalMonths > 24) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'workingCapitalMonths must be between 0 and 24.' },
        400,
      );
    }

    let totalInitialInvestmentMinor = 0;
    const invBreakdown: string[] = [];
    for (const item of input.initialInvestments as readonly StartupInvestmentItem[]) {
      const amt = assertSafeNonNegativeInt(item.amountMinor, `Investment "${item.label}"`);
      totalInitialInvestmentMinor += amt;
      invBreakdown.push(`${item.category}: ${amt}`);
    }

    let totalMonthlyFixedCostMinor = 0;
    for (const cost of input.operatingCosts as readonly OperatingCostItem[]) {
      const amt = assertSafeNonNegativeInt(cost.monthlyFixedMinor, `Operating cost "${cost.label}"`);
      totalMonthlyFixedCostMinor += amt;
    }

    for (const stream of input.revenueStreams) {
      assertSafeNonNegativeInt(stream.unitPriceMinor, `Revenue stream "${stream.label}" unitPriceMinor`);
      assertSafeNonNegativeInt(stream.unitVariableCostMinor, `Revenue stream "${stream.label}" unitVariableCostMinor`);
      assertPositiveInt(Math.max(1, stream.monthlyBaseUnits), `Revenue stream "${stream.label}" monthlyBaseUnits`);
    }

    const recommendedWorkingCapitalMinor = Math.round(totalMonthlyFixedCostMinor * workingCapitalMonths);
    const totalCapitalRequirementMinor = totalInitialInvestmentMinor + recommendedWorkingCapitalMinor;

    const overrides = input.scenarioOverrides ?? {};
    const conservative = computeScenario({
      scenario: 'conservative',
      revFactorPct: overrides.conservativeRevenueMultiplierPct ?? 70,
      costFactorPct: overrides.conservativeCostMultiplierPct ?? 115,
      streams: input.revenueStreams,
      monthlyFixedCostMinor: totalMonthlyFixedCostMinor,
      totalCapitalReqMinor: totalCapitalRequirementMinor,
      currencyCode,
    });

    const baseCase = computeScenario({
      scenario: 'base_case',
      revFactorPct: 100,
      costFactorPct: 100,
      streams: input.revenueStreams,
      monthlyFixedCostMinor: totalMonthlyFixedCostMinor,
      totalCapitalReqMinor: totalCapitalRequirementMinor,
      currencyCode,
    });

    const optimistic = computeScenario({
      scenario: 'optimistic',
      revFactorPct: overrides.optimisticRevenueMultiplierPct ?? 125,
      costFactorPct: overrides.optimisticCostMultiplierPct ?? 95,
      streams: input.revenueStreams,
      monthlyFixedCostMinor: totalMonthlyFixedCostMinor,
      totalCapitalReqMinor: totalCapitalRequirementMinor,
      currencyCode,
    });

    return {
      ideaId: input.ideaId,
      currencyCode,
      currencyMinorUnit: geo.minorUnit,
      totalInitialInvestmentMinor,
      recommendedWorkingCapitalMinor,
      totalCapitalRequirementMinor,
      totalMonthlyFixedCostMinor,
      scenarios: [conservative, baseCase, optimistic],
      calculationTrace: [
        `Currency minor unit scale: 10^${geo.minorUnit} (${currencyCode}). All values calculated in integer minor units.`,
        `Total Initial Investment = sum(${invBreakdown.join(', ') || '0'}) = ${totalInitialInvestmentMinor}.`,
        `Recommended Working Capital (${workingCapitalMonths} months fixed opex) = ${totalMonthlyFixedCostMinor} × ${workingCapitalMonths} = ${recommendedWorkingCapitalMinor}.`,
        `Total Capital Requirement = ${totalInitialInvestmentMinor} + ${recommendedWorkingCapitalMinor} = ${totalCapitalRequirementMinor}.`,
        `Base Case Monthly Operating Profit = (${baseCase.monthlyRevenueMinor} - ${baseCase.monthlyVariableCostMinor}) - ${baseCase.monthlyFixedCostMinor} = ${baseCase.monthlyOperatingProfitMinor}.`,
      ],
      isPreliminaryPlanningEstimate: true,
      accountingBoundaryNote:
        'Early-stage feasibility estimate only (Phase 06). Intentionally separate from Phase 14 Double-Entry General Ledger and statutory accounting.',
      disclaimer:
        'Preliminary financial model sensitive to customer demand, pricing retention, and input cost assumptions. Outputs are scenario sensitivities, never guaranteed profits.',
      computedAt: new Date().toISOString(),
    };
  }
}

export const sharedFinancialFeasibilityEngine = new FinancialFeasibilityEngine();
