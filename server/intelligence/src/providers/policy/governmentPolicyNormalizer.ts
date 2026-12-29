import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import type {
  GovernmentPolicyRecord,
  IntelligenceRecord,
  PolicyLifecycleStatus,
} from '../../contracts/types.js';
import { validatePolicyStatus } from '../../validation/xmlAndDataValidation.js';

export interface OfficialPolicyPortalReference {
  readonly id: string;
  readonly name: string;
  readonly issuingAuthority: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly scopeSummary: string;
  readonly officialPortalUrl: string;
  readonly feedIntegrationStatus: 'ACTIVE_WITH_LIMITATIONS' | 'REQUIRES_CREDENTIALS' | 'BLOCKED_BY_EXTERNAL_DEPENDENCY';
}

export const OFFICIAL_POLICY_PORTAL_DIRECTORY: readonly OfficialPolicyPortalReference[] = Object.freeze([
  {
    id: 'portal-pib-india',
    name: 'Press Information Bureau (PIB) Releases',
    issuingAuthority: 'Press Information Bureau, Government of India',
    countryCode: 'IN',
    jurisdiction: 'India (Union Government)',
    scopeSummary: 'Cabinet approvals, MSME & Commerce announcements, and Union ministry press notes (active RSS feed).',
    officialPortalUrl: 'https://pib.gov.in/',
    feedIntegrationStatus: 'ACTIVE_WITH_LIMITATIONS',
  },
  {
    id: 'portal-udyam-msme',
    name: 'Udyam Registration & Ministry of MSME Portal',
    issuingAuthority: 'Ministry of Micro, Small and Medium Enterprises, Government of India',
    countryCode: 'IN',
    jurisdiction: 'India (Union Government)',
    scopeSummary: 'Official MSME classification, Udyam certificate portal, and central MSME support notices.',
    officialPortalUrl: 'https://udyamregistration.gov.in/',
    feedIntegrationStatus: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  },
  {
    id: 'portal-myscheme-india',
    name: 'myScheme National Government Schemes Discovery',
    issuingAuthority: 'National e-Governance Division (NeGD), MeitY, Government of India',
    countryCode: 'IN',
    jurisdiction: 'India (Central & State Governments)',
    scopeSummary: 'Official repository of Central and State schemes (requires API clearance for structured ingestion).',
    officialPortalUrl: 'https://www.myscheme.gov.in/',
    feedIntegrationStatus: 'REQUIRES_CREDENTIALS',
  },
  {
    id: 'portal-gst-council',
    name: 'GST Portal & GST Council Advisories',
    issuingAuthority: 'Goods and Services Tax Council / GSTN, India',
    countryCode: 'IN',
    jurisdiction: 'India (Indirect Tax)',
    scopeSummary: 'GST rate notifications, return compliance advisories, and e-invoicing thresholds.',
    officialPortalUrl: 'https://www.gst.gov.in/',
    feedIntegrationStatus: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  },
  {
    id: 'portal-startup-india',
    name: 'DPIIT Startup India Portal',
    issuingAuthority: 'Department for Promotion of Industry and Internal Trade (DPIIT), India',
    countryCode: 'IN',
    jurisdiction: 'India (Union Government)',
    scopeSummary: 'DPIIT recognition rules, Seed Fund Scheme portal, and regulatory exemption updates.',
    officialPortalUrl: 'https://www.startupindia.gov.in/',
    feedIntegrationStatus: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  },
  {
    id: 'portal-mca-india',
    name: 'Ministry of Corporate Affairs (MCA V3)',
    issuingAuthority: 'Ministry of Corporate Affairs, Government of India',
    countryCode: 'IN',
    jurisdiction: 'India (Company & LLP Law)',
    scopeSummary: 'Companies Act & LLP notifications, incorporation circulars, and statutory compliance deadlines.',
    officialPortalUrl: 'https://www.mca.gov.in/',
    feedIntegrationStatus: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
  },
]);

/**
 * Derive structured GovernmentPolicyRecord entries strictly from live retrieved official records
 * (never fabricating eligibility criteria, monetary benefits, or "open for applications" status).
 */
export function derivePoliciesFromOfficialRecords(
  records: readonly IntelligenceRecord[],
): readonly GovernmentPolicyRecord[] {
  const officialRecords = records.filter(
    (r) =>
      r.reliabilityTier === 'official_government_or_central_bank' ||
      r.reliabilityTier === 'multilateral_institution',
  );

  const out: GovernmentPolicyRecord[] = [];
  for (const r of officialRecords) {
    if (
      r.category !== 'government_and_policy' &&
      r.category !== 'financial_and_regulatory' &&
      r.subcategory !== 'trade_policy'
    ) {
      continue;
    }

    const lower = `${r.headline} ${r.summary ?? ''}`.toLowerCase();
    let status: PolicyLifecycleStatus = 'announced';
    if (/\b(draft|consultation|comment|proposed)\b/.test(lower)) status = 'proposed';
    else if (/\b(superseded|replaced)\b/.test(lower)) status = 'superseded';
    else if (/\b(withdrawn|revoked)\b/.test(lower)) status = 'withdrawn';
    else if (/\b(notified|rule|regulation|directive|standard)\b/.test(lower)) status = 'notified';

    status = validatePolicyStatus(status);
    const countryCode = r.countryCodes[0] ?? 'WLD';
    const jurisdiction =
      countryCode === 'IN'
        ? 'India (Union Government)'
        : countryCode === 'US'
          ? 'United States'
          : countryCode === 'EU'
            ? 'European Union'
            : 'Multilateral / International';

    const incompleteFields = [
      'eligibilityCriteria',
      'benefitsAndIncentives',
      'applicationProcedure',
      'requiredDocumentation',
      'applicationStartDate',
      'applicationEndDate',
      'officialApplicationPortalUrl',
    ];

    out.push(
      Object.freeze({
        id: `pol-${r.id}`,
        officialTitle: r.headline,
        issuingAuthority: r.institution ?? r.sourceName,
        jurisdiction,
        countryCode,
        targetAudience: null,
        businessCategory: r.sectors.join(', ') || null,
        eligibilityCriteria: null,
        benefitsAndIncentives: null,
        applicationProcedure: null,
        requiredDocumentation: [],
        applicationStartDate: null,
        applicationEndDate: null,
        effectiveDate: r.effectiveDate,
        status,
        verificationStatus: r.verificationStatus,
        officialGuidelinesUrl: r.officialSourceUrl ?? r.sourceUrl,
        officialApplicationPortalUrl: null,
        officialNotificationUrl: r.officialSourceUrl ?? r.sourceUrl,
        lastVerifiedDate: (r.publishedAt ?? r.retrievedAt).slice(0, 10),
        isIncomplete: true,
        incompleteFields,
        summary: r.summary,
        attribution: buildIntelligenceAttribution(r.attribution.providerId, r.sourceUrl),
      }),
    );
  }

  return out;
}
