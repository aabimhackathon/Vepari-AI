import crypto from 'node:crypto';
import {
  isValidCurrencyCode,
  validateCurrencyMinorUnit,
} from '../../../../packages/global-registry/dist/index.js';
import type {
  CompetitorKind,
  CompetitorRecord,
  CompetitorScope,
  CustomerEvidenceClassification,
  CustomerValidationEntryType,
  CustomerValidationRecord,
  EvidenceCategory,
  SeverityLevel,
  TamSamSomInput,
  TamSamSomResult,
} from '../contracts/types.js';
import {
  IdeaLabError,
  resolveCountryAndCurrency,
  sanitizePlainText,
  sanitizeStringList,
  validateOptionalPublicHttpsUrl,
} from '../security/ideaLabSecurity.js';

export function evaluateTamSamSom(raw: TamSamSomInput): TamSamSomResult {
  const geo = resolveCountryAndCurrency(raw.geographyCode, raw.currencyCode);
  const boundary = sanitizePlainText(raw.targetCustomerBoundary, 240);
  const geographyLabel = sanitizePlainText(raw.geographyLabel, 120) || geo.countryName;
  const timePeriod = sanitizePlainText(raw.timePeriod, 80);
  const sourceCitation = sanitizePlainText(raw.sourceCitation, 240);
  const safeSourceUrl = validateOptionalPublicHttpsUrl(raw.sourceUrl, 'sourceUrl');
  const explicitAssumptions = sanitizeStringList(raw.explicitAssumptions, 10, 220);
  const limitations = sanitizeStringList(raw.limitations, 10, 220);

  const missingRequirements: string[] = [];
  if (boundary.length < 4) missingRequirements.push('Target customer definition / boundary is missing.');
  if (timePeriod.length < 2) missingRequirements.push('Time period (e.g. FY 2026-27 or Annual) is missing.');
  if (sourceCitation.length < 4) missingRequirements.push('At least one cited source or documented empirical basis is required.');
  if (raw.methodology === 'unspecified') missingRequirements.push('Calculation methodology (top_down, bottom_up, or value_theory) must be specified.');

  const units = raw.totalAddressableUnits ?? null;
  const arpuMinor = raw.averageAnnualRevenuePerUnitMinor ?? null;

  if (units === null || !Number.isFinite(units) || units <= 0) {
    missingRequirements.push('Total addressable customer/unit count must be provided from sourced or documented bottom-up estimates.');
  }
  if (arpuMinor === null || !Number.isSafeInteger(arpuMinor) || arpuMinor <= 0) {
    missingRequirements.push('Average annual revenue per unit (minor units) is missing.');
  }

  if (missingRequirements.length > 0 || units === null || arpuMinor === null) {
    return {
      completenessStatus: 'incomplete_research',
      missingRequirements,
      targetCustomerBoundary: boundary || 'Unspecified',
      geographyCode: geo.countryCode,
      geographyLabel,
      timePeriod: timePeriod || 'Unspecified',
      currencyCode: geo.currencyCode,
      methodology: raw.methodology,
      tamMinor: null,
      samMinor: null,
      somMinor: null,
      calculationTrace: [
        'TAM/SAM/SOM withheld because mandatory boundaries, sources, methodology, or unit drivers are incomplete. VEPARI never invents placeholder market sizes.',
      ],
      sourcedDataPoints: sourceCitation ? [`Source reference: ${sourceCitation}${safeSourceUrl ? ` (${safeSourceUrl})` : ''}`] : [],
      explicitAssumptions,
      limitations: [
        ...limitations,
        'Incomplete research state: supply verifiable source data before relying on market size figures.',
      ],
      evidenceCategory: 'unverified',
    };
  }

  const cleanUnits = Math.floor(units);
  const tamMinor = cleanUnits * arpuMinor;
  if (!Number.isSafeInteger(tamMinor)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'Computed TAM exceeds safe integer arithmetic precision.' },
      400,
    );
  }

  const samPct = raw.serviceableSharePct ?? null;
  const somPct = raw.obtainableSharePct ?? null;

  const trace: string[] = [
    `TAM = ${cleanUnits.toLocaleString('en-US')} units × ${arpuMinor} ${geo.currencyCode} minor-units/yr = ${tamMinor} minor-units`,
  ];

  let samMinor: number | null = null;
  let somMinor: number | null = null;

  if (samPct !== null && Number.isFinite(samPct)) {
    if (samPct <= 0 || samPct > 100) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'serviceableSharePct must be between 0 (exclusive) and 100.' },
        400,
      );
    }
    samMinor = Math.round((tamMinor * samPct) / 100);
    trace.push(`SAM = ${samPct}% of TAM = ${samMinor} minor-units`);
  } else {
    missingRequirements.push('Serviceable Addressable Market (SAM) share % not specified.');
  }

  if (somPct !== null && Number.isFinite(somPct) && samMinor !== null) {
    if (somPct <= 0 || somPct > 100) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'obtainableSharePct must be between 0 (exclusive) and 100.' },
        400,
      );
    }
    somMinor = Math.round((samMinor * somPct) / 100);
    trace.push(`SOM = ${somPct}% of SAM = ${somMinor} minor-units`);
  } else {
    missingRequirements.push('Serviceable Obtainable Market (SOM) share % of SAM not specified.');
  }

  const completenessStatus: TamSamSomResult['completenessStatus'] =
    samMinor !== null && somMinor !== null && explicitAssumptions.length > 0 && limitations.length > 0
      ? 'complete_grounded'
      : 'partial_grounded';

  const derivedCategory: EvidenceCategory =
    raw.sourceCategory === 'official_fact' || raw.sourceCategory === 'secondary_reporting'
      ? 'calculated_estimate'
      : raw.sourceCategory;

  return {
    completenessStatus,
    missingRequirements,
    targetCustomerBoundary: boundary,
    geographyCode: geo.countryCode,
    geographyLabel,
    timePeriod,
    currencyCode: geo.currencyCode,
    methodology: raw.methodology,
    tamMinor,
    samMinor,
    somMinor,
    calculationTrace: trace,
    sourcedDataPoints: [`${sourceCitation}${safeSourceUrl ? ` (${safeSourceUrl})` : ''} [${raw.sourceCategory}]`],
    explicitAssumptions,
    limitations:
      limitations.length > 0
        ? limitations
        : ['No explicit limitations listed yet; review geographic extrapolation and price elasticity risks.'],
    evidenceCategory: derivedCategory,
  };
}

