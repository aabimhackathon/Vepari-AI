import type { NavGroup } from '../types/site.ts';

export const SIDEBAR_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'main',
    label: 'Overview',
    defaultOpen: true,
    items: [
      { label: 'Home', path: '/', shortDescription: 'Brand introduction and ecosystem overview' },
    ],
  },
  {
    id: 'platform',
    label: 'Platform',
    basePath: '/platform',
    defaultOpen: true,
    items: [
      { label: 'Platform Overview', path: '/platform', shortDescription: 'Unified Business Operating System architecture' },
      { label: 'Business Operating System', path: '/platform/business-operating-system' },
      { label: 'AI Co-Founder', path: '/platform/ai-co-founder' },
      { label: 'Business Memory', path: '/platform/business-memory' },
      { label: 'Financial Intelligence', path: '/platform/financial-intelligence' },
      { label: 'Credit Intelligence', path: '/platform/credit-intelligence' },
      { label: 'Business Operations', path: '/platform/business-operations' },
      { label: 'Market Intelligence', path: '/platform/market-intelligence' },
      { label: 'Inventory', path: '/platform/inventory' },
      { label: 'Accounting', path: '/platform/accounting' },
      { label: 'Banking', path: '/platform/banking' },
      { label: 'Tax and Compliance', path: '/platform/tax-and-compliance' },
      { label: 'Documents', path: '/platform/documents' },
      { label: 'Multilingual', path: '/platform/multilingual' },
    ],
  },
  {
    id: 'journey',
    label: 'Business Journey',
    basePath: '/business-journey',
    defaultOpen: true,
    items: [
      { label: 'Journey Overview', path: '/business-journey' },
      { label: 'Explore', path: '/business-journey/explore' },
      { label: 'Establish', path: '/business-journey/establish' },
      { label: 'Operate', path: '/business-journey/operate' },
      { label: 'Grow', path: '/business-journey/grow' },
      { label: 'Transitions', path: '/business-journey/transitions', shortDescription: 'Restructuring, succession, pivots, and orderly exits' },
    ],
  },
  {
    id: 'network',
    label: 'Business Growth Network',
    basePath: '/business-growth-network',
    defaultOpen: true,
    items: [
      { label: 'Network Overview', path: '/business-growth-network' },
      { label: 'Connect', path: '/business-growth-network/connect' },
      { label: 'Guidance', path: '/business-growth-network/guidance' },
      { label: 'Funding', path: '/business-growth-network/funding' },
      { label: 'Business Services', path: '/business-growth-network/business-services' },
    ],
  },
  {
    id: 'solutions',
    label: 'Business Solutions',
    basePath: '/solutions',
    defaultOpen: false,
    items: [
      { label: 'Solutions Overview', path: '/solutions' },
      { label: 'Aspiring Entrepreneurs', path: '/solutions/aspiring-entrepreneurs' },
      { label: 'Informal Businesses', path: '/solutions/informal-businesses' },
      { label: 'Micro Businesses', path: '/solutions/micro-businesses' },
      { label: 'Small Businesses', path: '/solutions/small-businesses' },
      { label: 'Medium Businesses', path: '/solutions/medium-businesses' },
      { label: 'Collectives', path: '/solutions/collectives' },
      { label: 'Multi-Business Organisations', path: '/solutions/multi-business-organisations' },
    ],
  },
  {
    id: 'resources',
    label: 'Resources',
    basePath: '/resources',
    defaultOpen: false,
    items: [
      { label: 'Resources Overview', path: '/resources' },
      { label: 'Business Guides', path: '/resources/business-guides' },
      { label: 'Knowledge Centre', path: '/resources/knowledge-centre' },
      { label: 'Entrepreneurship', path: '/resources/entrepreneurship', shortDescription: 'Idea validation, legal structure, and MSME portals' },
      { label: 'Finance & Accounting', path: '/resources/finance-and-accounting', shortDescription: 'Double-entry discipline and tax portals' },
      { label: 'Banking & Credit', path: '/resources/banking-and-credit', shortDescription: 'Capital readiness and official finance portals' },
      { label: 'Government Schemes', path: '/resources/government-schemes', shortDescription: 'Verified official government portal directory' },
      { label: 'Compliance', path: '/resources/compliance', shortDescription: 'Official GST, Income Tax, MCA, EPFO, and ESIC portals' },
      { label: 'Templates', path: '/resources/templates', shortDescription: 'Forthcoming checklists and worksheets catalogue' },
      { label: 'Frequently Asked Questions', path: '/resources/frequently-asked-questions' },
      { label: 'Glossary', path: '/resources/glossary' },
    ],
  },
  {
    id: 'updates',
    label: 'News & Updates',
    basePath: '/updates',
    defaultOpen: false,
    items: [
      { label: 'All Updates', path: '/updates', shortDescription: 'Verified foundation milestones and log' },
      { label: 'Announcements', path: '/updates/announcements' },
      { label: 'Product Updates', path: '/updates/product-updates' },
      { label: 'Events', path: '/updates/events' },
      { label: 'Media', path: '/updates/media' },
    ],
  },
  {
    id: 'about',
    label: 'About',
    basePath: '/about',
    defaultOpen: false,
    items: [
      { label: 'About VEPARI AI', path: '/about' },
      { label: 'Vision and Mission', path: '/about/vision-and-mission' },
      { label: 'Our Approach', path: '/about/our-approach' },
      { label: 'Our Story', path: '/about/our-story' },
      { label: 'Our Philosophy', path: '/about/our-philosophy' },
      { label: 'Impact', path: '/about/impact' },
      { label: 'Team', path: '/about/team' },
    ],
  },
  {
    id: 'contact',
    label: 'Contact',
    basePath: '/contact',
    defaultOpen: false,
    items: [
      { label: 'Contact Overview', path: '/contact' },
      { label: 'General Enquiries', path: '/contact/general' },
      { label: 'Partnerships', path: '/contact/partnerships' },
      { label: 'Media Enquiries', path: '/contact/media' },
      { label: 'Support & Feedback', path: '/contact/support' },
    ],
  },
  {
    id: 'legal',
    label: 'Legal & Trust',
    defaultOpen: false,
    items: [
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Terms and Conditions', path: '/terms-and-conditions' },
      { label: 'Cookie Policy', path: '/cookie-policy' },
      { label: 'Refund Policy', path: '/refund-policy' },
      { label: 'Data Protection', path: '/data-protection', shortDescription: 'DPDP Act 2023 awareness draft' },
      { label: 'Security', path: '/security' },
      { label: 'Accessibility', path: '/accessibility' },
    ],
  },
] as const;

export interface SearchIndexEntry {
  readonly title: string;
  readonly path: string;
  readonly group: string;
  readonly summary: string;
}

export const FLAT_NAV_INDEX: readonly SearchIndexEntry[] = SIDEBAR_NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    title: item.label,
    path: item.path,
    group: group.label,
    summary: item.shortDescription ?? `Public information page in ${group.label}.`,
  })),
);

export const VERIFIED_CONTACT_EMAIL = 'aabim.hackathon@gmail.com';
export const BRAND_ICON_SRC = '/assets/aistudio/App_Icon_67ec17c2.png';
export const BRAND_SHEET_SRC = '/assets/aistudio/Brand_15eb83ea.png';
