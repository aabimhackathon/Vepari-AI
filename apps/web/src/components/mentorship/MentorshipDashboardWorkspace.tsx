import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  Lock,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  isSafeExternalHttpsUrl,
  mentorshipApi,
  type ActionPlanWithMetricsDto,
  type AiDraftResultDto,
  type BusinessStageDto,
  type MentorMatchDto,
  type MentorOwnProfileDto,
  type MentorPricingModelDto,
  type MentorPublicDto,
  type MenteeProfileDto,
  type MentorshipFormatDto,
  type MentorshipReferenceDto,
  type MentorshipRelationshipDto,
  type MentorshipRequestDto,
  type MentorshipSessionDto,
  type NoteDto,
  type OverviewMetricsDto,
  type ProgrammeApplicationDto,
  type ProgrammeDto,
  type ReportDto,
  type SharedDocumentDto,
  type VerificationRecordDto,
} from '../../services/mentorship/mentorshipApiClient.ts';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
  type BadgeTone,
} from '../workspace/WorkspacePrimitives.tsx';

type TabKey =
  | 'overview'
  | 'discover'
  | 'matches'
  | 'engagements'
  | 'profiles'
  | 'programmes'
  | 'trust';

const TRUST_FLAG_LABELS: Record<string, string> = {
  identityVerified: 'Identity',
  credentialsVerified: 'Credentials',
  experienceVerified: 'Experience',
  institutionAffiliated: 'Institution',
  backgroundChecked: 'Background',
  activeInGoodStanding: 'Good Standing',
};

function statusTone(status: string): BadgeTone {
  if (['VERIFIED', 'ACTIVE', 'CONFIRMED', 'COMPLETED', 'ACCEPTED'].includes(status)) return 'olive';
  if (['SUBMITTED', 'UNDER_REVIEW', 'PARTIALLY_VERIFIED', 'PENDING_CONFIRMATION', 'SENT_TO_MENTOR', 'PROPOSED', 'PAUSED', 'RESCHEDULE_REQUESTED'].includes(status)) return 'bronze';
  if (['REJECTED', 'REVOKED', 'EXPIRED', 'DECLINED', 'CANCELLED', 'TERMINATED', 'MISSED', 'BLOCKED'].includes(status)) return 'terracotta';
  return 'neutral';
}

