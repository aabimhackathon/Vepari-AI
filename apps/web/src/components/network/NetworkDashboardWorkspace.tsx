import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  isSafeExternalHttpsUrl,
  networkApiClient,
  type CollaborationCategoryDto,
  type CollaborationDto,
  type ConnectionsOverviewDto,
  type ConversationDto,
  type DiscoverResultDto,
  type EnquiryDto,
  type EnterpriseSizeDto,
  type EventDto,
  type IndividualProfileDto,
  type BusinessProfileDto,
  type MatchCandidateDto,
  type MessageDto,
  type NetworkMetricsDto,
  type NoteDto,
  type OrganisationDto,
  type ReferenceDataDto,
  type RelationshipGroupDto,
  type ReportReasonDto,
  type ReportTargetDto,
  type TradeListingDto,
  type TradeListingTypeDto,
  type VisibilityDto,
} from '../../services/network/networkApiClient.ts';
import { ConfirmDialog, StatusBadge, WorkspacePageHeader } from '../workspace/WorkspacePrimitives.tsx';

type NetworkTab =
  | 'overview'
  | 'profiles'
  | 'discovery'
  | 'matches'
  | 'connections'
  | 'messages'
  | 'trade'
  | 'notes'
  | 'organisations'
  | 'events';

interface ConfirmState {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly destructive?: boolean;
  readonly action: () => Promise<void>;
}

const EMPTY_CONNECTIONS: ConnectionsOverviewDto = {
  all: [],
  active: [],
  incomingPending: [],
  outgoingPending: [],
  history: [],
  blocked: [],
};

