import type { FaqEntry, GlossaryTerm, GuideItem, UpdateEntry } from '../../types/site.ts';

export const BUSINESS_GUIDES: readonly GuideItem[] = [
  {
    id: 'guide-idea-validation',
    category: 'Getting Started',
    title: 'Structuring an Idea Before Registering a Company',
    summary:
      'Separate customer demand evidence, realistic unit costs, and setup capital requirements before committing to legal incorporation or inventory purchases.',
    keyPoints: [
      'Write down your core customer problem and expected selling price plainly.',
      'List one-time setup costs separately from recurring monthly fixed expenses.',
      'Estimate how many months of cash reserve you need before break-even.',
      'Verify sector licences and tax registrations that apply only once revenue begins.',
    ],
    relatedPath: '/business-journey/explore',
    relatedLabel: 'Explore Stage',
  },
  {
    id: 'guide-entity-overview',
    category: 'Getting Started',
    title: 'Questions to Ask Before Choosing an Indian Business Structure',
    summary:
      'Comparing sole proprietorship, partnership, LLP, private limited, OPC, collective, and cooperative structures should happen with qualified professional guidance.',
    keyPoints: [
      'Number of founders or members and planned ownership split.',
      'Personal liability protection requirements versus compliance workload.',
      'Whether external equity investors, grants, or cooperative governance apply.',
      'Ongoing statutory audit, filing, and record-retention commitments.',
    ],
    relatedPath: '/business-journey/establish',
    relatedLabel: 'Establish Stage',
  },
  {
    id: 'guide-cash-vs-profit',
    category: 'Financial Discipline',
    title: 'Why Profit on Paper Differs From Cash in the Bank',
    summary:
      'A profitable month can still cause a cash crunch when credit sales stay uncollected, stock sits unsold, or supplier payables fall due early.',
    keyPoints: [
      'Track invoice issue date and actual cash receipt date separately.',
      'Review overdue receivables weekly instead of waiting for quarter-end.',
      'Watch slow-moving inventory tying up working capital.',
      'Keep business accounts clearly separated from personal household spending.',
    ],
    relatedPath: '/platform/financial-intelligence',
    relatedLabel: 'Financial Intelligence',
  },
  {
    id: 'guide-double-entry',
    category: 'Financial Discipline',
    title: 'Plain-Language Introduction to Double-Entry Bookkeeping',
    summary:
      'Every transaction affects at least two accounts equally—making silent omissions, duplicate entries, and rounding mistakes far easier to spot.',
    keyPoints: [
      'Debits and credits on every posted voucher must always balance exactly.',
      'Posted records should never be deleted silently; correct errors via reversals.',
      'Draft entries stay separate from numbered statutory voucher sequences.',
      'Maintaining clean supporting invoices speeds up audits and reviews.',
    ],
    relatedPath: '/platform/accounting',
    relatedLabel: 'Accounting Foundation',
  },
  {
    id: 'guide-paperwork-hygiene',
    category: 'Compliance',
    title: 'Maintaining Organized Business & Statutory Paperwork',
    summary:
      'Consistent naming, expiry tracking, and backup habits turn tax filings and bank reviews from emergencies into routine checklists.',
    keyPoints: [
      'Group certificates by entity, registration type, and financial year.',
      'Record renewal dates for trade licences, leases, and insurance early.',
      'Keep original vendor bills matched directly to purchase records.',
      'Verify official government notifications rather than relying on forwarded messages.',
    ],
    relatedPath: '/platform/documents',
    relatedLabel: 'Documents Module',
  },
  {
    id: 'guide-capital-readiness',
    category: 'Growth Readiness',
    title: 'Preparing Documentation Before Approaching a Lender or Scheme',
    summary:
      'Funding eligibility depends on lender and agency criteria, never software promises. Complete, consistent records help conversations start seriously.',
    keyPoints: [
      'Ensure business books, bank statements, and statutory returns tell a consistent story.',
      'State clearly how funds will be deployed and how repayments will be generated.',
      'Review current official scheme guidelines before preparing an application.',
      'Avoid sharing sensitive financial files over unsecured informal channels.',
    ],
    relatedPath: '/business-growth-network/funding',
    relatedLabel: 'Funding Section',
  },
];

