import type { StructuredPageContent } from '../../types/site.ts';

export const NETWORK_PAGES: Record<string, StructuredPageContent> = {
  '/business-growth-network': {
    path: '/business-growth-network',
    section: 'Business Growth Network',
    title: 'VEPARI AI Business Growth Network',
    seoTitle: 'Business Growth Network — Ecosystem Pillars | VEPARI AI',
    seoDescription:
      'Discover the VEPARI AI Business Growth Network: four interconnected sections spanning Connect, Guidance, Funding, and Business Services.',
    kicker: 'Connected Ecosystem',
    status: 'Platform vision',
    statusNote:
      'Ecosystem modules are planned and subject to verification of external partners, regulatory rules, and service providers. Outcomes are never guaranteed.',
    intro:
      'Strong internal software alone does not solve every entrepreneurial bottleneck. A business also needs trusted partners, sound guidance, well-prepared funding pathways, and reliable compliance support. The VEPARI AI Business Growth Network unites these four pillars around the Business Operating System.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Business Growth Network' }],
    highlights: [
      {
        index: '01',
        title: 'Connect',
        path: '/business-growth-network/connect',
        status: 'Platform vision',
        summary: 'Suppliers, buyers, partners, business networks, collaboration, and opportunities.',
      },
      {
        index: '02',
        title: 'Guidance',
        path: '/business-growth-network/guidance',
        status: 'Platform vision',
        summary: 'Mentorship, professional expertise, advisory, business development, and structured action plans.',
      },
      {
        index: '03',
        title: 'Funding',
        path: '/business-growth-network/funding',
        status: 'Subject to verification',
        summary: 'Capital readiness, funding discovery, government schemes, loans, and investor preparation.',
      },
      {
        index: '04',
        title: 'Business Services',
        path: '/business-growth-network/business-services',
        status: 'Subject to verification',
        summary: 'Formation, registration guidance, licences, documentation, compliance, and professional discovery.',
      },
    ],
    sections: [
      {
        heading: 'Why Four Pillars Work Together',
        body: [
          'Connect, Guidance, Funding, and Business Services are not four unrelated directories. A supplier opportunity discovered through Connect may require working-capital planning inside Funding, contract review via Business Services, and pricing feedback from a mentor in Guidance.',
          'Because these interactions stay connected to the company’s own structured records, entrepreneurs avoid repeatedly re-explaining their business from scratch—and share only what is necessary for each interaction.',
        ],
      },
      {
        heading: 'Strict Integrity & Non-Guarantee Principle',
        body: [
          'VEPARI AI does not guarantee commercial sales, mentorship outcomes, loan or grant approvals, scheme eligibility, regulatory clearances, or legal outcomes. Every external institution, lender, mentor, and professional operates independently under its own terms and verification standards.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Platform Overview', path: '/platform', summary: 'How internal business records support external readiness.' },
      { label: 'Business Journey', path: '/business-journey', summary: 'Matching ecosystem support to your current stage.' },
    ],
    nextStep: {
      heading: 'Explore each ecosystem section',
      description: 'Begin with Connect to see how commercial relationships and collaboration fit into the network.',
      primaryLabel: 'Explore Connect',
      primaryPath: '/business-growth-network/connect',
      secondaryLabel: 'Contact Us',
      secondaryPath: '/contact',
    },
  },

  '/business-growth-network/connect': {
    path: '/business-growth-network/connect',
    section: 'Business Growth Network',
    title: 'Connect',
    seoTitle: 'Connect — Suppliers, Buyers & Partners | VEPARI AI',
    seoDescription:
      'Explore Connect inside the VEPARI AI Business Growth Network: suppliers, buyers, partners, collaboration, and opportunity discovery.',
    kicker: 'Growth Network · 01',
    status: 'Platform vision',
    statusNote: 'Planned ecosystem capability. Counterparty verification tiers will be explicitly labelled; VEPARI AI does not guarantee commercial transactions.',
    intro:
      'Access to reliable suppliers, fair-paying buyers, and complementary partners shapes whether a small enterprise can grow steadily. Connect is designed to organise commercial discovery around transparent verification status and practical business fit.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Growth Network', path: '/business-growth-network' },
      { label: 'Connect' },
    ],
    sections: [
      {
        heading: 'Areas Covered by Connect',
        body: ['Connect addresses six everyday relationship needs:'],
        bullets: [
          'Suppliers: Discovering raw-material, component, and service vendors by capability and region.',
          'Buyers: Reaching institutional, wholesale, retail, and B2B procurement opportunities.',
          'Partners: Identifying distribution, logistics, packaging, or co-production collaborators.',
          'Business networks: Participating in sector-relevant communities and regional enterprise circles.',
          'Collaboration: Coordinating bulk procurement or joint fulfillment for micro businesses and collectives.',
          'Opportunities: Reviewing structured trade leads and partnership requests without spam.',
        ],
      },
      {
        heading: 'Honest Verification Labels',
        body: [
          'Future directory listings are designed to distinguish clearly between self-declared profiles, document-reviewed entries, and API-verified business credentials—never blurring unverified listings with verified ones.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Collectives', path: '/solutions/collectives', summary: 'How cooperatives and producer groups benefit from collective reach.' },
      { label: 'Guidance', path: '/business-growth-network/guidance', summary: 'Evaluating partnerships with experienced advisors.' },
    ],
    nextStep: {
      heading: 'Pair networks with judgement',
      description: 'See how Guidance brings structured mentorship and practical advisory into the ecosystem.',
      primaryLabel: 'Next: Guidance',
      primaryPath: '/business-growth-network/guidance',
      secondaryLabel: 'Network Overview',
      secondaryPath: '/business-growth-network',
    },
  },

  '/business-growth-network/guidance': {
    path: '/business-growth-network/guidance',
    section: 'Business Growth Network',
    title: 'Guidance',
    seoTitle: 'Guidance — Mentorship & Advisory | VEPARI AI',
    seoDescription:
      'Discover Guidance inside the VEPARI AI Business Growth Network: mentorship, professional expertise, advisory, and structured action plans.',
    kicker: 'Growth Network · 02',
    status: 'Platform vision',
    statusNote: 'Planned capability. Advisory interactions operate under scoped non-financial read permissions where appropriate.',
    intro:
      'Founders often carry difficult operational, pricing, and expansion questions alone. Guidance connects entrepreneurs with mentorship, sector expertise, and structured action planning—anchored in real business context rather than vague motivational talk.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Growth Network', path: '/business-growth-network' },
      { label: 'Guidance' },
    ],
    sections: [
      {
        heading: 'Areas Covered by Guidance',
        body: ['Guidance is structured around five practical dimensions:'],
        bullets: [
          'Mentorship: Learning from practitioners familiar with real operating constraints.',
          'Professional expertise: Accessing domain insight across operations, manufacturing, retail, and digital sales.',
          'Advisory: Structured review of strategic options, pricing models, and expansion readiness.',
          'Business development: Identifying repeatable customer acquisition and retention workflows.',
          'Structured action plans: Turning advice into clear milestones linked back to Business Memory.',
        ],
      },
      {
        heading: 'Privacy-First Mentorship Context',
        body: [
          'Entrepreneurs remain in control of what they share. Future mentorship workspaces separate strategic context from sensitive statutory or ledger records so guidance happens safely.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Memory', path: '/platform/business-memory', summary: 'Preserving action plans and advisory context.' },
      { label: 'Funding', path: '/business-growth-network/funding', summary: 'Translating readiness plans into capital preparation.' },
    ],
    nextStep: {
      heading: 'Prepare for capital conversations',
      description: 'Learn how Funding focuses on readiness, verified schemes, and accurate documentation.',
      primaryLabel: 'Next: Funding',
      primaryPath: '/business-growth-network/funding',
      secondaryLabel: 'Network Overview',
      secondaryPath: '/business-growth-network',
    },
  },

  '/business-growth-network/funding': {
    path: '/business-growth-network/funding',
    section: 'Business Growth Network',
    title: 'Funding',
    seoTitle: 'Funding — Capital Readiness, Schemes & Loans | VEPARI AI',
    seoDescription:
      'Learn about Funding inside the VEPARI AI Business Growth Network: capital readiness, government schemes, loans, and investor preparation without guaranteed outcomes.',
    kicker: 'Growth Network · 03',
    status: 'Subject to verification',
    statusNote:
      'Informational and readiness-focused scope. VEPARI AI is not a lender or broker and never guarantees funding, loan approval, or scheme eligibility.',
    intro:
      'Strong businesses frequently struggle to raise capital simply because records are incomplete, documentation is fragmented, or scheme criteria are unclear. Funding brings discipline to capital readiness, government-scheme discovery, loan preparation, and investor documentation.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Growth Network', path: '/business-growth-network' },
      { label: 'Funding' },
    ],
    sections: [
      {
        heading: 'Areas Covered by Funding',
        body: ['Readiness workflows cover six clear stages:'],
        bullets: [
          'Capital readiness: Reviewing cash-flow clarity, margin consistency, and record completeness.',
          'Funding opportunities: Discovering verified financing channels relevant to entity type and stage.',
          'Government schemes: Source-linked orientation to Indian MSME schemes subject to current official rules.',
          'Loans: Understanding common working-capital and term-loan documentation requirements.',
          'Investor preparation: Assembling coherent summaries and historical performance context.',
          'Financial documentation: Organising audited statements, returns, and supporting paperwork cleanly.',
        ],
      },
      {
        heading: 'Important Disclosures',
        body: [
          'Eligibility thresholds, subsidies, interest terms, and application portals change periodically through official notifications. Every decision to lend, grant, or invest rests solely with the respective bank, financial institution, government agency, or investor.',
        ],
      },
    ],
    caveats: [
      'VEPARI AI never guarantees funding approval, disbursement timelines, or government scheme eligibility.',
      'This public website does not accept loan applications or collect financial identity documents.',
    ],
    relatedLinks: [
      { label: 'Credit Intelligence', path: '/platform/credit-intelligence', summary: 'Managing receivables and repayment readiness internally.' },
      { label: 'Financial Intelligence', path: '/platform/financial-intelligence', summary: 'Understanding real cash flow and margins.' },
    ],
    nextStep: {
      heading: 'Build compliant paperwork',
      description: 'Explore Business Services for registration guidance, licences, and professional service discovery.',
      primaryLabel: 'Next: Business Services',
      primaryPath: '/business-growth-network/business-services',
      secondaryLabel: 'Network Overview',
      secondaryPath: '/business-growth-network',
    },
  },

  '/business-growth-network/business-services': {
    path: '/business-growth-network/business-services',
    section: 'Business Growth Network',
    title: 'Business Services',
    seoTitle: 'Business Services — Registration & Compliance Guidance | VEPARI AI',
    seoDescription:
      'Explore Business Services inside the VEPARI AI Business Growth Network: business formation, registration guidance, licences, documentation, and compliance.',
    kicker: 'Growth Network · 04',
    status: 'Subject to verification',
    statusNote:
      'Planned guidance and service-discovery framework. VEPARI AI does not guarantee registration approvals or replace licensed legal, tax, or secretarial professionals.',
    intro:
      'Starting and maintaining a compliant business involves formation steps, sector licences, statutory registrations, and ongoing filings. Business Services organises clear preparation checklists and connects businesses thoughtfully with qualified professional support.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Growth Network', path: '/business-growth-network' },
      { label: 'Business Services' },
    ],
    sections: [
      {
        heading: 'Areas Covered by Business Services',
        body: ['Planned support spans six operational areas:'],
        bullets: [
          'Business formation: Orientation to entity choices, founding documents, and structural trade-offs.',
          'Registration guidance: Source-linked preparation checklists for PAN, GST, Udyam, and relevant filings.',
          'Licences: Awareness of sector- and location-specific municipal, food, trade, or labour requirements.',
          'Documentation: Structuring agreements, resolutions, certificates, and renewal records.',
          'Compliance guidance: Calendar reminders aligned with verified statutory deadlines.',
          'Professional service discovery: Connecting with qualified CAs, CSs, and legal practitioners.',
        ],
      },
      {
        heading: 'Clear Professional Boundaries',
        body: [
          'Checklist guidance helps founders prepare accurately and avoid preventable delays. Statutory certifications, legal opinions, audits, and official registrations must always be completed by authorised professionals and government authorities.',
        ],
      },
    ],
    caveats: [
      'Registration approvals, timelines, and compliance determinations are never guaranteed.',
      'Requirements vary by state, turnover, industry, and entity structure—verify current rules before acting.',
    ],
    relatedLinks: [
      { label: 'Tax and Compliance', path: '/platform/tax-and-compliance', summary: 'Source-linked statutory readiness inside the platform.' },
      { label: 'Establish Stage', path: '/business-journey/establish', summary: 'Preparing a sound legal base before operating.' },
    ],
    nextStep: {
      heading: 'Find the path for your business type',
      description: 'Review tailored guidance across seven business categories in Business Solutions.',
      primaryLabel: 'Explore Business Solutions',
      primaryPath: '/solutions',
      secondaryLabel: 'Back to Growth Network',
      secondaryPath: '/business-growth-network',
    },
  },
};
