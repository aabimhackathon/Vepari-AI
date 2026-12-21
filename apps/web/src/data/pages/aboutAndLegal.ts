import type { StructuredPageContent } from '../../types/site.ts';

export const ABOUT_AND_LEGAL_PAGES: Record<string, StructuredPageContent> = {
  '/about': {
    path: '/about',
    section: 'About',
    title: 'About VEPARI AI',
    seoTitle: 'About VEPARI AI — Your AI Co-Founder',
    seoDescription:
      'Learn about VEPARI AI’s purpose, design philosophy, and commitment to transparent, grounded technology for Indian entrepreneurs.',
    kicker: 'Organisation Overview',
    status: 'Public information',
    statusNote:
      'Verified organisational details are published here; formal entity registration, office address, and team biographies will be added only after owner verification.',
    intro:
      'VEPARI AI — Your AI Co-Founder — is conceived as an intelligent Business Operating System and connected ecosystem for Indian entrepreneurs. Its core belief is straightforward: every small business deserves clear records, practical understanding, and structured access to growth opportunities.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'About' }],
    highlights: [
      {
        index: '01',
        title: 'Vision and Mission',
        path: '/about/vision-and-mission',
        status: 'Public information',
        summary: 'Why we focus on lifelong entrepreneurial support rather than standalone tools.',
      },
      {
        index: '02',
        title: 'Our Approach',
        path: '/about/our-approach',
        status: 'Public information',
        summary: 'Deterministic financial integrity, human oversight, regional languages, and honest scope.',
      },
      {
        index: '03',
        title: 'Our Story',
        path: '/about/our-story',
        status: 'Public information',
        summary: 'How VEPARI AI evolved from recognising business fragmentation into a connected architecture.',
      },
      {
        index: '04',
        title: 'Our Philosophy',
        path: '/about/our-philosophy',
        status: 'Public information',
        summary: 'The principles governing clarity, humility, language dignity, and trust.',
      },
      {
        index: '05',
        title: 'Impact',
        path: '/about/impact',
        status: 'Public information',
        summary: 'Intended outcomes measured transparently once real adoption begins—never fabricated metrics.',
      },
      {
        index: '06',
        title: 'Team',
        path: '/about/team',
        status: 'Subject to verification',
        summary: 'Verified leadership and contributor profiles will appear only once formally approved.',
      },
      {
        index: '07',
        title: 'Contact',
        path: '/contact',
        status: 'Public information',
        summary: 'Reach VEPARI AI directly through verified topic-specific enquiry channels.',
      },
    ],
    sections: [
      {
        heading: 'Grounded in Authenticity',
        body: [
          'The official VEPARI AI identity pairs warm heritage design tones with disciplined engineering. Across every public page, we deliberately exclude fabricated testimonials, unverified user counts, invented partnerships, and unsupported awards.',
          'Our guiding motto remains simple: See. Understand. Grow. — in Tamil: பார். புரிந்து கொள். வளர.',
        ],
      },
      {
        heading: 'Information Pending Owner Supply',
        body: [
          'Corporate entity name and CIN/registration number, registered physical address, telephone support line, leadership biographies, and verified social media profiles are intentionally omitted until formally supplied and verified by the project owner.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Updates', path: '/updates', summary: 'Factual engineering and public website milestones.' },
      { label: 'Security', path: '/security', summary: 'Repository and architecture security standards.' },
    ],
    nextStep: {
      heading: 'Read the guiding direction',
      description: 'Explore VEPARI AI’s Vision and Mission in full.',
      primaryLabel: 'Vision and Mission',
      primaryPath: '/about/vision-and-mission',
      secondaryLabel: 'Contact Us',
      secondaryPath: '/contact',
    },
  },

  '/about/vision-and-mission': {
    path: '/about/vision-and-mission',
    section: 'About',
    title: 'Vision and Mission',
    seoTitle: 'Vision and Mission — VEPARI AI',
    seoDescription:
      'Read the vision and mission behind VEPARI AI: making structured business intelligence, operations, and ecosystem access approachable across India.',
    kicker: 'About · Purpose',
    status: 'Public information',
    statusNote: 'Foundational product purpose; no unsupported projections or timelines implied.',
    intro:
      'Across India, millions of capable founders run resilient businesses while navigating fragmented tools, confusing statutory rules, and unequal access to mentorship or capital preparation. VEPARI AI exists to close that practical gap.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Vision and Mission' },
    ],
    sections: [
      {
        heading: 'Vision',
        body: [
          'To create a trusted, multilingual business ecosystem where any Indian entrepreneur—whether testing a first idea, formalising a livelihood, or coordinating multiple companies—can understand their business clearly and pursue sustainable growth.',
        ],
      },
      {
        heading: 'Mission',
        body: ['Four practical commitments guide every architectural decision:'],
        bullets: [
          'Unify fragmented workflows inside one coherent Business Operating System.',
          'Keep financial truth deterministic, auditable, and strictly tenant-isolated.',
          'Pair everyday software with the four pillars of the Business Growth Network: Connect, Guidance, Funding, and Business Services.',
          'Communicate transparently in plain, regionally accessible language without hype or false guarantees.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Our Approach', path: '/about/our-approach', summary: 'How engineering and design translate vision into discipline.' },
      { label: 'Business Journey', path: '/business-journey', summary: 'Explore, Establish, Operate, and Grow.' },
    ],
    nextStep: {
      heading: 'See how we build',
      description: 'Review the engineering, verification, and honesty principles behind VEPARI AI.',
      primaryLabel: 'Next: Our Approach',
      primaryPath: '/about/our-approach',
      secondaryLabel: 'Back to About',
      secondaryPath: '/about',
    },
  },

  '/about/our-approach': {
    path: '/about/our-approach',
    section: 'About',
    title: 'Our Approach',
    seoTitle: 'Our Approach — Engineering & Design Principles | VEPARI AI',
    seoDescription:
      'Understand VEPARI AI’s approach to deterministic accounting, human-reviewed AI, open honesty on roadmap status, and inclusive performance.',
    kicker: 'About · Principles',
    status: 'Public information',
    statusNote: 'Core architectural standards documented across the VEPARI AI foundation.',
    intro:
      'Software meant to support livelihoods cannot cut corners on arithmetic, privacy, or honesty. Our approach treats clarity, durability, and verifiability as higher priorities than speed of hype.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Our Approach' },
    ],
    sections: [
      {
        heading: '1. Deterministic Math, Bounded AI',
        body: [
          'Money, tax calculations, and audit logs belong inside strict relational constraints and deterministic code—never improvised by generative language models. AI serves to explain, summarise, draft, and surface questions for human confirmation.',
        ],
      },
      {
        heading: '2. Explicit Status Over Premature Claims',
        body: [
          'We clearly distinguish foundations already built, planned modules awaiting implementation, longer-term vision, and integrations subject to external verification.',
        ],
      },
      {
        heading: '3. Lightweight & Inclusive Access',
        body: [
          'Because entrepreneurs access business tools across entry-level smartphones and uneven mobile networks, interfaces prioritise restrained visual craft, readable typography, minimal scripts, and accessible keyboard/screen-reader navigation.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Security', path: '/security', summary: 'Twenty essential security checks and public-repo rules.' },
      { label: 'Accessibility', path: '/accessibility', summary: 'WCAG 2.2 AA design commitments.' },
    ],
    nextStep: {
      heading: 'Review our impact principles',
      description: 'Read how VEPARI AI approaches impact responsibly without invented statistics.',
      primaryLabel: 'Next: Impact',
      primaryPath: '/about/impact',
      secondaryLabel: 'Back to About',
      secondaryPath: '/about',
    },
  },

  '/about/impact': {
    path: '/about/impact',
    section: 'About',
    title: 'Impact',
    seoTitle: 'Impact Principles — VEPARI AI',
    seoDescription:
      'Learn the practical impact goals VEPARI AI is designed to support across Indian micro, small, and collective enterprises without fabricated metrics.',
    kicker: 'About · Outcomes',
    status: 'Public information',
    statusNote: 'No customer counts, revenue uplift percentages, or impact metrics are claimed prior to verified live deployment and measurement.',
    intro:
      'Meaningful impact in small business infrastructure is measured in saved owner hours, fewer avoidable compliance mistakes, clearer cash decisions, and fairer readiness for credit and partnerships—not vanity download counters.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Impact' },
    ],
    sections: [
      {
        heading: 'Intended Areas of Contribution',
        body: ['Once operational phases launch and are independently evaluated, VEPARI AI intends to track real outcomes across:'],
        bullets: [
          'Reduced fragmentation across daily records, bills, and statutory paperwork.',
          'Greater regional-language comprehension of business finance and obligations.',
          'Stronger pre-launch evaluation so aspiring founders avoid avoidable early mistakes.',
          'Clearer record completeness when approaching mentors, banks, or professional advisors.',
        ],
      },
      {
        heading: 'Zero Fabricated Numbers',
        body: [
          'No impact statistics, beneficiary counts, or financial outcome figures are published here today because the platform has not yet launched commercially. Real figures will be published only with methodology, timeframe, and source verification.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Solutions', path: '/solutions', summary: 'Seven business categories VEPARI AI aims to serve.' },
      { label: 'Contact', path: '/contact', summary: 'Connect with VEPARI AI for constructive feedback.' },
    ],
    nextStep: {
      heading: 'Get in touch',
      description: 'Have questions about VEPARI AI’s public documentation or roadmap?',
      primaryLabel: 'Visit Contact Page',
      primaryPath: '/contact',
      secondaryLabel: 'Explore Platform',
      secondaryPath: '/platform',
    },
  },

  '/privacy-policy': {
    path: '/privacy-policy',
    section: 'Legal & Trust',
    title: 'Privacy Policy',
    seoTitle: 'Privacy Policy — VEPARI AI Public Website',
    seoDescription:
      'Review how the VEPARI AI public informational website handles personal data, DPDP considerations, contact enquiries, retention, and legal-review disclosures.',
    kicker: 'Legal & Trust · Draft Subject to Legal Review',
    status: 'Subject to verification',
    statusNote:
      'This draft describes the current public informational website accurately and requires review by qualified Indian legal counsel (including under the Digital Personal Data Protection Act, 2023) before commercial launch.',
    intro:
      'This Privacy Policy applies exclusively to the public VEPARI AI brand and information website. It does not govern any future separate authenticated business application, which will publish its own dedicated privacy notice.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Privacy Policy' }],
    sections: [
      {
        heading: '1. Data Collected on This Public Website',
        body: [
          'Browsing informational pages does not require account creation, login, or payment details. This website does not collect PAN, Aadhaar, GSTIN, bank credentials, PINs, or financial ledgers.',
          'If you choose to email us directly or use the enquiry form (once connected to a server endpoint), the minimum information you provide—name, email address, enquiry topic, and message—is used solely to respond to your enquiry.',
        ],
      },
      {
        heading: '2. Purpose, Legal Basis & Consent',
        body: [
          'Enquiry data is processed strictly for responding to the specific request you initiated, grounded in your explicit consent or voluntary submission. Under India’s Digital Personal Data Protection Act, 2023 (DPDP Act), formal notice wording, consent-withdrawal mechanics, and Data Fiduciary registration/entity disclosures require review and completion by legal counsel once the operating legal entity is verified.',
        ],
      },
      {
        heading: '3. Third-Party Services & Hosting',
        body: [
          'This website loads web fonts (`Cinzel`, `Lora`, `Noto Sans Tamil`, `IBM Plex Mono`) from Google Fonts for typography consistency. No advertising pixels, behavioural tracking scripts, or third-party analytics SDKs are installed on this site.',
          'Standard web hosting infrastructure may temporarily process technical connection metadata (such as IP address and user agent) strictly for delivery and security operations.',
        ],
      },
      {
        heading: '4. Retention, Security & Data Subject Rights',
        body: [
          'Contact enquiries are intended to be retained only as long as reasonably required to address the request or satisfy applicable legal obligations. You may request access, correction, or deletion of personal contact details you voluntarily submitted by writing to `aabim.hackathon@gmail.com`.',
          'Technical safeguards include avoiding frontend secret exposure, disabling production source maps, input validation, and strict public/private boundary separation.',
        ],
      },
      {
        heading: '5. Grievance Contact (Interim)',
        body: [
          'Interim privacy and grievance enquiries may be directed to `aabim.hackathon@gmail.com` with subject line `[PRIVACY] VEPARI AI`. Formal Grievance Officer name, legal entity identity, and statutory postal address must be published prior to production launch.',
        ],
      },
    ],
    caveats: [
      'A published policy page does not by itself certify statutory compliance; qualified Indian legal counsel review is required before launch.',
      'Check applicable rules if targeting visitors outside India.',
    ],
    relatedLinks: [
      { label: 'Cookie Policy', path: '/cookie-policy', summary: 'Audit of browser storage, fonts, and tracking technologies.' },
      { label: 'Terms and Conditions', path: '/terms-and-conditions', summary: 'Conditions governing use of this public website.' },
    ],
    nextStep: {
      heading: 'Review site terms',
      description: 'Read the Terms and Conditions applicable to browsing VEPARI AI public pages.',
      primaryLabel: 'Terms and Conditions',
      primaryPath: '/terms-and-conditions',
      secondaryLabel: 'Contact Us',
      secondaryPath: '/contact',
    },
  },

  '/terms-and-conditions': {
    path: '/terms-and-conditions',
    section: 'Legal & Trust',
    title: 'Terms and Conditions',
    seoTitle: 'Terms and Conditions — VEPARI AI Public Website',
    seoDescription:
      'Terms governing use of the VEPARI AI public informational website, intellectual property, disclaimers, and matters requiring legal review.',
    kicker: 'Legal & Trust · Draft Subject to Legal Review',
    status: 'Subject to verification',
    statusNote:
      'Contracting legal entity name, registered address, dispute-resolution forum, and governing jurisdiction require owner supply and qualified legal review prior to launch.',
    intro:
      'By browsing this public informational website of VEPARI AI, you agree to use its content lawfully and recognise that all platform descriptions are informational rather than binding commercial, financial, tax, or legal offers.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Terms and Conditions' }],
    sections: [
      {
        heading: '1. Informational Scope',
        body: [
          'This website describes VEPARI AI’s architecture, planned capabilities, and ecosystem vision. Features labelled as planned, platform vision, or subject to verification are not yet generally available and may evolve prior to release.',
        ],
      },
      {
        heading: '2. Intellectual Property',
        body: [
          'The VEPARI AI name, wordmark, official monogram/mandala artwork, original editorial prose, and bespoke architectural diagrams remain protected intellectual property. No proprietary licence is waived by viewing this public website.',
        ],
      },
      {
        heading: '3. No Professional Advice or Guaranteed Outcomes',
        body: [
          'Content published here does not constitute legal, Chartered Accountancy, tax, investment, credit, or lending advice. VEPARI AI never guarantees funding approvals, government scheme eligibility, registration clearances, or commercial outcomes.',
        ],
      },
      {
        heading: '4. Acceptable Use & External Links',
        body: [
          'Visitors may not attempt to disrupt website availability, bypass security boundaries, misrepresent VEPARI AI affiliation, or scrape content unlawfully. Any links to external official resources are provided for convenience without control over third-party availability or policies.',
        ],
      },
      {
        heading: '5. Limitation of Liability & Governing Law',
        body: [
          'To the maximum extent permitted by applicable law, this informational website is provided “as is” without warranties of uninterrupted availability or completeness. Formal limitation clauses, contracting entity details, and Indian court/arbitration jurisdiction remain subject to qualified legal counsel review before commercial release.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Privacy Policy', path: '/privacy-policy', summary: 'How visitor enquiries and technical data are handled.' },
      { label: 'Refund Policy', path: '/refund-policy', summary: 'Scope clarification because no public sales occur here.' },
    ],
    nextStep: {
      heading: 'Review cookie & storage audit',
      description: 'See why this public website avoids unnecessary tracking cookies and consent popups.',
      primaryLabel: 'Cookie Policy',
      primaryPath: '/cookie-policy',
      secondaryLabel: 'Back to Home',
      secondaryPath: '/',
    },
  },

  '/cookie-policy': {
    path: '/cookie-policy',
    section: 'Legal & Trust',
    title: 'Cookie Policy',
    seoTitle: 'Cookie Policy — VEPARI AI Public Website',
    seoDescription:
      'Transparent audit of cookies, tracking scripts, and browser storage on the VEPARI AI public informational website.',
    kicker: 'Legal & Trust',
    status: 'Public information',
    statusNote: 'Audited against the current public website codebase; re-audit immediately whenever any analytics or backend service is added.',
    intro:
      'This Cookie Policy documents exactly what cookies and client-side technologies this public website currently uses—and why no deceptive or unnecessary cookie consent popup is shown today.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Cookie Policy' }],
    specRows: [
      { label: 'Advertising / Marketing Cookies', detail: 'None installed.' },
      { label: 'Analytics / Tracking Cookies', detail: 'None installed.' },
      { label: 'Authentication / Session Cookies', detail: 'None (no login exists on this public website).' },
      { label: 'UI Theme State', detail: 'In-memory React state only (Ivory / Espresso toggle resets on reload).' },
      { label: 'External Font Requests', detail: 'Google Fonts stylesheet (`fonts.googleapis.com` / `fonts.gstatic.com`) for Lora, Cinzel, Noto Sans Tamil, and IBM Plex Mono.' },
    ],
    sections: [
      {
        heading: 'When Consent Will Be Required',
        body: [
          'Because this website currently sets no non-essential cookies or tracking identifiers, an intrusive cookie banner is intentionally omitted. If optional analytics, embedded media, or third-party integrations are introduced in the future, this policy must be updated and an explicit opt-in consent mechanism—separating essential and optional technologies with easy withdrawal—must be enabled before activating non-essential trackers.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Privacy Policy', path: '/privacy-policy', summary: 'Full data handling and DPDP notice.' },
      { label: 'Security', path: '/security', summary: 'Technical safeguards protecting the public site.' },
    ],
    nextStep: {
      heading: 'Understand refund scope',
      description: 'Read our clear Refund Policy scope note for this non-transactional public website.',
      primaryLabel: 'Refund Policy',
      primaryPath: '/refund-policy',
      secondaryLabel: 'Privacy Policy',
      secondaryPath: '/privacy-policy',
    },
  },

  '/refund-policy': {
    path: '/refund-policy',
    section: 'Legal & Trust',
    title: 'Refund Policy',
    seoTitle: 'Refund Policy Scope — VEPARI AI Public Website',
    seoDescription:
      'Scope statement explaining that the VEPARI AI public brand website does not accept payments or sell subscriptions.',
    kicker: 'Legal & Trust',
    status: 'Subject to verification',
    statusNote: 'Commercial subscription, billing, cancellation, and refund terms must be drafted and legally reviewed prior to launching paid plans in the separate application.',
    intro:
      'This public brand and information website does not process payments, sell subscriptions, collect card or UPI details, or host commercial checkout flows.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Refund Policy' }],
    sections: [
      {
        heading: 'Current Applicability',
        body: [
          'No purchases can be completed through this website, so no refund promise or fee schedule is invented or advertised here.',
        ],
      },
      {
        heading: 'Future Separate Application Terms',
        body: [
          'If VEPARI AI introduces paid plans or service fees inside its separate business application in the future, complete pricing, billing cycles, cancellation rights, tax invoicing, and refund terms will be published clearly and reviewed by legal counsel before any transaction is accepted.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Terms and Conditions', path: '/terms-and-conditions', summary: 'General informational-site terms.' },
      { label: 'Contact', path: '/contact', summary: 'Ask questions regarding public information.' },
    ],
    nextStep: {
      heading: 'Inspect security practices',
      description: 'Review how VEPARI AI approaches security hygiene on its public site and repository.',
      primaryLabel: 'Security',
      primaryPath: '/security',
      secondaryLabel: 'Back to Home',
      secondaryPath: '/',
    },
  },

  '/security': {
    path: '/security',
    section: 'Legal & Trust',
    title: 'Security',
    seoTitle: 'Security Standards & Public Boundary — VEPARI AI',
    seoDescription:
      'Review VEPARI AI’s security boundaries, vulnerability reporting channel, and engineering safeguards covering the public website and core architecture.',
    kicker: 'Legal & Trust · Security',
    status: 'Foundation in place',
    statusNote: 'Local CI workflows and repository security rules are prepared; remote GitHub activation and live MySQL 8.4 trigger CI execution remain pending owner push.',
    intro:
      'Security begins with strict separation of boundaries: this public brand website holds no customer databases, no authentication endpoints, no private business records, and no exposed API secrets.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Security' }],
    specRows: [
      { label: 'Frontend Secret Exposure', detail: 'Zero API keys, tokens, or private credentials bundled in client code.' },
      { label: 'Production Source Maps', detail: 'Disabled (`sourcemap: false`) in Vite production build.' },
      { label: 'Public / Private Isolation', detail: 'Zero routes, links, or forms connecting to authentication, PINs, or private ledgers.' },
      { label: 'XSS & Input Hygiene', detail: 'React safe bindings only; structured JSON-LD written safely via `textContent`; form inputs validated.' },
      { label: 'Dependency & License Gate', detail: 'Automated `pnpm audit` plus repository workflows prepared for Gitleaks and Trivy filesystem scanning.' },
      { label: 'Server Headers, HTTPS, CSP & HSTS', detail: 'Pending verification at production reverse-proxy / custom domain deployment.' },
      { label: 'Database & Auth Controls', detail: 'Scoped solely to the separate backend architecture (`apps/api`), not exposed on this public website.' },
    ],
    sections: [
      {
        heading: 'Reporting a Vulnerability',
        body: [
          'If you observe a suspected security vulnerability on this website or in the public repository, do not post exploit details in a public issue. Report responsibly via email to `aabim.hackathon@gmail.com` with subject `[SECURITY] VEPARI AI` including affected paths and minimal non-destructive reproduction notes.',
        ],
      },
      {
        heading: 'Items Pending Production Verification',
        body: [
          'TLS/HTTPS enforcement, strict HTTP Content-Security-Policy (CSP), HSTS preload headers, server-side rate limiting on any future live form API, and GitHub branch protection / push protection must all be verified directly in the production hosting and GitHub environments prior to public launch.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Accessibility', path: '/accessibility', summary: 'WCAG 2.2 AA design commitments and testing notes.' },
      { label: 'Privacy Policy', path: '/privacy-policy', summary: 'How visitor data is minimised and protected.' },
    ],
    nextStep: {
      heading: 'Review accessibility',
      description: 'Read how keyboard navigation, contrast, and reduced motion are implemented.',
      primaryLabel: 'Accessibility',
      primaryPath: '/accessibility',
      secondaryLabel: 'Back to Home',
      secondaryPath: '/',
    },
  },

  '/accessibility': {
    path: '/accessibility',
    section: 'Legal & Trust',
    title: 'Accessibility',
    seoTitle: 'Accessibility Statement — WCAG 2.2 AA Target | VEPARI AI',
    seoDescription:
      'Learn how VEPARI AI targets WCAG 2.2 AA accessibility through semantic HTML, keyboard navigation, contrast, reduced motion, and readable typography.',
    kicker: 'Legal & Trust · Inclusive Design',
    status: 'Public information',
    statusNote: 'Target standard is WCAG 2.2 AA; comprehensive screen-reader and assistive-technology audits remain recommended prior to commercial launch.',
    intro:
      'Entrepreneurial information should be readable and operable regardless of device size, visual acuity, motor preference, or language script. This website is engineered with accessibility fundamentals built into its shared layout.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Accessibility' }],
    sections: [
      {
        heading: 'Accessibility Measures Implemented',
        body: ['Core controls built into the public website shell include:'],
        bullets: [
          'Semantic landmarks (`header`, `nav`, `aside`, `main`, `footer`), breadcrumb navigation, and a single clear `h1` per page.',
          'Skip-to-main-content link reachable on initial keyboard tab.',
          'Visible keyboard focus outlines using high-contrast Antique Bronze (`#7D622D`) on light surfaces and Heritage Gold (`#C8A96B`) on dark surfaces.',
          'Collapsible sidebar groups, FAQ accordions, search modal, and mobile drawer supporting keyboard operation and `Escape` dismissal.',
          'Full respect for `prefers-reduced-motion` system preferences.',
          'Explicit text labels alongside color cues so status is never conveyed by hue alone.',
        ],
      },
      {
        heading: 'Feedback & Ongoing Improvement',
        body: [
          'If any section is difficult to read, navigate, or understand with assistive technology, please write to `aabim.hackathon@gmail.com` with subject `[ACCESSIBILITY] VEPARI AI` so issues can be reproduced and prioritised.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Multilingual Support', path: '/platform/multilingual', summary: 'Supporting native Indian scripts and RTL reading order.' },
      { label: 'Contact', path: '/contact', summary: 'Report accessibility barriers directly.' },
    ],
    nextStep: {
      heading: 'Explore the full site',
      description: 'Return to the homepage or browse the Resources centre for guides and FAQs.',
      primaryLabel: 'Return to Homepage',
      primaryPath: '/',
      secondaryLabel: 'Visit Resources',
      secondaryPath: '/resources',
    },
  },

  '/about/our-story': {
    path: '/about/our-story',
    section: 'About',
    title: 'Our Story',
    seoTitle: 'Our Story — Why VEPARI AI Exists',
    seoDescription:
      'Read the factual background behind VEPARI AI: addressing business fragmentation across Indian micro, small, and growing enterprises without fictional origin myths.',
    kicker: 'About · Story',
    status: 'Public information',
    statusNote:
      'Presents the factual problem motivation and design direction; personal founder biographies and milestone dates will be added only after owner approval.',
    intro:
      'Every small business begins with skill, effort, and local trust—yet founders often find themselves running operations across notebooks, phone chats, folders, and spreadsheets that never speak to one another. VEPARI AI began with a practical question: what if a business operating system remembered the full journey from day one?',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Our Story' },
    ],
    sections: [
      {
        heading: 'From Fragmented Tools to One Connected Ecosystem',
        body: [
          'Most software built for small businesses solves only one slice: invoicing alone, tax filing alone, messaging alone, or a standalone chatbot with no understanding of real ledger entries. The owner ends up acting as the manual bridge between every app.',
          'VEPARI AI was shaped to unify those layers inside one structured foundation—linking Business Memory, deterministic double-entry accounting, regional-language clarity, and the four-pillar Business Growth Network (Connect, Guidance, Funding, and Business Services).',
        ],
      },
      {
        heading: 'Built Step by Step With Honesty',
        body: [
          'Rather than rushing out flashy claims or hiding incomplete architecture behind buzzwords, VEPARI AI separates each phase deliberately: verified foundations first, clear disclosure of planned modules, and human-reviewed quality before public claims.',
        ],
        bullets: [
          'Preserve authentic brand identity and accessible typography in both English and Indian scripts.',
          'Engineer deterministic accounting and tenant separation before layering AI assistance on top.',
          'Keep the public informational website strictly separated from private application systems.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Our Philosophy', path: '/about/our-philosophy', summary: 'The principles that guide every design and product choice.' },
      { label: 'Updates', path: '/updates', summary: 'Factual foundation milestones published transparently.' },
    ],
    nextStep: {
      heading: 'Explore our guiding philosophy',
      description: 'Read the values shaping how VEPARI AI approaches clarity, trust, and technology.',
      primaryLabel: 'Our Philosophy',
      primaryPath: '/about/our-philosophy',
      secondaryLabel: 'Back to About',
      secondaryPath: '/about',
    },
  },

  '/about/our-philosophy': {
    path: '/about/our-philosophy',
    section: 'About',
    title: 'Our Philosophy',
    seoTitle: 'Our Philosophy — Calm, Grounded Business Technology | VEPARI AI',
    seoDescription:
      'Discover VEPARI AI’s philosophy: See. Understand. Grow. — combining heritage respect, plain-language clarity, human judgement, and honest engineering.',
    kicker: 'About · Philosophy',
    status: 'Public information',
    statusNote: 'Core cultural and engineering tenets guiding VEPARI AI product design.',
    intro:
      'Technology for entrepreneurs should lower anxiety, not add dashboards to decipher. Our philosophy is distilled into three quiet words: See. Understand. Grow. — பார். புரிந்து கொள். வளர.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Our Philosophy' },
    ],
    specRows: [
      { label: 'See (பார்)', detail: 'Make cash, dues, inventory, paperwork, and obligations clearly visible without digging across disconnected tools.' },
      { label: 'Understand (புரிந்து கொள்)', detail: 'Explain business reality in plain regional language backed by deterministic calculations—never opaque jargon.' },
      { label: 'Grow (வளர)', detail: 'Connect clean internal records to mentorship, networks, capital readiness, and business services without false promises.' },
    ],
    sections: [
      {
        heading: 'Humility Over Hype',
        body: [
          'Running a shop, workshop, service firm, or collective requires practical judgment built over years. AI should support that judgment with clear evidence and structured questions—never pretend to replace the entrepreneur, accountant, lawyer, or mentor.',
        ],
      },
      {
        heading: 'Dignity of Regional Languages',
        body: [
          'Business insight should not belong exclusively to fluent English readers. Treating Tamil, Hindi, Urdu, and other Indian scripts as first-class foundations—including right-to-left layout readiness—reflects how India actually builds enterprises.',
        ],
      },
      {
        heading: 'Respect for Time & Attention',
        body: [
          'Calm editorial typography, readable spacing, zero popups, zero telemetry clutter, and clear status labels let visitors read and decide with focus instead of fighting distracting interfaces.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Our Approach', path: '/about/our-approach', summary: 'How these principles translate into software engineering standards.' },
      { label: 'Multilingual Foundation', path: '/platform/multilingual', summary: 'Explore our 23-language registry.' },
    ],
    nextStep: {
      heading: 'See how philosophy becomes engineering',
      description: 'Review VEPARI AI’s architectural and security standards.',
      primaryLabel: 'Our Approach',
      primaryPath: '/about/our-approach',
      secondaryLabel: 'Security Standards',
      secondaryPath: '/security',
    },
  },

  '/about/team': {
    path: '/about/team',
    section: 'About',
    title: 'Team',
    seoTitle: 'Team — VEPARI AI',
    seoDescription:
      'Transparent public notice regarding VEPARI AI leadership and contributor profiles, pending owner verification and formal approval.',
    kicker: 'About · People',
    status: 'Subject to verification',
    statusNote:
      'No individual names, photographs, titles, biographies, or credentials are published until explicitly supplied and approved by the project owner.',
    intro:
      'Building trustworthy business infrastructure takes disciplined product, engineering, design, accounting, and legal collaboration. This page is reserved for verified leadership, advisor, and contributor profiles once formally approved for public release.',
    breadcrumbs: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Team' },
    ],
    sections: [
      {
        heading: 'Publication Policy',
        body: [
          'In keeping with our commitment to zero fabricated information, VEPARI AI intentionally omits placeholder avatars, invented executive names, unverified advisor lists, and fictional awards.',
          'Verified profiles will be published here with explicit consent, accurate roles, and owner sign-off.',
        ],
      },
      {
        heading: 'Working Disciplines Represented in Architecture',
        body: ['The roadmap spans four core areas of responsibility:'],
        bullets: [
          'Accounting integrity, relational data modeling, and statutory source verification.',
          'Multilingual UX, accessibility engineering, and inclusive low-bandwidth performance.',
          'Security hygiene, strict tenant isolation, and privacy-by-design controls.',
          'Ecosystem readiness across mentorship, capital preparation, and business services.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Partnerships Enquiry', path: '/contact/partnerships', summary: 'Connect regarding collaboration or advisory enquiries.' },
      { label: 'About VEPARI AI', path: '/about', summary: 'Overview of purpose and foundation status.' },
    ],
    nextStep: {
      heading: 'Interested in collaborating?',
      description: 'Reach out through the verified partnerships enquiry channel.',
      primaryLabel: 'Partnerships Contact',
      primaryPath: '/contact/partnerships',
      secondaryLabel: 'Back to About',
      secondaryPath: '/about',
    },
  },

  '/data-protection': {
    path: '/data-protection',
    section: 'Legal & Trust',
    title: 'Data Protection',
    seoTitle: 'Data Protection — Privacy-by-Design Draft | VEPARI AI',
    seoDescription:
      'Review VEPARI AI’s data protection principles, DPDP Act 2023 awareness draft, data-minimization standards, and items awaiting qualified legal review.',
    kicker: 'Legal & Trust · Draft Subject to Legal Review',
    status: 'Subject to verification',
    statusNote:
      'Qualified Indian legal counsel review (including under the Digital Personal Data Protection Act, 2023 and applicable rules) and formal entity/DPO details are required prior to commercial launch.',
    intro:
      'Business records and personal details deserve disciplined stewardship from day one. This Data Protection notice explains how VEPARI AI separates public informational browsing from future protected business systems, and outlines the legal confirmations still pending before any commercial operation begins.',
    breadcrumbs: [{ label: 'Home', path: '/' }, { label: 'Data Protection' }],
    specRows: [
      { label: 'Public Website Data Scope', detail: 'Zero user accounts, zero financial ledgers, zero PAN/Aadhaar/bank collection, zero analytics cookies.' },
      { label: 'Data Minimization', detail: 'Only information voluntarily provided in direct email or future verified enquiry forms is intended to be handled.' },
      { label: 'Tenant Isolation (Architecture)', detail: 'Separate backend schema (`apps/api`) models strict per-entity isolation using composite company/tenant keys.' },
      { label: 'Statutory Entity & DPO', detail: 'Pending owner supply and legal verification — no fictional legal entity or officer name is published.' },
    ],
    sections: [
      {
        heading: 'Core Protection Principles',
        body: ['Every VEPARI AI surface—public or planned private—is guided by five baseline commitments:'],
        bullets: [
          'Purpose limitation: collect only what is strictly necessary for the stated task.',
          'Transparency: tell visitors clearly what is stored, why it is stored, and what stays pending.',
          'Boundary separation: never mix public marketing pages with private accounting or identity storage.',
          'Human control: allow correction and deletion requests for voluntarily supplied contact details.',
          'No silent model training: private financial or personal data must never be used without explicit lawful authority and consent.',
        ],
      },
      {
        heading: 'DPDP Act, 2023 Readiness Checklist (Pending Counsel Review)',
        body: [
          'Before launching authenticated services in India, qualified legal counsel must confirm formal Data Fiduciary disclosures, multilingual consent notices, breach-reporting timelines, data-retention schedules, processor agreements, and grievance-redressal contact details.',
        ],
      },
      {
        heading: 'Interim Data Protection Enquiries',
        body: [
          'Questions about personal information voluntarily sent through email may be addressed to `aabim.hackathon@gmail.com` with subject `[DATA PROTECTION] VEPARI AI`. Never transmit sensitive financial or identity documents over public email or forms.',
        ],
      },
    ],
    caveats: [
      'This draft is informational only and does not constitute certification of compliance with the DPDP Act, 2023, GDPR, or any other statute.',
      'Legal entity name, registered office, governing jurisdiction, and official Grievance Officer / DPO details must be verified prior to launch.',
    ],
    relatedLinks: [
      { label: 'Privacy Policy', path: '/privacy-policy', summary: 'How visitor browsing and enquiries are handled.' },
      { label: 'Security', path: '/security', summary: 'Technical safeguards and responsible disclosure channel.' },
    ],
    nextStep: {
      heading: 'Review technical security controls',
      description: 'Inspect VEPARI AI’s public security boundaries and reporting process.',
      primaryLabel: 'Security Page',
      primaryPath: '/security',
      secondaryLabel: 'Privacy Policy',
      secondaryPath: '/privacy-policy',
    },
  },
};