export const GENERAL_FAQS: readonly FaqEntry[] = [
  {
    question: 'What is VEPARI AI?',
    answer:
      'VEPARI AI — Your AI Co-Founder — is an AI-powered Business Operating System and connected ecosystem designed to support entrepreneurs from exploring an initial idea through establishing, operating, and growing a business.',
  },
  {
    question: 'Is VEPARI AI just accounting software or a chatbot?',
    answer:
      'No. Accounting and contextual AI assistance are only parts of a broader system uniting Business Memory, Financial Intelligence, Credit Intelligence, Operations, Inventory, Tax & Compliance, Documents, Multilingual access, and the four-pillar Business Growth Network.',
  },
  {
    question: 'What is the VEPARI AI Business Growth Network?',
    answer:
      'It is the public ecosystem connected to the operating platform, organized into four interdependent sections: Connect (buyers, suppliers, partners), Guidance (mentorship and advisory), Funding (capital readiness, schemes, loans), and Business Services (formation, licensing, compliance).',
  },
  {
    question: 'Can I log in, create an account, or manage business books on this website?',
    answer:
      'No. This is strictly the official public brand and information website. It contains no login screens, PIN entry, registration workflows, dashboards, or connections to private business applications.',
  },
  {
    question: 'Does VEPARI AI guarantee loans, funding approvals, or government scheme eligibility?',
    answer:
      'No. VEPARI AI is not a lender, credit bureau, or government agency. Decisions regarding credit, grants, subsidies, and statutory registrations belong exclusively to regulated institutions and government authorities.',
  },
  {
    question: 'Are all platform capabilities listed here currently live?',
    answer:
      'No. Every page labels its honest status clearly: Foundation in place, Planned capability, Platform vision, Subject to verification, or Public information.',
  },
  {
    question: 'Which languages are planned or represented in the foundation?',
    answer:
      'The shared multilingual registry models 23 Indian languages including English (India), Tamil (Tier 1 priority), Hindi, and right-to-left scripts such as Urdu, Kashmiri, and Sindhi, progressing through human verification tiers.',
  },
  {
    question: 'How does VEPARI AI handle personal data on this public website?',
    answer:
      'Browsing requires no account and sets no advertising or analytics cookies. Details submitted voluntarily via email or enquiry channels are minimised and covered in the Privacy Policy, which remains subject to legal review prior to commercial launch.',
  },
];

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    term: 'Business Operating System',
    category: 'Operations',
    definition: 'An integrated software foundation linking company identity, records, finances, workflows, and compliance in one coherent structure instead of isolated apps.',
  },
  {
    term: 'Business Memory',
    category: 'Operations',
    definition: 'Persistent organisational context—assumptions, rationale, milestones, and linked evidence—preserved across lifecycle stages.',
  },
  {
    term: 'Double-Entry Bookkeeping',
    category: 'Finance & Tax',
    definition: 'An accounting method where every posted voucher records equal debit and credit totals across ledger accounts, preserving arithmetic integrity.',
  },
  {
    term: 'Working Capital',
    category: 'Finance & Tax',
    definition: 'Cash and short-term operating resources needed to fund day-to-day inventory, supplier payments, and operations before customer payments arrive.',
  },
  {
    term: 'Receivable Ageing',
    category: 'Finance & Tax',
    definition: 'Grouping unpaid customer invoices by how long they have remained overdue (for example, 0–30, 31–60, or 60+ days) to manage credit risk early.',
  },
  {
    term: 'Immutable Voucher',
    category: 'Finance & Tax',
    definition: 'A posted accounting record locked against silent edits or deletion; corrections require traceable cancellations, reversals, or adjustments.',
  },
  {
    term: 'GSTIN',
    category: 'Finance & Tax',
    definition: 'Goods and Services Tax Identification Number issued per state registration in India for businesses registered under GST.',
  },
  {
    term: 'MSME',
    category: 'Business Structure',
    definition: 'Micro, Small, and Medium Enterprises classified under applicable Government of India guidelines; thresholds should always be verified against current official notifications.',
  },
  {
    term: 'Producer Company / Collective',
    category: 'Business Structure',
    definition: 'A member-owned enterprise structure enabling farmers, artisans, or small producers to aggregate output, procurement, and market access.',
  },
  {
    term: 'Entity Separation',
    category: 'Business Structure',
    definition: 'Keeping legal records, bank accounts, tax registrations, and vouchers strictly distinct between different companies or branches.',
  },
  {
    term: 'Capital Readiness',
    category: 'Growth & Ecosystem',
    definition: 'Having accurate financial records, clear deployment plans, and verified supporting documentation prepared before engaging lenders or investors.',
  },
  {
    term: 'Connect / Guidance / Funding / Business Services',
    category: 'Growth & Ecosystem',
    definition: 'The four interconnected public-facing pillars of the VEPARI AI Business Growth Network linking relationships, advisory, capital readiness, and statutory paperwork.',
  },
];

