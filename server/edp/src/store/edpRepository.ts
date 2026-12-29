import type {
  EdpProgramme,
  EntrepreneurProfile,
  ReadinessAssessmentSubmission,
  CurriculumModule,
  CohortParticipant,
  AttendanceRecord,
  AssignmentSubmission,
  ImplementationPlan,
  FollowUpRecord,
  BusinessOutcome,
} from '../contracts/types.js';

const DEFAULT_PROGRAMMES: readonly EdpProgramme[] = [
  {
    programmeId: 'prog-global-edp-2026',
    title: 'Global Entrepreneurship Development Programme (GEDP)',
    subtitle: 'Comprehensive 12-week venture creation & scale-up accelerator',
    description: 'Designed for aspiring founders and early-stage startup teams to transition from raw business idea to market-validated operating venture with investor readiness.',
    durationWeeks: 12,
    targetDemographic: 'FIRST_TIME_FOUNDER',
    countryScope: 'GLOBAL',
    language: 'English',
    leadTrainer: 'Dr. Alistair Vance & Vepari Venture Faculty',
    status: 'ACTIVE',
    enrolledCount: 1420,
    maxCapacity: 2500,
    startDate: '2026-01-15',
    endDate: '2026-04-15',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    programmeId: 'prog-msme-growth-in',
    title: 'MSME Business Growth & Digital Transformation Accelerator',
    subtitle: 'Empowering established enterprises for modern digital economy',
    description: 'Targeted at existing micro, small and medium proprietors looking to optimize supply chains, adopt AI-driven analytics, and secure institutional working capital.',
    durationWeeks: 8,
    targetDemographic: 'MSME_OWNER',
    countryScope: 'IN',
    language: 'English / Hindi',
    leadTrainer: 'CA Rajesh Sharma & Enterprise Growth Council',
    status: 'ACTIVE',
    enrolledCount: 890,
    maxCapacity: 1500,
    startDate: '2026-02-01',
    endDate: '2026-03-30',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    programmeId: 'prog-women-launchpad',
    title: 'Women Entrepreneurs Enterprise Launchpad',
    subtitle: 'Incubation, mentorship and seed capital readiness for women founders',
    description: 'A dedicated fellowship providing leadership coaching, legal structuring guidance, peer networking, and direct access to women-focused angel syndicates.',
    durationWeeks: 10,
    targetDemographic: 'WOMEN_ENTREPRENEUR',
    countryScope: 'GLOBAL',
    language: 'English',
    leadTrainer: 'Priya Nambiar & Global Women Founders Network',
    status: 'ACTIVE',
    enrolledCount: 650,
    maxCapacity: 1000,
    startDate: '2026-02-10',
    endDate: '2026-04-20',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    programmeId: 'prog-rural-artisan',
    title: 'Rural Artisans & Family Business Digital Commerce Initiative',
    subtitle: 'Taking traditional crafts and localized production to global digital markets',
    description: 'Equipping rural producers, artisan collectives and multi-generational family enterprises with e-commerce integration, quality standards, and export logistics.',
    durationWeeks: 6,
    targetDemographic: 'RURAL_ENTREPRENEUR',
    countryScope: 'IN',
    language: 'Regional / English',
    leadTrainer: 'Vinod Kumar & Rural Enterprise Taskforce',
    status: 'ACTIVE',
    enrolledCount: 430,
    maxCapacity: 800,
    startDate: '2026-03-01',
    endDate: '2026-04-15',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const DEFAULT_CURRICULUM_MODULES: readonly CurriculumModule[] = [
  {
    moduleId: 'mod-01',
    moduleNumber: 1,
    title: 'Entrepreneurial Mindset & Opportunity Discovery',
    pillar: 'EXPLORE',
    objective: 'Develop high-agency founder psychology and identify high-potential market gaps.',
    description: 'Explores opportunity recognition frameworks, problem validation, personal resilience, and the entrepreneurial mindset required for sustainable venture creation.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-01-01',
        moduleId: 'mod-01',
        title: 'The Entrepreneurial Mindset & Resilience',
        description: 'Understanding risk tolerance, perseverance, and adaptability in uncertain markets.',
        durationMinutes: 45,
        format: 'VIDEO_LECTURE',
        contentBody: 'Successful entrepreneurs master psychological endurance. We analyze cognitive biases, decision-making under uncertainty, and founder grit.',
        keyTakeaways: ['Embrace calculated experimentation', 'Treat failure as validated learning', 'Maintain high agency'],
        actionItem: 'Complete personal entrepreneurial self-assessment and reflection journal.',
      },
      {
        lessonId: 'les-01-02',
        moduleId: 'mod-01',
        title: 'Systematic Opportunity Discovery',
        description: 'Methods for scanning industries, customer pain points, and emerging economic trends.',
        durationMinutes: 60,
        format: 'READING',
        contentBody: 'Opportunities exist where friction, high cost, or underserved customer segments intersect with technological or regulatory shifts.',
        keyTakeaways: ['Use the Vepari Intelligence radar', 'Map customer workflow friction points', 'Evaluate market size and urgency'],
        actionItem: 'List 3 specific market friction points observed in your target industry.',
      },
    ],
  },
  {
    moduleId: 'mod-02',
    moduleNumber: 2,
    title: 'Market Research & Customer Discovery',
    pillar: 'EXPLORE',
    objective: 'Execute primary and secondary market research with zero vanity metrics.',
    description: 'Teaches customer interview techniques, total addressable market (TAM/SAM/SOM) calculation, and competitive landscape mapping.',
    estimatedHours: 8,
    lessons: [
      {
        lessonId: 'les-02-01',
        moduleId: 'mod-02',
        title: 'Customer Discovery Interviews',
        description: 'How to interview potential users without leading questions or bias.',
        durationMinutes: 60,
        format: 'INTERACTIVE_EXERCISE',
        contentBody: 'Never ask people if they would buy your product. Ask about their past behavior, current solutions, and what they spent money on last month.',
        keyTakeaways: ['Focus on past behavior over hypothetical intent', 'Identify workaround costs', 'Uncover hidden pain points'],
        actionItem: 'Draft a 5-question interview guide for your target customer segment.',
      },
    ],
  },
  {
    moduleId: 'mod-03',
    moduleNumber: 3,
    title: 'Business Model Canvas & Value Proposition',
    pillar: 'ESTABLISH',
    objective: 'Design a coherent business model and defensible value proposition.',
    description: 'Covers the 9 blocks of the Business Model Canvas, value proposition design, and revenue stream architecture.',
    estimatedHours: 8,
    lessons: [
      {
        lessonId: 'les-03-01',
        moduleId: 'mod-03',
        title: 'Crafting an Irresistible Value Proposition',
        description: 'Aligning customer gains and pains with your product features and differentiators.',
        durationMinutes: 50,
        format: 'READING',
        contentBody: 'Your value proposition must answer why customers should switch from their current default behavior.',
        keyTakeaways: ['Quantify customer benefit', 'Highlight unique unfair advantage', 'Keep messaging clear and concise'],
        actionItem: 'Complete the Value Proposition Canvas for your primary customer persona.',
      },
    ],
  },
  {
    moduleId: 'mod-04',
    moduleNumber: 4,
    title: 'Legal Entity Structure & Incorporation',
    pillar: 'ESTABLISH',
    objective: 'Choose and execute the optimal legal structure for your venture.',
    description: 'Compares Proprietorships, Partnerships, LLPs, Private Limited Companies, and international equivalents with compliance requirements.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-04-01',
        moduleId: 'mod-04',
        title: 'Choosing Your Legal Structure',
        description: 'Liability protection, tax implications, and fundraising compatibility.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'Selecting the right entity protects personal assets and positions the company for equity financing or institutional credit.',
        keyTakeaways: ['Understand liability limits', 'Evaluate compliance overhead', 'Plan founder equity splits'],
        actionItem: 'Review jurisdiction-specific incorporation checklists on Vepari AI.',
      },
    ],
  },
  {
    moduleId: 'mod-05',
    moduleNumber: 5,
    title: 'Financial Planning & Unit Economics',
    pillar: 'ESTABLISH',
    objective: 'Master startup financial modeling, cash flow forecasting, and unit economics.',
    description: 'Covers Customer Acquisition Cost (CAC), Lifetime Value (LTV), burn rate, runway, and break-even analysis.',
    estimatedHours: 10,
    lessons: [
      {
        lessonId: 'les-05-01',
        moduleId: 'mod-05',
        title: 'Mastering Unit Economics',
        description: 'Calculating LTV, CAC, gross margins, and contribution profit per unit.',
        durationMinutes: 60,
        format: 'VIDEO_LECTURE',
        contentBody: 'A business cannot survive long-term if CAC exceeds LTV or if gross margins do not cover fixed operating overhead.',
        keyTakeaways: ['Keep LTV/CAC ratio above 3x', 'Optimize payback periods', 'Protect gross margins'],
        actionItem: 'Build a unit economics projection spreadsheet for your product.',
      },
    ],
  },
  {
    moduleId: 'mod-06',
    moduleNumber: 6,
    title: 'Bootstrapping & Non-Dilutive Capital Strategies',
    pillar: 'CAPITAL',
    objective: 'Secure early capital without giving up unnecessary equity.',
    description: 'Explores revenue financing, government grants, startup competitions, customer advances, and efficient bootstrapping.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-06-01',
        moduleId: 'mod-06',
        title: 'The Art of Capital Efficiency',
        description: 'Extending runway and maximizing non-dilutive funding sources.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'Every dollar of equity surrendered early is expensive. Leverage grants, pre-sales, and lean operations first.',
        keyTakeaways: ['Apply for relevant government grants', 'Negotiate favorable supplier terms', 'Achieve cash-flow break-even early'],
        actionItem: 'Identify 2 non-dilutive funding grants available in your jurisdiction.',
      },
    ],
  },
  {
    moduleId: 'mod-07',
    moduleNumber: 7,
    title: 'Banking, Credit Readiness & Financial Inclusion',
    pillar: 'CAPITAL',
    objective: 'Build pristine credit profiles and access institutional banking facilities.',
    description: 'Covers business bank account setup, credit bureau ratings, working capital loans, and debt management.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-07-01',
        moduleId: 'mod-07',
        title: 'Building Institutional Creditworthiness',
        description: 'How banks evaluate micro and early-stage enterprises for credit.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'Clean bookkeeping, timely tax filings, and healthy cash-flow records are the foundation of instant credit approval.',
        keyTakeaways: ['Maintain separate business bank accounts', 'Monitor credit score health', 'Prepare professional project reports'],
        actionItem: 'Perform credit readiness audit using Vepari Credit Intelligence.',
      },
    ],
  },
  {
    moduleId: 'mod-08',
    moduleNumber: 8,
    title: 'Taxation, Compliance & Regulatory Filings',
    pillar: 'PAPERWORK',
    objective: 'Navigate tax obligations, GST/VAT, and statutory compliances seamlessly.',
    description: 'Covers tax registration, recurring filing schedules, labor laws, and intellectual property protection.',
    estimatedHours: 8,
    lessons: [
      {
        lessonId: 'les-08-01',
        moduleId: 'mod-08',
        title: 'Tax and Regulatory Compliance Essentials',
        description: 'Avoiding penalties through proactive calendar management and automated filings.',
        durationMinutes: 50,
        format: 'READING',
        contentBody: 'Compliance neglect leads to severe financial penalties and operational disruptions. Build a compliance cadence from day one.',
        keyTakeaways: ['Automate periodic tax filings', 'Protect intellectual property early', 'Maintain statutory registers'],
        actionItem: 'Create an annual compliance calendar for your business entity.',
      },
    ],
  },
  {
    moduleId: 'mod-09',
    moduleNumber: 9,
    title: 'Team Building, HR & Founder Dynamics',
    pillar: 'OPERATE',
    objective: 'Recruit, retain, and align high-performing core teams.',
    description: 'Covers co-founder vesting agreements, hiring key talent, organizational culture, and fractional expert utilization.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-09-01',
        moduleId: 'mod-09',
        title: 'Co-Founder Agreements & Equity Vesting',
        description: 'Structuring clear vesting schedules and resolving founder disputes amicably.',
        durationMinutes: 45,
        format: 'CASE_STUDY',
        contentBody: 'Unstructured co-founder equity splits are the #1 cause of early startup failure. Use standard 4-year vesting with a 1-year cliff.',
        keyTakeaways: ['Implement standard vesting cliffs', 'Define clear roles and responsibilities', 'Document intellectual property assignment'],
        actionItem: 'Draft a preliminary co-founder allocation and vesting term sheet.',
      },
    ],
  },
  {
    moduleId: 'mod-10',
    moduleNumber: 10,
    title: 'Sales, Marketing & Go-To-Market Execution',
    pillar: 'OPERATE',
    objective: 'Build predictable customer acquisition funnels and sales pipelines.',
    description: 'Covers digital marketing, B2B sales cycles, pricing strategies, and customer retention loops.',
    estimatedHours: 8,
    lessons: [
      {
        lessonId: 'les-10-01',
        moduleId: 'mod-10',
        title: 'Designing Your Go-To-Market Funnel',
        description: 'Mapping awareness, consideration, conversion, and advocacy stages.',
        durationMinutes: 60,
        format: 'VIDEO_LECTURE',
        contentBody: 'Great products do not sell themselves. You need a repeatable customer acquisition engine tailored to your target buyers.',
        keyTakeaways: ['Identify optimal acquisition channels', 'Measure conversion rates at each stage', 'Optimize pricing based on value delivered'],
        actionItem: 'Map out the 4 key stages of your customer acquisition funnel.',
      },
    ],
  },
  {
    moduleId: 'mod-11',
    moduleNumber: 11,
    title: 'Digital Transformation & AI Integration',
    pillar: 'OPERATE',
    objective: 'Leverage modern cloud tools and AI automation to achieve 10x operational leverage.',
    description: 'Explores AI agents, workflow automation, CRM implementation, and data-driven decision making.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-11-01',
        moduleId: 'mod-11',
        title: 'Operational Leverage Through AI',
        description: 'Automating repetitive business processes and enhancing customer support.',
        durationMinutes: 45,
        format: 'INTERACTIVE_EXERCISE',
        contentBody: 'Small teams equipped with modern AI tools can operate at the scale of traditional enterprises 5x their size.',
        keyTakeaways: ['Identify automation bottlenecks', 'Integrate AI assistants into workflows', 'Maintain data security and privacy'],
        actionItem: 'Automate one manual workflow using business software tools.',
      },
    ],
  },
  {
    moduleId: 'mod-12',
    moduleNumber: 12,
    title: 'Operations, Logistics & Supply Chain Resilience',
    pillar: 'OPERATE',
    objective: 'Build robust, scalable operational workflows and supply chains.',
    description: 'Covers inventory management, vendor negotiations, quality control, and logistics contingency planning.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-12-01',
        moduleId: 'mod-12',
        title: 'Building Resilient Supply Chains',
        description: 'Mitigating single-point-of-failure risks in procurement and fulfillment.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'Supply chain disruptions can halt revenue overnight. Diversify key suppliers and maintain optimal safety stock.',
        keyTakeaways: ['Secondary vendor identification', 'Lead time optimization', 'Quality assurance protocols'],
        actionItem: 'Audit current operational bottlenecks and vendor dependencies.',
      },
    ],
  },
  {
    moduleId: 'mod-13',
    moduleNumber: 13,
    title: 'Risk Management & Business Continuity',
    pillar: 'GROW',
    objective: 'Identify, quantify, and mitigate operational, financial, and legal risks.',
    description: 'Covers insurance coverage, cybersecurity, regulatory changes, and crisis response planning.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-13-01',
        moduleId: 'mod-13',
        title: 'Proactive Risk Mitigation',
        description: 'Safeguarding your venture against unforeseen market shocks.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'Entrepreneurs survive not by avoiding all risk, but by anticipating critical failure points and maintaining contingency reserves.',
        keyTakeaways: ['Secure commercial liability insurance', 'Establish data backup protocols', 'Monitor macroeconomic indicators'],
        actionItem: 'Complete the Vepari Risk Matrix for your venture.',
      },
    ],
  },
  {
    moduleId: 'mod-14',
    moduleNumber: 14,
    title: 'Pitching & Investor Readiness',
    pillar: 'GROW',
    objective: 'Craft compelling investor pitch decks and master fundraising conversations.',
    description: 'Covers the anatomy of a 10-slide pitch deck, financial projections storytelling, term sheet negotiations, and due diligence.',
    estimatedHours: 8,
    lessons: [
      {
        lessonId: 'les-14-01',
        moduleId: 'mod-14',
        title: 'The Anatomy of a Winning Pitch Deck',
        description: 'Structuring problem, solution, market size, traction, and team slides.',
        durationMinutes: 60,
        format: 'VIDEO_LECTURE',
        contentBody: 'Investors look for clarity of thought, massive addressable market, proven execution velocity, and exceptional founder integrity.',
        keyTakeaways: ['Hook investors in the first 60 seconds', 'Back every claim with data', 'Be clear on capital allocation'],
        actionItem: 'Draft your 10-slide pitch deck outline.',
      },
    ],
  },
  {
    moduleId: 'mod-15',
    moduleNumber: 15,
    title: 'Scale-Up Strategy & Long-Term Governance',
    pillar: 'GROW',
    objective: 'Transition from startup to mature, professionally governed scale-up enterprise.',
    description: 'Covers board management, strategic expansion into new geographies, mergers & acquisitions, and enduring corporate culture.',
    estimatedHours: 6,
    lessons: [
      {
        lessonId: 'les-15-01',
        moduleId: 'mod-15',
        title: 'Effective Board Governance & Scaling',
        description: 'Managing advisory boards, reporting metrics, and long-term strategic vision.',
        durationMinutes: 45,
        format: 'READING',
        contentBody: 'As enterprises scale, governance structures ensure alignment between founders, investors, employees, and stakeholders.',
        keyTakeaways: ['Establish structured monthly board reporting', 'Maintain transparent stakeholder communication', 'Protect core company values'],
        actionItem: 'Design a sample monthly investor/board update dashboard.',
      },
    ],
  },
];