const VALID_ENTRY_TYPES = new Set<CustomerValidationEntryType>([
  'interview',
  'survey',
  'field_observation',
  'pilot_result',
]);

const VALID_CUSTOMER_EVIDENCE = new Set<CustomerEvidenceClassification>([
  'founder_assumption',
  'customer_opinion',
  'observed_behaviour',
  'verified_evidence',
]);

const VALID_SEVERITIES = new Set<SeverityLevel>(['low', 'medium', 'high', 'critical']);
const VALID_FREQUENCIES = new Set(['rare', 'occasional', 'frequent', 'daily_critical']);

export function buildCustomerValidationRecord(params: {
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly entryType: CustomerValidationEntryType;
  readonly evidenceClassification: CustomerEvidenceClassification;
  readonly segmentLabel: string;
  readonly participantCount: number;
  readonly painPoint: string;
  readonly severity: SeverityLevel;
  readonly frequency: 'rare' | 'occasional' | 'frequent' | 'daily_critical';
  readonly currentSpendingNote?: string;
  readonly willingnessToPayEvidence?: string;
  readonly observedBehaviourNote?: string;
}): CustomerValidationRecord {
  if (!VALID_ENTRY_TYPES.has(params.entryType)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'Invalid customer validation entryType.' },
      400,
    );
  }
  if (!VALID_CUSTOMER_EVIDENCE.has(params.evidenceClassification)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'Invalid customer evidenceClassification.' },
      400,
    );
  }
  if (!VALID_SEVERITIES.has(params.severity)) {
    throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid pain point severity.' }, 400);
  }
  if (!VALID_FREQUENCIES.has(params.frequency)) {
    throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid pain point frequency.' }, 400);
  }

  const segmentLabel = sanitizePlainText(params.segmentLabel, 120);
  const painPoint = sanitizePlainText(params.painPoint, 280);
  if (segmentLabel.length < 2 || painPoint.length < 4) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'segmentLabel (>=2 chars) and painPoint (>=4 chars) are required.' },
      400,
    );
  }

  const participantCount = Math.floor(params.participantCount);
  if (!Number.isSafeInteger(participantCount) || participantCount < 1 || participantCount > 1_000_000) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: 'participantCount must be a positive integer.' },
      400,
    );
  }

  const wtpNote = sanitizePlainText(params.willingnessToPayEvidence ?? '', 280);
  const observedNote = sanitizePlainText(params.observedBehaviourNote ?? '', 280);
  const currentSpend = sanitizePlainText(params.currentSpendingNote ?? '', 240);

  // Guard: never treat positive opinion alone as proof of purchase intent
  let effectiveClassification = params.evidenceClassification;
  let proofOfPurchaseWarning =
    'Recorded with explicit distinction between assumption, opinion, observed behaviour, and verified purchase commitment.';

  if (params.evidenceClassification === 'customer_opinion') {
    proofOfPurchaseWarning =
      'Opinion only — polite compliments or stated interest are NOT proof of purchase intent until backed by paid pilots, deposits, or observed switching behaviour.';
  } else if (
    params.evidenceClassification === 'verified_evidence' &&
    !observedNote &&
    !currentSpend
  ) {
    effectiveClassification = 'customer_opinion';
    proofOfPurchaseWarning =
      'Downgraded to customer_opinion because verified_evidence requires concrete observed behaviour or documented buyer spend/payment commitment.';
  }

  return {
    id: `cust_${crypto.randomUUID().slice(0, 12)}`,
    ideaId: params.ideaId,
    ownerUid: params.ownerUid,
    entryType: params.entryType,
    evidenceClassification: effectiveClassification,
    segmentLabel,
    participantCount,
    painPoint,
    severity: params.severity,
    frequency: params.frequency,
    currentSpendingNote: currentSpend || 'Not yet observed / undisclosed',
    willingnessToPayEvidence: wtpNote || 'No willingness-to-pay commitment recorded yet',
    observedBehaviourNote: observedNote || 'No observed behaviour logged',
    proofOfPurchaseWarning,
    recordedAt: new Date().toISOString(),
  };
}