export const PROJECT_UPDATES: readonly UpdateEntry[] = [
  {
    slug: 'public-brand-website-established',
    category: 'product-updates',
    dateLabel: 'Foundation Milestone',
    area: 'Public Website',
    title: 'Official VEPARI AI Public Brand Website Established',
    summary:
      'Multi-page public website architecture established across 69 dedicated informational routes with persistent collapsible sidebar navigation, heritage typography, technical SEO files, and strict public/private boundary separation.',
    statusNote: 'Domain connection, legal counsel review, and production deployment remain pending owner review.',
    details: [
      'Covers the complete public information architecture across Overview, Platform (14 routes), Business Journey (6 routes), Business Growth Network (5 routes), Business Solutions (8 routes), Resources & Library (11 routes), News & Updates (5 routes plus article views), About (7 routes), Contact (5 routes), and Legal & Trust (7 routes).',
      'Preserves the Atmospheric Heritage Depth visual system, light and Espresso dark themes, official Lora / Cinzel / Noto Sans Tamil / IBM Plex Mono typography, and verified PNG brand assets.',
      'Maintains a strict public-only boundary: zero login screens, account creation flows, private dashboards, analytics trackers, or fabricated operational claims.',
    ],
  },
  {
    slug: 'brand-png-assets-verified',
    category: 'product-updates',
    dateLabel: 'Foundation Milestone',
    area: 'Brand Assets',
    title: 'Supplied PNG Brand Assets Verified Byte-for-Byte',
    summary:
      'Supplied App Icon and Brand Guideline PNG files have been preserved untouched and verified via SHA-256 checksums. Master WEBP files remain unresolved pending owner supply or formal blueprint amendment.',
    statusNote: 'Verified PNG derivatives in place; original WEBP masters awaited.',
    details: [
      'Supplied PNG brand assets remain unmodified and are referenced directly without redrawing, resizing, or lossy recompression.',
      'Original master WEBP files remain tracked as an open Phase 1 requirement until the project owner supplies the source masters or formally amends the specification.',
      'No placeholder SVG marks or synthetic logos replace the official supplied brand artwork.',
    ],
  },
  {
    slug: 'monorepo-and-immutable-ledger-foundation',
    category: 'product-updates',
    dateLabel: 'Foundation Milestone',
    area: 'Technical Foundation',
    title: 'Monorepo, Shared Contracts & Immutable Ledger Schema Prepared',
    summary:
      'pnpm v10 workspace, 23-language shared registry, NestJS 12 ESM health foundation, and MySQL 8.4 relational schema with composite tenant keys and immutability triggers prepared locally.',
    statusNote: 'Live MySQL 8.4 trigger verification requires GitHub Actions or an external MySQL 8.4 server.',
    details: [
      'Workspace separates the public web application from shared language metadata and backend service foundations without leaking private logic into the public bundle.',
      'Shared multilingual registry models 23 Indian languages including English (India), Tamil (Tier 1 priority), Hindi, and right-to-left scripts such as Urdu, Kashmiri, and Sindhi.',
      'Database immutability constraints and trigger verification remain pending execution against a live MySQL 8.4 instance in continuous integration.',
    ],
  },
];