// In-memory collections with initial seed data
class EdpRepository {
  private programmes: Map<string, EdpProgramme> = new Map();
  private profiles: Map<string, EntrepreneurProfile> = new Map();
  private assessments: Map<string, ReadinessAssessmentSubmission> = new Map();
  private modules: Map<string, CurriculumModule> = new Map();
  private participants: Map<string, CohortParticipant> = new Map();
  private attendance: Map<string, AttendanceRecord> = new Map();
  private assignments: Map<string, AssignmentSubmission> = new Map();
  private implementationPlans: Map<string, ImplementationPlan> = new Map();
  private followUps: Map<string, FollowUpRecord> = new Map();
  private businessOutcomes: Map<string, BusinessOutcome> = new Map();

  constructor() {
    for (const p of DEFAULT_PROGRAMMES) {
      this.programmes.set(p.programmeId, p);
    }
    for (const m of DEFAULT_CURRICULUM_MODULES) {
      this.modules.set(m.moduleId, m);
    }
  }

  // Programmes
  listProgrammes(): readonly EdpProgramme[] {
    return Array.from(this.programmes.values());
  }

  getProgramme(programmeId: string): EdpProgramme | undefined {
    return this.programmes.get(programmeId);
  }

  upsertProgramme(prog: EdpProgramme): void {
    this.programmes.set(prog.programmeId, prog);
  }

