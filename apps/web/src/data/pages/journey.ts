import type { StructuredPageContent } from '../../types/site.ts';

export const JOURNEY_PAGES: Record<string, StructuredPageContent> = {
  '/business-journey': {
    path: '/business-journey',
    section: 'Business Journey',
    title: 'One Journey, Four Connected Stages',
    seoTitle: 'Business Journey — Explore, Establish, Operate & Grow | VEPARI AI',
    seoDescription:
      'Follow how VEPARI AI supports entrepreneurs across Explore, Establish, Operate, and Grow stages—preserving business context along the way.',
    kicker: 'Lifecycle Model',
    status: 'Foundation in place',
    statusNote: 'Lifecycle stages are encoded in the core foundation schema; guided interactive workflows are scheduled across upcoming delivery phases.',
    intro:
      'Businesses do not begin with double-entry ledgers, and established enterprises do not want to repeat beginner onboarding. VEPARI AI organises its ecosystem around four clear stages—allowing founders to enter where they actually are and carry their context forward.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Business Journey' }],
    highlights: [
      {
        index: '01',
        title: 'Explore',
        path: '/business-journey/explore',
        status: 'Planned capability',
        summary: 'Test business ideas, understand cost structures, and assess demand before legal registration.',
      },
      {
        index: '02',
        title: 'Establish',
        path: '/business-journey/establish',
        status: 'Planned capability',
        summary: 'Prepare entity structures, documentation checklists, registrations, and founding setup.',
      },
      {
        index: '03',
        title: 'Operate',
        path: '/business-journey/operate',
        status: 'Foundation in place',
        summary: 'Run daily records, accounting, inventory, banking reconciliation, and statutory tracking.',
      },
      {
        index: '04',
        title: 'Grow',
        path: '/business-journey/grow',
        status: 'Platform vision',
        summary: 'Connect with networks, advisory, funding readiness, and multi-entity expansion support.',
      },
      {
        index: '05',
        title: 'Transitions',
        path: '/business-journey/transitions',
        status: 'Planned capability',
        summary: 'Navigate shifts from informal to formal, single to multi-entity, and founder-led to delegated teams.',
      },
    ],
    sections: [
      {
        heading: 'Built for Every Starting Point',
        body: [
          'An aspiring entrepreneur validating a first idea starts in Explore. An informal trader ready to formalise enters Establish. An operating micro, small, or medium enterprise, collective, or multi-business group enters directly at Operate or Grow without restarting from scratch.',
        ],
      },
      {
        heading: 'No Lost History Between Transitions',
        body: [
          'Traditional software forces users to abandon spreadsheets or notes the moment they incorporate. In VEPARI AI, assumptions captured while exploring remain connected to establishment paperwork, operational actuals, and later growth planning.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Solutions', path: '/solutions', summary: 'See how journeys map to seven business categories.' },
      { label: 'Business Growth Network', path: '/business-growth-network', summary: 'Ecosystem support across Connect, Guidance, Funding, and Business Services.' },
    ],
    nextStep: {
      heading: 'Start at the beginning',
      description: 'Read how aspiring founders evaluate ideas thoughtfully inside the Explore stage.',
      primaryLabel: 'Explore Stage',
      primaryPath: '/business-journey/explore',
      secondaryLabel: 'View Business Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/business-journey/explore': {
    path: '/business-journey/explore',
    section: 'Business Journey',
    title: 'Explore — Validate Before You Commit',
    seoTitle: 'Explore Stage — Business Idea Evaluation | VEPARI AI',
    seoDescription:
      'Learn how the VEPARI AI Explore stage supports aspiring entrepreneurs comparing ideas, costs, risks, and market demand before registering.',
    kicker: 'Stage 01 of 04',
    status: 'Planned capability',
    statusNote: 'Lifecycle stage defined; guided evaluation templates are planned for future release.',
    intro:
      'Most early setbacks stem from unclear unit economics or untested demand rather than lack of effort. The Explore stage gives aspiring entrepreneurs a calm, structured place to compare ideas, estimate costs, and record assumptions before spending on legal formation or stock.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Journey', path: '/business-journey' },
      { label: 'Explore' },
    ],
    sections: [
      {
        heading: 'Who This Stage Serves',
        body: [
          'Students, first-time founders, family members considering a new line of business, and existing operators weighing a separate venture before formally committing capital.',
        ],
      },
      {
        heading: 'What Structured Exploration Covers',
        body: ['Practical early work stays grounded in plain questions:'],
        bullets: [
          'Clarifying the customer problem, product or service offer, and local demand context.',
          'Separating one-time setup requirements from recurring monthly operating costs.',
          'Recording pricing, margin, and break-even assumptions transparently.',
          'Identifying licensing or regulatory questions to verify before launch.',
        ],
      },
    ],
    useCases: [
      {
        title: 'Comparing two local food-processing concepts',
        context: 'A founder wants to test shelf-life, packaging costs, and working capital needs for two ideas.',
        outcome: 'Written assumptions stay preserved in Business Memory if one idea advances to establishment.',
      },
    ],
    relatedLinks: [
      { label: 'Aspiring Entrepreneurs', path: '/solutions/aspiring-entrepreneurs', summary: 'Tailored perspective for pre-launch founders.' },
      { label: 'Guidance', path: '/business-growth-network/guidance', summary: 'Getting structured feedback from experienced mentors.' },
    ],
    nextStep: {
      heading: 'Move from idea to legal foundation',
      description: 'See how the Establish stage prepares entity structure and registrations.',
      primaryLabel: 'Next: Establish',
      primaryPath: '/business-journey/establish',
      secondaryLabel: 'All Journey Stages',
      secondaryPath: '/business-journey',
    },
  },

  '/business-journey/establish': {
    path: '/business-journey/establish',
    section: 'Business Journey',
    title: 'Establish — Build a Sound Legal & Operational Base',
    seoTitle: 'Establish Stage — Entity Setup & Readiness | VEPARI AI',
    seoDescription:
      'Explore how VEPARI AI supports newly forming and formalising businesses across Indian entity structures, documentation, and initial setup.',
    kicker: 'Stage 02 of 04',
    status: 'Planned capability',
    statusNote: 'Entity structures are modelled in foundational contracts; guided onboarding workflows are planned.',
    intro:
      'Choosing the right business structure affects taxation, liability, compliance burden, and future funding options. The Establish stage helps newly forming and formalising businesses prepare clear checklists, understand documents needed, and engage qualified professionals efficiently.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Journey', path: '/business-journey' },
      { label: 'Establish' },
    ],
    sections: [
      {
        heading: 'Indian Entity Structures Considered in Architecture',
        body: [
          'The VEPARI AI foundation accounts for a wide spectrum of Indian structures, including informal ventures, sole proprietorships, Hindu Undivided Families (HUF), partnership firms, LLPs, One Person Companies (OPC), private and public limited companies, Section 8 non-profits, producer companies, state and multi-state cooperatives, and trusts or societies.',
        ],
      },
      {
        heading: 'Preparation Without Guaranteed Approvals',
        body: [
          'VEPARI AI organises information and document checklists; official registrations, PAN/GST/Udyam determinations, and approvals are granted exclusively by competent government authorities and qualified professionals.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Services', path: '/business-growth-network/business-services', summary: 'Registration guidance, documentation, and service discovery.' },
      { label: 'Informal Businesses', path: '/solutions/informal-businesses', summary: 'Transitioning thoughtfully from informal to formal operations.' },
    ],
    nextStep: {
      heading: 'Run daily operations with discipline',
      description: 'Discover how the Operate stage links transactions, inventory, banking, and compliance.',
      primaryLabel: 'Next: Operate',
      primaryPath: '/business-journey/operate',
      secondaryLabel: 'All Journey Stages',
      secondaryPath: '/business-journey',
    },
  },

  '/business-journey/operate': {
    path: '/business-journey/operate',
    section: 'Business Journey',
    title: 'Operate — Clarity in Everyday Execution',
    seoTitle: 'Operate Stage — Daily Operations & Financial Discipline | VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI supports operating MSMEs with immutable accounting foundations, inventory tracking, banking reconciliation, and compliance calendars.',
    kicker: 'Stage 03 of 04',
    status: 'Foundation in place',
    statusNote: 'Core immutable MySQL 8.4 ledger schema is authored; operational user workflows follow in subsequent delivery phases.',
    intro:
      'Operating businesses generate dozens of connected events every day: purchases, sales, stock shifts, customer dues, payments, receipts, and filings. The Operate stage keeps those events linked in one disciplined system so owners see reality clearly instead of reconstructing it at year-end.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Journey', path: '/business-journey' },
      { label: 'Operate' },
    ],
    sections: [
      {
        heading: 'Direct Entry for Existing Businesses',
        body: [
          'Established enterprises do not need to replay idea validation. The architecture supports direct entry into Operate using clean opening balances, fiscal periods, and existing statutory registrations.',
        ],
      },
      {
        heading: 'Core Operational Rhythm',
        body: ['Planned daily workflows unite four disciplines:'],
        bullets: [
          'Recording purchases, sales, receipts, and payments under strict double-entry rules.',
          'Tracking stock quantities and branch movement alongside voucher posting.',
          'Monitoring customer receivables, supplier payables, and bank reconciliation status.',
          'Organising invoices, certificates, and upcoming compliance checklists in one vault.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accounting', path: '/platform/accounting', summary: 'Immutable double-entry ledger foundation.' },
      { label: 'Micro Businesses', path: '/solutions/micro-businesses', summary: 'Practical clarity for owner-operated enterprises.' },
    ],
    nextStep: {
      heading: 'Prepare for sustainable expansion',
      description: 'See how the Grow stage brings together networks, guidance, and capital readiness.',
      primaryLabel: 'Next: Grow',
      primaryPath: '/business-journey/grow',
      secondaryLabel: 'All Journey Stages',
      secondaryPath: '/business-journey',
    },
  },

  '/business-journey/grow': {
    path: '/business-journey/grow',
    section: 'Business Journey',
    title: 'Grow — Expand With Records, Network & Discipline',
    seoTitle: 'Grow Stage — Scaling & Ecosystem Access | VEPARI AI',
    seoDescription:
      'Understand how VEPARI AI helps established businesses pursue partnerships, advisory guidance, capital readiness, and multi-entity expansion.',
    kicker: 'Stage 04 of 04',
    status: 'Platform vision',
    statusNote: 'Ecosystem growth workflows are planned across the VEPARI AI Business Growth Network in phased rollouts.',
    intro:
      'Growth fails when expansion outpaces working capital, operational controls, or reliable partners. The Grow stage connects disciplined internal records with external opportunities through the VEPARI AI Business Growth Network.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Journey', path: '/business-journey' },
      { label: 'Grow' },
    ],
    sections: [
      {
        heading: 'Four Ways Ecosystem Support Reinforces Growth',
        body: [
          'Healthy expansion rarely relies on capital alone. Connect opens supplier and buyer channels; Guidance pairs growth choices with experienced advisory; Funding supports structured capital readiness; and Business Services prepares multi-state registrations and compliance.',
        ],
      },
      {
        heading: 'Scaling Across Branches or Entities',
        body: [
          'Whether adding a second retail location, launching a manufacturing unit, or forming an additional legal entity, the operating foundation keeps books cleanly separated while preserving oversight across the broader group.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Growth Network', path: '/business-growth-network', summary: 'Connect, Guidance, Funding, and Business Services.' },
      { label: 'Medium Businesses', path: '/solutions/medium-businesses', summary: 'Multi-department control and growth readiness.' },
    ],
    nextStep: {
      heading: 'Explore business transitions',
      description: 'See how VEPARI AI supports formalisation, structure upgrades, and multi-entity growth without losing history.',
      primaryLabel: 'Next: Transitions',
      primaryPath: '/business-journey/transitions',
      secondaryLabel: 'Business Growth Network',
      secondaryPath: '/business-growth-network',
    },
  },

  '/business-journey/transitions': {
    path: '/business-journey/transitions',
    section: 'Business Journey',
    title: 'Transitions — Changing Structure Without Losing Context',
    seoTitle: 'Business Transitions — Formalising, Scaling & Restructuring | VEPARI AI',
    seoDescription:
      'Understand how VEPARI AI supports entrepreneurs moving between informal and formal operations, new legal entities, branches, or delegated teams.',
    kicker: 'Stage 05 · Continuity',
    status: 'Planned capability',
    statusNote:
      'Entity isolation and historical continuity are designed in the core data model; guided migration checklists and handoff tools remain planned.',
    intro:
      'Real businesses rarely stay in one box. Informal traders register GST, sole proprietors incorporate private companies, family shops add second branches, and collectives spin up dedicated processing units. Transitions are where records are most often broken—and where VEPARI AI aims to keep continuity intact.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Business Journey', path: '/business-journey' },
      { label: 'Transitions' },
    ],
    sections: [
      {
        heading: 'Common Business Transitions in India',
        body: ['Four pivotal shifts introduce legal, accounting, and operational complexity:'],
        bullets: [
          'Informal to formal: obtaining Udyam, bank current account, trade licences, or GST registration while separating personal and business cash.',
          'Entity upgrade: moving from sole proprietorship or partnership to LLP, OPC, or Private Limited—always keeping old and new legal books strictly separated.',
          'Single-unit to multi-branch: adding a second warehouse, store, or state GSTIN without mixing statutory sequences.',
          'Founder-led to delegated operations: introducing role-based permissions, approvals, and clear review trails as teams grow.',
        ],
      },
      {
        heading: 'Why Strict Separation Matters During Transitions',
        body: [
          'Combining pre-incorporation records and new company books inside one ledger causes statutory errors and audit friction. VEPARI AI keeps distinct legal entities and fiscal periods isolated while preserving strategic rationale inside Business Memory.',
          'Every legal restructuring step should be executed with a qualified Chartered Accountant, Company Secretary, or legal advisor.',
        ],
      },
    ],
    useCases: [
      {
        title: 'Sole proprietor incorporating a Private Limited company',
        context: 'A growing apparel trader registers a new private company for wholesale expansion while winding down retail inventory under the proprietorship.',
        outcome: 'Books remain cleanly separated by entity and PAN/GSTIN while vendor notes, cost assumptions, and milestones stay traceable.',
      },
    ],
    relatedLinks: [
      { label: 'Multi-Business Organisations', path: '/solutions/multi-business-organisations', summary: 'Managing separate ventures and GSTINs cleanly.' },
      { label: 'Business Services', path: '/business-growth-network/business-services', summary: 'Documentation and professional service discovery.' },
    ],
    nextStep: {
      heading: 'See how solutions map to enterprise types',
      description: 'Browse seven business profiles supported across VEPARI AI’s lifecycle architecture.',
      primaryLabel: 'Explore Business Solutions',
      primaryPath: '/solutions',
      secondaryLabel: 'All Journey Stages',
      secondaryPath: '/business-journey',
    },
  },
};
