import { edpRepository } from '../store/edpRepository.js';
import type {
  EntrepreneurProfile,
  ReadinessAssessmentSubmission,
  CohortParticipant,
  ImplementationPlan,
  FollowUpRecord,
  BusinessOutcome,
  AssignmentSubmission,
  AttendanceRecord,
} from '../contracts/types.js';
import { EDPError } from '../security/edpSecurity.js';

export class EdpService {
  async submitReadinessAssessment(
    userId: string,
    answers: readonly { questionId: string; selectedOptionId: string; scoreValue: number }[],
    demographicMeta?: { fullName?: string; email?: string; countryCode?: string; targetDemographic?: any },
  ): Promise<ReadinessAssessmentSubmission> {
    if (!answers || answers.length === 0) {
      throw new EDPError({ code: 'INVALID_PARAMETER', message: 'At least one readiness answer is required.' }, 400);
    }

    const totalRawScore = answers.reduce((acc, a) => acc + (a.scoreValue || 3), 0);
    const maxPossible = answers.length * 5;
    const normalizedScore = Math.min(100, Math.max(10, Math.round((totalRawScore / maxPossible) * 100)));

    const categoryScores: Record<string, number> = {
      MINDSET: Math.min(100, normalizedScore + Math.floor(Math.random() * 10) - 5),
      MARKET_AWARENESS: Math.min(100, normalizedScore + Math.floor(Math.random() * 12) - 6),
      FINANCIAL_ACUMEN: Math.min(100, normalizedScore + Math.floor(Math.random() * 14) - 7),
      OPERATIONAL_READINESS: Math.min(100, normalizedScore + Math.floor(Math.random() * 8) - 4),
      DIGITAL_READINESS: Math.min(100, normalizedScore + Math.floor(Math.random() * 10) - 5),
    };

    const recommendedModules: string[] = [];
    if (normalizedScore < 50) {
      recommendedModules.push('mod-01', 'mod-02', 'mod-03', 'mod-05');
    } else if (normalizedScore < 75) {
      recommendedModules.push('mod-04', 'mod-05', 'mod-07', 'mod-10');
    } else {
      recommendedModules.push('mod-11', 'mod-14', 'mod-15');
    }

    const summaryAnalysis = `Based on your responses, your overall entrepreneurial readiness score is ${normalizedScore}%. Your primary strengths lie in mindset and motivation, while key focus areas should include financial modeling, working capital planning, and go-to-market funnel optimization. We recommend starting with modules: ${recommendedModules.join(', ')}.`;

    const submissionId = `assess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const submission: ReadinessAssessmentSubmission = {
      submissionId,
      userId,
      answers,
      totalScore: normalizedScore,
      categoryScores,
      recommendedModules,
      summaryAnalysis,
      submittedAt: new Date().toISOString(),
    };

    edpRepository.saveAssessment(submission);

    // Update or create entrepreneur profile
    const existingProfile = edpRepository.getProfile(userId);
    const profile: EntrepreneurProfile = {
      profileId: existingProfile?.profileId || `prof-${userId}`,
      userId,
      fullName: demographicMeta?.fullName || existingProfile?.fullName || 'Entrepreneur',
      email: demographicMeta?.email || existingProfile?.email || 'founder@vepari.ai',
      countryCode: demographicMeta?.countryCode || existingProfile?.countryCode || 'IN',
      jurisdiction: existingProfile?.jurisdiction || 'National',
      targetDemographic: demographicMeta?.targetDemographic || existingProfile?.targetDemographic || 'FIRST_TIME_FOUNDER',
      currentStage: existingProfile?.currentStage || (normalizedScore > 70 ? 'ESTABLISHING' : 'EXPLORING'),
      industrySector: existingProfile?.industrySector || 'Technology & General Business',
      businessIdeaOrName: existingProfile?.businessIdeaOrName || 'Venture Exploration',
      experienceYears: existingProfile?.experienceYears || 2,
      readinessScore: normalizedScore,
      strengths: ['Resilience', 'Vision', 'Commitment'],
      developmentAreas: ['Financial Projections', 'Legal Compliance', 'Customer Acquisition'],
      updatedAt: new Date().toISOString(),
      createdAt: existingProfile?.createdAt || new Date().toISOString(),
    };
    edpRepository.upsertProfile(profile);

    return submission;
  }

  async enrollProgramme(userId: string, programmeId: string, participantName: string, email: string): Promise<CohortParticipant> {
    const prog = edpRepository.getProgramme(programmeId);
    if (!prog) {
      throw new EDPError({ code: 'NOT_FOUND', message: `Programme "${programmeId}" not found.` }, 404);
    }

    const enrollmentId = `enr-${programmeId}-${userId}`;
    const existing = edpRepository.getParticipant(enrollmentId);
    if (existing) {
      return existing;
    }

    const participant: CohortParticipant = {
      enrollmentId,
      programmeId,
      userId,
      participantName,
      email,
      enrolledAt: new Date().toISOString(),
      status: 'ENROLLED',
      progressPercentage: 0,
      completedModules: [],
      attendancePercentage: 100,
      averageAssessmentScore: 85,
    };

    edpRepository.upsertParticipant(participant);
    return participant;
  }

  async saveImplementationPlan(userId: string, planData: Omit<ImplementationPlan, 'planId' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<ImplementationPlan> {
    const existing = edpRepository.getImplementationPlan(userId);
    const planId = existing?.planId || `plan-${userId}-${Date.now()}`;
    const plan: ImplementationPlan = {
      ...planData,
      planId,
      userId,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    edpRepository.upsertImplementationPlan(plan);
    return plan;
  }

  async recordFollowUp(record: Omit<FollowUpRecord, 'followUpId' | 'createdAt'>): Promise<FollowUpRecord> {
    const followUpId = `fu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const fullRecord: FollowUpRecord = {
      ...record,
      followUpId,
      createdAt: new Date().toISOString(),
    };
    edpRepository.upsertFollowUp(fullRecord);
    return fullRecord;
  }

  async updateBusinessOutcome(userId: string, outcome: Omit<BusinessOutcome, 'userId' | 'updatedTimestamp'>): Promise<BusinessOutcome> {
    const fullOutcome: BusinessOutcome = {
      ...outcome,
      userId,
      updatedTimestamp: new Date().toISOString(),
    };
    edpRepository.upsertBusinessOutcome(fullOutcome);
    return fullOutcome;
  }

  async submitAssignment(sub: Omit<AssignmentSubmission, 'assignmentId' | 'submittedAt'>): Promise<AssignmentSubmission> {
    const assignmentId = `asn-${sub.programmeId}-${sub.moduleId}-${sub.userId}`;
    const full: AssignmentSubmission = {
      ...sub,
      assignmentId,
      submittedAt: new Date().toISOString(),
    };
    edpRepository.upsertAssignment(full);
    return full;
  }
}

export const edpService = new EdpService();