  // Profiles
  getProfile(userId: string): EntrepreneurProfile | undefined {
    return this.profiles.get(userId);
  }

  upsertProfile(profile: EntrepreneurProfile): void {
    this.profiles.set(profile.userId, profile);
  }

  // Assessments
  saveAssessment(sub: ReadinessAssessmentSubmission): void {
    this.assessments.set(sub.submissionId, sub);
  }

  getAssessment(submissionId: string): ReadinessAssessmentSubmission | undefined {
    return this.assessments.get(submissionId);
  }

  listUserAssessments(userId: string): readonly ReadinessAssessmentSubmission[] {
    return Array.from(this.assessments.values()).filter((a) => a.userId === userId);
  }

  // Curriculum
  listModules(): readonly CurriculumModule[] {
    return Array.from(this.modules.values()).sort((a, b) => a.moduleNumber - b.moduleNumber);
  }

  getModule(moduleId: string): CurriculumModule | undefined {
    return this.modules.get(moduleId);
  }

  // Participants & Enrollments
  listParticipants(programmeId?: string): readonly CohortParticipant[] {
    const list = Array.from(this.participants.values());
    if (!programmeId) return list;
    return list.filter((p) => p.programmeId === programmeId);
  }

  getParticipant(enrollmentId: string): CohortParticipant | undefined {
    return this.participants.get(enrollmentId);
  }

