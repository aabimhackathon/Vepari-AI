import type { StructuredPageContent } from '../../types/site.ts';

export const PLATFORM_PAGES: Record<string, StructuredPageContent> = {
  '/platform': {
    path: '/platform',
    section: 'Platform',
    title: 'The VEPARI AI Platform Architecture',
    seoTitle: 'Platform Overview — VEPARI AI Business Operating System',
    seoDescription:
      'Explore the VEPARI AI Business Operating System and its 13 interconnected modules covering AI guidance, memory, finance, operations, compliance, and languages.',
    kicker: 'Platform Overview',
    status: 'Foundation in place',
    statusNote:
      'Foundational data architecture and multilingual registry are established; application modules are planned across subsequent delivery phases.',
    intro:
      'VEPARI AI is designed as a unified Business Operating System rather than a standalone accounting ledger, chatbot, or reporting screen. Each module contributes structured records to a shared business memory so decisions draw on operational reality rather than disconnected spreadsheets.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Platform' }],
    highlights: [
      {
        index: '01',
        title: 'Business Operating System',
        path: '/platform/business-operating-system',
        status: 'Foundation in place',
        summary: 'Tenant-isolated foundation connecting stages, operations, records, and ecosystem workflows.',
      },
      {
        index: '02',
        title: 'AI Co-Founder',
        path: '/platform/ai-co-founder',
        status: 'Planned capability',
        summary: 'Contextual business assistant grounded in verified records with human review before actions.',
      },
      {
        index: '03',
        title: 'Business Memory',
        path: '/platform/business-memory',
        status: 'Planned capability',
        summary: 'Structured continuity carrying decisions, assumptions, and history from idea to growth.',
      },
      {
        index: '04',
        title: 'Financial Intelligence',
        path: '/platform/financial-intelligence',
        status: 'Planned capability',
        summary: 'Cash-flow visibility, margins, receivables awareness, and scenario comparisons from real entries.',
      },
      {
        index: '05',
        title: 'Credit Intelligence',
        path: '/platform/credit-intelligence',
        status: 'Planned capability',
        summary: 'Receivable ageing, payable schedules, and borrowing-readiness indicators without lending guarantees.',
      },
      {
        index: '06',
        title: 'Business Operations',
        path: '/platform/business-operations',
        status: 'Planned capability',
        summary: 'Orders, procurement, fulfillment tracking, and recurring operational workflows.',
      },
      {
        index: '07',
        title: 'Market Intelligence',
        path: '/platform/market-intelligence',
        status: 'Platform vision',
        summary: 'Structured pricing research, demand observations, and competitive context using verified sources.',
      },
      {
        index: '08',
        title: 'Inventory',
        path: '/platform/inventory',
        status: 'Planned capability',
        summary: 'Stock movement tracking, batch visibility, reorder thresholds, and valuation alignment.',
      },
      {
        index: '09',
        title: 'Accounting',
        path: '/platform/accounting',
        status: 'Foundation in place',
        summary: 'Double-entry relational schema with immutable posted voucher and audit-log constraints.',
      },
      {
        index: '10',
        title: 'Banking',
        path: '/platform/banking',
        status: 'Subject to verification',
        summary: 'Statement reconciliation and payment matching subject to licensed ecosystem integrations.',
      },
      {
        index: '11',
        title: 'Tax and Compliance',
        path: '/platform/tax-and-compliance',
        status: 'Planned capability',
        summary: 'Statutory calendars, GST preparation structures, and source-linked rule tracking.',
      },
      {
        index: '12',
        title: 'Documents',
        path: '/platform/documents',
        status: 'Planned capability',
        summary: 'Encrypted document organisation, extraction assistance, and version-aware statutory filing.',
      },
      {
        index: '13',
        title: 'Multilingual',
        path: '/platform/multilingual',
        status: 'Foundation in place',
        summary: '23-language registry supporting LTR and RTL scripts with progressive verification tiers.',
      },
    ],
    sections: [
      {
        heading: 'How Capabilities Distinguish Readiness',
        body: [
          'Public transparency matters when introducing a comprehensive software platform. Across this website, every module displays its real current status rather than implying every planned feature is already deployed.',
          'Foundation in place indicates approved schemas, shared contracts, or design standards already established in the technical foundation. Planned capability denotes designed scope awaiting application delivery phases. Platform vision describes longer-term ecosystem capabilities, and Subject to verification highlights features dependent on regulatory, licensing, or third-party validation.',
        ],
      },
      {
        heading: 'Why One System Outperforms Fragmented Tools',
        body: [
          'Most Indian micro, small, and growing enterprises juggle separate notebooks, messaging threads, spreadsheet trackers, invoicing apps, and tax consultants. Reconciling those records consumes owner time and introduces blind spots.',
          'VEPARI AI connects every record to the business entity, fiscal period, and stage in which it occurred—allowing operational activity to inform financial clarity, compliance readiness, and ecosystem opportunities automatically once implemented.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I sign in or try the business application from this website?',
        answer:
          'No. This website is strictly the public brand and informational destination. It contains no login screens, dashboards, or connections to private business workspaces.',
      },
      {
        question: 'Are all 13 platform modules currently live?',
        answer:
          'No. Foundational database invariants, shared contracts, and the 23-language registry are in place, while user-facing application modules are scheduled in phased engineering stages.',
      },
    ],
    relatedLinks: [
      { label: 'Business Journey', path: '/business-journey', summary: 'See how modules align with Explore, Establish, Operate, and Grow.' },
      { label: 'Business Growth Network', path: '/business-growth-network', summary: 'Explore Connect, Guidance, Funding, and Business Services.' },
    ],
    nextStep: {
      heading: 'Begin with the operating core',
      description: 'Understand how the Business Operating System unites records, stages, and responsibilities across an organisation.',
      primaryLabel: 'Explore the Business Operating System',
      primaryPath: '/platform/business-operating-system',
      secondaryLabel: 'View Business Solutions',
      secondaryPath: '/solutions',
    },
  },

  '/platform/business-operating-system': {
    path: '/platform/business-operating-system',
    section: 'Platform',
    title: 'Business Operating System',
    seoTitle: 'Business Operating System — VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI structures company records, fiscal periods, multi-role access, and connected workflows inside a single Business Operating System.',
    kicker: 'Core Architecture',
    status: 'Foundation in place',
    statusNote: 'Core multi-tenant database foundations and lifecycle enumerations are established; application workflows follow in later phases.',
    intro:
      'The Business Operating System is the structural layer of VEPARI AI. It provides a single source of truth linking a company’s identity, lifecycle stage, fiscal periods, branches, statutory registrations, documents, and operational transactions.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Business Operating System' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Fragmented records spread across standalone apps, chats, and personal spreadsheets.' },
      { label: 'How it works', detail: 'Every record is strictly scoped to a business entity, fiscal period, and stage with auditable links.' },
      { label: 'Who benefits', detail: 'Founders, operations managers, accountants, and multi-entity owners requiring clear separation of books.' },
      { label: 'Key data used', detail: 'Company structure, GST registrations, branches, financial years, documents, and operational entries.' },
      { label: 'Connected modules', detail: 'Serves as the shared foundation for Accounting, Inventory, Documents, Business Memory, and AI Co-Founder.' },
    ],
    sections: [
      {
        heading: 'Built for Strict Entity Separation',
        body: [
          'Entrepreneurs often operate more than one venture, branch, or registration. The foundational database architecture enforces composite tenant keys so data from one company cannot cross into another entity’s vouchers, registrations, or audit trails.',
        ],
      },
      {
        heading: 'Supporting Lifecycle Continuity',
        body: [
          'Businesses do not remain static. The operating system models Exploring, Establishing, Operating, and Paused or Closed states explicitly—preserving earlier validation notes and setup decisions when an entity begins active trading.',
        ],
      },
    ],
    useCases: [
      {
        title: 'Owner running a trading firm and a service practice',
        context: 'Previously maintained overlapping bank transfers and informal notes in one spreadsheet.',
        outcome: 'Separate entity boundaries and clear inter-company records keep statutory reviews clean.',
      },
    ],
    relatedLinks: [
      { label: 'Business Memory', path: '/platform/business-memory', summary: 'How historical decisions remain connected over time.' },
      { label: 'Multi-Business Organisations', path: '/solutions/multi-business-organisations', summary: 'How group owners oversee distinct entities.' },
    ],
    nextStep: {
      heading: 'Meet the reasoning layer',
      description: 'See how the AI Co-Founder builds on structured operating-system records instead of generic chat prompts.',
      primaryLabel: 'Explore AI Co-Founder',
      primaryPath: '/platform/ai-co-founder',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/ai-co-founder': {
    path: '/platform/ai-co-founder',
    section: 'Platform',
    title: 'AI Co-Founder',
    seoTitle: 'AI Co-Founder — Contextual Business Partner | VEPARI AI',
    seoDescription:
      'Discover how the VEPARI AI Co-Founder pairs business context and deterministic calculations with human-reviewed decision support.',
    kicker: 'Intelligence Layer',
    status: 'Planned capability',
    statusNote: 'Architecture designed around deterministic calculations and human approval; conversational implementation is planned.',
    intro:
      'A generic chatbot answers questions in isolation without knowing your cash flow, supplier terms, inventory levels, or statutory deadlines. The AI Co-Founder is conceived as a context-aware partner grounded in verified business records and bounded by human oversight.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'AI Co-Founder' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Owners making high-stakes pricing, credit, and staffing decisions without timely synthesis.' },
      { label: 'How it works', detail: 'Reads structured records from Business Memory and deterministic ledgers, then proposes drafts or explanations.' },
      { label: 'Who benefits', detail: 'First-time founders and busy MSME operators who lack a full-time strategy or finance desk.' },
      { label: 'Key data used', detail: 'Permission-scoped ledgers, orders, cash positions, documents, and stated goals.' },
      { label: 'Connected modules', detail: 'Draws from Business Memory, Financial Intelligence, Credit Intelligence, and Tax & Compliance.' },
    ],
    sections: [
      {
        heading: 'Deterministic Math First, Language Second',
        body: [
          'Tax liabilities, ledger balances, invoice totals, and inventory valuations must never depend on probabilistic text generation. VEPARI AI separates deterministic calculation engines from natural-language explanation so figures remain auditable.',
        ],
      },
      {
        heading: 'Human Approval Before Action',
        body: [
          'Drafting an invoice summary, flagging a late receivable, or outlining a registration checklist assists the founder—but final posting, filing, and external commitments always require explicit user confirmation.',
        ],
      },
    ],
    caveats: [
      'The AI Co-Founder does not replace qualified Chartered Accountants, legal counsel, or statutory officers.',
      'Feature performance depends on the accuracy and completeness of records supplied by the business.',
    ],
    useCases: [
      {
        title: 'Preparing for a seasonal raw-material purchase',
        context: 'A small manufacturer wants to verify whether bulk buying strains upcoming payroll.',
        outcome: 'Structured explanation juxtaposes payables, expected receivables, and stock cover before the owner decides.',
      },
    ],
    relatedLinks: [
      { label: 'Business Memory', path: '/platform/business-memory', summary: 'Where context and historical rationale persist.' },
      { label: 'Financial Intelligence', path: '/platform/financial-intelligence', summary: 'Structured cash, margin, and trend reporting.' },
    ],
    nextStep: {
      heading: 'Understand persistent context',
      description: 'Learn how Business Memory prevents starting from zero on every decision.',
      primaryLabel: 'Explore Business Memory',
      primaryPath: '/platform/business-memory',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/business-memory': {
    path: '/platform/business-memory',
    section: 'Platform',
    title: 'Business Memory',
    seoTitle: 'Business Memory — Persistent Organisational Context | VEPARI AI',
    seoDescription:
      'See how VEPARI AI Business Memory preserves assumptions, pricing rationale, vendor terms, and decisions from early exploration through growth.',
    kicker: 'Continuity Layer',
    status: 'Planned capability',
    statusNote: 'Conceptual schema aligned with lifecycle stages; interactive memory workflows are scheduled in future build phases.',
    intro:
      'When an entrepreneur moves from validating an idea to registering an entity and hiring staff, crucial context is routinely lost across notebooks, voice notes, and old chats. Business Memory preserves structured organisational context across the entire lifecycle.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Business Memory' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Loss of decision rationale, pricing assumptions, supplier agreements, and institutional knowledge.' },
      { label: 'How it works', detail: 'Links notes, assumptions, milestones, and verified documents directly to entities and time periods.' },
      { label: 'Who benefits', detail: 'Founders transitioning from informal ideas to structured teams, and multi-partner ventures.' },
      { label: 'Key data used', detail: 'User-entered assumptions, operational milestones, reviewed notes, and linked document metadata.' },
      { label: 'Connected modules', detail: 'Grounds AI Co-Founder, Guidance mentorship plans, and Funding readiness documentation.' },
    ],
    sections: [
      {
        heading: 'From Early Assumptions to Verified Outcomes',
        body: [
          'During exploration, a founder records expected unit costs and customer demand hypotheses. Once operating, actual invoices and margins can be compared directly against those initial assumptions—turning experience into repeatable judgement.',
        ],
      },
      {
        heading: 'Controlled Sharing & Data Discipline',
        body: [
          'Business Memory is designed with scoped permissions so mentors, advisors, or staff view only the context appropriate to their role—without exposing unrelated personal or financial records.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Explore Stage', path: '/business-journey/explore', summary: 'Where early assumptions are first captured.' },
      { label: 'Guidance', path: '/business-growth-network/guidance', summary: 'Structured advisory informed by accurate business context.' },
    ],
    nextStep: {
      heading: 'Turn records into clarity',
      description: 'Discover how Financial Intelligence translates everyday entries into understandable insights.',
      primaryLabel: 'Explore Financial Intelligence',
      primaryPath: '/platform/financial-intelligence',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/financial-intelligence': {
    path: '/platform/financial-intelligence',
    section: 'Platform',
    title: 'Financial Intelligence',
    seoTitle: 'Financial Intelligence — Cash Flow & Margin Clarity | VEPARI AI',
    seoDescription:
      'Understand how VEPARI AI Financial Intelligence turns double-entry records into clear cash-flow visibility, margin views, and practical scenarios.',
    kicker: 'Financial Clarity',
    status: 'Planned capability',
    statusNote: 'Built on top of the Phase 1 immutable ledger schema; analytical views are planned for later phases.',
    intro:
      'Profit on paper does not always equal cash available in the bank. Financial Intelligence is planned to help founders read working capital, operating margins, expense trends, and cash timing in plain language—without requiring accounting jargon.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Financial Intelligence' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Confusing statements that obscure real cash runway, product margins, and cost drift.' },
      { label: 'How it works', detail: 'Aggregates deterministic double-entry vouchers and bank entries across selected fiscal periods.' },
      { label: 'Who benefits', detail: 'Micro, small, and medium enterprise owners managing tight working-capital cycles.' },
      { label: 'Key data used', detail: 'Posted vouchers, ledger lines, bank reconciliation statuses, and inventory cost layers.' },
      { label: 'Connected modules', detail: 'Links directly with Accounting, Banking, Credit Intelligence, and Funding readiness.' },
    ],
    sections: [
      {
        heading: 'Plain-Language Readings of Real Books',
        body: [
          'Instead of presenting an unexplained ratio, every financial view is intended to trace directly back to the underlying vouchers and categories that produced it—making reviews faster for both founders and accountants.',
        ],
      },
      {
        heading: 'Scenario Awareness Without Guarantees',
        body: [
          'Simple sensitivity checks let owners explore questions such as the cash impact of delayed customer payments or higher supplier costs. Outputs represent arithmetic projections from stated assumptions, not financial advice.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accounting', path: '/platform/accounting', summary: 'Immutable double-entry ledger underpinning financial figures.' },
      { label: 'Funding', path: '/business-growth-network/funding', summary: 'Preparing accurate documentation for capital conversations.' },
    ],
    nextStep: {
      heading: 'Track credit exposure closely',
      description: 'See how Credit Intelligence helps businesses stay on top of receivables and payables.',
      primaryLabel: 'Explore Credit Intelligence',
      primaryPath: '/platform/credit-intelligence',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/credit-intelligence': {
    path: '/platform/credit-intelligence',
    section: 'Platform',
    title: 'Credit Intelligence',
    seoTitle: 'Credit Intelligence — Receivables & Borrowing Readiness | VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI Credit Intelligence tracks customer receivables, supplier payables, overdue exposure, and financial readiness indicators.',
    kicker: 'Working Capital',
    status: 'Planned capability',
    statusNote: 'Planned module. VEPARI AI is not a credit bureau, lender, or rating agency and does not issue official credit scores.',
    intro:
      'Informal and delayed trade credit quietly squeezes thousands of Indian businesses. Credit Intelligence organizes who owes you, whom you owe, how long balances have remained open, and what documentation lenders typically expect when evaluating a credit application.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Credit Intelligence' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Forgotten dues, concentrated buyer exposure, and unprepared loan applications.' },
      { label: 'How it works', detail: 'Tracks invoice due dates, partial settlements, ageing buckets, and repayment schedules.' },
      { label: 'Who benefits', detail: 'Distributors, wholesalers, manufacturers, and B2B service providers extending trade credit.' },
      { label: 'Key data used', detail: 'Sales/purchase vouchers, settlement allocations, and stated credit limits.' },
      { label: 'Connected modules', detail: 'Works alongside Financial Intelligence, Accounting, Banking, and Funding.' },
    ],
    sections: [
      {
        heading: 'Receivable Discipline Before Borrowing',
        body: [
          'Recovering overdue customer invoices often improves working capital faster than taking on expensive short-term debt. Ageing views highlight slow-paying accounts early so owners can follow up constructively.',
        ],
      },
      {
        heading: 'Preparation, Not Credit Decisions',
        body: [
          'VEPARI AI helps businesses understand their own records and assemble standard documentation checklists. Lending approval, interest rates, and formal credit scoring remain solely with regulated banks and financial institutions.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Funding', path: '/business-growth-network/funding', summary: 'Explore capital readiness and loan preparation.' },
      { label: 'Small Businesses', path: '/solutions/small-businesses', summary: 'Managing growing credit cycles and working capital.' },
    ],
    nextStep: {
      heading: 'Connect day-to-day workflows',
      description: 'Discover how Business Operations tracks execution from enquiry to fulfillment.',
      primaryLabel: 'Explore Business Operations',
      primaryPath: '/platform/business-operations',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/business-operations': {
    path: '/platform/business-operations',
    section: 'Platform',
    title: 'Business Operations',
    seoTitle: 'Business Operations — Execution & Workflow Coordination | VEPARI AI',
    seoDescription:
      'Explore how VEPARI AI plans to coordinate orders, procurement, tasks, and recurring operational workflows with clear team visibility.',
    kicker: 'Execution',
    status: 'Planned capability',
    statusNote: 'Workflow specifications are planned for implementation after core foundation and authentication phases.',
    intro:
      'Daily business execution breaks down when customer orders, supplier follow-ups, delivery commitments, and internal tasks live in scattered messages. Business Operations brings repeatable structure to everyday work without turning small teams into bureaucratic enterprises.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Business Operations' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Missed commitments, duplicated effort, and heavy dependence on the founder’s memory.' },
      { label: 'How it works', detail: 'Tracks orders, purchase requests, task handoffs, and completion status linked to entities.' },
      { label: 'Who benefits', detail: 'Growing micro, small, and medium teams delegating tasks beyond a single owner.' },
      { label: 'Key data used', detail: 'Order lines, vendor records, stock availability, assignments, and timestamps.' },
      { label: 'Connected modules', detail: 'Connects directly to Inventory, Accounting, Documents, and Connect partner flows.' },
    ],
    sections: [
      {
        heading: 'Operational Clarity Without Complexity',
        body: [
          'Every small team has its own rhythm. Rather than imposing rigid enterprise workflows, VEPARI AI aims to provide focused order-to-fulfillment and procurement checklists that stay readable on mobile screens and low-bandwidth connections.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Inventory', path: '/platform/inventory', summary: 'Link operational orders to real stock availability.' },
      { label: 'Operate Stage', path: '/business-journey/operate', summary: 'Running daily business cycles reliably.' },
    ],
    nextStep: {
      heading: 'Read broader market signals',
      description: 'Learn about VEPARI AI’s vision for structured, source-linked Market Intelligence.',
      primaryLabel: 'Explore Market Intelligence',
      primaryPath: '/platform/market-intelligence',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/market-intelligence': {
    path: '/platform/market-intelligence',
    section: 'Platform',
    title: 'Market Intelligence',
    seoTitle: 'Market Intelligence — Pricing & Demand Context | VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI approaches transparent, source-linked market research, pricing comparisons, and demand observations for Indian businesses.',
    kicker: 'Market Context',
    status: 'Platform vision',
    statusNote: 'Longer-term ecosystem vision; external data licensing and verification rules are required prior to release.',
    intro:
      'Knowing what customers need, how local demand shifts, and how pricing behaves across regions helps businesses make grounded decisions. Market Intelligence is envisioned as a transparent research layer combining internal sales patterns with verified external sources.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Market Intelligence' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Pricing and expansion decisions made solely on anecdote or outdated assumptions.' },
      { label: 'How it works', detail: 'Pairs internal trend summaries with properly licensed, explicitly cited public market inputs.' },
      { label: 'Who benefits', detail: 'Aspiring founders validating ideas, retailers planning assortments, and growing brands.' },
      { label: 'Key data used', detail: 'Anonymised own sales patterns and verified public datasets where legally permitted.' },
      { label: 'Connected modules', detail: 'Supports Explore validation, Inventory planning, and Connect discovery.' },
    ],
    sections: [
      {
        heading: 'Citations Over Speculation',
        body: [
          'Any external benchmark displayed in future releases must identify its source, date, and geographic scope clearly. VEPARI AI rejects fabricated demand scores or unsourced market claims.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Explore Stage', path: '/business-journey/explore', summary: 'Evaluating markets before registering a company.' },
      { label: 'Connect', path: '/business-growth-network/connect', summary: 'Discovering buyers, suppliers, and partners.' },
    ],
    nextStep: {
      heading: 'See how stock stays accurate',
      description: 'Explore planned Inventory capabilities tied directly to sales and purchase entries.',
      primaryLabel: 'Explore Inventory',
      primaryPath: '/platform/inventory',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/inventory': {
    path: '/platform/inventory',
    section: 'Platform',
    title: 'Inventory',
    seoTitle: 'Inventory Management — Stock & Valuation Visibility | VEPARI AI',
    seoDescription:
      'Discover VEPARI AI’s planned inventory capabilities covering stock movements, reorder visibility, batch awareness, and accounting alignment.',
    kicker: 'Stock & Supply',
    status: 'Planned capability',
    statusNote: 'Planned capability coordinated with double-entry voucher posting in upcoming phases.',
    intro:
      'Unrecorded stock shrinkage, surprise stockouts, and excess dead stock tie up scarce cash. VEPARI AI Inventory is planned to connect every purchase, sale, return, and production adjustment to accurate quantity and valuation records.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Inventory' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Differences between physical shelves and recorded accounts causing margin distortion.' },
      { label: 'How it works', detail: 'Movement-based stock ledger with location tracking, reorder prompts, and reconciliation logs.' },
      { label: 'Who benefits', detail: 'Retail shops, wholesalers, small manufacturers, and producer collectives.' },
      { label: 'Key data used', detail: 'Item masters, units, HSN references, warehouse/branch locations, and voucher lines.' },
      { label: 'Connected modules', detail: 'Feeds Accounting valuations, Business Operations orders, and Financial Intelligence.' },
    ],
    sections: [
      {
        heading: 'Alignment Between Shelves and Books',
        body: [
          'By tying stock movements directly to posted vouchers rather than manual balance edits, discrepancies become easier to audit and resolve across branches and godowns.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accounting', path: '/platform/accounting', summary: 'How stock movements align with ledger records.' },
      { label: 'Collectives', path: '/solutions/collectives', summary: 'Shared stock and produce tracking for groups.' },
    ],
    nextStep: {
      heading: 'Inspect the accounting foundation',
      description: 'Learn how VEPARI AI approaches immutable double-entry recordkeeping.',
      primaryLabel: 'Explore Accounting',
      primaryPath: '/platform/accounting',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/accounting': {
    path: '/platform/accounting',
    section: 'Platform',
    title: 'Accounting',
    seoTitle: 'Accounting — Double-Entry Immutable Ledger | VEPARI AI',
    seoDescription:
      'Understand the VEPARI AI double-entry accounting foundation featuring DECIMAL(18,2) precision, composite tenant keys, and immutable audit triggers.',
    kicker: 'Financial Ledger',
    status: 'Foundation in place',
    statusNote: 'Relational MySQL 8.4 schema, constraints, and immutability triggers are authored; posting UI and live CI DB verification are pending.',
    intro:
      'Credible financial intelligence requires trustworthy books. VEPARI AI’s accounting design uses strict double-entry principles, fixed decimal precision, and database-enforced immutability so historical posted records remain tamper-evident.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Accounting' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Silent edits, floating-point rounding drift, and unreliable audit trails in informal bookkeeping.' },
      { label: 'How it works', detail: 'Separate draft, posted, cancelled, reversed, and adjusted voucher states with database triggers.' },
      { label: 'Who benefits', detail: 'Business owners, bookkeepers, auditors, and Chartered Accountants reviewing statutory books.' },
      { label: 'Key data used', detail: 'Chart of accounts, fiscal years/periods, GSTIN-scoped voucher series, and ledger lines.' },
      { label: 'Connected modules', detail: 'Foundation for Financial Intelligence, Banking, Tax & Compliance, and Credit Intelligence.' },
    ],
    sections: [
      {
        heading: 'Database-Level Accounting Invariants',
        body: [
          'The Phase 1 schema models exact DECIMAL(18,2) monetary values, single-sided debit/credit CHECK constraints, composite company-ID foreign keys, and append-only audit logs—blocking direct deletion or silent alteration of posted vouchers.',
        ],
      },
      {
        heading: 'Clear Distinction Between Drafts and Cancelled Vouchers',
        body: [
          'Failed drafts never consume sequential fiscal voucher numbers. Once posted, vouchers retain their identity permanently and are corrected through traceable cancellations, reversals, or adjustments—supporting disciplined statutory audits.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Banking', path: '/platform/banking', summary: 'Reconciling bank activity against posted entries.' },
      { label: 'Tax and Compliance', path: '/platform/tax-and-compliance', summary: 'Connecting clean books to Indian statutory obligations.' },
    ],
    nextStep: {
      heading: 'Review banking workflows',
      description: 'See how bank reconciliation is scoped and subject to licensed integration verification.',
      primaryLabel: 'Explore Banking',
      primaryPath: '/platform/banking',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/banking': {
    path: '/platform/banking',
    section: 'Platform',
    title: 'Banking',
    seoTitle: 'Banking & Reconciliation — VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI plans bank-statement reconciliation and cash matching, subject to licensed integration and regulatory verification.',
    kicker: 'Cash & Reconciliation',
    status: 'Subject to verification',
    statusNote: 'Live bank feeds, Account Aggregator links, and payment integrations require formal licensing, consent flows, and partner verification.',
    intro:
      'Bank statements tell the story of real cash arriving and leaving. VEPARI AI plans to streamline statement import, transaction categorisation, and invoice matching while keeping banking credentials strictly outside the platform.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Banking' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Manual line-by-line checking between bank statements, receipts, and books.' },
      { label: 'How it works', detail: 'Matches imported or consent-authorised statement lines against open vouchers and pending dues.' },
      { label: 'Who benefits', detail: 'Founders and accountants reconciling high-frequency UPI, NEFT, RTGS, and cheque activity.' },
      { label: 'Key data used', detail: 'Statement references, dates, amounts, counterparty hints, and voucher records.' },
      { label: 'Connected modules', detail: 'Aligns with Accounting, Financial Intelligence, and Credit Intelligence.' },
    ],
    sections: [
      {
        heading: 'No Direct Storage of Banking Passwords',
        body: [
          'VEPARI AI’s architecture rejects screen-scraping or storing net-banking passwords. Any future automated bank connectivity will rely strictly on regulated, user-consented channels subject to applicable Reserve Bank of India frameworks.',
        ],
      },
    ],
    caveats: [
      'This public website does not connect to any bank account or initiate payments.',
      'Automated banking integrations remain subject to regulatory and third-party verification.',
    ],
    relatedLinks: [
      { label: 'Accounting', path: '/platform/accounting', summary: 'Where reconciled transactions settle cleanly.' },
      { label: 'Security', path: '/security', summary: 'Security boundaries across platform architecture.' },
    ],
    nextStep: {
      heading: 'Prepare for statutory obligations',
      description: 'Understand how VEPARI AI structures Tax and Compliance readiness.',
      primaryLabel: 'Explore Tax and Compliance',
      primaryPath: '/platform/tax-and-compliance',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/tax-and-compliance': {
    path: '/platform/tax-and-compliance',
    section: 'Platform',
    title: 'Tax and Compliance',
    seoTitle: 'Tax and Compliance — Source-Linked Readiness | VEPARI AI',
    seoDescription:
      'Discover how VEPARI AI plans to organise Indian GST, TDS, and statutory calendars with explicit official source references and human review.',
    kicker: 'Statutory Readiness',
    status: 'Planned capability',
    statusNote: 'Official-source registry schema established; tax workflows require continuous statutory verification and professional review.',
    intro:
      'Compliance deadlines across GST, income tax, TDS, and entity filings change through official notifications. VEPARI AI structures statutory calendars and rule references transparently—linking guidance back to official government publications rather than informal summaries.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Tax and Compliance' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Missed statutory due dates, outdated rate assumptions, and last-minute document scrambles.' },
      { label: 'How it works', detail: 'Tracks source-linked rules, verification timestamps, and entity-specific obligation checklists.' },
      { label: 'Who benefits', detail: 'Operating MSMEs, newly incorporated companies, collectives, and finance staff.' },
      { label: 'Key data used', detail: 'Entity type, state registrations, fiscal period dates, vouchers, and official source references.' },
      { label: 'Connected modules', detail: 'Pairs closely with Accounting, Documents, and Business Services.' },
    ],
    sections: [
      {
        heading: 'Transparent Source Verification',
        body: [
          'The Phase 1 schema includes an official source registry recording the domain, government URL, notification reference, effective date, and verification timestamp for statutory provisions used inside future workflows.',
        ],
      },
      {
        heading: 'Supporting Professionals, Not Replacing Them',
        body: [
          'Preparation checklists help businesses arrive organised when working with a Chartered Accountant, Company Secretary, or tax practitioner. Formal filing sign-offs remain with authorised professionals and statutory portals.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Services', path: '/business-growth-network/business-services', summary: 'Guidance on registrations, licences, and professional services.' },
      { label: 'Documents', path: '/platform/documents', summary: 'Keeping statutory certificates and proofs organised.' },
    ],
    nextStep: {
      heading: 'Organise supporting paperwork',
      description: 'See how the Documents module brings structure to certificates, invoices, and filings.',
      primaryLabel: 'Explore Documents',
      primaryPath: '/platform/documents',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/documents': {
    path: '/platform/documents',
    section: 'Platform',
    title: 'Documents',
    seoTitle: 'Documents — Organised Business Paperwork | VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI plans to structure invoices, licences, agreements, and statutory certificates with retention awareness.',
    kicker: 'Paperwork & Records',
    status: 'Planned capability',
    statusNote: 'Planned encrypted vault architecture; document OCR benchmarking and DPDP retention workflows follow in later phases.',
    intro:
      'Missing registration certificates, unlabelled vendor bills, and scattered PDFs delay loans, audits, and compliance filings. The Documents module is designed to keep business paperwork indexed by entity, category, validity date, and retention obligation.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Documents' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'Important records buried across email attachments, phones, and physical folders.' },
      { label: 'How it works', detail: 'Encrypted storage with structured tagging, expiry reminders, and optional OCR draft extraction.' },
      { label: 'Who benefits', detail: 'Every business stage from sole proprietors to multi-branch organisations and collectives.' },
      { label: 'Key data used', detail: 'Uploaded PDFs/images, category tags, linked vouchers, and statutory expiry metadata.' },
      { label: 'Connected modules', detail: 'Supports Accounting evidence, Tax & Compliance, Funding readiness, and Business Services.' },
    ],
    sections: [
      {
        heading: 'Draft Extraction With Human Review',
        body: [
          'Future document processing aims to turn photographed bills or PDFs into editable draft fields while keeping the original file permanently attached as evidence. Users verify every extracted number before saving.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Business Services', path: '/business-growth-network/business-services', summary: 'Documentation guidance for registrations and licensing.' },
      { label: 'Privacy Policy', path: '/privacy-policy', summary: 'Data handling scope and DPDP considerations.' },
    ],
    nextStep: {
      heading: 'Break language barriers',
      description: 'Explore the 23-language registry supporting English, Tamil, Hindi, and RTL scripts.',
      primaryLabel: 'Explore Multilingual Support',
      primaryPath: '/platform/multilingual',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },

  '/platform/multilingual': {
    path: '/platform/multilingual',
    section: 'Platform',
    title: 'Multilingual Capabilities',
    seoTitle: 'Multilingual Support — 23-Language Registry | VEPARI AI',
    seoDescription:
      'Explore VEPARI AI’s 23-language progressive verification architecture supporting Indian scripts including Tamil, Hindi, and right-to-left Urdu.',
    kicker: 'Inclusive Access',
    status: 'Foundation in place',
    statusNote: 'The 23-language registry with LTR/RTL metadata is established in shared packages; translations are verified progressively by tier.',
    intro:
      'Entrepreneurship across India happens in dozens of living languages. VEPARI AI treats regional language clarity as a core architectural requirement—so owners can understand concepts, obligations, and records comfortably rather than decoding unfamiliar jargon.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'Platform', path: '/platform' },
      { label: 'Multilingual' },
    ],
    specRows: [
      { label: 'Problem addressed', detail: 'English-only business tools excluding capable founders across regional markets.' },
      { label: 'How it works', detail: 'Shared 23-language registry defining native script names, directionality (LTR/RTL), and review tiers.' },
      { label: 'Who benefits', detail: 'Regional entrepreneurs, rural collectives, family enterprises, and multilingual teams.' },
      { label: 'Verification discipline', detail: 'English (India) and Tamil are Tier 1 priority; remaining languages expand through staged human review.' },
      { label: 'Connected modules', detail: 'Designed to span interfaces, guides, AI Co-Founder explanations, and documents.' },
    ],
    sections: [
      {
        heading: 'Right-to-Left & Native Script Typography',
        body: [
          'The shared registry already encodes directionality for right-to-left scripts (Urdu, Kashmiri, and Sindhi) alongside Tamil (`Noto Sans Tamil` with `Nirmala UI` fallback) and Devanagari, Bengali, Gujarati, Telugu, Kannada, Malayalam, Odia, Punjabi, and additional scheduled Indian languages.',
        ],
      },
      {
        heading: 'Honest Progressive Translation',
        body: [
          'Rather than presenting unreviewed machine output as finalised statutory copy, languages progress across explicit verification tiers so financial and compliance terms remain accurate before wider rollout.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accessibility', path: '/accessibility', summary: 'Commitment to inclusive, readable interfaces.' },
      { label: 'Informal Businesses', path: '/solutions/informal-businesses', summary: 'Meeting business owners where they already work.' },
    ],
    nextStep: {
      heading: 'See how stages fit together',
      description: 'Explore the four-stage Business Journey from idea exploration to sustainable growth.',
      primaryLabel: 'Explore Business Journey',
      primaryPath: '/business-journey',
      secondaryLabel: 'Back to Platform',
      secondaryPath: '/platform',
    },
  },
};