const VALID_COMPETITOR_KINDS = new Set<CompetitorKind>(['direct', 'indirect', 'substitute']);
const VALID_SCOPES = new Set<CompetitorScope>(['local', 'regional', 'national', 'international']);

export function buildCompetitorRecord(params: {
  readonly ideaId: string;
  readonly ownerUid: string;
  readonly name: string;
  readonly competitorKind: CompetitorKind;
  readonly scope: CompetitorScope;
  readonly countryCode?: string;
  readonly locationNote?: string;
  readonly publicWebsiteUrl?: string | null;
  readonly researchDate?: string;
  readonly verifiedFacts?: readonly string[];
  readonly researcherObservations?: readonly string[];
  readonly pricingObservation?: string;
}): CompetitorRecord {
  if (!VALID_COMPETITOR_KINDS.has(params.competitorKind)) {
    throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid competitorKind.' }, 400);
  }
  if (!VALID_SCOPES.has(params.scope)) {
    throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid competitor scope.' }, 400);
  }

  const name = sanitizePlainText(params.name, 140);
  if (name.length < 2) {
    throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Competitor name is required.' }, 400);
  }

  const geo = resolveCountryAndCurrency(params.countryCode ?? 'IN');
  const publicWebsiteUrl = validateOptionalPublicHttpsUrl(params.publicWebsiteUrl, 'publicWebsiteUrl');
  const verifiedFacts = sanitizeStringList(params.verifiedFacts ?? [], 10, 240);
  const researcherObservations = sanitizeStringList(params.researcherObservations ?? [], 10, 240);
  const pricingObservation = sanitizePlainText(params.pricingObservation ?? '', 200);
  const researchDate =
    params.researchDate && /^\d{4}-\d{2}-\d{2}$/.test(params.researchDate)
      ? params.researchDate
      : new Date().toISOString().slice(0, 10);

  const verificationStatus: CompetitorRecord['verificationStatus'] =
    publicWebsiteUrl && verifiedFacts.length > 0
      ? 'verified_public_fact'
      : researcherObservations.length > 0
        ? 'researcher_observation'
        : 'unverified';

  const pricingNote = pricingObservation
    ? 'User/researcher-recorded pricing note only (not independently audited financials).'
    : 'Public pricing unavailable — VEPARI never guesses or invents competitor prices or revenue.';

  return {
    id: `comp_${crypto.randomUUID().slice(0, 12)}`,
    ideaId: params.ideaId,
    ownerUid: params.ownerUid,
    name,
    competitorKind: params.competitorKind,
    scope: params.scope,
    countryCode: geo.countryCode,
    locationNote: sanitizePlainText(params.locationNote ?? geo.countryName, 120),
    publicWebsiteUrl,
    researchDate,
    verificationStatus,
    verifiedFacts,
    researcherObservations,
    pricingObservation: pricingObservation || 'Unavailable / not disclosed',
    pricingNote,
  };
}

export function validateCurrencyAmount(currencyCode: string, decimalAmount: string | number): number {
  if (!isValidCurrencyCode(currencyCode)) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: `Invalid ISO 4217 currency code "${currencyCode}".` },
      400,
    );
  }
  const check = validateCurrencyMinorUnit(currencyCode, decimalAmount);
  if (!check.valid || check.normalizedMinorUnits === null) {
    throw new IdeaLabError(
      { code: 'INVALID_PARAMETER', message: check.message ?? 'Invalid monetary precision.' },
      400,
    );
  }
  return check.normalizedMinorUnits;
}
