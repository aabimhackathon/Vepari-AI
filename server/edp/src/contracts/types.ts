export type EdpErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_PARAMETER'
  | 'RATE_LIMIT_EXCEEDED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export interface EdpErrorPayload {
  readonly code: EdpErrorCode;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export type EntrepreneurStage =
  | 'EXPLORING'
  | 'VALIDATING'
  | 'ESTABLISHING'
  | 'OPERATING'
  | 'GROWING'
  | 'PIVOTING';

export type TargetDemographic =
  | 'STUDENT_GRADUATE'
  | 'FIRST_TIME_FOUNDER'
  | 'MSME_OWNER'
  | 'WOMEN_ENTREPRENEUR'
  | 'RURAL_ENTREPRENEUR'
  | 'ARTISAN_FAMILY_BUSINESS'
  | 'SELF_HELP_GROUP'
  | 'GENERAL_ASPIRANT';

export interface EntrepreneurProfile {
  readonly profileId: string;
  readonly userId: string;
  readonly fullName: string;
  readonly email: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly targetDemographic: TargetDemographic;
  readonly currentStage: EntrepreneurStage;
  readonly industrySector: string;
  readonly businessIdeaOrName: string;
  readonly experienceYears: number;
  readonly readinessScore: number; // 0 - 100
  readonly strengths: readonly string[];
  readonly developmentAreas: readonly string[];
  readonly updatedAt: string;
  readonly createdAt: string;
}

export interface ReadinessQuestion {
  readonly questionId: string;
  readonly category: 'MINDSET' | 'MARKET_AWARENESS' | 'FINANCIAL_ACUMEN' | 'OPERATIONAL_READINESS' | 'DIGITAL_READINESS';
  readonly questionText: string;
  readonly options: readonly {
    readonly optionId: string;
    readonly text: string;
    readonly scoreValue: number; // 1 to 5
    readonly feedback: string;
  }[];
}

export interface ReadinessAssessmentSubmission {
  readonly submissionId: string;
  readonly userId: string;
  readonly answers: readonly {
    readonly questionId: string;
    readonly selectedOptionId: string;
    readonly scoreValue: number;
  }[];
  readonly totalScore: number;
  readonly categoryScores: Record<string, number>;
  readonly recommendedModules: readonly string[];
  readonly summaryAnalysis: string;
  readonly submittedAt: string;
}

export interface CurriculumLesson {
  readonly lessonId: string;
  readonly moduleId: string;
  readonly title: string;
  readonly description: string;
  readonly durationMinutes: number;
  readonly format: 'READING' | 'VIDEO_LECTURE' | 'CASE_STUDY' | 'INTERACTIVE_EXERCISE' | 'TEMPLATE_DOWNLOAD';
  readonly contentBody: string;
  readonly keyTakeaways: readonly string[];
  readonly actionItem: string;
}

export interface CurriculumModule {
  readonly moduleId: string;
  readonly moduleNumber: number; // 1 to 15
  readonly title: string;
  readonly pillar: 'EXPLORE' | 'ESTABLISH' | 'OPERATE' | 'GROW' | 'FOUNDER_EDGE' | 'CAPITAL' | 'PAPERWORK';
  readonly objective: string;
  readonly description: string;
  readonly estimatedHours: number;
  readonly lessons: readonly CurriculumLesson[];
}

export interface EdpProgramme {
  readonly programmeId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly durationWeeks: number;
  readonly targetDemographic: TargetDemographic;
  readonly countryScope: string; // 'GLOBAL' or specific ISO code
  readonly language: string;
  readonly leadTrainer: string;
  readonly status: 'ACTIVE' | 'ENROLLING' | 'COMPLETED' | 'ARCHIVED';
  readonly enrolledCount: number;
  readonly maxCapacity: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly createdAt: string;
}

export interface CohortParticipant {
  readonly enrollmentId: string;
  readonly programmeId: string;
  readonly userId: string;
  readonly participantName: string;
  readonly email: string;
  readonly enrolledAt: string;
  readonly status: 'ENROLLED' | 'IN_PROGRESS' | 'COMPLETED' | 'DROPPED';
  readonly progressPercentage: number;
  readonly completedModules: readonly string[];
  readonly attendancePercentage: number;
  readonly averageAssessmentScore: number;
}

export interface AttendanceRecord {
  readonly recordId: string;
  readonly programmeId: string;
  readonly sessionId: string;
  readonly sessionTitle: string;
  readonly sessionDate: string;
  readonly userId: string;
  readonly status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  readonly markedAt: string;
  readonly notes?: string;
}

export interface AssignmentSubmission {
  readonly assignmentId: string;
  readonly programmeId: string;
  readonly moduleId: string;
  readonly userId: string;
  readonly title: string;
  readonly submissionContent: string;
  readonly status: 'DRAFT' | 'SUBMITTED' | 'GRADED' | 'RE_SUBMIT';
  readonly gradeScore?: number; // 0 - 100
  readonly trainerFeedback?: string;
  readonly submittedAt: string;
  readonly gradedAt?: string;
}

export interface ImplementationPlan {
  readonly planId: string;
  readonly userId: string;
  readonly programmeId?: string;
  readonly businessName: string;
  readonly executiveSummary: string;
  readonly visionStatement: string;
  readonly targetMarket: string;
  readonly revenueModel: string;
  readonly capitalRequired: number;
  readonly currencyCode: string;
  readonly milestones: readonly {
    readonly milestoneId: string;
    readonly title: string;
    readonly targetDate: string;
    readonly status: 'PENDING' | 'IN_PROGRESS' | 'ACHIEVED';
    readonly deliverable: string;
  }[];
  readonly riskAssessment: readonly {
    readonly riskId: string;
    readonly riskDescription: string;
    readonly mitigationStrategy: string;
  }[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FollowUpRecord {
  readonly followUpId: string;
  readonly userId: string;
  readonly scheduledDate: string;
  readonly status: 'SCHEDULED' | 'COMPLETED' | 'MISSED' | 'RESCHEDULED';
  readonly mentorName: string;
  readonly discussionNotes: string;
  readonly keyActionItems: readonly string[];
  readonly satisfactionScore: number; // 1 to 5
  readonly createdAt: string;
}

export interface BusinessOutcome {
  readonly outcomeId: string;
  readonly userId: string;
  readonly businessName: string;
  readonly registrationStatus: 'UNREGISTERED' | 'PROPRIETORSHIP' | 'PARTNERSHIP' | 'LLP' | 'PRIVATE_LIMITED';
  readonly registrationDate?: string;
  readonly jobsCreated: number;
  readonly monthlyRevenue: number;
  readonly currencyCode: string;
  readonly fundingRaised: number;
  readonly exportActive: boolean;
  readonly updatedTimestamp: string;
}

export interface EdpMetrics {
  readonly totalProgrammes: number;
  readonly activeEnrollees: number;
  readonly graduatesCount: number;
  readonly averageReadinessScore: number;
  readonly registeredBusinessesCount: number;
  readonly totalJobsCreated: number;
  readonly averageSatisfactionRating: number;
}