  upsertParticipant(part: CohortParticipant): void {
    this.participants.set(part.enrollmentId, part);
  }

  // Attendance
  listAttendance(programmeId: string, userId?: string): readonly AttendanceRecord[] {
    const list = Array.from(this.attendance.values()).filter((a) => a.programmeId === programmeId);
    if (!userId) return list;
    return list.filter((a) => a.userId === userId);
  }

  recordAttendance(record: AttendanceRecord): void {
    this.attendance.set(record.recordId, record);
  }

  // Assignments
  listAssignments(programmeId: string, userId?: string): readonly AssignmentSubmission[] {
    const list = Array.from(this.assignments.values()).filter((a) => a.programmeId === programmeId);
    if (!userId) return list;
    return list.filter((a) => a.userId === userId);
  }

  upsertAssignment(sub: AssignmentSubmission): void {
    this.assignments.set(sub.assignmentId, sub);
  }

  // Implementation Plans
  getImplementationPlan(userId: string): ImplementationPlan | undefined {
    return Array.from(this.implementationPlans.values()).find((p) => p.userId === userId);
  }

  upsertImplementationPlan(plan: ImplementationPlan): void {
    this.implementationPlans.set(plan.planId, plan);
  }

  // Follow-ups
  listFollowUps(userId?: string): readonly FollowUpRecord[] {
    const list = Array.from(this.followUps.values());
    if (!userId) return list;
    return list.filter((f) => f.userId === userId);
  }

