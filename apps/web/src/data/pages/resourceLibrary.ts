import type { ResourceTopicPageData } from '../../types/site.ts';

const REVIEW_DATE = '2026-12-21';

export const RESOURCE_TOPIC_PAGES: Readonly<Record<string, ResourceTopicPageData>> = {
  '/resources/entrepreneurship': {
    path: '/resources/entrepreneurship',
    title: 'Entrepreneurship Library',
    seoTitle: 'Entrepreneurship Resources — Planning & Business Foundations | VEPARI AI',
    seoDescription:
      'Educational guidance on validating a business idea, selecting an entity structure with qualified advice, planning operations, and navigating early growth in India.',
    kicker: 'Resources · Entrepreneurship',
    intro:
      'Foundational reading for aspiring founders and operating owners building disciplined habits across customer discovery, legal structure, pricing, and team transitions.',
    sections: [
      {
        heading: 'From Idea Exploration to Evidence',
        body: [
          'Strong enterprises rarely begin with a finalised logo or expensive lease. They begin by confirming whether real customers face a recurring problem, what they currently pay to solve it, and whether the unit economics leave room for overhead and cash reserves.',
        ],
        bullets: [
          'Document customer pain points from direct conversations rather than assumptions.',
          'Separate one-time setup investments from monthly fixed operating costs.',
          'Test pricing and delivery logistics on a small, bounded batch before committing large capital.',
          'Record every key decision and assumption inside a plain-language operating notebook.',
        ],
      },
      {
        heading: 'Formalisation and Structure Decisions',
        body: [
          'India supports multiple legal forms—sole proprietorship, partnership, LLP, private limited company, one person company, producer companies, and cooperatives. Each carries distinct liability, taxation, governance, and compliance obligations that should be confirmed with a qualified Chartered Accountant or Company Secretary.',
        ],
        bullets: [
          'Confirm ownership splits, decision rights, and exit terms in writing early.',
          'Maintain a dedicated business bank account even for small solo operations.',
          'Check sector-specific local municipal, food, labour, or environmental licences before launch.',
        ],
      },
    ],
    sources: [
      {
        name: 'Udyam Registration Portal',
        authority: 'Ministry of Micro, Small and Medium Enterprises, Government of India',
        url: 'https://udyamregistration.gov.in/',
        domain: 'udyamregistration.gov.in',
        scope: 'Official zero-fee portal for MSME Udyam registration and classification verification.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Ministry of MSME Official Portal',
        authority: 'Government of India',
        url: 'https://msme.gov.in/',
        domain: 'msme.gov.in',
        scope: 'Official ministry notices, policy circulars, guidelines, and institutional directory.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Startup India Hub',
        authority: 'Department for Promotion of Industry and Internal Trade (DPIIT)',
        url: 'https://www.startupindia.gov.in/',
        domain: 'startupindia.gov.in',
        scope: 'Official DPIIT recognition guidance, learning modules, and national programme updates.',
        reviewedDate: REVIEW_DATE,
      },
    ],
    sourceDisclaimer:
      'External portal links are provided strictly for independent verification. VEPARI AI is not affiliated with any government agency, and statutory criteria or portal workflows must always be verified directly on the official domain.',
    relatedLinks: [
      {
        label: 'Explore Stage Guide',
        path: '/business-journey/explore',
        summary: 'Structured questions to test an idea before spending setup capital.',
      },
      {
        label: 'Establish Stage Guide',
        path: '/business-journey/establish',
        summary: 'Practical considerations for setting up registrations and banking hygiene.',
      },
      {
        label: 'Aspiring Entrepreneurs',
        path: '/solutions/aspiring-entrepreneurs',
        summary: 'How the VEPARI AI vision supports first-time founders.',
      },
      {
        label: 'Business Guides',
        path: '/resources/business-guides',
        summary: 'Filterable checklists covering validation, books, and paperwork.',
      },
    ],
  },

  '/resources/finance-and-accounting': {
    path: '/resources/finance-and-accounting',
    title: 'Finance & Accounting Resources',
    seoTitle: 'Finance & Accounting Resources — Cash, Ledgers & Discipline | VEPARI AI',
    seoDescription:
      'Educational overview of double-entry bookkeeping, working capital, cash-versus-profit reading, receivable ageing, and audit-ready documentation habits.',
    kicker: 'Resources · Finance & Accounting',
    intro:
      'Plain-language financial foundations explaining how accurate books protect cash flow, simplify statutory filings, and support informed operating decisions.',
    sections: [
      {
        heading: 'Core Financial Habits for Growing Businesses',
        body: [
          'Sound accounting is not reserved for year-end tax filing. Keeping transactions classified accurately week by week gives owners early warning before overdue receivables, slow-moving stock, or short-term supplier bills strain cash.',
        ],
        bullets: [
          'Post every sale, purchase, receipt, and payment against balanced double-entry accounts.',
          'Review cash on hand, bank balances, and receivable ageing separately from net profit.',
          'Keep posted records immutable; correct mistakes through traceable reversal or adjustment entries.',
          'Reconcile bank statements and tax ledgers on a regular monthly cadence.',
        ],
      },
      {
        heading: 'Working With Qualified Professionals',
        body: [
          'Educational guides and software architecture help owners ask sharper questions and keep cleaner evidence. Statutory audits, tax positions, financial statement sign-offs, and valuation work always require qualified accounting and tax professionals.',
        ],
      },
    ],
    sources: [
      {
        name: 'Goods and Services Tax Portal',
        authority: 'Goods and Services Tax Network (GSTN)',
        url: 'https://www.gst.gov.in/',
        domain: 'gst.gov.in',
        scope: 'Official portal for GST registration, return filing schedules, advisories, and verification.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Income Tax e-Filing Portal',
        authority: 'Income Tax Department, Government of India',
        url: 'https://www.incometax.gov.in/',
        domain: 'incometax.gov.in',
        scope: 'Official income tax return filing, TDS resources, and statutory taxpayer circulars.',
        reviewedDate: REVIEW_DATE,
      },
    ],
    sourceDisclaimer:
      'This page provides general educational information only and does not constitute accounting, tax, or audit advice. Always confirm current filing procedures and statutory provisions on official government portals or with a qualified professional.',
    relatedLinks: [
      {
        label: 'Accounting Foundation',
        path: '/platform/accounting',
        summary: 'Architectural principles behind immutable, balanced double-entry ledgers.',
      },
      {
        label: 'Financial Intelligence',
        path: '/platform/financial-intelligence',
        summary: 'How cash flow, margins, and working capital indicators fit together.',
      },
      {
        label: 'Glossary',
        path: '/resources/glossary',
        summary: 'Concise definitions for working capital, GSTIN, and receivable ageing.',
      },
      {
        label: 'Compliance Resources',
        path: '/resources/compliance',
        summary: 'Authoritative statutory portals and record-retention guidance.',
      },
    ],
  },

  '/resources/banking-and-credit': {
    path: '/resources/banking-and-credit',
    title: 'Banking & Credit Resources',
    seoTitle: 'Banking & Credit Resources — Capital Readiness | VEPARI AI',
    seoDescription:
      'Understand business banking hygiene, credit documentation readiness, and official Indian MSME financing institutions. VEPARI AI is not a lender or credit bureau.',
    kicker: 'Resources · Banking & Credit',
    intro:
      'Clear preparation guidance for business banking separation, credit statement discipline, and verifying official financing institutions independently.',
    sections: [
      {
        heading: 'Separating Business Banking From Personal Funds',
        body: [
          'Mixing household expenses with supplier payments makes it nearly impossible to evaluate real operating margins or respond cleanly to a bank review. A dedicated current account, matched consistently to accounting books, forms the baseline for every credit conversation.',
        ],
        bullets: [
          'Route customer receipts and supplier payments through verifiable business banking channels.',
          'Match bank charges, loan EMIs, and interest deductions to their exact ledger categories.',
          'Avoid sharing online banking credentials, OTPs, or PINs with third parties.',
        ],
      },
      {
        heading: 'What Lenders Typically Evaluate',
        body: [
          'Credit decisions belong strictly to regulated banks and NBFCs. VEPARI AI never guarantees loan approvals, interest rates, or credit limits. Preparing coherent, up-to-date records—rather than relying on last-minute summaries—helps founders approach regulated institutions transparently.',
        ],
        bullets: [
          'Consistency between accounting books, bank statements, and statutory tax returns.',
          'A clear explanation of how borrowed funds will be used and repaid from operating cash flow.',
          'Verified identity, registration, lease, and collateral documentation stored securely.',
        ],
      },
    ],
    sources: [
      {
        name: 'SIDBI Official Portal',
        authority: 'Small Industries Development Bank of India',
        url: 'https://www.sidbi.in/',
        domain: 'sidbi.in',
        scope: 'Official MSME development finance institution schemes, circulars, and partner information.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'MUDRA Official Portal',
        authority: 'Micro Units Development & Refinance Agency Ltd.',
        url: 'https://www.mudra.org.in/',
        domain: 'mudra.org.in',
        scope: 'Official information on micro-enterprise refinancing initiatives and participating institutions.',
        reviewedDate: REVIEW_DATE,
      },
    ],
    sourceDisclaimer:
      'VEPARI AI is not a bank, lender, broker, or credit bureau. Product terms, interest rates, collateral requirements, and eligibility criteria change over time and must always be verified directly with regulated institutions.',
    relatedLinks: [
      {
        label: 'Credit Intelligence',
        path: '/platform/credit-intelligence',
        summary: 'Planned readiness indicators and receivables awareness.',
      },
      {
        label: 'Banking Module',
        path: '/platform/banking',
        summary: 'Planned statement reconciliation and cash tracking principles.',
      },
      {
        label: 'Funding Pillar',
        path: '/business-growth-network/funding',
        summary: 'Overview of capital readiness inside the Business Growth Network.',
      },
      {
        label: 'Government Schemes',
        path: '/resources/government-schemes',
        summary: 'Official government portals for verifying public programmes.',
      },
    ],
  },

  '/resources/government-schemes': {
    path: '/resources/government-schemes',
    title: 'Government Schemes Directory',
    seoTitle: 'Government Schemes — Official Verification Portals | VEPARI AI',
    seoDescription:
      'Verified links to official Government of India portals for MSME registration, startup recognition, and institutional finance—without fabricated eligibility thresholds.',
    kicker: 'Resources · Government Schemes',
    intro:
      'A verification-first index pointing directly to authoritative official government domains. VEPARI AI does not publish unverified subsidy amounts, eligibility cut-offs, or third-party application agents.',
    sections: [
      {
        heading: 'How to Verify Any Scheme Safely',
        body: [
          'Public schemes, subsidy windows, interest subventions, and state-level incentives are revised periodically via official gazette notifications and ministry circulars. Forwarded messages, outdated blogs, or unofficial fee-charging websites frequently misstate rules.',
        ],
        bullets: [
          'Confirm the website ends in an authentic official domain such as .gov.in or .in before uploading documents.',
          'Check the publication date and applicability window of the latest ministry circular.',
          'Confirm whether an application is direct and zero-fee before engaging intermediaries.',
          'Validate eligibility requirements against your entity structure, sector, and state with a qualified advisor.',
        ],
      },
    ],
    sources: [
      {
        name: 'Ministry of MSME',
        authority: 'Government of India',
        url: 'https://msme.gov.in/',
        domain: 'msme.gov.in',
        scope: 'Central MSME policy announcements, schemes booklet, and official notifications.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Udyam Registration',
        authority: 'Ministry of MSME, Government of India',
        url: 'https://udyamregistration.gov.in/',
        domain: 'udyamregistration.gov.in',
        scope: 'Official MSME classification and Udyam registration portal.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Startup India',
        authority: 'DPIIT, Ministry of Commerce and Industry',
        url: 'https://www.startupindia.gov.in/',
        domain: 'startupindia.gov.in',
        scope: 'Official DPIIT recognition portal and central/state programme finder.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'SIDBI',
        authority: 'Small Industries Development Bank of India',
        url: 'https://www.sidbi.in/',
        domain: 'sidbi.in',
        scope: 'Institutional refinance and credit-linked MSME support programmes.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'MUDRA',
        authority: 'Micro Units Development & Refinance Agency Ltd.',
        url: 'https://www.mudra.org.in/',
        domain: 'mudra.org.in',
        scope: 'Official information on micro-enterprise refinancing frameworks.',
        reviewedDate: REVIEW_DATE,
      },
    ],
    sourceDisclaimer:
      'No eligibility thresholds, grant amounts, or approval timelines are published on this page because statutory parameters change frequently. Verify current rules exclusively on the official portals listed above.',
    relatedLinks: [
      {
        label: 'Banking & Credit Resources',
        path: '/resources/banking-and-credit',
        summary: 'Documentation readiness before approaching regulated lenders.',
      },
      {
        label: 'Funding Pillar',
        path: '/business-growth-network/funding',
        summary: 'Capital readiness philosophy within the Growth Network.',
      },
      {
        label: 'Business Services Pillar',
        path: '/business-growth-network/business-services',
        summary: 'Formation, registration, and statutory documentation context.',
      },
      {
        label: 'Compliance Resources',
        path: '/resources/compliance',
        summary: 'Direct links to tax, corporate affairs, and labour portals.',
      },
    ],
  },

  '/resources/compliance': {
    path: '/resources/compliance',
    title: 'Compliance & Statutory Portals',
    seoTitle: 'Compliance Resources — Official Statutory Portals | VEPARI AI',
    seoDescription:
      'Authoritative Indian tax, corporate filing, and statutory compliance portals alongside practical document hygiene guidelines.',
    kicker: 'Resources · Compliance',
    intro:
      'Reliable compliance begins with organized primary records and direct verification against official statutory authorities—never informal summaries.',
    sections: [
      {
        heading: 'Maintaining an Audit-Ready Paper Trail',
        body: [
          'Statutory obligations depend on entity type, turnover, state registrations, workforce size, and sector. Organizing core evidence continuously avoids last-minute scrambling around filing deadlines or institutional reviews.',
        ],
        bullets: [
          'Store incorporation, registration, lease, and licence certificates indexed by entity and financial year.',
          'Track renewal and statutory due dates independently with written reminders ahead of time.',
          'Match filed returns directly back to locked accounting vouchers and original invoices.',
          'Confirm every filing requirement with a qualified Chartered Accountant, Company Secretary, or legal advisor.',
        ],
      },
    ],
    sources: [
      {
        name: 'Goods and Services Tax Portal',
        authority: 'GSTN',
        url: 'https://www.gst.gov.in/',
        domain: 'gst.gov.in',
        scope: 'Official GST registration, filings, notices, and taxpayer advisories.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Income Tax e-Filing Portal',
        authority: 'Income Tax Department, Government of India',
        url: 'https://www.incometax.gov.in/',
        domain: 'incometax.gov.in',
        scope: 'Official income tax filing, TDS compliance, and PAN/TAN services.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Ministry of Corporate Affairs',
        authority: 'Government of India',
        url: 'https://www.mca.gov.in/',
        domain: 'mca.gov.in',
        scope: 'Official portal for companies and LLPs—incorporation, filings, and public master data.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Employees’ Provident Fund Organisation',
        authority: 'Ministry of Labour & Employment',
        url: 'https://www.epfindia.gov.in/',
        domain: 'epfindia.gov.in',
        scope: 'Official provident fund employer and member compliance resources.',
        reviewedDate: REVIEW_DATE,
      },
      {
        name: 'Employees’ State Insurance Corporation',
        authority: 'Ministry of Labour & Employment',
        url: 'https://www.esic.gov.in/',
        domain: 'esic.gov.in',
        scope: 'Official social security registration and employer compliance portal.',
        reviewedDate: REVIEW_DATE,
      },
    ],
    sourceDisclaimer:
      'External portal listings are informational references reviewed on the stated date and do not constitute legal or tax advice. Statutory applicability must be verified directly with the relevant authority and qualified professionals.',
    relatedLinks: [
      {
        label: 'Tax and Compliance Module',
        path: '/platform/tax-and-compliance',
        summary: 'Planned calendar, checklist, and reconciliation principles.',
      },
      {
        label: 'Documents Module',
        path: '/platform/documents',
        summary: 'Evidence storage and expiry-tracking design intent.',
      },
      {
        label: 'Data Protection Notice',
        path: '/data-protection',
        summary: 'Public website privacy posture and DPDP Act 2023 awareness draft.',
      },
      {
        label: 'Security',
        path: '/security',
        summary: 'Security principles governing this public website.',
      },
    ],
  },

  '/resources/templates': {
    path: '/resources/templates',
    title: 'Templates & Checklists',
    seoTitle: 'Templates & Checklists — Forthcoming Resource Catalogue | VEPARI AI',
    seoDescription:
      'Planned catalogue of practical business checklists and planning templates. Files will be published for download only after editorial and legal review.',
    kicker: 'Resources · Templates',
    intro:
      'A transparent catalogue of planned checklists and worksheets. No downloadable files are published yet—each template will become available only after editorial accuracy and professional review.',
    sections: [
      {
        heading: 'Publication Standard',
        body: [
          'Blank templates carrying inaccurate tax assumptions or outdated statutory fields create real risk for small businesses. Every entry below is listed honestly as forthcoming until reviewed and approved for public release.',
        ],
      },
    ],
    templates: [
      {
        id: 'tpl-idea-validation',
        category: 'Planning',
        title: 'Idea Validation & Unit Cost Worksheet',
        purpose: 'Record target customer assumptions, one-time setup expenses, recurring fixed costs, and pricing sensitivity before registering an entity.',
        status: 'Forthcoming',
        plannedFormat: 'Printable PDF & Spreadsheet',
      },
      {
        id: 'tpl-cash-tracker',
        category: 'Finance',
        title: 'Weekly Cash-In / Cash-Out Ledger Sheet',
        purpose: 'Track actual bank movements separately from credit sales and overdue payables during early-stage operations.',
        status: 'Forthcoming',
        plannedFormat: 'Spreadsheet',
      },
      {
        id: 'tpl-compliance-calendar',
        category: 'Compliance',
        title: 'Document Renewal & Filing Reminder Checklist',
        purpose: 'Log licences, leases, insurance renewals, and statutory dates verified with a qualified advisor.',
        status: 'Forthcoming',
        plannedFormat: 'Checklist PDF',
      },
      {
        id: 'tpl-lender-dossier',
        category: 'Funding Readiness',
        title: 'Capital Readiness Document Index',
        purpose: 'Organise financial statements, registration certificates, and deployment rationale prior to institutional discussions.',
        status: 'Forthcoming',
        plannedFormat: 'Index PDF',
      },
    ],
    relatedLinks: [
      {
        label: 'Business Guides',
        path: '/resources/business-guides',
        summary: 'Read written checklists available right now in the browser.',
      },
      {
        label: 'Knowledge Centre',
        path: '/resources/knowledge-centre',
        summary: 'Curated reading tracks across platform and lifecycle concepts.',
      },
      {
        label: 'Glossary',
        path: '/resources/glossary',
        summary: 'Plain-language definitions for financial and structural terms.',
      },
      {
        label: 'Contact Support',
        path: '/contact/support',
        summary: 'Suggest a checklist or report outdated public information.',
      },
    ],
  },
};
