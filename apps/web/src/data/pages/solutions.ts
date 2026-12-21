import type { StructuredPageContent } from '../../types/site.ts';

export const SOLUTIONS_PAGES: Record<string, StructuredPageContent> = {
  '/solutions': {
    path: '/solutions',
    section: 'Business Solutions',
    title: 'Solutions Across Seven Business Realities',
    seoTitle: 'Business Solutions — Seven Enterprise Stages | VEPARI AI',
    seoDescription:
      'See how VEPARI AI adapts to aspiring entrepreneurs, informal businesses, micro, small, and medium enterprises, collectives, and multi-business organisations.',
    kicker: 'Who VEPARI AI Serves',
    status: 'Public information',
    statusNote:
      'Overview of intended audiences and problems addressed across planned VEPARI AI modules and Business Growth Network capabilities.',
    intro:
      'A solo artisan working from home, a cooperative collecting regional produce, and a multi-entity promoter overseeing three registered firms face very different pressures. VEPARI AI is designed around those practical differences rather than forcing one generic workflow on everyone.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Solutions' }],
    highlights: [
      {
        index: '01',
        title: 'Aspiring Entrepreneurs',
        path: '/solutions/aspiring-entrepreneurs',
        status: 'Planned capability',
        summary: 'Clarity on idea viability, costs, risks, and formation choices before spending capital.',
      },
      {
        index: '02',
        title: 'Informal Businesses',
        path: '/solutions/informal-businesses',
        status: 'Planned capability',
        summary: 'Simple, regional-language visibility into cash, dues, and optional paths toward formalisation.',
      },
      {
        index: '03',
        title: 'Micro Businesses',
        path: '/solutions/micro-businesses',
        status: 'Foundation in place',
        summary: 'Everyday control of sales, expenses, credit, stock, and compliance reminders for lean teams.',
      },
      {
        index: '04',
        title: 'Small Businesses',
        path: '/solutions/small-businesses',
        status: 'Foundation in place',
        summary: 'Structured accounting, GST readiness, receivables discipline, and delegation beyond the owner.',
      },
      {
        index: '05',
        title: 'Medium Businesses',
        path: '/solutions/medium-businesses',
        status: 'Planned capability',
        summary: 'Multi-branch oversight, working-capital intelligence, audit readiness, and growth connections.',
      },
      {
        index: '06',
        title: 'Collectives',
        path: '/solutions/collectives',
        status: 'Platform vision',
        summary: 'Transparent records for producer companies, cooperatives, and shared-member enterprises.',
      },
      {
        index: '07',
        title: 'Multi-Business Organisations',
        path: '/solutions/multi-business-organisations',
        status: 'Foundation in place',
        summary: 'Strict entity separation with structured group oversight across distinct companies and GSTINs.',
      },
    ],
    sections: [
      {
        heading: 'Designed to Grow Without Forced Migrations',
        body: [
          'As a business formalises, adds branches, opens new GST registrations, or incorporates additional entities, its operational foundation expands alongside it—preserving context and avoiding chaotic data migrations.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Journey', path: '/business-journey', summary: 'Follow Explore, Establish, Operate, and Grow.' },
      { label: 'Platform Overview', path: '/platform', summary: 'Review all 13 Business Operating System capabilities.' },
    ],
    nextStep: {
      heading: 'Start with your category',
      description: 'Read how VEPARI AI addresses the priorities of aspiring entrepreneurs and early-stage ventures.',
      primaryLabel: 'Aspiring Entrepreneurs',
      primaryPath: '/solutions/aspiring-entrepreneurs',
      secondaryLabel: 'Explore Platform',
      secondaryPath: '/platform',
    },
  },

  '/solutions/aspiring-entrepreneurs': {
    path: '/solutions/aspiring-entrepreneurs',
    section: 'Business Solutions',
    title: 'Aspiring Entrepreneurs',
    seoTitle: 'Solutions for Aspiring Entrepreneurs — VEPARI AI',
    seoDescription:
      'Explore how VEPARI AI helps first-time founders structure ideas, estimate costs, learn compliance basics, and seek mentorship before launching.',
    kicker: 'Solution · 01',
    status: 'Planned capability',
    statusNote: 'Planned pre-launch experience linking Explore workflows, Business Memory, and Guidance.',
    intro:
      'Turning an idea into a sustainable venture requires answering practical questions early: Who needs this? What will it truly cost to start and operate? What licences apply? How do you avoid running out of cash in month three?',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Aspiring Entrepreneurs' },
    ],
    sections: [
      {
        heading: 'Common Early Challenges',
        body: [
          'Overestimating initial revenue, underestimating working capital, rushing into the wrong legal structure, and relying on conflicting informal advice.',
        ],
      },
      {
        heading: 'Relevant VEPARI AI Value',
        body: ['Planned support focuses on preparation before commitment:'],
        bullets: [
          'Capturing and comparing multiple ideas inside the Explore stage.',
          'Documenting cost assumptions and pricing logic inside Business Memory.',
          'Understanding Indian entity structures before paying registration fees.',
          'Seeking grounded perspective through the Guidance section of the Business Growth Network.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Explore Stage', path: '/business-journey/explore', summary: 'Structured validation prior to incorporation.' },
      { label: 'Guidance', path: '/business-growth-network/guidance', summary: 'Mentorship and practical advisory.' },
    ],
    nextStep: {
      heading: 'See how informal ventures transition cleanly',
      description: 'Explore solutions designed for existing unregistered traders and service providers.',
      primaryLabel: 'Next: Informal Businesses',
      primaryPath: '/solutions/informal-businesses',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/informal-businesses': {
    path: '/solutions/informal-businesses',
    section: 'Business Solutions',
    title: 'Informal Businesses',
    seoTitle: 'Solutions for Informal Businesses — VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI supports informal traders, home-based ventures, and artisans with accessible records and clear pathways toward formalisation.',
    kicker: 'Solution · 02',
    status: 'Planned capability',
    statusNote: 'Multilingual registry is established; accessible mobile capture and formalisation checklists are planned.',
    intro:
      'Millions of Indian livelihoods operate outside formal software systems—relying on memory, paper notebooks, and phone messages. VEPARI AI respects those real-world habits while offering clarity on cash, customer dues, and optional steps toward formal recognition.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Informal Businesses' },
    ],
    sections: [
      {
        heading: 'Challenges Addressed',
        body: [
          'Mixing personal and business cash, losing track of credit extended to regular customers, missing government-scheme eligibility information, and feeling intimidated by English-only accounting jargon.',
        ],
      },
      {
        heading: 'How VEPARI AI Helps Over Time',
        body: ['Planned support respects low connectivity and regional language comfort:'],
        bullets: [
          'Simple language foundations supporting Tamil, Hindi, and additional Indian scripts.',
          'Clear distinction between business money and personal spending.',
          'Step-by-step orientation to Udyam, banking readiness, and basic registrations when the owner chooses to formalise.',
          'No forced jump into complex corporate compliance before it applies.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Multilingual Support', path: '/platform/multilingual', summary: '23-language progressive verification architecture.' },
      { label: 'Business Services', path: '/business-growth-network/business-services', summary: 'Registration guidance when ready to formalise.' },
    ],
    nextStep: {
      heading: 'Support lean owner-operated firms',
      description: 'Read how micro businesses benefit from connected everyday visibility.',
      primaryLabel: 'Next: Micro Businesses',
      primaryPath: '/solutions/micro-businesses',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/micro-businesses': {
    path: '/solutions/micro-businesses',
    section: 'Business Solutions',
    title: 'Micro Businesses',
    seoTitle: 'Solutions for Micro Businesses — VEPARI AI',
    seoDescription:
      'Discover how VEPARI AI brings cash clarity, credit tracking, stock awareness, and statutory preparation together for micro enterprises.',
    kicker: 'Solution · 03',
    status: 'Foundation in place',
    statusNote: 'Core ledger and entity foundations are established; day-to-day operational screens follow in planned phases.',
    intro:
      'Owner-operated shops, workshops, clinics, and service providers rarely have a dedicated finance department. Every hour spent reconciling paper bills or chasing late payments comes straight out of serving customers.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Micro Businesses' },
    ],
    sections: [
      {
        heading: 'Priorities for Micro Enterprises',
        body: ['Connected records reduce administrative burden without introducing enterprise bloat:'],
        bullets: [
          'Knowing true cash on hand versus credit sales still waiting to be collected.',
          'Tracking fast-moving and slow-moving stock accurately.',
          'Keeping vendor bills, tax certificates, and renewal dates in one organised place.',
          'Arriving prepared for accountant reviews and working-capital discussions.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Inventory', path: '/platform/inventory', summary: 'Stock alignment tied directly to vouchers.' },
      { label: 'Credit Intelligence', path: '/platform/credit-intelligence', summary: 'Tracking dues before cash tightens.' },
    ],
    nextStep: {
      heading: 'Scale into structured team workflows',
      description: 'See how small businesses coordinate accounting, compliance, and delegated operations.',
      primaryLabel: 'Next: Small Businesses',
      primaryPath: '/solutions/small-businesses',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/small-businesses': {
    path: '/solutions/small-businesses',
    section: 'Business Solutions',
    title: 'Small Businesses',
    seoTitle: 'Solutions for Small Businesses — VEPARI AI',
    seoDescription:
      'Explore how VEPARI AI helps growing small businesses connect double-entry accounting, operations, receivables, and tax readiness.',
    kicker: 'Solution · 04',
    status: 'Foundation in place',
    statusNote: 'Double-entry schema and multi-role architectural boundaries established; application features planned.',
    intro:
      'Once a business hires staff, manages dozens of suppliers, and files regular GST returns, informal tracking breaks down. Small businesses need disciplined accounting, clean separation of duties, and clearer working-capital oversight.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Small Businesses' },
    ],
    sections: [
      {
        heading: 'Turning Growth Into Repeatability',
        body: [
          'Connecting Business Operations, Accounting, Credit Intelligence, and Documents helps owners step back from chasing every invoice while maintaining confidence that books stay accurate and audit-ready.',
        ],
      },
      {
        heading: 'Ecosystem Support for the Next Step',
        body: [
          'As volumes rise, the Business Growth Network supports supplier discovery (Connect), operational advisory (Guidance), structured borrowing readiness (Funding), and ongoing statutory support (Business Services).',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accounting', path: '/platform/accounting', summary: 'Immutable double-entry ledger foundation.' },
      { label: 'Tax and Compliance', path: '/platform/tax-and-compliance', summary: 'Source-linked statutory calendars.' },
    ],
    nextStep: {
      heading: 'Explore medium-enterprise oversight',
      description: 'Learn how VEPARI AI addresses multi-branch operations and tighter controls.',
      primaryLabel: 'Next: Medium Businesses',
      primaryPath: '/solutions/medium-businesses',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/medium-businesses': {
    path: '/solutions/medium-businesses',
    section: 'Business Solutions',
    title: 'Medium Businesses',
    seoTitle: 'Solutions for Medium Businesses — VEPARI AI',
    seoDescription:
      'Understand how VEPARI AI supports medium businesses with branch-level structure, audit-ready accounting foundations, and connected growth intelligence.',
    kicker: 'Solution · 05',
    status: 'Planned capability',
    statusNote: 'Branch and multi-GSTIN relational foundations exist; advanced departmental workflows are planned.',
    intro:
      'Medium-sized manufacturers, distributors, and service companies juggle multiple locations, larger credit exposure, formal audits, and layered statutory obligations. Clear internal controls matter as much as top-line growth.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Medium Businesses' },
    ],
    sections: [
      {
        heading: 'Controls Designed From the Database Up',
        body: [
          'The relational schema supports company-scoped branches, multiple GST registrations, fiscal period locking states (open, soft-locked, hard-locked), and append-only audit trails—providing the foundation larger teams require.',
        ],
      },
      {
        heading: 'Connecting Data Across Teams',
        body: [
          'Future operating workflows aim to reduce reconciliation friction between procurement, warehouse stock, sales teams, finance staff, and external auditors without requiring fragmented custom spreadsheets.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Operating System', path: '/platform/business-operating-system', summary: 'Company, branch, and fiscal period structure.' },
      { label: 'Financial Intelligence', path: '/platform/financial-intelligence', summary: 'Margin, cash, and working-capital clarity.' },
    ],
    nextStep: {
      heading: 'Explore collective enterprises',
      description: 'See how cooperatives and producer companies require transparent member-facing structure.',
      primaryLabel: 'Next: Collectives',
      primaryPath: '/solutions/collectives',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/collectives': {
    path: '/solutions/collectives',
    section: 'Business Solutions',
    title: 'Collectives',
    seoTitle: 'Solutions for Collectives, Cooperatives & Producer Companies | VEPARI AI',
    seoDescription:
      'Explore how VEPARI AI addresses producer companies, state and multi-state cooperatives, and collective enterprises requiring transparent shared records.',
    kicker: 'Solution · 06',
    status: 'Platform vision',
    statusNote: 'Cooperative and producer-company entity enums are modelled; dedicated collective governance workflows are planned.',
    intro:
      'Producer companies, state cooperatives, multi-state cooperatives, and self-help enterprise groups combine individual contributors into shared economic strength—which makes transparent records, fair distribution, and clear compliance essential for member trust.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Collectives' },
    ],
    sections: [
      {
        heading: 'Distinctive Collective Needs',
        body: ['Collectives face challenges rarely served well by standard solo-owner tools:'],
        bullets: [
          'Aggregating stock, produce, or output cleanly across participating members.',
          'Maintaining transparent, immutable books supporting member confidence and audits.',
          'Tracking group-specific statutory obligations and governance documentation.',
          'Accessing institutional buyers and sector schemes through Connect and Funding.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Connect', path: '/business-growth-network/connect', summary: 'Reaching larger buyers and bulk suppliers.' },
      { label: 'Inventory', path: '/platform/inventory', summary: 'Structured stock and batch movement tracking.' },
    ],
    nextStep: {
      heading: 'Manage multiple entities cleanly',
      description: 'Learn how multi-business organisations preserve strict separation across companies.',
      primaryLabel: 'Next: Multi-Business Organisations',
      primaryPath: '/solutions/multi-business-organisations',
      secondaryLabel: 'All Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/solutions/multi-business-organisations': {
    path: '/solutions/multi-business-organisations',
    section: 'Business Solutions',
    title: 'Multi-Business Organisations',
    seoTitle: 'Solutions for Multi-Business Organisations — VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI isolates books, GSTINs, branches, and audit trails across multiple companies while enabling structured group oversight.',
    kicker: 'Solution · 07',
    status: 'Foundation in place',
    statusNote: 'Composite tenant foreign keys prevent cross-entity leakage in the core database design; portfolio views are planned.',
    intro:
      'Serial founders and family business groups routinely run several ventures—often across distinct legal structures, states, and fiscal rhythms. Combining records carelessly creates compliance risk, while juggling unrelated accounts destroys visibility.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Solutions', path: '/solutions' },
      { label: 'Multi-Business Organisations' },
    ],
    sections: [
      {
        heading: 'Strict Isolation by Architecture',
        body: [
          'Every registration, branch, voucher, ledger line, and audit log in the VEPARI AI foundation carries explicit company-level scoping enforced by composite foreign keys—preventing accidental cross-company linking.',
        ],
      },
      {
        heading: 'Structured Oversight Without Mixing Books',
        body: [
          'Planned group views aim to let authorised owners review obligations, cash positions, and ecosystem opportunities across each entity separately while maintaining clean statutory boundaries for auditors.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Operating System', path: '/platform/business-operating-system', summary: 'How strict entity boundaries are enforced.' },
      { label: 'Security', path: '/security', summary: 'Data isolation and security architecture principles.' },
    ],
    nextStep: {
      heading: 'Explore educational resources',
      description: 'Read practical business guides, FAQs, and glossary entries in the Resources centre.',
      primaryLabel: 'Visit Resources',
      primaryPath: '/resources',
      secondaryLabel: 'Contact Us',
      secondaryPath: '/contact',
    },
  },
};