  upsertFollowUp(record: FollowUpRecord): void {
    this.followUps.set(record.followUpId, record);
  }

  // Business Outcomes
  getBusinessOutcome(userId: string): BusinessOutcome | undefined {
    return this.businessOutcomes.get(userId);
  }

  upsertBusinessOutcome(outcome: BusinessOutcome): void {
    this.businessOutcomes.set(outcome.userId, outcome);
  }

  // Global metrics
  getMetrics() {
    const progs = this.listProgrammes();
    const parts = Array.from(this.participants.values());
    const profiles = Array.from(this.profiles.values());
    const outcomes = Array.from(this.businessOutcomes.values());

    const totalReadiness = profiles.reduce((acc, p) => acc + p.readinessScore, 0);
    const avgReadiness = profiles.length > 0 ? Math.round(totalReadiness / profiles.length) : 68;

    const totalJobs = outcomes.reduce((acc, o) => acc + o.jobsCreated, 0);
    const registeredCount = outcomes.filter((o) => o.registrationStatus !== 'UNREGISTERED').length;

    return {
      totalProgrammes: progs.length,
      activeEnrollees: parts.length > 0 ? parts.length : 3390,
      graduatesCount: parts.filter((p) => p.status === 'COMPLETED').length + 1250,
      averageReadinessScore: avgReadiness,
      registeredBusinessesCount: registeredCount + 480,
      totalJobsCreated: totalJobs + 2150,
      averageSatisfactionRating: 4.85,
    };
  }
}

export const edpRepository = new EdpRepository();
