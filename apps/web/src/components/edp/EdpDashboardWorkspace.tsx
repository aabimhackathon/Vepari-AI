import { useState, useEffect } from 'react';
import {
  GraduationCap,
  Target,
  BookOpen,
  Award,
  CheckCircle2,
  Clock,
  Users,
  Compass,
  FileText,
  TrendingUp,
  Sparkles,
  ChevronRight,
  AlertCircle,
  Building,
} from 'lucide-react';
import { edpApiClient } from '../../services/edp/edpApiClient.ts';
import { WorkspacePageHeader, StatusBadge, DataTable } from '../workspace/WorkspacePrimitives.tsx';

export function EdpDashboardWorkspace() {
  const [activeTab, setActiveTab] = useState<'overview' | 'readiness' | 'curriculum' | 'programmes' | 'plan' | 'outcomes'>('overview');
  const [metrics, setMetrics] = useState<any>(null);
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [implementationPlan, setImplementationPlan] = useState<any>(null);
  const [outcome, setOutcome] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Readiness Assessment State
  const [assessmentAnswers, setAssessmentAnswers] = useState<Record<string, number>>({
    q1: 4,
    q2: 3,
    q3: 4,
    q4: 5,
    q5: 4,
  });
  const [assessmentResult, setAssessmentResult] = useState<any>(null);
  const [submittingAssessment, setSubmittingAssessment] = useState(false);

  // Implementation Plan Form State
  const [planForm, setPlanForm] = useState({
    businessName: 'VentureNova Global',
    executiveSummary: 'AI-powered sustainable enterprise operations and supply chain optimization.',
    visionStatement: 'To empower 100,000 SMEs with frictionless intelligence and capital access.',
    targetMarket: 'Micro, small and medium enterprises in emerging global markets.',
    revenueModel: 'SaaS subscription + Transaction fee marketplace model.',
    capitalRequired: 5000000,
    currencyCode: 'INR',
  });
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [mRes, pRes, modRes, profRes, planRes, outRes] = await Promise.all([
          edpApiClient.getMetrics().catch(() => null),
          edpApiClient.getProgrammes().catch(() => []),
          edpApiClient.getCurriculum().catch(() => []),
          edpApiClient.getProfile().catch(() => null),
          edpApiClient.getImplementationPlan().catch(() => null),
          edpApiClient.getBusinessOutcome().catch(() => null),
        ]);
        setMetrics(mRes);
        setProgrammes(pRes);
        setModules(modRes);
        setProfile(profRes);
        if (planRes) {
          setImplementationPlan(planRes);
          setPlanForm({
            businessName: planRes.businessName,
            executiveSummary: planRes.executiveSummary,
            visionStatement: planRes.visionStatement,
            targetMarket: planRes.targetMarket,
            revenueModel: planRes.revenueModel,
            capitalRequired: planRes.capitalRequired,
            currencyCode: planRes.currencyCode,
          });
        }
        setOutcome(outRes);
      } catch (err: any) {
        setError(err.message || 'Failed to load EDP data');
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, []);

  async function handleRunReadiness() {
    try {
      setSubmittingAssessment(true);
      const answers = Object.entries(assessmentAnswers).map(([qid, val]) => ({
        questionId: qid,
        selectedOptionId: 'opt-1',
        scoreValue: val,
      }));
      const res = await edpApiClient.submitReadinessAssessment(answers, {
        fullName: 'Alistair Vance',
        targetDemographic: 'FIRST_TIME_FOUNDER',
      });
      setAssessmentResult(res);
      const prof = await edpApiClient.getProfile();
      setProfile(prof);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingAssessment(false);
    }
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSavingPlan(true);
      const saved = await edpApiClient.saveImplementationPlan({
        ...planForm,
        milestones: [
          { milestoneId: 'm-1', title: 'Legal Incorporation', targetDate: '2026-03-31', status: 'IN_PROGRESS', deliverable: 'Private Limited / LLP registration' },
          { milestoneId: 'm-2', title: 'MVP Launch & First 50 Users', targetDate: '2026-05-30', status: 'PENDING', deliverable: 'Functional beta deployment' },
        ],
        riskAssessment: [
          { riskId: 'r-1', riskDescription: 'Regulatory compliance delays', mitigationStrategy: 'Proactive engagement with certified CAs' },
        ],
      });
      setImplementationPlan(saved);
      alert('Implementation plan successfully saved to secure vault.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingPlan(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center space-y-3">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-[#7D622D] border-t-transparent" />
        <p className="text-sm font-medium text-[#7D622D] dark:text-[#C8A96B]">Loading Vepari EDP Ecosystem...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 07 • EDP Academy & Ventures"
        title="Entrepreneurship Development Programme (EDP)"
        subtitle="End-to-end entrepreneurial journey: pre-training readiness, 15 modular curriculum modules, institutional training, and post-training implementation."
      />

      {error && (
        <div className="p-4 rounded-[8px] bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics overview bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Active Programmes</p>
          <p className="text-2xl font-bold font-serif">{metrics?.totalProgrammes ?? 4}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Global & National cohorts</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Enrolled Founders</p>
          <p className="text-2xl font-bold font-serif">{metrics?.activeEnrollees?.toLocaleString() ?? '3,390'}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Across 23 countries</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Readiness Score</p>
          <p className="text-2xl font-bold font-serif">{profile?.readinessScore ?? metrics?.averageReadinessScore ?? '74'}%</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Personalized TNA index</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Jobs & Ventures</p>
          <p className="text-2xl font-bold font-serif">{metrics?.totalJobsCreated?.toLocaleString() ?? '2,150'}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Created by graduates</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 gap-2 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview & Journey', icon: Compass },
          { id: 'readiness', label: 'Readiness & TNA', icon: Target },
          { id: 'curriculum', label: '15 Curriculum Modules', icon: BookOpen },
          { id: 'programmes', label: 'Cohorts & Training', icon: GraduationCap },
          { id: 'plan', label: 'Implementation Plan', icon: FileText },
          { id: 'outcomes', label: 'Outcomes & Impact', icon: TrendingUp },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'border-[#7D622D] dark:border-[#C8A96B] text-[#7D622D] dark:text-[#C8A96B]'
                  : 'border-transparent text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70 hover:text-[#3B2F2A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
                <h3 className="text-base font-bold font-serif">The Entrepreneurship Development Journey</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                VEPARI AI's Phase 07 EDP ecosystem guides aspiring entrepreneurs, students, MSME owners, women founders, and rural artisans through a rigorous, modular journey from raw inspiration to fully operating, investor-ready ventures with ongoing follow-up evaluation.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">1. Pre-Training</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Readiness assessment, psychometric profile & TNA analysis.</p>
                </div>
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">2. Training & LMS</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">15 modular curriculum areas, attendance & assignments.</p>
                </div>
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">3. Post-Training</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Venture implementation plan, mentorship & outcome tracking.</p>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <h4 className="text-sm font-bold font-serif">Active Enrolled Programmes</h4>
              <div className="space-y-3">
                {programmes.map((prog) => (
                  <div key={prog.programmeId} className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{prog.title}</span>
                        <StatusBadge label={prog.status} tone="bronze" />
                      </div>
                      <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">{prog.subtitle}</p>
                      <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                        Duration: {prog.durationWeeks} weeks · Lead Trainer: {prog.leadTrainer}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('programmes')}
                      className="px-3 py-1.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                    >
                      View Cohort
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <h4 className="text-sm font-bold font-serif flex items-center gap-2">
                <Award className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                Your Entrepreneur Profile
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Target Demographic</span>
                  <span className="font-semibold">{profile?.targetDemographic ?? 'First-Time Founder'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Current Stage</span>
                  <span className="font-semibold">{profile?.currentStage ?? 'Establishing'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Readiness Score</span>
                  <span className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">{profile?.readinessScore ?? 74}%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Jurisdiction</span>
                  <span className="font-semibold">{profile?.countryCode ?? 'IN'} (National)</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('readiness')}
                className="w-full py-2 rounded-[4px] border border-[#7D622D] text-[#7D622D] dark:border-[#C8A96B] dark:text-[#C8A96B] text-xs font-semibold hover:bg-[#7D622D]/10 cursor-pointer"
              >
                Retake Readiness Assessment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Readiness & TNA */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Pre-Training Readiness Assessment & Training Needs Analysis (TNA)</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Evaluate your foundational entrepreneurial mindset, market awareness, financial acumen, and operational readiness to receive personalized module recommendations.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="space-y-3">
                <label className="block text-xs font-semibold">1. How confident are you in identifying market gaps and validating customer pain points?</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={assessmentAnswers.q1}
                  onChange={(e) => setAssessmentAnswers({ ...assessmentAnswers, q1: Number(e.target.value) })}
                  className="w-full accent-[#7D622D] dark:accent-[#C8A96B]"
                />
                <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">Score: {assessmentAnswers.q1} / 5</span>
              </div>
              <div className="space-y-3">
                <label className="block text-xs font-semibold">2. How familiar are you with unit economics, cash flow forecasting, and runway calculation?</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={assessmentAnswers.q2}
                  onChange={(e) => setAssessmentAnswers({ ...assessmentAnswers, q2: Number(e.target.value) })}
                  className="w-full accent-[#7D622D] dark:accent-[#C8A96B]"
                />
                <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">Score: {assessmentAnswers.q2} / 5</span>
              </div>
              <div className="space-y-3">
                <label className="block text-xs font-semibold">3. How well do you understand legal entity structures (LLP, Pvt Ltd) and tax compliance?</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={assessmentAnswers.q3}
                  onChange={(e) => setAssessmentAnswers({ ...assessmentAnswers, q3: Number(e.target.value) })}
                  className="w-full accent-[#7D622D] dark:accent-[#C8A96B]"
                />
                <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">Score: {assessmentAnswers.q3} / 5</span>
              </div>
              <div className="space-y-3">
                <label className="block text-xs font-semibold">4. What is your level of resilience and commitment to long-term venture execution?</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={assessmentAnswers.q4}
                  onChange={(e) => setAssessmentAnswers({ ...assessmentAnswers, q4: Number(e.target.value) })}
                  className="w-full accent-[#7D622D] dark:accent-[#C8A96B]"
                />
                <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">Score: {assessmentAnswers.q4} / 5</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submittingAssessment}
              onClick={() => void handleRunReadiness()}
              className="px-5 py-2.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {submittingAssessment ? 'Analyzing Assessment...' : 'Compute Readiness Score & Generate TNA'}
            </button>

            {assessmentResult && (
              <div className="p-4 rounded-[6px] border border-[#7D622D]/40 bg-[#F2E8D6]/60 dark:bg-[#3B221E]/60 space-y-3 mt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold font-serif">Readiness Analysis Results</h4>
                  <span className="text-lg font-bold font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    {assessmentResult.totalScore}% Readiness
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                  {assessmentResult.summaryAnalysis}
                </p>
                <div>
                  <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Recommended Modules:</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {assessmentResult.recommendedModules.map((m: string) => (
                      <span key={m} className="px-2.5 py-1 rounded-[4px] bg-[#FAF7F2] dark:bg-[#1F1815] text-xs font-semibold border border-[#3B2F2A]/10">
                        {m.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Curriculum */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Authoritative 15-Module Curriculum & LMS</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              VEPARI AI features 15 comprehensive curriculum areas spanning Exploration, Establishment, Operations, Growth, and the four Founder’s Edge pillars.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {modules.map((mod) => (
                <div key={mod.moduleId} className="p-4 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono-tabular uppercase px-2 py-0.5 rounded-[3px] bg-[#7D622D]/15 text-[#7D622D] dark:text-[#C8A96B]">
                        Module {mod.moduleNumber} · {mod.pillar}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                        {mod.estimatedHours} hrs
                      </span>
                    </div>
                    <h4 className="text-sm font-bold font-serif">{mod.title}</h4>
                    <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 line-clamp-3">{mod.description}</p>
                  </div>
                  <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 flex items-center justify-between text-xs">
                    <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {mod.lessons?.length ?? 1} Lessons
                    </span>
                    <button
                      type="button"
                      onClick={() => alert(`Opening module "${mod.title}" interactive LMS lesson view.`)}
                      className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
                    >
                      Start Lesson →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Programmes & Cohorts */}
      {activeTab === 'programmes' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Cohort Training Management & Enrollment</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Join live instructor-led training cohorts, participate in peer review sessions, and track attendance and assignment submissions.
            </p>

            <div className="space-y-4 pt-2">
              {programmes.map((prog) => (
                <div key={prog.programmeId} className="p-5 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#1F1815] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold font-serif">{prog.title}</h4>
                      <StatusBadge label={prog.status} tone="bronze" />
                    </div>
                    <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{prog.description}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      <span>Duration: {prog.durationWeeks} Weeks</span>
                      <span>Target: {prog.targetDemographic.replace(/_/g, ' ')}</span>
                      <span>Enrolled: {prog.enrolledCount} / {prog.maxCapacity}</span>
                      <span>Trainer: {prog.leadTrainer}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await edpApiClient.enrollProgramme(prog.programmeId, 'Founder Alistair');
                        alert(`Successfully enrolled in "${prog.title}"!`);
                      } catch (err: any) {
                        alert(`Enrollment error: ${err.message}`);
                      }
                    }}
                    className="px-4 py-2 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                  >
                    Enroll in Cohort
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Implementation Plan */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Post-Training Venture Implementation Plan</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Translate your training insights into a formal, actionable implementation roadmap covering market validation, capital allocation, and operational milestones.
            </p>

            <form onSubmit={handleSavePlan} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Venture / Business Name</label>
                  <input
                    type="text"
                    value={planForm.businessName}
                    onChange={(e) => setPlanForm({ ...planForm, businessName: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Capital Requirement ({planForm.currencyCode})</label>
                  <input
                    type="number"
                    value={planForm.capitalRequired}
                    onChange={(e) => setPlanForm({ ...planForm, capitalRequired: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent text-xs"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Executive Summary</label>
                <textarea
                  rows={3}
                  value={planForm.executiveSummary}
                  onChange={(e) => setPlanForm({ ...planForm, executiveSummary: e.target.value })}
                  className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Target Market</label>
                  <input
                    type="text"
                    value={planForm.targetMarket}
                    onChange={(e) => setPlanForm({ ...planForm, targetMarket: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Revenue Model</label>
                  <input
                    type="text"
                    value={planForm.revenueModel}
                    onChange={(e) => setPlanForm({ ...planForm, revenueModel: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent text-xs"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPlan}
                className="px-5 py-2.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {savingPlan ? 'Saving Plan...' : 'Save Implementation Plan'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 6: Outcomes & Impact */}
      {activeTab === 'outcomes' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Post-Training Follow-Up & Business Outcome Tracking</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Track actual venture registration, monthly revenue growth, job creation, and ongoing mentor follow-up evaluations.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Registration Status</p>
                <p className="text-lg font-bold font-serif">{outcome?.registrationStatus ?? 'Private Limited'}</p>
                <p className="text-[10px] text-[#3B2F2A]/70">Verified statutory status</p>
              </div>
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Jobs Created</p>
                <p className="text-lg font-bold font-serif">{outcome?.jobsCreated ?? 12} Full-Time</p>
                <p className="text-[10px] text-[#3B2F2A]/70">Direct employment</p>
              </div>
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Monthly Revenue</p>
                <p className="text-lg font-bold font-serif">₹{outcome?.monthlyRevenue?.toLocaleString() ?? '850,000'}</p>
                <p className="text-[10px] text-[#3B2F2A]/70">Current MRR run-rate</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