function splitCsv(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatCategory(cat: string): string {
  return cat
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function MentorshipDashboardWorkspace() {
  const { user, emailVerified, adminRole } = useAuth();
  const isAdmin = Boolean(adminRole);
  const canWrite = Boolean(user && emailVerified);

  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Reference & Overview
  const [reference, setReference] = useState<MentorshipReferenceDto | null>(null);
  const [overview, setOverview] = useState<OverviewMetricsDto | null>(null);

  // Discovery
  const [mentors, setMentors] = useState<MentorPublicDto[]>([]);
  const [q, setQ] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterFormat, setFilterFormat] = useState('');
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false);
  const [filterSort, setFilterSort] = useState('COMPLETED_SESSIONS_DESC');

  // Matching
  const [matches, setMatches] = useState<MentorMatchDto[]>([]);

  // Profiles
  const [mentorProfile, setMentorProfile] = useState<MentorOwnProfileDto | null>(null);
  const [menteeProfile, setMenteeProfile] = useState<MenteeProfileDto | null>(null);

  // Mentor form
  const [mrName, setMrName] = useState('');
  const [mrHeadline, setMrHeadline] = useState('');
  const [mrBio, setMrBio] = useState('');
  const [mrCategories, setMrCategories] = useState('STARTUP_FOUNDER');
  const [mrExpertise, setMrExpertise] = useState('');
  const [mrIndustries, setMrIndustries] = useState('');
  const [mrLanguages, setMrLanguages] = useState('English');
  const [mrCountry, setMrCountry] = useState('IN');
  const [mrJurisdiction, setMrJurisdiction] = useState('');
  const [mrTimezone, setMrTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [mrYears, setMrYears] = useState('5');
  const [mrFormats, setMrFormats] = useState<MentorshipFormatDto[]>(['VIDEO_CALL']);
  const [mrPricing, setMrPricing] = useState<MentorPricingModelDto>('PRO_BONO');
  const [mrCurrency, setMrCurrency] = useState('USD');
  const [mrFeeMinor, setMrFeeMinor] = useState('0');
  const [mrAccepting, setMrAccepting] = useState(true);
  const [mrVisibility, setMrVisibility] = useState<'PUBLIC' | 'REGISTERED_ONLY' | 'PRIVATE'>('PUBLIC');
  const [mrPrivateEmail, setMrPrivateEmail] = useState('');

  // Mentee form
  const [meName, setMeName] = useState('');
  const [meStage, setMeStage] = useState<BusinessStageDto>('IDEA');
  const [meHasBiz, setMeHasBiz] = useState(false);
  const [meBizName, setMeBizName] = useState('');
  const [meSectors, setMeSectors] = useState('');
  const [meGoals, setMeGoals] = useState('');
  const [meChallenges, setMeChallenges] = useState('');
  const [meExpertise, setMeExpertise] = useState('');
  const [meLanguages, setMeLanguages] = useState('English');
  const [meCountry, setMeCountry] = useState('IN');
  const [meJurisdiction, setMeJurisdiction] = useState('');
  const [meTimezone, setMeTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [meBudgetCurrency, setMeBudgetCurrency] = useState('USD');
  const [meMaxBudget, setMeMaxBudget] = useState('0');

  // Engagements
  const [requests, setRequests] = useState<MentorshipRequestDto[]>([]);
  const [relationships, setRelationships] = useState<MentorshipRelationshipDto[]>([]);
  const [sessions, setSessions] = useState<MentorshipSessionDto[]>([]);
  const [actionPlans, setActionPlans] = useState<ActionPlanWithMetricsDto[]>([]);
  const [notes, setNotes] = useState<NoteDto[]>([]);
  const [documents, setDocuments] = useState<SharedDocumentDto[]>([]);

  // Request dialog
  const [requestTarget, setRequestTarget] = useState<MentorPublicDto | null>(null);
  const [reqObjective, setReqObjective] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [reqFormat, setReqFormat] = useState<MentorshipFormatDto>('VIDEO_CALL');
  const [reqLanguages, setReqLanguages] = useState('English');
  const [reqBusy, setReqBusy] = useState(false);

  // Session form
  const [sesRelId, setSesRelId] = useState('');
  const [sesTitle, setSesTitle] = useState('');
  const [sesAgenda, setSesAgenda] = useState('');
  const [sesStartLocal, setSesStartLocal] = useState('');
  const [sesDuration, setSesDuration] = useState('45');
  const [sesTimezone, setSesTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [sesLink, setSesLink] = useState('');

  // Agenda helper
  const [draftTopic, setDraftTopic] = useState('');
  const [draftChallenge, setDraftChallenge] = useState('');
  const [aiDraft, setAiDraft] = useState<AiDraftResultDto | null>(null);

  // Action plan / item forms
  const [planRelId, setPlanRelId] = useState('');
  const [planTitle, setPlanTitle] = useState('');
  const [itemTitleByPlan, setItemTitleByPlan] = useState<Record<string, string>>({});
  const [itemDueByPlan, setItemDueByPlan] = useState<Record<string, string>>({});

  // Notes / docs / feedback forms
  const [noteRelId, setNoteRelId] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<'PRIVATE' | 'SHARED'>('PRIVATE');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [docRelId, setDocRelId] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [fbRelId, setFbRelId] = useState('');
  const [fbRating, setFbRating] = useState('5');
  const [fbComment, setFbComment] = useState('');

  // Programmes
  const [programmes, setProgrammes] = useState<ProgrammeDto[]>([]);
  const [applications, setApplications] = useState<ProgrammeApplicationDto[]>([]);
  const [progStatementById, setProgStatementById] = useState<Record<string, string>>({});
  const [newProgTitle, setNewProgTitle] = useState('');
  const [newProgOrg, setNewProgOrg] = useState('');
  const [newProgDesc, setNewProgDesc] = useState('');
  const [newProgCountry, setNewProgCountry] = useState('IN');
  const [newProgUrl, setNewProgUrl] = useState('');
  const [newProgSectors, setNewProgSectors] = useState('');

  // Trust & Safety
  const [verifications, setVerifications] = useState<VerificationRecordDto[]>([]);
  const [verSummary, setVerSummary] = useState('');
  const [verUrls, setVerUrls] = useState('');
  const [verDimensions, setVerDimensions] = useState<string[]>(['identityVerified']);
  const [reports, setReports] = useState<ReportDto[]>([]);
  const [repTargetType, setRepTargetType] = useState('MENTOR');
  const [repTargetId, setRepTargetId] = useState('');
  const [repReason, setRepReason] = useState('MISCONDUCT');
  const [repDetails, setRepDetails] = useState('');

  const hydrateMentorForm = (p: MentorOwnProfileDto) => {
    setMrName(p.displayName);
    setMrHeadline(p.headline);
    setMrBio(p.bio);
    setMrCategories(p.mentorCategories.join(', '));
    setMrExpertise(p.expertiseAreas.join(', '));
    setMrIndustries(p.industries.join(', '));
    setMrLanguages(p.languages.join(', '));
    setMrCountry(p.countryCode);
    setMrJurisdiction(p.jurisdiction);
    setMrTimezone(p.timezone);
    setMrYears(String(p.yearsExperience));
    setMrFormats([...p.mentorshipFormats]);
    setMrPricing(p.pricingModel);
    setMrCurrency(p.currencyCode);
    setMrFeeMinor(String(p.sessionFeeMinor));
    setMrAccepting(p.acceptingMentees);
    setMrVisibility(p.visibility);
    setMrPrivateEmail(p.privateContactEmail ?? '');
  };

  const hydrateMenteeForm = (p: MenteeProfileDto) => {
    setMeName(p.displayName);
    setMeStage(p.businessStage);
    setMeHasBiz(p.hasRegisteredBusiness);
    setMeBizName(p.businessName ?? '');
    setMeSectors(p.sectors.join(', '));
    setMeGoals(p.goals.join(', '));
    setMeChallenges(p.challenges.join(', '));
    setMeExpertise(p.preferredExpertise.join(', '));
    setMeLanguages(p.languages.join(', '));
    setMeCountry(p.countryCode);
    setMeJurisdiction(p.jurisdiction);
    setMeTimezone(p.timezone);
    setMeBudgetCurrency(p.budgetCurrencyCode);
    setMeMaxBudget(String(p.maxBudgetMinor));
  };

  const loadMentors = useCallback(async () => {
    const res = await mentorshipApi.discoverMentors({
      q,
      category: filterCategory,
      countryCode: filterCountry,
      format: filterFormat,
      verifiedOnly: filterVerifiedOnly,
      sort: filterSort,
    });
    setMentors(res.mentors);
  }, [q, filterCategory, filterCountry, filterFormat, filterVerifiedOnly, filterSort]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [refData, mentorList, progList] = await Promise.all([
        mentorshipApi.getReference(),
        mentorshipApi.discoverMentors({ sort: filterSort }),
        mentorshipApi.listProgrammes(),
      ]);
      setReference(refData);
      setMentors(mentorList.mentors);
      setProgrammes(progList.programmes);

      if (user && emailVerified) {
        const [ov, mProf, meProf, reqs, rels, sess, plans, nts, docs, vers, reps, apps] = await Promise.all([
          mentorshipApi.getOverview().catch(() => null),
          mentorshipApi.getMyMentorProfile().catch(() => ({ profile: null })),
          mentorshipApi.getMyMenteeProfile().catch(() => ({ profile: null })),
          mentorshipApi.listRequests().catch(() => ({ requests: [] })),
          mentorshipApi.listRelationships().catch(() => ({ relationships: [] })),
          mentorshipApi.listSessions().catch(() => ({ sessions: [] })),
          mentorshipApi.listActionPlans().catch(() => ({ plans: [] })),
          mentorshipApi.listNotes().catch(() => ({ notes: [] })),
          mentorshipApi.listDocuments().catch(() => ({ documents: [] })),
          mentorshipApi.listVerifications().catch(() => ({ records: [] })),
          mentorshipApi.listReports().catch(() => ({ reports: [] })),
          mentorshipApi.listProgrammeApplications().catch(() => ({ applications: [] })),
        ]);
        setOverview(ov);
        if (mProf.profile) {
          setMentorProfile(mProf.profile);
          hydrateMentorForm(mProf.profile);
        }
        if (meProf.profile) {
          setMenteeProfile(meProf.profile);
          hydrateMenteeForm(meProf.profile);
          mentorshipApi
            .getRecommendations()
            .then((r) => setMatches(r.recommendations))
            .catch(() => setMatches([]));
        }
        setRequests(reqs.requests);
        setRelationships(rels.relationships);
        setSessions(sess.sessions);
        setActionPlans(plans.plans);
        setNotes(nts.notes);
        setDocuments(docs.documents);
        setVerifications(vers.records);
        setReports(reps.reports);
        setApplications(apps.applications);
        if (rels.relationships[0]) {
          const firstRelId = rels.relationships[0].relationshipId;
          setSesRelId((prev) => prev || firstRelId);
          setPlanRelId((prev) => prev || firstRelId);
          setNoteRelId((prev) => prev || firstRelId);
          setDocRelId((prev) => prev || firstRelId);
          setFbRelId((prev) => prev || firstRelId);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Mentorship Pillar.');
    } finally {
      setLoading(false);
    }
  }, [user, emailVerified, filterSort]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const handleError = (err: unknown) => {
    setNotice(null);
    setError(err instanceof Error ? err.message : 'Action could not be completed.');
  };

  async function handleSaveMentor(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await mentorshipApi.saveMyMentorProfile({
        displayName: mrName,
        headline: mrHeadline,
        bio: mrBio,
        mentorCategories: splitCsv(mrCategories),
        expertiseAreas: splitCsv(mrExpertise),
        industries: splitCsv(mrIndustries),
        languages: splitCsv(mrLanguages),
        countryCode: mrCountry,
        jurisdiction: mrJurisdiction,
        timezone: mrTimezone,
        yearsExperience: Number(mrYears),
        mentorshipFormats: mrFormats,
        pricingModel: mrPricing,
        currencyCode: mrCurrency,
        sessionFeeMinor: mrPricing === 'FREE' || mrPricing === 'PRO_BONO' ? 0 : Number(mrFeeMinor),
        acceptingMentees: mrAccepting,
        visibility: mrVisibility,
        privateContactEmail: mrPrivateEmail || undefined,
      });
      setMentorProfile(res.profile);
      showNotice('Mentor profile saved. Verification status can only be granted by an independent reviewer.');
      await loadMentors();
    } catch (err) {
      handleError(err);
    }
  }

  async function handleSaveMentee(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await mentorshipApi.saveMyMenteeProfile({
        displayName: meName,
        businessStage: meStage,
        hasRegisteredBusiness: meHasBiz,
        businessName: meBizName || undefined,
        sectors: splitCsv(meSectors),
        goals: splitCsv(meGoals),
        challenges: splitCsv(meChallenges),
        preferredExpertise: splitCsv(meExpertise),
        preferredFormats: ['VIDEO_CALL'],
        languages: splitCsv(meLanguages),
        countryCode: meCountry,
        jurisdiction: meJurisdiction,
        timezone: meTimezone,
        budgetCurrencyCode: meBudgetCurrency,
        maxBudgetMinor: Number(meMaxBudget),
        visibility: 'MENTORS_ONLY',
      });
      setMenteeProfile(res.profile);
      const recs = await mentorshipApi.getRecommendations();
      setMatches(recs.recommendations);
      showNotice('Mentee profile saved and deterministic mentor matches refreshed.');
    } catch (err) {
      handleError(err);
    }
  }

  async function handleSendRequest() {
    if (!requestTarget) return;
    setReqBusy(true);
    try {
      await mentorshipApi.createRequest({
        mentorUid: requestTarget.userId,
        objective: reqObjective,
        message: reqMessage,
        preferredFormat: reqFormat,
        preferredLanguages: splitCsv(reqLanguages),
        submitImmediately: true,
      });
      setRequestTarget(null);
      setReqObjective('');
      setReqMessage('');
      showNotice('Mentorship request submitted.');
      await loadAll();
    } catch (err) {
      handleError(err);
    } finally {
      setReqBusy(false);
    }
  }

  async function handleScheduleSession(e: FormEvent) {
    e.preventDefault();
    try {
      await mentorshipApi.scheduleSession({
        relationshipId: sesRelId,
        title: sesTitle,
        agenda: sesAgenda || undefined,
        scheduledStartIso: new Date(sesStartLocal).toISOString(),
        durationMinutes: Number(sesDuration),
        timezone: sesTimezone,
        format: 'VIDEO_CALL',
        meetingLink: sesLink || undefined,
      });
      setSesTitle('');
      setSesAgenda('');
      setSesStartLocal('');
      setSesLink('');
      showNotice('Session proposed. External video provider sync requires credentials; use manual HTTPS link or .ics download.');
      await loadAll();
    } catch (err) {
      handleError(err);
    }
  }

  async function handleDraftAgenda(e: FormEvent) {
    e.preventDefault();
    try {
      const draft = await mentorshipApi.draftAgenda({
        topic: draftTopic,
        businessStage: meStage,
        challenge: draftChallenge,
      });
      setAiDraft(draft);
    } catch (err) {
      handleError(err);
    }
  }

  const tabs: { id: TabKey; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'discover', label: 'Discover Mentors' },
    { id: 'matches', label: 'Matches' },
    { id: 'engagements', label: 'Engagements' },
    { id: 'profiles', label: 'Profiles' },
    { id: 'programmes', label: 'Programmes' },
    { id: 'trust', label: 'Trust & Safety' },
  ];

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 10 · Mentorship Pillar"
        title="Mentorship Ecosystem"
        subtitle="Structured mentor discovery, explainable matching, verified trust dimensions, timezone-aware sessions, action plans, and institutional programmes."
      />

      {!user && (
        <div className="rounded-lg border border-[#C8A96B]/50 bg-[#F2E8D6] px-4 py-3 text-sm text-[#3B2F2A] dark:border-[#C8A96B]/30 dark:bg-[#2A211D] dark:text-[#F2E8D6]">
          <Lock className="mr-2 inline h-4 w-4 text-[#7D622D]" />
          You are browsing public mentor profiles and active programmes. Sign in with a verified email to save profiles, request mentorship, or manage engagements.
        </div>
      )}

      {user && !emailVerified && (
        <div className="rounded-lg border border-[#B45B4A]/50 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]">
          Please verify your email address before creating profiles, sending mentorship requests, or scheduling sessions.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#B45B4A]/60 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#B45B4A] dark:text-[#F2C6BD]">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-[#5A6B4F]/50 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3B2F2A] dark:text-[#E2EBDC]">
          <CheckCircle2 className="mr-2 inline h-4 w-4 text-[#5A6B4F]" />
          {notice}
        </div>
      )}

      <TabStrip tabs={tabs} active={tab} onChange={setTab} ariaLabel="Mentorship Pillar Sections" />

      {loading ? (
        <div className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-8 text-center text-sm text-[#3B2F2A]/70 dark:border-[#F2E8D6]/15 dark:bg-[#1F1815] dark:text-[#F2E8D6]/70">
          Loading persisted mentorship records...
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: 'Active Engagements', value: overview?.activeRelationships ?? 0 },
                  { label: 'Pending Requests', value: overview?.pendingRequests ?? 0 },
                  { label: 'Upcoming Sessions', value: overview?.upcomingSessions ?? 0 },
                  { label: 'Open Action Items', value: overview?.openActionItems ?? 0 },
                  { label: 'Completed Sessions', value: overview?.completedSessions ?? 0 },
                  { label: 'Overdue Actions', value: overview?.overdueActionItems ?? 0 },
                  { label: 'Public Mentors', value: mentors.length },
                  { label: 'Active Programmes', value: programmes.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]"
                  >
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      {stat.label}
                    </p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-[#3B2F2A] dark:text-[#F2E8D6]">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                  <h3 className="font-serif text-lg font-semibold text-[#3B2F2A] dark:text-[#F2E8D6]">
                    Integration & Provider Transparency
                  </h3>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">Calendar Export (.ics)</dt>
                      <StatusBadge tone="olive" label="AVAILABLE" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">Video Conferencing API</dt>
                      <StatusBadge tone="bronze" label="REQUIRES_CREDENTIALS" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">External Calendar Sync</dt>
                      <StatusBadge tone="bronze" label="REQUIRES_CREDENTIALS" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">Online Payment Processing</dt>
                      <StatusBadge tone="bronze" label="REQUIRES_PROVIDER" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">Live Generative AI Assistant</dt>
                      <StatusBadge tone="neutral" label="UNAVAILABLE_NOT_CONFIGURED" />
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
                    No mentor profiles, ratings, reviews, or institutional endorsements are fabricated. Ratings appear strictly after verified participant feedback.
                  </p>
                </section>

                <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                  <h3 className="font-serif text-lg font-semibold text-[#3B2F2A] dark:text-[#F2E8D6]">
                    Cross-Pillar Links (Read-Only)
                  </h3>
                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span>Phase 07 EDP Programmes ({reference?.edpProgrammes.length ?? 0})</span>
                      <Link className="font-mono text-xs text-[#7D622D] underline dark:text-[#C8A96B]" to="/app/edp">
                        Open EDP
                      </Link>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Phase 08 Capital Opportunities ({reference?.capitalLinks.length ?? 0})</span>
                      <Link className="font-mono text-xs text-[#7D622D] underline dark:text-[#C8A96B]" to="/app/capital">
                        Open Capital
                      </Link>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Phase 09 Network Organisations ({reference?.networkOrganisations.length ?? 0})</span>
                      <Link className="font-mono text-xs text-[#7D622D] underline dark:text-[#C8A96B]" to="/app/network">
                        Open Network
                      </Link>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Supported Languages</span>
                      <span className="font-mono text-xs text-[#5A6B4F]">
                        {reference?.languages.length ?? 23} languages
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {tab === 'discover' && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 md:grid-cols-6 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search expertise, sector, name"
                  className="rounded border border-[#3B2F2A]/25 bg-white px-3 py-2 text-sm md:col-span-2 dark:border-[#F2E8D6]/20 dark:bg-[#1F1815]"
                />
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="rounded border border-[#3B2F2A]/25 bg-white px-2 py-2 text-sm dark:border-[#F2E8D6]/20 dark:bg-[#1F1815]"
                >
                  <option value="">All Categories</option>
                  {(reference?.mentorCategories ?? []).map((c) => (
                    <option key={c} value={c}>{formatCategory(c)}</option>
                  ))}
                </select>
                <select
                  value={filterCountry}
                  onChange={(e) => setFilterCountry(e.target.value)}
                  className="rounded border border-[#3B2F2A]/25 bg-white px-2 py-2 text-sm dark:border-[#F2E8D6]/20 dark:bg-[#1F1815]"
                >
                  <option value="">All Countries</option>
                  {(reference?.countries ?? []).map((c) => (
                    <option key={c.code} value={c.code}>{c.name} ({c.code})</option>
                  ))}
                </select>
                <select
                  value={filterFormat}
                  onChange={(e) => setFilterFormat(e.target.value)}
                  className="rounded border border-[#3B2F2A]/25 bg-white px-2 py-2 text-sm dark:border-[#F2E8D6]/20 dark:bg-[#1F1815]"
                >
                  <option value="">All Formats</option>
                  {(reference?.formats ?? []).map((f) => (
                    <option key={f} value={f}>{formatCategory(f)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void loadMentors().catch(handleError)}
                  className="rounded bg-[#3B2F2A] px-4 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#52423B]"
                >
                  Apply Filters
                </button>
                <label className="flex items-center gap-2 text-xs text-[#3B2F2A]/80 md:col-span-3 dark:text-[#F2E8D6]/80">
                  <input
                    type="checkbox"
                    checked={filterVerifiedOnly}
                    onChange={(e) => setFilterVerifiedOnly(e.target.checked)}
                  />
                  Verified / Partially Verified only
                </label>
                <select
                  value={filterSort}
                  onChange={(e) => setFilterSort(e.target.value)}
                  className="rounded border border-[#3B2F2A]/25 bg-white px-2 py-1.5 text-xs md:col-span-3 dark:border-[#F2E8D6]/20 dark:bg-[#1F1815]"
                >
                  <option value="COMPLETED_SESSIONS_DESC">Sort: Completed Sessions</option>
                  <option value="EXPERIENCE_DESC">Sort: Years Experience</option>
                  <option value="FEE_ASC">Sort: Lowest Fee</option>
                  <option value="RATING_DESC">Sort: Verified Rating (unrated last)</option>
                </select>
              </div>

              {mentors.length === 0 ? (
                <EmptyStateCard
                  icon={<Users className="h-5 w-5" />}
                  title="No matching mentors published yet"
                  description="We never populate fake mentors or invented reviews. Create your mentor profile in the Profiles tab to appear in the directory."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {mentors.map((m) => (
                    <article
                      key={m.mentorId}
                      className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-lg font-semibold text-[#3B2F2A] dark:text-[#F2E8D6]">
                            {m.displayName}
                          </h3>
                          <p className="text-sm text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">{m.headline}</p>
                        </div>
                        <StatusBadge tone={statusTone(m.verificationStatus)} label={m.verificationStatus} />
                      </div>
                      <p className="mt-2 text-sm text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">{m.bio}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-mono">
                        {Object.entries(m.trustFlags)
                          .filter(([, ok]) => ok)
                          .map(([key]) => (
                            <span
                              key={key}
                              className="rounded border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-2 py-0.5 text-[#5A6B4F]"
                            >
                              {TRUST_FLAG_LABELS[key] ?? key}
                            </span>
                          ))}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                        <span>Country: {m.countryCode} ({m.jurisdiction})</span>
                        <span>Experience: {m.yearsExperience} yrs</span>
                        <span>Pricing: {m.pricingModel} ({m.currencyCode} {m.sessionFeeMinor})</span>
                        <span>
                          Rating: {m.feedbackCount > 0 && m.averageRating !== null ? `${m.averageRating}/5 (${m.feedbackCount})` : 'No feedback yet'}
                        </span>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          disabled={!canWrite || user?.uid === m.userId || !m.acceptingMentees}
                          onClick={() => {
                            setRequestTarget(m);
                            setReqFormat(m.mentorshipFormats[0] ?? 'VIDEO_CALL');
                            setReqLanguages(m.languages[0] ?? 'English');
                          }}
                          className="rounded bg-[#3B2F2A] px-3 py-1.5 text-xs font-medium text-[#FAF7F2] disabled:opacity-40"
                        >
                          {user?.uid === m.userId ? 'Your Profile' : m.acceptingMentees ? 'Request Mentorship' : 'Not Accepting'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'matches' && (
            <div className="space-y-4">
              {!menteeProfile ? (
                <EmptyStateCard
                  icon={<Sparkles className="h-5 w-5" />}
                  title="Complete your mentee profile to view explainable matches"
                  description="Matches are computed deterministically from your sector, expertise, languages, jurisdiction, format, and budget preferences."
                />
              ) : matches.length === 0 ? (
                <EmptyStateCard
                  icon={<Sparkles className="h-5 w-5" />}
                  title="No eligible mentors available to match yet"
                  description="As verified mentors join the directory and open availability, deterministic matches will appear here with full scoring explanations."
                />
              ) : (
                <div className="space-y-4">
                  {matches.map((rec) => (
                    <div
                      key={rec.mentor.mentorId}
                      className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-serif text-lg font-semibold">{rec.mentor.displayName}</h3>
                          <p className="text-sm text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">{rec.mentor.headline}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-lg font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                            {rec.deterministicScore}/{rec.maxPossibleScore}
                          </p>
                          <p className="font-mono text-[10px] uppercase text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60">
                            Deterministic Profile Match
                          </p>
                        </div>
                      </div>
                      <ul className="mt-3 grid gap-2 text-xs md:grid-cols-2">
                        {rec.matchedFactors.map((f) => (
                          <li key={f.factor} className="rounded border border-[#3B2F2A]/10 p-2 dark:border-[#F2E8D6]/10">
                            <span className="font-semibold">{f.factor}</span> ({f.points}/{f.maxPoints}): {f.detail}
                          </li>
                        ))}
                      </ul>
                      {rec.limitations.length > 0 && (
                        <div className="mt-3 rounded border border-[#C8A96B]/40 bg-[#F2E8D6]/60 p-2.5 text-xs dark:bg-[#1F1815]">
                          <strong className="font-mono uppercase text-[10px] text-[#7D622D]">Limitations:</strong>{' '}
                          {rec.limitations.join(' · ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'engagements' && (
            <div className="space-y-6">
              {!canWrite ? (
                <EmptyStateCard
                  icon={<ClipboardList className="h-5 w-5" />}
                  title="Sign in with a verified email"
                  description="Manage mentorship requests, relationships, timezone-aware sessions, action plans, private/shared notes, and feedback."
                />
              ) : (
                <>
                  {/* Requests */}
                  <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                    <h3 className="font-serif text-lg font-semibold">Mentorship Requests ({requests.length})</h3>
                    {requests.length === 0 ? (
                      <p className="mt-2 text-sm text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">No requests yet.</p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {requests.map((r) => (
                          <div key={r.requestId} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#3B2F2A]/15 p-3 text-sm dark:border-[#F2E8D6]/15">
                            <div>
                              <p className="font-medium">{r.objective}</p>
                              <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                                {r.message} · Payment: {r.paymentStatus} ({r.quotedCurrencyCode} {r.quotedFeeMinor})
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge tone={statusTone(r.status)} label={r.status} />
                              {user?.uid === r.mentorUid && ['SENT_TO_MENTOR', 'SUBMITTED'].includes(r.status) && (
                                <>
                                  <button type="button" onClick={() => void mentorshipApi.transitionRequest(r.requestId, 'ACCEPTED').then(() => { showNotice('Request accepted and engagement started.'); return loadAll(); }).catch(handleError)} className="rounded bg-[#5A6B4F] px-2.5 py-1 text-xs text-white">Accept</button>
                                  <button type="button" onClick={() => void mentorshipApi.transitionRequest(r.requestId, 'DECLINED').then(() => { showNotice('Request declined.'); return loadAll(); }).catch(handleError)} className="rounded bg-[#B45B4A] px-2.5 py-1 text-xs text-white">Decline</button>
                                </>
                              )}
                              {user?.uid === r.menteeUid && ['DRAFT', 'SUBMITTED', 'SENT_TO_MENTOR'].includes(r.status) && (
                                <button type="button" onClick={() => void mentorshipApi.transitionRequest(r.requestId, 'WITHDRAWN').then(() => { showNotice('Request withdrawn.'); return loadAll(); }).catch(handleError)} className="rounded border border-[#B45B4A] px-2.5 py-1 text-xs text-[#B45B4A]">Withdraw</button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Relationships */}
                  <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                    <h3 className="font-serif text-lg font-semibold">Relationships ({relationships.length})</h3>
                    {relationships.length === 0 ? (
                      <p className="mt-2 text-sm text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">No active or past mentorship relationships yet.</p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {relationships.map((rel) => (
                          <div key={rel.relationshipId} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#3B2F2A]/15 p-3 text-sm dark:border-[#F2E8D6]/15">
                            <div>
                              <p className="font-medium">{rel.objective}</p>
                              <p className="font-mono text-[11px] text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60">ID: {rel.relationshipId} · Role: {user?.uid === rel.mentorUid ? 'Mentor' : 'Mentee'}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge tone={statusTone(rel.status)} label={rel.status} />
                              {rel.status === 'ACTIVE' && (
                                <>
                                  <button type="button" onClick={() => void mentorshipApi.transitionRelationship(rel.relationshipId, 'PAUSED').then(() => loadAll()).catch(handleError)} className="rounded border px-2 py-1 text-xs">Pause</button>
                                  <button type="button" onClick={() => void mentorshipApi.transitionRelationship(rel.relationshipId, 'COMPLETED').then(() => loadAll()).catch(handleError)} className="rounded bg-[#5A6B4F] px-2 py-1 text-xs text-white">Complete</button>
                                </>
                              )}
                              {rel.status === 'PAUSED' && (
                                <button type="button" onClick={() => void mentorshipApi.transitionRelationship(rel.relationshipId, 'ACTIVE').then(() => loadAll()).catch(handleError)} className="rounded bg-[#3B2F2A] px-2 py-1 text-xs text-white">Resume</button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Sessions + Honest AI Agenda Helper */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <h3 className="font-serif text-lg font-semibold">
                        <CalendarPlus className="mr-2 inline h-4 w-4 text-[#7D622D]" />
                        Schedule Session
                      </h3>
                      <form onSubmit={handleScheduleSession} className="mt-3 space-y-2.5 text-sm">
                        <select value={sesRelId} onChange={(e) => setSesRelId(e.target.value)} required className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]">
                          <option value="">Select active relationship</option>
                          {relationships.filter((r) => r.status === 'ACTIVE').map((r) => (
                            <option key={r.relationshipId} value={r.relationshipId}>{r.objective}</option>
                          ))}
                        </select>
                        <input value={sesTitle} onChange={(e) => setSesTitle(e.target.value)} required placeholder="Session title" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <textarea value={sesAgenda} onChange={(e) => setSesAgenda(e.target.value)} placeholder="Agenda" rows={2} className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <div className="grid grid-cols-2 gap-2">
                          <input type="datetime-local" value={sesStartLocal} onChange={(e) => setSesStartLocal(e.target.value)} required className="rounded border px-2 py-2 dark:bg-[#1F1815]" />
                          <input type="number" min={15} max={240} value={sesDuration} onChange={(e) => setSesDuration(e.target.value)} className="rounded border px-2 py-2 dark:bg-[#1F1815]" />
                        </div>
                        <input value={sesTimezone} onChange={(e) => setSesTimezone(e.target.value)} placeholder="IANA Timezone (e.g. Asia/Kolkata)" required className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <input value={sesLink} onChange={(e) => setSesLink(e.target.value)} placeholder="Optional HTTPS meeting link" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <button type="submit" disabled={!sesRelId} className="rounded bg-[#3B2F2A] px-4 py-2 text-xs font-medium text-[#FAF7F2] disabled:opacity-40">
                          Propose Session
                        </button>
                      </form>
                      <div className="mt-4 space-y-2">
                        {sessions.map((s) => (
                          <div key={s.sessionId} className="rounded border border-[#3B2F2A]/15 p-3 text-xs dark:border-[#F2E8D6]/15">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-sm">{s.title}</strong>
                              <StatusBadge tone={statusTone(s.status)} label={s.status} />
                            </div>
                            <p className="mt-1 text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                              {new Date(s.scheduledStartIso).toLocaleString()} ({s.timezone}) · {s.durationMinutes} min · Video: {s.providerStatus}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {s.status === 'PENDING_CONFIRMATION' && (
                                <button type="button" onClick={() => void mentorshipApi.transitionSession(s.sessionId, 'CONFIRMED').then(() => loadAll()).catch(handleError)} className="rounded bg-[#5A6B4F] px-2 py-1 text-white">Confirm</button>
                              )}
                              {s.status === 'CONFIRMED' && (
                                <>
                                  <button type="button" onClick={() => void mentorshipApi.transitionSession(s.sessionId, 'COMPLETED').then(() => loadAll()).catch(handleError)} className="rounded bg-[#5A6B4F] px-2 py-1 text-white">Mark Completed</button>
                                  <button type="button" onClick={() => void mentorshipApi.markAttendance(s.sessionId, 'ATTENDED').then(() => loadAll()).catch(handleError)} className="rounded border px-2 py-1">I Attended</button>
                                </>
                              )}
                              <button type="button" onClick={() => void mentorshipApi.downloadSessionIcs(s.sessionId).catch(handleError)} className="rounded border px-2 py-1">Download .ics</button>
                              {s.meetingLink && isSafeExternalHttpsUrl(s.meetingLink) && (
                                <a href={s.meetingLink} target="_blank" rel="noopener noreferrer" className="rounded border px-2 py-1 underline">Meeting Link</a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <h3 className="font-serif text-lg font-semibold">Session Agenda Structuring Helper</h3>
                      <p className="mt-1 text-xs text-[#7D622D] dark:text-[#C8A96B]">
                        Live generative AI drafting is UNAVAILABLE_NOT_CONFIGURED. This helper creates a deterministic template from your inputs.
                      </p>
                      <form onSubmit={handleDraftAgenda} className="mt-3 space-y-2 text-sm">
                        <input value={draftTopic} onChange={(e) => setDraftTopic(e.target.value)} required placeholder="Session topic" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <input value={draftChallenge} onChange={(e) => setDraftChallenge(e.target.value)} placeholder="Primary challenge (optional)" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                        <button type="submit" className="rounded bg-[#7D622D] px-3 py-1.5 text-xs text-white">Generate Template</button>
                      </form>
                      {aiDraft && (
                        <div className="mt-3 rounded border border-[#C8A96B]/40 bg-[#F2E8D6]/50 p-3 text-xs dark:bg-[#1F1815]">
                          <p className="font-mono text-[10px] uppercase text-[#7D622D]">{aiDraft.mode} · {aiDraft.liveAiStatus}</p>
                          <p className="mt-1 font-medium">{aiDraft.suggestedObjective}</p>
                          <ul className="mt-2 list-disc pl-4 space-y-1">
                            {aiDraft.suggestedAgenda.map((line) => <li key={line}>{line}</li>)}
                          </ul>
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Action Plans */}
                  <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                    <h3 className="font-serif text-lg font-semibold">Action Plans & Progress</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void mentorshipApi.createActionPlan({ relationshipId: planRelId, title: planTitle }).then(() => {
                          setPlanTitle('');
                          showNotice('Action plan created.');
                          return loadAll();
                        }).catch(handleError);
                      }}
                      className="mt-3 flex flex-wrap gap-2 text-sm"
                    >
                      <select value={planRelId} onChange={(e) => setPlanRelId(e.target.value)} required className="rounded border px-3 py-2 dark:bg-[#1F1815]">
                        <option value="">Select relationship</option>
                        {relationships.map((r) => <option key={r.relationshipId} value={r.relationshipId}>{r.objective}</option>)}
                      </select>
                      <input value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} required placeholder="Plan title" className="flex-1 rounded border px-3 py-2 dark:bg-[#1F1815]" />
                      <button type="submit" disabled={!planRelId} className="rounded bg-[#3B2F2A] px-4 py-2 text-xs text-white disabled:opacity-40">Create Plan</button>
                    </form>
                    <div className="mt-4 space-y-4">
                      {actionPlans.map(({ plan, items, metrics }) => (
                        <div key={plan.planId} className="rounded border border-[#3B2F2A]/15 p-4 dark:border-[#F2E8D6]/15">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-serif font-semibold">{plan.title}</h4>
                            <span className="font-mono text-xs text-[#5A6B4F]">
                              {metrics.completionPercent}% complete · {metrics.overdue} overdue
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full rounded bg-[#3B2F2A]/10 dark:bg-[#F2E8D6]/10">
                            <div className="h-2 rounded bg-[#5A6B4F]" style={{ width: `${metrics.completionPercent}%` }} />
                          </div>
                          <div className="mt-3 space-y-1.5 text-xs">
                            {items.map((item) => (
                              <div key={item.itemId} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#3B2F2A]/10 p-2 dark:border-[#F2E8D6]/10">
                                <span>{item.title}{item.dueDate ? ` (due ${item.dueDate})` : ''}</span>
                                <select
                                  value={item.status}
                                  onChange={(e) =>
                                    void mentorshipApi
                                      .updateActionItem(plan.planId, item.itemId, { status: e.target.value })
                                      .then(() => loadAll())
                                      .catch(handleError)
                                  }
                                  className="rounded border px-2 py-1 text-[11px] dark:bg-[#1F1815]"
                                >
                                  {['NOT_STARTED', 'IN_PROGRESS', 'BLOCKED', 'UNDER_REVIEW', 'COMPLETED', 'CANCELLED'].map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const title = itemTitleByPlan[plan.planId]?.trim();
                              if (!title || !user) return;
                              void mentorshipApi
                                .addActionItem(plan.planId, {
                                  title,
                                  assignedToUid: user.uid,
                                  dueDate: itemDueByPlan[plan.planId] || undefined,
                                })
                                .then(() => {
                                  setItemTitleByPlan((p) => ({ ...p, [plan.planId]: '' }));
                                  return loadAll();
                                })
                                .catch(handleError);
                            }}
                            className="mt-3 flex flex-wrap gap-2 text-xs"
                          >
                            <input
                              value={itemTitleByPlan[plan.planId] ?? ''}
                              onChange={(e) => setItemTitleByPlan((p) => ({ ...p, [plan.planId]: e.target.value }))}
                              placeholder="New action item"
                              className="flex-1 rounded border px-2 py-1.5 dark:bg-[#1F1815]"
                            />
                            <input
                              type="date"
                              value={itemDueByPlan[plan.planId] ?? ''}
                              onChange={(e) => setItemDueByPlan((p) => ({ ...p, [plan.planId]: e.target.value }))}
                              className="rounded border px-2 py-1.5 dark:bg-[#1F1815]"
                            />
                            <button type="submit" className="rounded bg-[#3B2F2A] px-3 py-1.5 text-white">Add Item</button>
                          </form>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Notes, Documents & Feedback */}
                  <div className="grid gap-4 lg:grid-cols-3">
                    <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <h3 className="font-serif text-base font-semibold">Notes (Private / Shared)</h3>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void mentorshipApi.createNote({ relationshipId: noteRelId, visibility: noteVisibility, title: noteTitle, content: noteContent }).then(() => {
                            setNoteTitle('');
                            setNoteContent('');
                            return loadAll();
                          }).catch(handleError);
                        }}
                        className="mt-2 space-y-2 text-xs"
                      >
                        <select value={noteRelId} onChange={(e) => setNoteRelId(e.target.value)} required className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                          <option value="">Relationship</option>
                          {relationships.map((r) => <option key={r.relationshipId} value={r.relationshipId}>{r.objective}</option>)}
                        </select>
                        <select value={noteVisibility} onChange={(e) => setNoteVisibility(e.target.value as 'PRIVATE' | 'SHARED')} className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                          <option value="PRIVATE">PRIVATE (Only me)</option>
                          <option value="SHARED">SHARED (Participants)</option>
                        </select>
                        <input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} required placeholder="Note title" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                        <textarea value={noteContent} onChange={(e) => setNoteContent(e.target.value)} required rows={2} placeholder="Content" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                        <button type="submit" disabled={!noteRelId} className="rounded bg-[#3B2F2A] px-3 py-1.5 text-white disabled:opacity-40">Save Note</button>
                      </form>
                      <div className="mt-3 space-y-2 text-xs">
                        {notes.map((n) => (
                          <div key={n.noteId} className="rounded border p-2 dark:border-[#F2E8D6]/10">
                            <div className="flex justify-between gap-2">
                              <strong>{n.title}</strong>
                              <StatusBadge tone={n.visibility === 'PRIVATE' ? 'neutral' : 'olive'} label={n.visibility} />
                            </div>
                            <p className="mt-1">{n.content}</p>
                            {n.authorUid === user?.uid && (
                              <button type="button" onClick={() => void mentorshipApi.deleteNote(n.noteId).then(() => loadAll()).catch(handleError)} className="mt-1 text-[11px] text-[#B45B4A] underline">Delete</button>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <h3 className="font-serif text-base font-semibold">
                        <FileText className="mr-1.5 inline h-4 w-4 text-[#7D622D]" />
                        Shared Documents
                      </h3>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void mentorshipApi.addDocument({ relationshipId: docRelId, title: docTitle, externalUrl: docUrl, category: 'PLAN' }).then(() => {
                            setDocTitle('');
                            setDocUrl('');
                            return loadAll();
                          }).catch(handleError);
                        }}
                        className="mt-2 space-y-2 text-xs"
                      >
                        <select value={docRelId} onChange={(e) => setDocRelId(e.target.value)} required className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                          <option value="">Relationship</option>
                          {relationships.map((r) => <option key={r.relationshipId} value={r.relationshipId}>{r.objective}</option>)}
                        </select>
                        <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required placeholder="Document title" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                        <input value={docUrl} onChange={(e) => setDocUrl(e.target.value)} required placeholder="https://..." className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                        <button type="submit" disabled={!docRelId} className="rounded bg-[#3B2F2A] px-3 py-1.5 text-white disabled:opacity-40">Share Reference</button>
                      </form>
                      <div className="mt-3 space-y-2 text-xs">
                        {documents.map((d) => (
                          <div key={d.docId} className="flex items-center justify-between gap-2 rounded border p-2 dark:border-[#F2E8D6]/10">
                            {isSafeExternalHttpsUrl(d.externalUrl) ? (
                              <a href={d.externalUrl} target="_blank" rel="noopener noreferrer" className="underline">{d.title}</a>
                            ) : (
                              <span>{d.title}</span>
                            )}
                            {d.uploadedByUid === user?.uid && (
                              <button type="button" onClick={() => void mentorshipApi.deleteDocument(d.docId).then(() => loadAll()).catch(handleError)} className="text-[11px] text-[#B45B4A]">Remove</button>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <h3 className="font-serif text-base font-semibold">Engagement Feedback</h3>
                      <p className="mt-1 text-[11px] text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">One genuine submission per participant per relationship.</p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void mentorshipApi.submitFeedback({ relationshipId: fbRelId, rating: Number(fbRating), comment: fbComment }).then(() => {
                            setFbComment('');
                            showNotice('Feedback recorded.');
                            return loadAll();
                          }).catch(handleError);
                        }}
                        className="mt-2 space-y-2 text-xs"
                      >
                        <select value={fbRelId} onChange={(e) => setFbRelId(e.target.value)} required className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                          <option value="">Relationship</option>
                          {relationships.map((r) => <option key={r.relationshipId} value={r.relationshipId}>{r.objective}</option>)}
                        </select>
                        <select value={fbRating} onChange={(e) => setFbRating(e.target.value)} className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                        </select>
                        <textarea value={fbComment} onChange={(e) => setFbComment(e.target.value)} required rows={2} placeholder="Honest feedback" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                        <button type="submit" disabled={!fbRelId} className="rounded bg-[#5A6B4F] px-3 py-1.5 text-white disabled:opacity-40">Submit Feedback</button>
                      </form>
                    </section>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'profiles' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold">Mentor Profile</h3>
                  {mentorProfile && <StatusBadge tone={statusTone(mentorProfile.verificationStatus)} label={mentorProfile.verificationStatus} />}
                </div>
                <p className="mt-1 text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  Private contact fields are never exposed in public directory projections. Verification cannot be self-assigned.
                </p>
                <form onSubmit={handleSaveMentor} className="mt-4 space-y-2.5 text-sm">
                  <input value={mrName} onChange={(e) => setMrName(e.target.value)} required placeholder="Display name" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={mrHeadline} onChange={(e) => setMrHeadline(e.target.value)} required placeholder="Professional headline" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <textarea value={mrBio} onChange={(e) => setMrBio(e.target.value)} required rows={3} placeholder="Bio (min 10 chars)" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={mrCategories} onChange={(e) => setMrCategories(e.target.value)} placeholder="Categories CSV (e.g. STARTUP_FOUNDER, OPERATIONS)" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={mrExpertise} onChange={(e) => setMrExpertise(e.target.value)} required placeholder="Expertise areas CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={mrIndustries} onChange={(e) => setMrIndustries(e.target.value)} placeholder="Industries CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={mrLanguages} onChange={(e) => setMrLanguages(e.target.value)} required placeholder="Languages CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={mrCountry} onChange={(e) => setMrCountry(e.target.value.toUpperCase())} maxLength={2} placeholder="ISO Country (IN)" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={mrJurisdiction} onChange={(e) => setMrJurisdiction(e.target.value)} required placeholder="State / Region" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={mrTimezone} onChange={(e) => setMrTimezone(e.target.value)} required placeholder="IANA Timezone" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input type="number" min={0} max={70} value={mrYears} onChange={(e) => setMrYears(e.target.value)} placeholder="Years exp" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select value={mrPricing} onChange={(e) => setMrPricing(e.target.value as MentorPricingModelDto)} className="rounded border px-2 py-2 dark:bg-[#1F1815]">
                      {(reference?.pricingModels ?? ['FREE', 'PRO_BONO', 'PAID_SESSION', 'PAID_PACKAGE', 'INSTITUTIONAL']).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <input value={mrCurrency} onChange={(e) => setMrCurrency(e.target.value.toUpperCase())} maxLength={3} placeholder="USD" className="rounded border px-2 py-2 dark:bg-[#1F1815]" />
                    <input type="number" min={0} value={mrFeeMinor} onChange={(e) => setMrFeeMinor(e.target.value)} placeholder="Minor units" className="rounded border px-2 py-2 dark:bg-[#1F1815]" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={mrVisibility} onChange={(e) => setMrVisibility(e.target.value as 'PUBLIC' | 'REGISTERED_ONLY' | 'PRIVATE')} className="rounded border px-2 py-2 dark:bg-[#1F1815]">
                      <option value="PUBLIC">Visibility: PUBLIC</option>
                      <option value="REGISTERED_ONLY">REGISTERED_ONLY</option>
                      <option value="PRIVATE">PRIVATE</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={mrAccepting} onChange={(e) => setMrAccepting(e.target.checked)} />
                      Accepting mentees
                    </label>
                  </div>
                  <input value={mrPrivateEmail} onChange={(e) => setMrPrivateEmail(e.target.value)} placeholder="Private contact email (never public)" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <button type="submit" disabled={!canWrite} className="rounded bg-[#3B2F2A] px-4 py-2 text-xs font-medium text-[#FAF7F2] disabled:opacity-40">
                    Save Mentor Profile
                  </button>
                </form>
              </section>

              <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                <h3 className="font-serif text-lg font-semibold">Mentee Profile</h3>
                <p className="mt-1 text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  Supports aspiring founders and idea-stage entrepreneurs without formal business registration.
                </p>
                <form onSubmit={handleSaveMentee} className="mt-4 space-y-2.5 text-sm">
                  <input value={meName} onChange={(e) => setMeName(e.target.value)} required placeholder="Your display name" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <select value={meStage} onChange={(e) => setMeStage(e.target.value as BusinessStageDto)} className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]">
                    {(reference?.businessStages ?? ['EXPLORING', 'IDEA', 'PRE_LAUNCH', 'EARLY_STAGE', 'GROWTH', 'ESTABLISHED', 'PIVOTING']).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={meHasBiz} onChange={(e) => setMeHasBiz(e.target.checked)} />
                    I already have a registered business
                  </label>
                  {meHasBiz && (
                    <input value={meBizName} onChange={(e) => setMeBizName(e.target.value)} placeholder="Business name (optional)" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  )}
                  <input value={meSectors} onChange={(e) => setMeSectors(e.target.value)} placeholder="Sectors CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={meExpertise} onChange={(e) => setMeExpertise(e.target.value)} placeholder="Desired mentor expertise CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={meGoals} onChange={(e) => setMeGoals(e.target.value)} placeholder="Goals CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={meChallenges} onChange={(e) => setMeChallenges(e.target.value)} placeholder="Challenges CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <input value={meLanguages} onChange={(e) => setMeLanguages(e.target.value)} required placeholder="Preferred languages CSV" className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={meCountry} onChange={(e) => setMeCountry(e.target.value.toUpperCase())} maxLength={2} placeholder="ISO Country (IN)" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={meJurisdiction} onChange={(e) => setMeJurisdiction(e.target.value)} required placeholder="State / Region" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={meTimezone} onChange={(e) => setMeTimezone(e.target.value)} required placeholder="IANA Timezone" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <div className="flex gap-1">
                      <input value={meBudgetCurrency} onChange={(e) => setMeBudgetCurrency(e.target.value.toUpperCase())} maxLength={3} placeholder="USD" className="w-16 rounded border px-2 py-2 dark:bg-[#1F1815]" />
                      <input type="number" min={0} value={meMaxBudget} onChange={(e) => setMeMaxBudget(e.target.value)} placeholder="Max minor" className="flex-1 rounded border px-2 py-2 dark:bg-[#1F1815]" />
                    </div>
                  </div>
                  <button type="submit" disabled={!canWrite} className="rounded bg-[#3B2F2A] px-4 py-2 text-xs font-medium text-[#FAF7F2] disabled:opacity-40">
                    Save Mentee Profile & Refresh Matches
                  </button>
                </form>
              </section>
            </div>
          )}

          {tab === 'programmes' && (
            <div className="space-y-4">
              {isAdmin && (
                <section className="rounded-lg border border-[#C8A96B]/50 bg-[#F2E8D6]/50 p-4 dark:bg-[#271F1B]">
                  <h3 className="font-serif text-base font-semibold">Admin: Publish Verified Institutional Programme</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void mentorshipApi
                        .createProgramme({
                          title: newProgTitle,
                          organiserName: newProgOrg,
                          description: newProgDesc,
                          countryCode: newProgCountry,
                          sectors: splitCsv(newProgSectors),
                          officialSourceUrl: newProgUrl,
                          status: 'ACTIVE',
                        })
                        .then(() => {
                          setNewProgTitle('');
                          setNewProgOrg('');
                          setNewProgDesc('');
                          setNewProgUrl('');
                          showNotice('Institutional programme recorded.');
                          return loadAll();
                        })
                        .catch(handleError);
                    }}
                    className="mt-3 grid gap-2 text-sm md:grid-cols-2"
                  >
                    <input value={newProgTitle} onChange={(e) => setNewProgTitle(e.target.value)} required placeholder="Programme title" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={newProgOrg} onChange={(e) => setNewProgOrg(e.target.value)} required placeholder="Official organiser" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={newProgUrl} onChange={(e) => setNewProgUrl(e.target.value)} required placeholder="Official HTTPS source URL" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={newProgCountry} onChange={(e) => setNewProgCountry(e.target.value.toUpperCase())} maxLength={2} placeholder="ISO Country" className="rounded border px-3 py-2 dark:bg-[#1F1815]" />
                    <input value={newProgSectors} onChange={(e) => setNewProgSectors(e.target.value)} placeholder="Sectors CSV" className="rounded border px-3 py-2 md:col-span-2 dark:bg-[#1F1815]" />
                    <textarea value={newProgDesc} onChange={(e) => setNewProgDesc(e.target.value)} required rows={2} placeholder="Description (official scope only)" className="rounded border px-3 py-2 md:col-span-2 dark:bg-[#1F1815]" />
                    <button type="submit" className="w-fit rounded bg-[#3B2F2A] px-4 py-2 text-xs text-white">Create Programme</button>
                  </form>
                </section>
              )}

              {programmes.length === 0 ? (
                <EmptyStateCard
                  icon={<GraduationCap className="h-5 w-5" />}
                  title="No institutional programmes listed yet"
                  description="We never display fictional institutional partnerships. Programmes appear only with an official verified HTTPS source."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {programmes.map((p) => (
                    <article key={p.programmeId} className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-lg font-semibold">{p.title}</h3>
                          <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">{p.organiserName} · {p.countryCode}</p>
                        </div>
                        <StatusBadge tone={statusTone(p.status)} label={p.status} />
                      </div>
                      <p className="mt-2 text-sm">{p.description}</p>
                      {isSafeExternalHttpsUrl(p.officialSourceUrl) && (
                        <a href={p.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs underline text-[#7D622D]">
                          Official Source
                        </a>
                      )}
                      {canWrite && (
                        <div className="mt-3 flex gap-2 text-xs">
                          <input
                            value={progStatementById[p.programmeId] ?? ''}
                            onChange={(e) => setProgStatementById((prev) => ({ ...prev, [p.programmeId]: e.target.value }))}
                            placeholder="Brief statement to apply"
                            className="flex-1 rounded border px-2 py-1.5 dark:bg-[#1F1815]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void mentorshipApi
                                .applyToProgramme(p.programmeId, progStatementById[p.programmeId] ?? '')
                                .then(() => {
                                  showNotice('Application submitted.');
                                  return loadAll();
                                })
                                .catch(handleError)
                            }
                            className="rounded bg-[#3B2F2A] px-3 py-1.5 text-white"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {applications.length > 0 && (
                <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-4 text-xs dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                  <h4 className="font-serif text-sm font-semibold">My Programme Applications</h4>
                  <ul className="mt-2 space-y-1">
                    {applications.map((a) => (
                      <li key={a.applicationId} className="flex justify-between">
                        <span>{a.programmeId}: {a.statement}</span>
                        <StatusBadge tone={statusTone(a.status)} label={a.status} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {tab === 'trust' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                <h3 className="font-serif text-lg font-semibold">Mentor Verification Submissions</h3>
                <p className="mt-1 text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  Evidence URLs are private to the applicant and independent reviewers. Distinct trust dimensions are reviewed individually.
                </p>
                {canWrite && mentorProfile && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void mentorshipApi
                        .submitVerification({
                          requestedDimensions: verDimensions,
                          evidenceSummary: verSummary,
                          evidenceUrls: splitCsv(verUrls),
                        })
                        .then(() => {
                          setVerSummary('');
                          setVerUrls('');
                          showNotice('Verification evidence submitted for independent review.');
                          return loadAll();
                        })
                        .catch(handleError);
                    }}
                    className="mt-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap gap-2">
                      {Object.keys(TRUST_FLAG_LABELS).map((dim) => (
                        <label key={dim} className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={verDimensions.includes(dim)}
                            onChange={(e) =>
                              setVerDimensions((prev) =>
                                e.target.checked ? [...prev, dim] : prev.filter((x) => x !== dim),
                              )
                            }
                          />
                          {TRUST_FLAG_LABELS[dim]}
                        </label>
                      ))}
                    </div>
                    <textarea value={verSummary} onChange={(e) => setVerSummary(e.target.value)} required rows={2} placeholder="Evidence summary" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                    <input value={verUrls} onChange={(e) => setVerUrls(e.target.value)} placeholder="Private HTTPS evidence URLs (CSV, optional)" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                    <button type="submit" className="rounded bg-[#3B2F2A] px-3 py-1.5 text-white">Submit Evidence</button>
                  </form>
                )}
                <div className="mt-4 space-y-2 text-xs">
                  {verifications.map((v) => (
                    <div key={v.recordId} className="rounded border p-2.5 dark:border-[#F2E8D6]/15">
                      <div className="flex items-center justify-between gap-2">
                        <strong>{v.requestedDimensions.join(', ')}</strong>
                        <StatusBadge tone={statusTone(v.status)} label={v.status} />
                      </div>
                      <p className="mt-1">{v.evidenceSummary}</p>
                      {isAdmin && ['SUBMITTED', 'UNDER_REVIEW'].includes(v.status) && (
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void mentorshipApi
                                .reviewVerification(v.recordId, {
                                  status: 'VERIFIED',
                                  grantedDimensions: v.requestedDimensions,
                                  reviewNotes: 'Approved after independent reviewer check.',
                                })
                                .then(() => loadAll())
                                .catch(handleError)
                            }
                            className="rounded bg-[#5A6B4F] px-2 py-1 text-white"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void mentorshipApi
                                .reviewVerification(v.recordId, {
                                  status: 'REJECTED',
                                  reviewNotes: 'Insufficient verifiable evidence.',
                                })
                                .then(() => loadAll())
                                .catch(handleError)
                            }
                            className="rounded bg-[#B45B4A] px-2 py-1 text-white"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-lg border border-[#3B2F2A]/15 bg-[#FAF7F2] p-5 dark:border-[#F2E8D6]/15 dark:bg-[#271F1B]">
                <h3 className="font-serif text-lg font-semibold">
                  <ShieldAlert className="mr-1.5 inline h-4 w-4 text-[#B45B4A]" />
                  Abuse & Misconduct Reports
                </h3>
                <p className="mt-1 text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  Complainant identity is private to you and platform reviewers.
                </p>
                {canWrite && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void mentorshipApi
                        .submitReport({
                          targetType: repTargetType,
                          targetId: repTargetId,
                          reason: repReason,
                          details: repDetails,
                        })
                        .then(() => {
                          setRepTargetId('');
                          setRepDetails('');
                          showNotice('Report submitted privately for review.');
                          return loadAll();
                        })
                        .catch(handleError);
                    }}
                    className="mt-3 space-y-2 text-xs"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <select value={repTargetType} onChange={(e) => setRepTargetType(e.target.value)} className="rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                        {['MENTOR', 'MENTEE', 'RELATIONSHIP', 'SESSION', 'PROGRAMME', 'FEEDBACK'].map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select value={repReason} onChange={(e) => setRepReason(e.target.value)} className="rounded border px-2 py-1.5 dark:bg-[#1F1815]">
                        {['IMPERSONATION', 'HARASSMENT', 'FRAUD', 'MISCONDUCT', 'UNVERIFIED_CLAIM', 'SPAM', 'OTHER'].map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <input value={repTargetId} onChange={(e) => setRepTargetId(e.target.value)} required placeholder="Target ID" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                    <textarea value={repDetails} onChange={(e) => setRepDetails(e.target.value)} required rows={2} placeholder="Describe the issue (min 10 chars)" className="w-full rounded border px-2 py-1.5 dark:bg-[#1F1815]" />
                    <button type="submit" className="rounded bg-[#B45B4A] px-3 py-1.5 text-white">Submit Report</button>
                  </form>
                )}
                <div className="mt-4 space-y-2 text-xs">
                  {reports.map((rep) => (
                    <div key={rep.reportId} className="rounded border p-2.5 dark:border-[#F2E8D6]/15">
                      <div className="flex items-center justify-between gap-2">
                        <strong>{rep.targetType} · {rep.reason}</strong>
                        <StatusBadge tone={statusTone(rep.status)} label={rep.status} />
                      </div>
                      <p className="mt-1">{rep.details}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(requestTarget)}
        title={`Request mentorship from ${requestTarget?.displayName ?? ''}`}
        confirmLabel={reqBusy ? 'Sending...' : 'Send Request'}
        cancelLabel="Cancel"
        busy={reqBusy}
        onClose={() => setRequestTarget(null)}
        onConfirm={() => void handleSendRequest()}
      >
        <div className="space-y-2.5 text-sm">
          <input
            value={reqObjective}
            onChange={(e) => setReqObjective(e.target.value)}
            placeholder="Objective (min 5 chars)"
            className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]"
          />
          <textarea
            value={reqMessage}
            onChange={(e) => setReqMessage(e.target.value)}
            rows={3}
            placeholder="Introductory message & context"
            className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]"
          />
          <input
            value={reqLanguages}
            onChange={(e) => setReqLanguages(e.target.value)}
            placeholder="Preferred languages CSV"
            className="w-full rounded border px-3 py-2 dark:bg-[#1F1815]"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