function parseCsv(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatDateLabel(iso: string | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function NetworkDashboardWorkspace() {
  const { user, emailVerified, profile: authProfile } = useAuth();
  const isVerifiedSignedIn = Boolean(user && emailVerified);

  const [activeTab, setActiveTab] = useState<NetworkTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Loaded real server state (never fabricated defaults)
  const [referenceData, setReferenceData] = useState<ReferenceDataDto | null>(null);
  const [metrics, setMetrics] = useState<NetworkMetricsDto | null>(null);
  const [metricsUnavailable, setMetricsUnavailable] = useState(false);
  const [organisations, setOrganisations] = useState<readonly OrganisationDto[]>([]);
  const [events, setEvents] = useState<readonly EventDto[]>([]);
  const [eventScope, setEventScope] = useState<'upcoming' | 'historical' | 'all'>('upcoming');
  const [discovery, setDiscovery] = useState<DiscoverResultDto>({ individuals: [], businesses: [], organisations: [] });
  const [tradeListings, setTradeListings] = useState<readonly TradeListingDto[]>([]);
  const [collaborations, setCollaborations] = useState<readonly CollaborationDto[]>([]);

  // Verified-user private state
  const [myProfile, setMyProfile] = useState<IndividualProfileDto | null>(null);
  const [myBusinesses, setMyBusinesses] = useState<readonly BusinessProfileDto[]>([]);
  const [matches, setMatches] = useState<readonly MatchCandidateDto[]>([]);
  const [connections, setConnections] = useState<ConnectionsOverviewDto>(EMPTY_CONNECTIONS);
  const [conversations, setConversations] = useState<readonly ConversationDto[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string>('');
  const [messages, setMessages] = useState<readonly MessageDto[]>([]);
  const [notes, setNotes] = useState<readonly NoteDto[]>([]);
  const [enquiries, setEnquiries] = useState<readonly EnquiryDto[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [industryFilter, setIndustryFilter] = useState('');

  // Individual profile form (blank defaults — never fabricated names/cities)
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    professionalDesignation: '',
    professionalSummary: '',
    countryCode: 'IN',
    jurisdiction: '',
    cityOrRegion: '',
    languagesCsv: '',
    skillsCsv: '',
    industryCsv: '',
    objectivesCsv: '',
    visibility: 'PUBLIC' as VisibilityDto,
    allowDirectMessages: true,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Business profile form
  const [editingBizId, setEditingBizId] = useState<string | null>(null);
  const [bizForm, setBizForm] = useState({
    businessName: '',
    description: '',
    industry: '',
    countryCode: 'IN',
    jurisdiction: '',
    enterpriseSize: 'MICRO' as EnterpriseSizeDto,
    businessStage: '',
    websiteUrl: '',
    visibility: 'PUBLIC' as VisibilityDto,
    activitiesCsv: '',
    partnershipsCsv: '',
  });
  const [savingBiz, setSavingBiz] = useState(false);

  // Messaging form (no synthetic recipient default)
  const [msgRecipientUid, setMsgRecipientUid] = useState('');
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Trade form
  const [tradeForm, setTradeForm] = useState({
    listingType: 'OFFERING_SUPPLY' as TradeListingTypeDto,
    title: '',
    description: '',
    industry: '',
    countryCode: 'IN',
    quantityDetails: '',
  });
  const [savingTrade, setSavingTrade] = useState(false);

  // Collaboration form
  const [collabForm, setCollabForm] = useState({
    title: '',
    description: '',
    category: 'PARTNER' as CollaborationCategoryDto,
    countryCode: 'IN',
    industry: '',
    capabilitiesCsv: '',
  });
  const [savingCollab, setSavingCollab] = useState(false);

  // Note form
  const [noteForm, setNoteForm] = useState({
    targetUserId: '',
    groupCategory: 'PARTNERS' as RelationshipGroupDto,
    privateNotes: '',
    followUpDate: '',
  });
  const [savingNote, setSavingNote] = useState(false);

  // Connection / Enquiry / Report dialog state
  const [connectTargetUid, setConnectTargetUid] = useState<string | null>(null);
  const [connectMessage, setConnectMessage] = useState('');
  const [enquiryTarget, setEnquiryTarget] = useState<{ uid: string; name: string; listingId?: string } | null>(null);
  const [enquirySubject, setEnquirySubject] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [reportTarget, setReportTarget] = useState<{ type: ReportTargetDto; id: string } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReasonDto>('SPAM');
  const [reportDetails, setReportDetails] = useState('');

  const showError = useCallback((err: unknown, fallback: string) => {
    setNotice(null);
    setError(err instanceof Error ? err.message : fallback);
  }, []);

  const showNotice = useCallback((text: string) => {
    setError(null);
    setNotice(text);
  }, []);

  const loadPublicData = useCallback(async (scope: 'upcoming' | 'historical' | 'all') => {
    const [refRes, orgRes, evtRes, tradeRes, colRes, discRes] = await Promise.allSettled([
      networkApiClient.getReferenceData(),
      networkApiClient.getOrganisations(),
      networkApiClient.getEvents(scope),
      networkApiClient.getTradeListings(),
      networkApiClient.getCollaborations(),
      networkApiClient.discover(),
    ]);
    if (refRes.status === 'fulfilled') setReferenceData(refRes.value);
    if (orgRes.status === 'fulfilled') setOrganisations(orgRes.value);
    if (evtRes.status === 'fulfilled') setEvents(evtRes.value);
    if (tradeRes.status === 'fulfilled') setTradeListings(tradeRes.value);
    if (colRes.status === 'fulfilled') setCollaborations(colRes.value);
    if (discRes.status === 'fulfilled') setDiscovery(discRes.value);
  }, []);

  const loadMetrics = useCallback(async () => {
    try {
      const m = await networkApiClient.getMetrics();
      setMetrics(m);
      setMetricsUnavailable(false);
    } catch {
      setMetrics(null);
      setMetricsUnavailable(true);
    }
  }, []);

  const loadPrivateData = useCallback(async () => {
    if (!isVerifiedSignedIn) {
      setMyProfile(null);
      setMyBusinesses([]);
      setMatches([]);
      setConnections(EMPTY_CONNECTIONS);
      setConversations([]);
      setMessages([]);
      setNotes([]);
      setEnquiries([]);
      return;
    }

    const [profRes, bizRes, matchRes, connRes, convRes, noteRes, enqRes] = await Promise.allSettled([
      networkApiClient.getProfile(),
      networkApiClient.getMyBusinessProfiles(),
      networkApiClient.getMatches(),
      networkApiClient.getConnections(),
      networkApiClient.getConversations(),
      networkApiClient.getNotes(),
      networkApiClient.getEnquiries(),
    ]);

    if (profRes.status === 'fulfilled') {
      setMyProfile(profRes.value);
      if (profRes.value) {
        setProfileForm({
          fullName: profRes.value.fullName,
          professionalDesignation: profRes.value.professionalDesignation,
          professionalSummary: profRes.value.professionalSummary,
          countryCode: profRes.value.countryCode,
          jurisdiction: profRes.value.jurisdiction,
          cityOrRegion: profRes.value.cityOrRegion,
          languagesCsv: profRes.value.languages.join(', '),
          skillsCsv: profRes.value.skills.join(', '),
          industryCsv: profRes.value.industryExpertise.join(', '),
          objectivesCsv: profRes.value.networkingObjectives.join(', '),
          visibility: profRes.value.visibility,
          allowDirectMessages: profRes.value.allowDirectMessages,
        });
      } else if (user?.displayName || authProfile?.displayName) {
        setProfileForm((prev) => ({
          ...prev,
          fullName: prev.fullName || user?.displayName || authProfile?.displayName || '',
        }));
      }
    }
    if (bizRes.status === 'fulfilled') setMyBusinesses(bizRes.value);
    if (matchRes.status === 'fulfilled') setMatches(matchRes.value);
    if (connRes.status === 'fulfilled') setConnections(connRes.value);
    if (convRes.status === 'fulfilled') {
      setConversations(convRes.value);
      if (convRes.value.length > 0 && !selectedConversationId) {
        setSelectedConversationId(convRes.value[0]!.conversationId);
      }
    }
    if (noteRes.status === 'fulfilled') setNotes(noteRes.value);
    if (enqRes.status === 'fulfilled') setEnquiries(enqRes.value);
  }, [isVerifiedSignedIn, user?.displayName, authProfile?.displayName, selectedConversationId]);

  const reloadAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadPublicData(eventScope), loadMetrics(), loadPrivateData()]);
    } finally {
      setLoading(false);
    }
  }, [loadPublicData, loadMetrics, loadPrivateData, eventScope]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  useEffect(() => {
    if (!isVerifiedSignedIn || !selectedConversationId) {
      setMessages([]);
      return;
    }
    void networkApiClient
      .getMessages(selectedConversationId)
      .then(setMessages)
      .catch((err) => showError(err, 'Failed to load messages.'));
  }, [isVerifiedSignedIn, selectedConversationId, showError]);

  const handleEventScopeChange = async (nextScope: 'upcoming' | 'historical' | 'all') => {
    setEventScope(nextScope);
    try {
      setEvents(await networkApiClient.getEvents(nextScope));
    } catch (err) {
      showError(err, 'Failed to load events.');
    }
  };

  const handleDiscover = async (e?: FormEvent) => {
    e?.preventDefault();
    try {
      const res = await networkApiClient.discover({
        q: searchQuery.trim() || undefined,
        countryCode: countryFilter !== 'ALL' ? countryFilter : undefined,
        industry: industryFilter.trim() || undefined,
      });
      setDiscovery(res);
    } catch (err) {
      showError(err, 'Discovery search failed.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const saved = await networkApiClient.saveProfile({
        fullName: profileForm.fullName,
        professionalDesignation: profileForm.professionalDesignation,
        professionalSummary: profileForm.professionalSummary,
        countryCode: profileForm.countryCode,
        jurisdiction: profileForm.jurisdiction,
        cityOrRegion: profileForm.cityOrRegion,
        languages: parseCsv(profileForm.languagesCsv),
        skills: parseCsv(profileForm.skillsCsv),
        industryExpertise: parseCsv(profileForm.industryCsv),
        networkingObjectives: parseCsv(profileForm.objectivesCsv),
        visibility: profileForm.visibility,
        allowDirectMessages: profileForm.allowDirectMessages,
      });
      setMyProfile(saved);
      showNotice('Individual networking profile saved.');
      await Promise.all([loadPublicData(eventScope), loadPrivateData()]);
    } catch (err) {
      showError(err, 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveBusiness = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBiz(true);
    try {
      const payload = {
        businessName: bizForm.businessName,
        description: bizForm.description,
        industry: bizForm.industry,
        countryCode: bizForm.countryCode,
        jurisdiction: bizForm.jurisdiction,
        enterpriseSize: bizForm.enterpriseSize,
        businessStage: bizForm.businessStage,
        websiteUrl: bizForm.websiteUrl.trim(),
        visibility: bizForm.visibility,
        businessActivities: parseCsv(bizForm.activitiesCsv),
        partnershipInterests: parseCsv(bizForm.partnershipsCsv),
        buyerRequirements: [],
        supplierRequirements: [],
      };
      if (editingBizId) {
        await networkApiClient.updateBusinessProfile(editingBizId, payload);
        showNotice('Business profile updated.');
      } else {
        await networkApiClient.createBusinessProfile(payload);
        showNotice('Business profile created.');
      }
      setEditingBizId(null);
      setBizForm({
        businessName: '',
        description: '',
        industry: '',
        countryCode: 'IN',
        jurisdiction: '',
        enterpriseSize: 'MICRO',
        businessStage: '',
        websiteUrl: '',
        visibility: 'PUBLIC',
        activitiesCsv: '',
        partnershipsCsv: '',
      });
      await Promise.all([loadPublicData(eventScope), loadPrivateData()]);
    } catch (err) {
      showError(err, 'Failed to save business profile.');
    } finally {
      setSavingBiz(false);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!msgRecipientUid || !msgText.trim()) return;
    setSendingMsg(true);
    try {
      const result = await networkApiClient.sendMessage(msgRecipientUid, msgText.trim());
      setMsgText('');
      setSelectedConversationId(result.conversation.conversationId);
      const updatedMessages = await networkApiClient.getMessages(result.conversation.conversationId);
      setMessages(updatedMessages);
      await Promise.all([loadPrivateData(), loadMetrics()]);
      showNotice('Message sent.');
    } catch (err) {
      showError(err, 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleMarkRead = async (conversationId: string, messageId: string) => {
    try {
      await networkApiClient.markMessageRead(conversationId, messageId);
      setMessages(await networkApiClient.getMessages(conversationId));
      await loadMetrics();
    } catch (err) {
      showError(err, 'Failed to mark message read.');
    }
  };

  const handleCreateTrade = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTrade(true);
    try {
      await networkApiClient.createTradeListing(tradeForm);
      setTradeForm({
        listingType: 'OFFERING_SUPPLY',
        title: '',
        description: '',
        industry: '',
        countryCode: 'IN',
        quantityDetails: '',
      });
      showNotice('Trade listing published.');
      await Promise.all([loadPublicData(eventScope), loadMetrics()]);
    } catch (err) {
      showError(err, 'Failed to create trade listing.');
    } finally {
      setSavingTrade(false);
    }
  };

  const handleCreateCollab = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCollab(true);
    try {
      await networkApiClient.createCollaboration({
        title: collabForm.title,
        description: collabForm.description,
        category: collabForm.category,
        countryCode: collabForm.countryCode,
        industry: collabForm.industry,
        requiredCapabilities: parseCsv(collabForm.capabilitiesCsv),
      });
      setCollabForm({ title: '', description: '', category: 'PARTNER', countryCode: 'IN', industry: '', capabilitiesCsv: '' });
      showNotice('Collaboration opportunity created.');
      await Promise.all([loadPublicData(eventScope), loadMetrics()]);
    } catch (err) {
      showError(err, 'Failed to create collaboration opportunity.');
    } finally {
      setSavingCollab(false);
    }
  };

  const handleCreateNote = async (e: FormEvent) => {
    e.preventDefault();
    setSavingNote(true);
    try {
      await networkApiClient.createNote({
        targetUserId: noteForm.targetUserId.trim(),
        groupCategory: noteForm.groupCategory,
        privateNotes: noteForm.privateNotes.trim(),
        ...(noteForm.followUpDate ? { followUpDate: noteForm.followUpDate } : {}),
      });
      setNoteForm({ targetUserId: '', groupCategory: 'PARTNERS', privateNotes: '', followUpDate: '' });
      showNotice('Private relationship note saved.');
      await loadPrivateData();
    } catch (err) {
      showError(err, 'Failed to save relationship note.');
    } finally {
      setSavingNote(false);
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      showError(err, 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const acceptedPeerUids = connections.active.map((c) =>
    c.senderUserId === user?.uid ? c.recipientUserId : c.senderUserId,
  );

  const tabs: ReadonlyArray<{ id: NetworkTab; label: string; icon: typeof Users }> = [
    { id: 'overview', label: 'Overview', icon: Users },
    { id: 'profiles', label: 'Profiles', icon: UserCheck },
    { id: 'discovery', label: 'Discover', icon: Compass },
    { id: 'matches', label: 'Matches', icon: Sparkles },
    { id: 'connections', label: 'Connections', icon: Globe },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'trade', label: 'Trade & Enquiries', icon: Briefcase },
    { id: 'notes', label: 'Private Notes', icon: FileText },
    { id: 'organisations', label: 'Institutions', icon: Building2 },
    { id: 'events', label: 'Events', icon: Calendar },
  ];

  const renderAuthGate = () => (
    <div className="rounded-[8px] border border-[#C8A96B]/40 bg-[#C8A96B]/10 p-5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Verified sign-in required</p>
          <p className="text-xs opacity-85">
            {!user
              ? 'Sign in with your Firebase account to manage profiles, connections, direct messages, enquiries, and private notes.'
              : 'Please verify your email address before accessing protected Phase 09 Network actions.'}
          </p>
          <Link to="/signin" className="inline-block pt-1 text-xs font-semibold underline text-[#7D622D] dark:text-[#C8A96B]">
            Go to account sign-in
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 09 · Network Pillar"
        title="Business Growth Network"
        subtitle="Verified global networking for founders, suppliers, buyers, trade partners, and support institutions."
        actions={
          <button
            type="button"
            onClick={() => void reloadAll()}
            disabled={loading}
            className="neo-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-[6px] border border-[#9E4C3C]/35 bg-[#B45B4A]/12 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-[6px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/12 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <nav aria-label="Network Pillar sections" className="flex flex-wrap gap-1.5 border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                  : 'text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#2B221E]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Active Connections', value: metricsUnavailable ? 'Unavailable' : String(metrics?.totalConnections ?? 0) },
              { label: 'Pending Incoming', value: metricsUnavailable ? 'Unavailable' : String(metrics?.pendingRequests ?? 0) },
              { label: 'Unread Messages', value: metricsUnavailable ? 'Unavailable' : String(metrics?.unreadMessages ?? 0) },
              { label: 'Active Trade Listings', value: metricsUnavailable ? 'Unavailable' : String(metrics?.activeTradeListings ?? 0) },
              { label: 'Curated Institutions', value: metricsUnavailable ? 'Unavailable' : String(metrics?.partnerOrganisations ?? organisations.length) },
            ].map((card) => (
              <div key={card.label} className="neo-surface rounded-[8px] p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">{card.label}</p>
                <p className="text-2xl font-semibold font-mono-tabular text-[#3B2F2A] dark:text-[#FAF7F2]">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="neo-surface rounded-[8px] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Platform Transparency</h3>
              <ul className="space-y-1.5 text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 list-disc pl-4">
                <li>Direct messaging requires an accepted connection and operates on explicit refresh (not live push/WebSocket chat).</li>
                <li>Match scores are deterministic comparisons of declared industries, objectives, skills, country, and admin-verified status.</li>
                <li>Curated institutional listings link only to verified public websites and carry no invented contact details or endorsements.</li>
                <li>Mentorship booking and coaching workflows belong to Phase 10 and are not included here.</li>
              </ul>
            </div>

            <div className="neo-surface rounded-[8px] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Phase 08 Capital Reference Links</h3>
                <Link to="/app/capital" className="text-xs font-semibold underline text-[#7D622D] dark:text-[#C8A96B]">
                  Open Capital Pillar
                </Link>
              </div>
              {referenceData && referenceData.capitalReferences.length > 0 ? (
                <ul className="space-y-2 text-xs">
                  {referenceData.capitalReferences.slice(0, 4).map((ref) => (
                    <li key={ref.opportunityId} className="flex items-center justify-between gap-2 border-b border-[#3B2F2A]/8 dark:border-[#F2E8D6]/8 pb-1.5">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{ref.programmeName}</p>
                        <p className="text-[11px] opacity-70 truncate">{ref.fundingOrganisation} ({ref.countryCode})</p>
                      </div>
                      <StatusBadge label={ref.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs opacity-70">No active funding references available.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROFILES (INDIVIDUAL + BUSINESS CRUD) */}
      {activeTab === 'profiles' && (
        <div className="space-y-6">
          {!isVerifiedSignedIn ? (
            renderAuthGate()
          ) : (
            <div className="grid lg:grid-cols-2 gap-6">
              <form onSubmit={handleSaveProfile} className="neo-surface rounded-[8px] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Individual Networking Profile</h3>
                  {myProfile && <StatusBadge label={myProfile.verificationStatus} />}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Full Name *</span>
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Designation *</span>
                    <input
                      required
                      minLength={2}
                      maxLength={140}
                      value={profileForm.professionalDesignation}
                      onChange={(e) => setProfileForm({ ...profileForm, professionalDesignation: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="font-medium">Professional Summary *</span>
                  <textarea
                    required
                    minLength={5}
                    maxLength={1000}
                    rows={3}
                    value={profileForm.professionalSummary}
                    onChange={(e) => setProfileForm({ ...profileForm, professionalSummary: e.target.value })}
                    className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                  />
                </label>
                <div className="grid sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Country *</span>
                    <select
                      value={profileForm.countryCode}
                      onChange={(e) => setProfileForm({ ...profileForm, countryCode: e.target.value })}
                      className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs"
                    >
                      {(referenceData?.countries ?? [{ alpha2: 'IN', name: 'India' }]).map((c) => (
                        <option key={c.alpha2} value={c.alpha2}>{c.name} ({c.alpha2})</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">State / Jurisdiction *</span>
                    <input
                      required
                      value={profileForm.jurisdiction}
                      onChange={(e) => setProfileForm({ ...profileForm, jurisdiction: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">City / Region *</span>
                    <input
                      required
                      value={profileForm.cityOrRegion}
                      onChange={(e) => setProfileForm({ ...profileForm, cityOrRegion: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Languages (comma separated)</span>
                    <input
                      value={profileForm.languagesCsv}
                      onChange={(e) => setProfileForm({ ...profileForm, languagesCsv: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Skills (comma separated)</span>
                    <input
                      value={profileForm.skillsCsv}
                      onChange={(e) => setProfileForm({ ...profileForm, skillsCsv: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Industries (comma separated)</span>
                    <input
                      value={profileForm.industryCsv}
                      onChange={(e) => setProfileForm({ ...profileForm, industryCsv: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Objectives (comma separated)</span>
                    <input
                      value={profileForm.objectivesCsv}
                      onChange={(e) => setProfileForm({ ...profileForm, objectivesCsv: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs">
                    <span className="font-medium">Visibility:</span>
                    <select
                      value={profileForm.visibility}
                      onChange={(e) => setProfileForm({ ...profileForm, visibility: e.target.value as VisibilityDto })}
                      className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs"
                    >
                      <option value="PUBLIC">Public</option>
                      <option value="CONNECTIONS_ONLY">Connections only</option>
                      <option value="PRIVATE">Private</option>
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profileForm.allowDirectMessages}
                      onChange={(e) => setProfileForm({ ...profileForm, allowDirectMessages: e.target.checked })}
                    />
                    Allow direct messages from connections
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Individual Profile'}
                </button>
              </form>

              <div className="space-y-4">
                <form onSubmit={handleSaveBusiness} className="neo-surface rounded-[8px] p-5 space-y-3">
                  <h3 className="text-sm font-semibold">{editingBizId ? 'Edit Business Profile' : 'Create Business Profile'}</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Business Name *</span>
                      <input
                        required
                        minLength={2}
                        value={bizForm.businessName}
                        onChange={(e) => setBizForm({ ...bizForm, businessName: e.target.value })}
                        className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Industry *</span>
                      <input
                        required
                        list="network-taxonomy-sectors"
                        value={bizForm.industry}
                        onChange={(e) => setBizForm({ ...bizForm, industry: e.target.value })}
                        className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                      />
                      <datalist id="network-taxonomy-sectors">
                        {(referenceData?.taxonomySectors ?? []).map((s) => (
                          <option key={s.id} value={s.canonicalName} />
                        ))}
                      </datalist>
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Description *</span>
                    <textarea
                      required
                      minLength={5}
                      rows={2}
                      value={bizForm.description}
                      onChange={(e) => setBizForm({ ...bizForm, description: e.target.value })}
                      className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                    />
                  </label>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Country *</span>
                      <select
                        value={bizForm.countryCode}
                        onChange={(e) => setBizForm({ ...bizForm, countryCode: e.target.value })}
                        className="neo-inset-well w-full px-2 py-2 rounded-[4px] text-xs"
                      >
                        {(referenceData?.countries ?? [{ alpha2: 'IN', name: 'India' }]).map((c) => (
                          <option key={c.alpha2} value={c.alpha2}>{c.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Jurisdiction *</span>
                      <input
                        required
                        value={bizForm.jurisdiction}
                        onChange={(e) => setBizForm({ ...bizForm, jurisdiction: e.target.value })}
                        className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Enterprise Size *</span>
                      <select
                        value={bizForm.enterpriseSize}
                        onChange={(e) => setBizForm({ ...bizForm, enterpriseSize: e.target.value as EnterpriseSizeDto })}
                        className="neo-inset-well w-full px-2 py-2 rounded-[4px] text-xs"
                      >
                        {(['MICRO', 'SMALL', 'MEDIUM', 'LARGE', 'STARTUP'] as const).map((sz) => (
                          <option key={sz} value={sz}>{sz}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Business Stage *</span>
                      <input
                        required
                        minLength={2}
                        value={bizForm.businessStage}
                        onChange={(e) => setBizForm({ ...bizForm, businessStage: e.target.value })}
                        className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">Website (https:// only)</span>
                      <input
                        type="url"
                        placeholder="https://"
                        value={bizForm.websiteUrl}
                        onChange={(e) => setBizForm({ ...bizForm, websiteUrl: e.target.value })}
                        className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="submit" disabled={savingBiz} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60">
                      {savingBiz ? 'Saving...' : editingBizId ? 'Update Business' : 'Create Business'}
                    </button>
                    {editingBizId && (
                      <button type="button" onClick={() => setEditingBizId(null)} className="neo-btn-secondary px-3 py-2 text-xs rounded-[4px] cursor-pointer">
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>

                <div className="neo-surface rounded-[8px] p-4 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">My Business Profiles ({myBusinesses.length})</h4>
                  {myBusinesses.length === 0 ? (
                    <p className="text-xs opacity-70">No business profiles created yet.</p>
                  ) : (
                    myBusinesses.map((b) => (
                      <div key={b.businessId} className="flex items-start justify-between gap-3 border-b border-[#3B2F2A]/10 pb-2.5 last:border-b-0">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold truncate">{b.businessName}</p>
                            <StatusBadge label={b.verificationStatus} />
                          </div>
                          <p className="text-xs opacity-75">{b.industry} · {b.countryCode} · {b.enterpriseSize}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBizId(b.businessId);
                              setBizForm({
                                businessName: b.businessName,
                                description: b.description,
                                industry: b.industry,
                                countryCode: b.countryCode,
                                jurisdiction: b.jurisdiction,
                                enterpriseSize: b.enterpriseSize,
                                businessStage: b.businessStage,
                                websiteUrl: b.websiteUrl ?? '',
                                visibility: b.visibility,
                                activitiesCsv: b.businessActivities.join(', '),
                                partnershipsCsv: b.partnershipInterests.join(', '),
                              });
                            }}
                            className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: 'Delete business profile',
                                description: `Delete "${b.businessName}" permanently?`,
                                confirmLabel: 'Delete',
                                destructive: true,
                                action: async () => {
                                  await networkApiClient.deleteBusinessProfile(b.businessId);
                                  showNotice('Business profile deleted.');
                                  await Promise.all([loadPublicData(eventScope), loadPrivateData()]);
                                },
                              })
                            }
                            aria-label={`Delete ${b.businessName}`}
                            className="p-1.5 rounded-[4px] text-[#9E4C3C] hover:bg-[#B45B4A]/12 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DISCOVERY */}
      {activeTab === 'discovery' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleDiscover(e)} className="neo-surface rounded-[8px] p-4 grid sm:grid-cols-4 gap-3 items-end">
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium">Search</span>
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, sector, capability, or region"
                  className="neo-inset-well w-full pl-8 pr-3 py-2 rounded-[4px] text-xs"
                />
              </div>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium">Country</span>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs"
              >
                <option value="ALL">All countries</option>
                {(referenceData?.countries ?? []).map((c) => (
                  <option key={c.alpha2} value={c.alpha2}>{c.name}</option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <input
                list="discover-sectors"
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                placeholder="Sector filter"
                className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs"
              />
              <datalist id="discover-sectors">
                {(referenceData?.taxonomySectors ?? []).map((s) => (
                  <option key={s.id} value={s.canonicalName} />
                ))}
              </datalist>
              <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] shrink-0 cursor-pointer">
                Filter
              </button>
            </div>
          </form>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Founders & Professionals ({discovery.individuals.length})</h3>
            {discovery.individuals.length === 0 ? (
              <p className="text-xs opacity-70 neo-surface rounded-[8px] p-4">No public individual profiles match your filters yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {discovery.individuals.map((p) => (
                  <div key={p.userId} className="neo-surface rounded-[8px] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{p.fullName}</p>
                        <p className="text-xs opacity-75">{p.professionalDesignation}</p>
                      </div>
                      <StatusBadge label={p.verificationStatus} />
                    </div>
                    <p className="text-xs opacity-85 line-clamp-2">{p.professionalSummary}</p>
                    <p className="text-[11px] opacity-70">{p.cityOrRegion}, {p.countryCode}</p>
                    {isVerifiedSignedIn && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button type="button" onClick={() => { setConnectTargetUid(p.userId); setConnectMessage(''); }} className="neo-btn-primary px-2.5 py-1 text-[11px] font-semibold rounded-[4px] cursor-pointer">
                          Connect
                        </button>
                        <button type="button" onClick={() => { setEnquiryTarget({ uid: p.userId, name: p.fullName }); setEnquirySubject(''); setEnquiryMessage(''); }} className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer">
                          Enquire
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: 'Block user',
                              description: `Block ${p.fullName}? This terminates any connection and prevents messages and enquiries.`,
                              confirmLabel: 'Block User',
                              destructive: true,
                              action: async () => {
                                await networkApiClient.blockUser(p.userId, 'Blocked from discovery');
                                showNotice('User blocked.');
                                await Promise.all([handleDiscover(), loadPrivateData()]);
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#9E4C3C] rounded-[4px] hover:bg-[#B45B4A]/12 cursor-pointer"
                        >
                          <Ban className="h-3 w-3" /> Block
                        </button>
                        <button type="button" onClick={() => { setReportTarget({ type: 'USER', id: p.userId }); setReportDetails(''); }} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] opacity-70 hover:opacity-100 cursor-pointer">
                          <Flag className="h-3 w-3" /> Report
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <h3 className="text-sm font-semibold pt-2">Businesses ({discovery.businesses.length})</h3>
            {discovery.businesses.length === 0 ? (
              <p className="text-xs opacity-70 neo-surface rounded-[8px] p-4">No public business profiles match your filters yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {discovery.businesses.map((b) => (
                  <div key={b.businessId} className="neo-surface rounded-[8px] p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{b.businessName}</p>
                        <p className="text-xs opacity-75">{b.industry} · {b.countryCode}</p>
                      </div>
                      <StatusBadge label={b.verificationStatus} />
                    </div>
                    <p className="text-xs opacity-85 line-clamp-2">{b.description}</p>
                    {b.websiteUrl && isSafeExternalHttpsUrl(b.websiteUrl) && (
                      <a href={b.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] underline text-[#7D622D] dark:text-[#C8A96B]">
                        Website <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MATCHES */}
      {activeTab === 'matches' && (
        <div className="space-y-4">
          {!isVerifiedSignedIn ? (
            renderAuthGate()
          ) : matches.length === 0 ? (
            <div className="neo-surface rounded-[8px] p-6 text-xs opacity-75">
              No matching profiles found yet. Complete your individual profile with industry focus, objectives, and skills to improve deterministic match recommendations.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {matches.map((m) => (
                <div key={m.userId} className="neo-surface rounded-[8px] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{m.fullName}</p>
                      <p className="text-xs opacity-75">{m.professionalDesignation} · {m.countryCode}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={m.verificationStatus} />
                      <StatusBadge label={`Score ${m.score}`} tone="bronze" />
                    </div>
                  </div>
                  <ul className="text-[11px] opacity-80 list-disc pl-4 space-y-0.5">
                    {m.reasons.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                  <button type="button" onClick={() => { setConnectTargetUid(m.userId); setConnectMessage(''); }} className="neo-btn-primary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer">
                    Request Connection
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONNECTIONS */}
      {activeTab === 'connections' && (
        <div className="space-y-5">
          {!isVerifiedSignedIn ? (
            renderAuthGate()
          ) : (
            <div className="grid lg:grid-cols-2 gap-4">
              <div className="neo-surface rounded-[8px] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Incoming Requests ({connections.incomingPending.length})</h3>
                {connections.incomingPending.length === 0 ? (
                  <p className="text-xs opacity-70">No pending incoming connection requests.</p>
                ) : (
                  connections.incomingPending.map((r) => (
                    <div key={r.requestId} className="flex items-center justify-between gap-2 border-b border-[#3B2F2A]/10 pb-2 last:border-b-0">
                      <div className="min-w-0 text-xs">
                        <p className="font-mono-tabular font-semibold truncate">{r.senderUserId}</p>
                        {r.personalMessage && <p className="opacity-75 truncate">{r.personalMessage}</p>}
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await networkApiClient.acceptConnectionRequest(r.requestId);
                              showNotice('Connection accepted.');
                              await Promise.all([loadPrivateData(), loadMetrics()]);
                            } catch (err) {
                              showError(err, 'Failed to accept.');
                            }
                          }}
                          className="neo-btn-primary px-2.5 py-1 text-[11px] font-semibold rounded-[4px] cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await networkApiClient.declineConnectionRequest(r.requestId);
                              showNotice('Request declined.');
                              await Promise.all([loadPrivateData(), loadMetrics()]);
                            } catch (err) {
                              showError(err, 'Failed to decline.');
                            }
                          }}
                          className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="neo-surface rounded-[8px] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Outgoing Requests ({connections.outgoingPending.length})</h3>
                {connections.outgoingPending.length === 0 ? (
                  <p className="text-xs opacity-70">No pending outgoing requests.</p>
                ) : (
                  connections.outgoingPending.map((r) => (
                    <div key={r.requestId} className="flex items-center justify-between gap-2 border-b border-[#3B2F2A]/10 pb-2 last:border-b-0">
                      <div className="min-w-0 text-xs">
                        <p className="font-mono-tabular font-semibold truncate">{r.recipientUserId}</p>
                        <p className="opacity-70">{formatDateLabel(r.updatedAt)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await networkApiClient.withdrawConnectionRequest(r.requestId);
                            showNotice('Request withdrawn.');
                            await Promise.all([loadPrivateData(), loadMetrics()]);
                          } catch (err) {
                            showError(err, 'Failed to withdraw.');
                          }
                        }}
                        className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
                      >
                        Withdraw
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="neo-surface rounded-[8px] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Active Connections ({connections.active.length})</h3>
                {connections.active.length === 0 ? (
                  <p className="text-xs opacity-70">No accepted connections yet.</p>
                ) : (
                  connections.active.map((c) => {
                    const peerUid = c.senderUserId === user?.uid ? c.recipientUserId : c.senderUserId;
                    return (
                      <div key={c.requestId} className="flex items-center justify-between gap-2 border-b border-[#3B2F2A]/10 pb-2 last:border-b-0">
                        <div className="min-w-0 text-xs">
                          <p className="font-mono-tabular font-semibold truncate">{peerUid}</p>
                          <p className="opacity-70">Connected {formatDateLabel(c.updatedAt)}</p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button type="button" onClick={() => { setMsgRecipientUid(peerUid); setActiveTab('messages'); }} className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer">
                            Message
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: 'Remove connection',
                                description: `Remove ${peerUid} from your active connections? Direct messaging will stop until reconnected.`,
                                confirmLabel: 'Remove',
                                destructive: true,
                                action: async () => {
                                  await networkApiClient.removeConnection(c.requestId);
                                  showNotice('Connection removed.');
                                  await Promise.all([loadPrivateData(), loadMetrics()]);
                                },
                              })
                            }
                            className="px-2.5 py-1 text-[11px] text-[#9E4C3C] rounded-[4px] hover:bg-[#B45B4A]/12 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="neo-surface rounded-[8px] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Blocked Users ({connections.blocked.length})</h3>
                {connections.blocked.length === 0 ? (
                  <p className="text-xs opacity-70">No blocked users.</p>
                ) : (
                  connections.blocked.map((b) => (
                    <div key={b.blockId} className="flex items-center justify-between gap-2 border-b border-[#3B2F2A]/10 pb-2 last:border-b-0 text-xs">
                      <span className="font-mono-tabular truncate">{b.blockedUid}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await networkApiClient.unblockUser(b.blockedUid);
                            showNotice('User unblocked.');
                            await Promise.all([loadPrivateData(), loadMetrics()]);
                          } catch (err) {
                            showError(err, 'Failed to unblock user.');
                          }
                        }}
                        className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
                      >
                        Unblock
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MESSAGES */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          {!isVerifiedSignedIn ? (
            renderAuthGate()
          ) : (
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="neo-surface rounded-[8px] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Conversations ({conversations.length})</h3>
                <p className="text-[11px] opacity-70">Messaging uses durable on-demand sync. Click Refresh to check new messages.</p>
                {conversations.length === 0 ? (
                  <p className="text-xs opacity-70">No conversations yet.</p>
                ) : (
                  conversations.map((conv) => {
                    const peer = conv.participantUids.find((uid) => uid !== user?.uid) ?? '';
                    const active = selectedConversationId === conv.conversationId;
                    return (
                      <button
                        key={conv.conversationId}
                        type="button"
                        onClick={() => { setSelectedConversationId(conv.conversationId); setMsgRecipientUid(peer); }}
                        className={`w-full text-left rounded-[6px] p-2.5 text-xs border cursor-pointer ${
                          active ? 'border-[#C8A96B] bg-[#C8A96B]/14' : 'border-[#3B2F2A]/10'
                        }`}
                      >
                        <p className="font-mono-tabular font-semibold truncate">{peer}</p>
                        <p className="opacity-70 truncate">{conv.lastMessagePreview || 'No messages yet'}</p>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="neo-surface rounded-[8px] p-4 lg:col-span-2 space-y-4">
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {messages.length === 0 ? (
                    <p className="text-xs opacity-70">Select a conversation or send a message to an accepted connection below.</p>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderUserId === user?.uid;
                      return (
                        <div key={m.messageId} className={`rounded-[6px] p-3 text-xs max-w-[85%] ${isMine ? 'ml-auto bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]' : 'bg-[#F2E8D6]/80 dark:bg-[#2B221E]'}`}>
                          <p className="whitespace-pre-wrap break-words">{m.messageText}</p>
                          <div className="flex items-center justify-between gap-3 pt-1.5 text-[10px] opacity-75">
                            <span>{formatDateLabel(m.sentAt)}{m.read ? ' · Read' : ''}</span>
                            <div className="flex items-center gap-2">
                              {!isMine && !m.read && (
                                <button type="button" onClick={() => void handleMarkRead(m.conversationId, m.messageId)} className="underline cursor-pointer">
                                  Mark read
                                </button>
                              )}
                              {!isMine && (
                                <button type="button" onClick={() => { setReportTarget({ type: 'MESSAGE', id: m.messageId }); setReportDetails(''); }} className="underline cursor-pointer">
                                  Report
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={handleSendMessage} className="space-y-2 border-t border-[#3B2F2A]/10 pt-3">
                  <label className="block text-xs space-y-1">
                    <span className="font-medium">Recipient (accepted connections only)</span>
                    <select
                      required
                      value={msgRecipientUid}
                      onChange={(e) => setMsgRecipientUid(e.target.value)}
                      className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs"
                    >
                      <option value="">Select an accepted connection...</option>
                      {acceptedPeerUids.map((uid) => (
                        <option key={uid} value={uid}>{uid}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex gap-2">
                    <input
                      required
                      maxLength={1000}
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Write a direct message..."
                      className="neo-inset-well flex-1 px-3 py-2 rounded-[4px] text-xs"
                    />
                    <button type="submit" disabled={sendingMsg || acceptedPeerUids.length === 0} className="neo-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-50">
                      <Send className="h-3.5 w-3.5" /> Send
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TRADE, COLLABORATIONS & ENQUIRIES */}
      {activeTab === 'trade' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Trade & Supply Listings ({tradeListings.length})</h3>
              {isVerifiedSignedIn && (
                <form onSubmit={handleCreateTrade} className="neo-surface rounded-[8px] p-4 space-y-2.5">
                  <p className="text-xs font-semibold flex items-center gap-1.5"><Plus className="h-3.5 w-3.5" /> New Trade Listing</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <select value={tradeForm.listingType} onChange={(e) => setTradeForm({ ...tradeForm, listingType: e.target.value as TradeListingTypeDto })} className="neo-inset-well px-2 py-1.5 rounded-[4px] text-xs">
                      <option value="OFFERING_SUPPLY">Offering Supply</option>
                      <option value="SEEKING_SUPPLY">Seeking Supply</option>
                      <option value="OFFERING_BUYER">Offering Buyer</option>
                      <option value="SEEKING_BUYER">Seeking Buyer</option>
                    </select>
                    <input required minLength={3} placeholder="Title *" value={tradeForm.title} onChange={(e) => setTradeForm({ ...tradeForm, title: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                  </div>
                  <textarea required minLength={10} rows={2} placeholder="Description (min 10 chars) *" value={tradeForm.description} onChange={(e) => setTradeForm({ ...tradeForm, description: e.target.value })} className="neo-inset-well w-full px-2.5 py-1.5 rounded-[4px] text-xs" />
                  <div className="grid sm:grid-cols-3 gap-2">
                    <input required placeholder="Industry *" value={tradeForm.industry} onChange={(e) => setTradeForm({ ...tradeForm, industry: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                    <select value={tradeForm.countryCode} onChange={(e) => setTradeForm({ ...tradeForm, countryCode: e.target.value })} className="neo-inset-well px-2 py-1.5 rounded-[4px] text-xs">
                      {(referenceData?.countries ?? [{ alpha2: 'IN', name: 'India' }]).map((c) => <option key={c.alpha2} value={c.alpha2}>{c.alpha2}</option>)}
                    </select>
                    <input required placeholder="Quantity details *" value={tradeForm.quantityDetails} onChange={(e) => setTradeForm({ ...tradeForm, quantityDetails: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                  </div>
                  <button type="submit" disabled={savingTrade} className="neo-btn-primary px-3.5 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60">Publish Listing</button>
                </form>
              )}
              {tradeListings.length === 0 ? (
                <p className="text-xs opacity-70 neo-surface rounded-[8px] p-4">No trade listings published yet.</p>
              ) : (
                tradeListings.map((l) => (
                  <div key={l.listingId} className="neo-surface rounded-[8px] p-4 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm">{l.title}</p>
                      <StatusBadge label={l.status} />
                    </div>
                    <p className="opacity-80">{l.description}</p>
                    <p className="opacity-70">{l.listingType.replace(/_/g, ' ')} · {l.industry} · {l.countryCode} · Qty: {l.quantityDetails}</p>
                    {isVerifiedSignedIn && l.publisherUserId === user?.uid && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Delete trade listing',
                            description: `Delete "${l.title}"?`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            action: async () => {
                              await networkApiClient.deleteTradeListing(l.listingId);
                              showNotice('Trade listing deleted.');
                              await Promise.all([loadPublicData(eventScope), loadMetrics()]);
                            },
                          })
                        }
                        className="text-[#9E4C3C] underline text-[11px] cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Collaboration Opportunities ({collaborations.length})</h3>
              {isVerifiedSignedIn && (
                <form onSubmit={handleCreateCollab} className="neo-surface rounded-[8px] p-4 space-y-2.5">
                  <p className="text-xs font-semibold flex items-center gap-1.5"><Plus className="h-3.5 w-3.5" /> New Collaboration</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <select value={collabForm.category} onChange={(e) => setCollabForm({ ...collabForm, category: e.target.value as CollaborationCategoryDto })} className="neo-inset-well px-2 py-1.5 rounded-[4px] text-xs">
                      {(['CO_FOUNDER', 'PARTNER', 'SUPPLIER', 'BUYER', 'DISTRIBUTOR', 'MANUFACTURER', 'RESEARCH_COLLAB'] as const).map((cat) => (
                        <option key={cat} value={cat}>{cat.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                    <input required minLength={3} placeholder="Title *" value={collabForm.title} onChange={(e) => setCollabForm({ ...collabForm, title: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                  </div>
                  <textarea required minLength={10} rows={2} placeholder="Description (min 10 chars) *" value={collabForm.description} onChange={(e) => setCollabForm({ ...collabForm, description: e.target.value })} className="neo-inset-well w-full px-2.5 py-1.5 rounded-[4px] text-xs" />
                  <div className="grid sm:grid-cols-3 gap-2">
                    <input required placeholder="Industry *" value={collabForm.industry} onChange={(e) => setCollabForm({ ...collabForm, industry: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                    <select value={collabForm.countryCode} onChange={(e) => setCollabForm({ ...collabForm, countryCode: e.target.value })} className="neo-inset-well px-2 py-1.5 rounded-[4px] text-xs">
                      {(referenceData?.countries ?? [{ alpha2: 'IN', name: 'India' }]).map((c) => <option key={c.alpha2} value={c.alpha2}>{c.alpha2}</option>)}
                    </select>
                    <input placeholder="Capabilities CSV" value={collabForm.capabilitiesCsv} onChange={(e) => setCollabForm({ ...collabForm, capabilitiesCsv: e.target.value })} className="neo-inset-well px-2.5 py-1.5 rounded-[4px] text-xs" />
                  </div>
                  <button type="submit" disabled={savingCollab} className="neo-btn-primary px-3.5 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60">Post Collaboration</button>
                </form>
              )}
              {collaborations.length === 0 ? (
                <p className="text-xs opacity-70 neo-surface rounded-[8px] p-4">No collaboration opportunities posted yet.</p>
              ) : (
                collaborations.map((c) => (
                  <div key={c.opportunityId} className="neo-surface rounded-[8px] p-4 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm">{c.title}</p>
                      <StatusBadge label={c.status} />
                    </div>
                    <p className="opacity-80">{c.description}</p>
                    <p className="opacity-70">{c.category.replace(/_/g, ' ')} · {c.industry} · {c.countryCode}</p>
                  </div>
                ))
              )}

              {isVerifiedSignedIn && (
                <div className="neo-surface rounded-[8px] p-4 space-y-2.5 mt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">Business Enquiries ({enquiries.length})</h4>
                  {enquiries.length === 0 ? (
                    <p className="text-xs opacity-70">No enquiries sent or received yet.</p>
                  ) : (
                    enquiries.map((enq) => (
                      <div key={enq.enquiryId} className="border-b border-[#3B2F2A]/10 pb-2 last:border-b-0 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold truncate">{enq.subject}</p>
                          <StatusBadge label={enq.status} />
                        </div>
                        <p className="opacity-80">{enq.message}</p>
                        {enq.status === 'OPEN' && enq.recipientUid === user?.uid && (
                          <div className="flex gap-1.5">
                            <button type="button" onClick={() => void networkApiClient.updateEnquiryStatus(enq.enquiryId, 'ACCEPTED').then(() => loadPrivateData()).catch((err) => showError(err, 'Failed'))} className="neo-btn-primary px-2 py-0.5 text-[11px] rounded-[4px] cursor-pointer">Accept</button>
                            <button type="button" onClick={() => void networkApiClient.updateEnquiryStatus(enq.enquiryId, 'DECLINED').then(() => loadPrivateData()).catch((err) => showError(err, 'Failed'))} className="neo-btn-secondary px-2 py-0.5 text-[11px] rounded-[4px] cursor-pointer">Decline</button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRIVATE NOTES */}
      {activeTab === 'notes' && (
        <div className="space-y-4">
          {!isVerifiedSignedIn ? (
            renderAuthGate()
          ) : (
            <div className="grid lg:grid-cols-3 gap-4">
              <form onSubmit={handleCreateNote} className="neo-surface rounded-[8px] p-4 space-y-3 h-fit">
                <h3 className="text-sm font-semibold">Add Private Note</h3>
                <p className="text-[11px] opacity-70">Visible only to your account.</p>
                <input required placeholder="Target user ID *" value={noteForm.targetUserId} onChange={(e) => setNoteForm({ ...noteForm, targetUserId: e.target.value })} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
                <select value={noteForm.groupCategory} onChange={(e) => setNoteForm({ ...noteForm, groupCategory: e.target.value as RelationshipGroupDto })} className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs">
                  {(['SUPPLIERS', 'BUYERS', 'CUSTOMERS', 'PARTNERS', 'PEERS', 'PROFESSIONALS', 'INVESTORS', 'OTHER'] as const).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <textarea required rows={3} placeholder="Private notes *" value={noteForm.privateNotes} onChange={(e) => setNoteForm({ ...noteForm, privateNotes: e.target.value })} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
                <input type="date" value={noteForm.followUpDate} onChange={(e) => setNoteForm({ ...noteForm, followUpDate: e.target.value })} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
                <button type="submit" disabled={savingNote} className="neo-btn-primary w-full py-2 text-xs font-semibold rounded-[4px] cursor-pointer disabled:opacity-60">Save Note</button>
              </form>

              <div className="lg:col-span-2 space-y-2.5">
                {notes.length === 0 ? (
                  <p className="text-xs opacity-70 neo-surface rounded-[8px] p-4">No private relationship notes yet.</p>
                ) : (
                  notes.map((n) => (
                    <div key={n.noteId} className="neo-surface rounded-[8px] p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-semibold">{n.targetUserId}</span>
                          <StatusBadge label={n.groupCategory} tone="bronze" />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: 'Delete private note',
                              description: 'Delete this relationship note permanently?',
                              confirmLabel: 'Delete',
                              destructive: true,
                              action: async () => {
                                await networkApiClient.deleteNote(n.noteId);
                                showNotice('Note deleted.');
                                await loadPrivateData();
                              },
                            })
                          }
                          aria-label="Delete note"
                          className="text-[#9E4C3C] p-1 rounded-[4px] hover:bg-[#B45B4A]/12 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="opacity-85 whitespace-pre-wrap">{n.privateNotes}</p>
                      {n.followUpDate && <p className="text-[11px] opacity-70">Follow-up: {n.followUpDate}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* INSTITUTIONS / ORGANISATIONS */}
      {activeTab === 'organisations' && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {organisations.map((org) => (
            <div key={org.organisationId} className="neo-surface rounded-[8px] p-5 space-y-2.5 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold">{org.organisationName}</h3>
                <StatusBadge label={org.verificationStatus} />
              </div>
              <p className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                {org.organisationType.replace(/_/g, ' ')} · {org.countryCode}
              </p>
              <p className="text-xs opacity-85 flex-1">{org.description}</p>
              <p className="text-[11px] opacity-70">
                Source: {org.sourceType.replace(/_/g, ' ')} · Verified {org.lastVerifiedDate}
              </p>
              <p className="text-[11px] opacity-65">Direct contact: Use the official portal (no third-party contact data stored).</p>
              {isSafeExternalHttpsUrl(org.officialWebsite) && (
                <a href={org.officialWebsite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold underline text-[#7D622D] dark:text-[#C8A96B]">
                  Visit official website <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EVENTS */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['upcoming', 'historical', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void handleEventScopeChange(s)}
                className={`px-3 py-1.5 text-xs rounded-[4px] capitalize cursor-pointer ${
                  eventScope === s ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]' : 'neo-btn-secondary'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          {events.length === 0 ? (
            <div className="neo-surface rounded-[8px] p-6 text-xs opacity-80 space-y-1">
              <p className="font-semibold">No verified {eventScope} events listed.</p>
              <p>Only events backed by current, authoritative official URLs are published here. Placeholder and expired events are excluded.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {events.map((evt) => (
                <div key={evt.eventId} className="neo-surface rounded-[8px] p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold">{evt.title}</h3>
                    <StatusBadge label={evt.verificationStatus} />
                  </div>
                  <p className="opacity-75">{evt.organiser} · {evt.location} ({evt.countryCode}) · {evt.eventDate}</p>
                  <p className="opacity-85">{evt.description}</p>
                  {isSafeExternalHttpsUrl(evt.registrationUrl) && (
                    <a href={evt.registrationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline text-[#7D622D] dark:text-[#C8A96B]">
                      Official registration <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONNECT DIALOG */}
      <ConfirmDialog
        open={Boolean(connectTargetUid)}
        title="Send connection request"
        description={`Send a connection invitation to ${connectTargetUid ?? ''}.`}
        confirmLabel="Send Request"
        onClose={() => setConnectTargetUid(null)}
        onConfirm={async () => {
          if (!connectTargetUid) return;
          try {
            await networkApiClient.sendConnectionRequest(connectTargetUid, connectMessage);
            setConnectTargetUid(null);
            showNotice('Connection request sent.');
            await Promise.all([loadPrivateData(), loadMetrics()]);
          } catch (err) {
            showError(err, 'Failed to send request.');
          }
        }}
      >
        <textarea
          rows={3}
          maxLength={500}
          placeholder="Optional introductory note..."
          value={connectMessage}
          onChange={(e) => setConnectMessage(e.target.value)}
          className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs"
        />
      </ConfirmDialog>

      {/* ENQUIRY DIALOG */}
      <ConfirmDialog
        open={Boolean(enquiryTarget)}
        title="Send business enquiry"
        description={`Send a structured enquiry to ${enquiryTarget?.name ?? ''}.`}
        confirmLabel="Send Enquiry"
        onClose={() => setEnquiryTarget(null)}
        onConfirm={async () => {
          if (!enquiryTarget) return;
          try {
            await networkApiClient.createEnquiry({
              recipientUid: enquiryTarget.uid,
              recipientName: enquiryTarget.name,
              senderName: myProfile?.fullName || user?.displayName || 'Verified User',
              subject: enquirySubject,
              message: enquiryMessage,
              ...(enquiryTarget.listingId ? { listingId: enquiryTarget.listingId } : {}),
            });
            setEnquiryTarget(null);
            showNotice('Business enquiry submitted.');
            await Promise.all([loadPrivateData(), loadMetrics()]);
          } catch (err) {
            showError(err, 'Failed to submit enquiry.');
          }
        }}
      >
        <div className="space-y-2">
          <input required placeholder="Subject *" value={enquirySubject} onChange={(e) => setEnquirySubject(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
          <textarea required rows={3} placeholder="Message (min 5 chars) *" value={enquiryMessage} onChange={(e) => setEnquiryMessage(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
        </div>
      </ConfirmDialog>

      {/* REPORT DIALOG */}
      <ConfirmDialog
        open={Boolean(reportTarget)}
        title="Submit moderation report"
        description="Reports are reviewed by administrators and cannot be edited after submission."
        confirmLabel="Submit Report"
        destructive
        onClose={() => setReportTarget(null)}
        onConfirm={async () => {
          if (!reportTarget) return;
          try {
            await networkApiClient.submitReport({
              targetType: reportTarget.type,
              targetId: reportTarget.id,
              reason: reportReason,
              details: reportDetails,
            });
            setReportTarget(null);
            showNotice('Moderation report submitted.');
          } catch (err) {
            showError(err, 'Failed to submit report.');
          }
        }}
      >
        <div className="space-y-2">
          <select value={reportReason} onChange={(e) => setReportReason(e.target.value as ReportReasonDto)} className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] text-xs">
            {(['SPAM', 'IMPERSONATION', 'HARASSMENT', 'FRAUD', 'INACCURATE_INFO', 'OTHER'] as const).map((r) => (
              <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <textarea required rows={3} placeholder="Describe the issue (min 5 chars) *" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] text-xs" />
        </div>
      </ConfirmDialog>

      {/* GENERIC CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        busy={confirmBusy}
        onClose={() => setConfirmState(null)}
        onConfirm={() => void executeConfirm()}
      />
    </div>
  );
}
