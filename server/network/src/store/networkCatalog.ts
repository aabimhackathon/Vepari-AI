import type { NetworkingEventRecord, OrganisationProfile } from '../contracts/types.js';

export const NETWORK_CATALOG_VERIFIED_DATE = '2026-12-28';

/**
 * Curated directory of well-known public business, trade, and accelerator institutions.
 * No invented emails, phone numbers, or unverified partnership claims are included.
 */
export const CURATED_ORGANISATIONS: readonly OrganisationProfile[] = [
  {
    organisationId: 'org-icc',
    organisationName: 'International Chamber of Commerce (ICC)',
    organisationType: 'CHAMBER_OF_COMMERCE',
    description:
      'World business organisation supporting international trade, dispute resolution, commercial arbitration, and global business rules.',
    countryCode: 'FR',
    jurisdiction: 'Global',
    industryFocus: ['International Trade', 'Commerce', 'Supply Chain', 'Dispute Resolution'],
    officialWebsite: 'https://iccwbo.org/',
    sourceUrl: 'https://iccwbo.org/about-us/',
    sourceType: 'OFFICIAL_PORTAL',
    verificationStatus: 'VERIFIED',
    lastVerifiedDate: NETWORK_CATALOG_VERIFIED_DATE,
    publicContactInfo: null,
    updatedAt: `${NETWORK_CATALOG_VERIFIED_DATE}T00:00:00.000Z`,
  },
  {
    organisationId: 'org-ficci',
    organisationName: 'Federation of Indian Chambers of Commerce & Industry (FICCI)',
    organisationType: 'TRADE_ASSOCIATION',
    description:
      'Non-governmental trade association and advocacy organisation representing Indian industry and MSMEs across sectors.',
    countryCode: 'IN',
    jurisdiction: 'National',
    industryFocus: ['Manufacturing', 'MSME', 'Technology', 'Services'],
    officialWebsite: 'https://ficci.in/',
    sourceUrl: 'https://ficci.in/',
    sourceType: 'OFFICIAL_PORTAL',
    verificationStatus: 'VERIFIED',
    lastVerifiedDate: NETWORK_CATALOG_VERIFIED_DATE,
    publicContactInfo: null,
    updatedAt: `${NETWORK_CATALOG_VERIFIED_DATE}T00:00:00.000Z`,
  },
  {
    organisationId: 'org-yc',
    organisationName: 'Y Combinator',
    organisationType: 'ACCELERATOR',
    description:
      'Global startup accelerator programme supporting early-stage founders through seed investment, cohort education, and founder community.',
    countryCode: 'US',
    jurisdiction: 'California',
    industryFocus: ['Technology', 'SaaS', 'Software', 'Deep Tech'],
    officialWebsite: 'https://www.ycombinator.com/',
    sourceUrl: 'https://www.ycombinator.com/about',
    sourceType: 'OFFICIAL_PORTAL',
    verificationStatus: 'VERIFIED',
    lastVerifiedDate: NETWORK_CATALOG_VERIFIED_DATE,
    publicContactInfo: null,
    updatedAt: `${NETWORK_CATALOG_VERIFIED_DATE}T00:00:00.000Z`,
  },
];

/**
 * Unverified placeholder and expired events have been removed.
 * Verified upcoming events should be added only when backed by authoritative official URLs.
 */
export const CURATED_EVENTS: readonly NetworkingEventRecord[] = [];

export function getTodayUtcDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isUpcomingEvent(event: NetworkingEventRecord, asOfDate: string = getTodayUtcDate()): boolean {
  return event.eventDate >= asOfDate;
}

export function filterEventsByScope(
  events: readonly NetworkingEventRecord[],
  scope: 'upcoming' | 'historical' | 'all',
  asOfDate: string = getTodayUtcDate(),
): readonly NetworkingEventRecord[] {
  if (scope === 'all') return events;
  if (scope === 'historical') return events.filter((e) => e.eventDate < asOfDate);
  return events.filter((e) => isUpcomingEvent(e, asOfDate));
}
