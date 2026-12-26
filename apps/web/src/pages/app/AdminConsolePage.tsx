import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Shield } from 'lucide-react';
import { IndianEntityType } from '@vepari/statutory-rules';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  listPublicEnquiriesAdmin,
  updatePublicEnquiryStatus,
  type EnquiryStatus,
  type PublicEnquiryRecord,
} from '../../services/enquiries/enquiryService.ts';
import {
  createCmsAnnouncementDraft,
  type AnnouncementCategory,
} from '../../services/cms/cmsService.ts';
import {
  createResourceDraft,
  type PublicResourceCategory,
} from '../../services/resources/resourceService.ts';
import {
  listAllFundingOpportunitiesAdmin,
  saveFundingOpportunityAdmin,
  type FundingOpportunityRecord,
  type FundingType,
  type OpportunityStatus,
} from '../../services/pillars/capitalService.ts';
import {
  listAllMentorsAdmin,
  updateMentorReviewAdmin,
  type MentorStatus,
  type PublicMentorRecord,
} from '../../services/pillars/mentorshipService.ts';
import {
  DataTable,
  RupeeInput,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
  formatInrFromPaise,
  parseRupeeStringToPaise,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type AdminTab = 'enquiries' | 'capital' | 'mentors' | 'cms' | 'resources';

const ENQUIRY_NEXT: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  NEW: ['REVIEWED', 'RESPONDED', 'ARCHIVED'],
  REVIEWED: ['RESPONDED', 'ARCHIVED'],
  RESPONDED: ['ARCHIVED'],
  ARCHIVED: [],
};

export default function AdminConsolePage() {
  const { adminRole } = useAuth();
  const [tab, setTab] = useState<AdminTab>('enquiries');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [enquiries, setEnquiries] = useState<PublicEnquiryRecord[]>([]);
  const [opportunities, setOpportunities] = useState<FundingOpportunityRecord[]>([]);
  const [mentors, setMentors] = useState<PublicMentorRecord[]>([]);

  // Capital opportunity form
  const [oppTitle, setOppTitle] = useState('');
  const [oppProvider, setOppProvider] = useState('');
  const [oppType, setOppType] = useState<FundingType>('GOVT_SCHEME');
  const [oppMin, setOppMin] = useState('100000');
  const [oppMax, setOppMax] = useState('2000000');
  const [oppSummary, setOppSummary] = useState('');
  const [oppRate, setOppRate] = useState('');
  const [oppUrl, setOppUrl] = useState('');
  const [oppStatus, setOppStatus] = useState<OpportunityStatus>('PUBLISHED');

  // CMS Draft
  const [cmsSlug, setCmsSlug] = useState('');
  const [cmsTitle, setCmsTitle] = useState('');
  const [cmsSummary, setCmsSummary] = useState('');
  const [cmsBody, setCmsBody] = useState('');
  const [cmsCat, setCmsCat] = useState<AnnouncementCategory>('ANNOUNCEMENTS');

  // Resource Draft
  const [resSlug, setResSlug] = useState('');
  const [resTitle, setResTitle] = useState('');
  const [resCat, setResCat] = useState<PublicResourceCategory>('BUSINESS_GUIDES');
  const [resSummary, setResSummary] = useState('');
  const [resBody, setResBody] = useState('');

  const load = useCallback(async () => {
    setError(null);
    const [enq, opps, mList] = await Promise.all([
      listPublicEnquiriesAdmin({ pageSize: 30 }).then((r) => r.items).catch(() => []),
      listAllFundingOpportunitiesAdmin().catch(() => []),
      listAllMentorsAdmin().catch(() => []),
    ]);
    setEnquiries(enq);
    setOpportunities(opps);
    setMentors(mList);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveOpp(e: FormEvent) {
    e.preventDefault();
    const minP = parseRupeeStringToPaise(oppMin) ?? 0;
    const maxP = parseRupeeStringToPaise(oppMax) ?? 0;
    if (maxP <= 0 || maxP < minP) {
      setError('Enter valid min/max amounts.');
      return;
    }
    setError(null);
    try {
      await saveFundingOpportunityAdmin({
        id: `opp_${Date.now().toString(36)}`,
        title: oppTitle.trim(),
        provider: oppProvider.trim(),
        type: oppType,
        status: oppStatus,
        summary: oppSummary.trim(),
        minAmountPaise: minP,
        maxAmountPaise: maxP,
        eligibleEntities: Object.values(IndianEntityType),
        requiresUdyam: oppType === 'GOVT_SCHEME',
        requiresPositiveProfit: false,
        indicativeRateText: oppRate.trim() || undefined,
        officialUrl: oppUrl.trim().startsWith('https://') ? oppUrl.trim() : undefined,
      });
      setOppTitle('');
      setOppProvider('');
      setOppSummary('');
      setOppRate('');
      setOppUrl('');
      setFeedback('Funding opportunity saved.');
      await load();
    } catch {
      setError('Requires SUPER_ADMIN or CONTENT_PUBLISHER marker to manage funding opportunities.');
    }
  }

  async function handleCmsDraft(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await createCmsAnnouncementDraft(`cms_${Date.now().toString(36)}`, {
      slug: cmsSlug,
      title: cmsTitle,
      summary: cmsSummary,
      body: cmsBody,
      category: cmsCat,
      seoTitle: cmsTitle,
      seoDescription: cmsSummary,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setCmsSlug('');
    setCmsTitle('');
    setCmsSummary('');
    setCmsBody('');
    setFeedback('Announcement draft created.');
  }

  async function handleResourceDraft(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await createResourceDraft(`res_${Date.now().toString(36)}`, {
      slug: resSlug,
      title: resTitle,
      category: resCat,
      summary: resSummary,
      body: resBody,
      version: '1.0.0',
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setResSlug('');
    setResTitle('');
    setResSummary('');
    setResBody('');
    setFeedback('Resource draft created.');
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Administration"
        title="Admin Console"
        subtitle="Manage public enquiries, Capital opportunities, Mentor verification queue, CMS announcements, and Resource drafts."
        actions={
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
            <StatusBadge label={adminRole ?? 'ADMIN'} tone="espresso" />
          </div>
        }
      />

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <TabStrip<AdminTab>
        ariaLabel="Admin Console modules"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'enquiries', label: `Enquiries (${enquiries.length})` },
          { id: 'capital', label: `Capital Directory (${opportunities.length})` },
          { id: 'mentors', label: `Mentor Queue (${mentors.length})` },
          { id: 'cms', label: 'CMS Drafts' },
          { id: 'resources', label: 'Resource Drafts' },
        ]}
      />

      {tab === 'enquiries' && (
        <DataTable
          rows={enquiries}
          rowKey={(e) => e.referenceCode}
          emptyTitle="No public enquiries"
          emptyDescription="Enquiries submitted via /contact will appear here for triage."
          columns={[
            { key: 'ref', header: 'Ref', render: (e) => <span className="font-mono-tabular text-xs">{e.referenceCode}</span> },
            { key: 'sender', header: 'Sender', render: (e) => <div><div className="font-medium">{e.senderName}</div><div className="text-xs opacity-70">{e.channel}</div></div> },
            { key: 'topic', header: 'Topic', render: (e) => <span className="text-xs">{e.topic}</span> },
            { key: 'status', header: 'Status', render: (e) => <StatusBadge label={e.status} /> },
            {
              key: 'act',
              header: 'Transition',
              align: 'right',
              render: (e) => (
                <div className="inline-flex gap-1.5">
                  {ENQUIRY_NEXT[e.status].map((next) => (
                    <button
                      key={next}
                      type="button"
                      onClick={() =>
                        void updatePublicEnquiryStatus(e.referenceCode, e.status, next)
                          .then(load)
                          .catch(() => setError('Could not update enquiry status. Check admin permissions.'))
                      }
                      className="neo-btn-secondary px-2 py-1 text-[11px] rounded-[4px] cursor-pointer"
                    >
                      &rarr; {next}
                    </button>
                  ))}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'capital' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleSaveOpp(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3">
            <h2 className="text-sm font-semibold">Publish Funding Opportunity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input required value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} placeholder="Scheme / Facility Title" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
              <input required value={oppProvider} onChange={(e) => setOppProvider(e.target.value)} placeholder="Provider / Ministry / Bank" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
              <select value={oppType} onChange={(e) => setOppType(e.target.value as FundingType)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
                <option value="GOVT_SCHEME">Govt Scheme</option>
                <option value="BANK_LOAN">Bank Loan</option>
                <option value="NBFC_CREDIT">NBFC Credit</option>
                <option value="GRANT">Grant</option>
                <option value="EQUITY">Equity</option>
              </select>
              <RupeeInput value={oppMin} onChange={setOppMin} placeholder="Min INR" />
              <RupeeInput value={oppMax} onChange={setOppMax} placeholder="Max INR" />
              <select value={oppStatus} onChange={(e) => setOppStatus(e.target.value as OpportunityStatus)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
              <input value={oppRate} onChange={(e) => setOppRate(e.target.value)} placeholder="Indicative rate / subsidy text" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
              <input value={oppUrl} onChange={(e) => setOppUrl(e.target.value)} placeholder="https://official-source.gov.in" className="neo-inset-well sm:col-span-2 px-3 py-2 text-sm rounded-[4px]" />
            </div>
            <textarea required rows={2} value={oppSummary} onChange={(e) => setOppSummary(e.target.value)} placeholder="Concise, verifiable eligibility summary" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
              Save Opportunity
            </button>
          </form>

          <DataTable
            rows={opportunities}
            rowKey={(o) => o.id}
            emptyTitle="No opportunities yet"
            emptyDescription="Publish funding schemes and credit lines above."
            columns={[
              { key: 'title', header: 'Title', render: (o) => <div><div className="font-medium">{o.title}</div><div className="text-xs opacity-70">{o.provider}</div></div> },
              { key: 'type', header: 'Type', render: (o) => <StatusBadge label={o.type} tone="neutral" /> },
              { key: 'range', header: 'Range', align: 'right', render: (o) => `${formatInrFromPaise(o.minAmountPaise)}–${formatInrFromPaise(o.maxAmountPaise)}` },
              { key: 'status', header: 'Status', render: (o) => <StatusBadge label={o.status} /> },
            ]}
          />
        </div>
      )}

      {tab === 'mentors' && (
        <DataTable
          rows={mentors}
          rowKey={(m) => m.id}
          emptyTitle="No mentor applications"
          emptyDescription="Mentors who apply under /app/mentorship appear here for verification."
          columns={[
            { key: 'name', header: 'Mentor', render: (m) => <div><div className="font-medium">{m.displayName}</div><div className="text-xs opacity-70">{m.headline} · {m.city}</div></div> },
            { key: 'exp', header: 'Exp', render: (m) => <span className="font-mono-tabular text-xs">{m.experienceYears} yrs</span> },
            { key: 'status', header: 'Status', render: (m) => <StatusBadge label={m.status} /> },
            {
              key: 'actions',
              header: 'Moderation',
              align: 'right',
              render: (m) => (
                <div className="inline-flex gap-1.5">
                  {(['APPROVED', 'SUSPENDED'] as readonly MentorStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={m.status === st}
                      onClick={() =>
                        void updateMentorReviewAdmin(m.uid, st, st === 'APPROVED')
                          .then(load)
                          .catch(() => setError('Could not update mentor status. Check admin permissions.'))
                      }
                      className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] disabled:opacity-40 cursor-pointer"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'cms' && (
        <form onSubmit={(e) => void handleCmsDraft(e)} className="neo-surface-card rounded-[8px] p-5 max-w-2xl space-y-3">
          <h2 className="text-sm font-semibold">Create Public Announcement Draft</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={cmsSlug} onChange={(e) => setCmsSlug(e.target.value)} placeholder="url-slug-lowercase" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <select value={cmsCat} onChange={(e) => setCmsCat(e.target.value as AnnouncementCategory)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
              <option value="ANNOUNCEMENTS">ANNOUNCEMENTS</option>
              <option value="PRODUCT_UPDATES">PRODUCT UPDATES</option>
              <option value="EVENTS">EVENTS</option>
              <option value="MEDIA">MEDIA</option>
            </select>
          </div>
          <input required value={cmsTitle} onChange={(e) => setCmsTitle(e.target.value)} placeholder="Article title" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <input required value={cmsSummary} onChange={(e) => setCmsSummary(e.target.value)} placeholder="Short summary (min 10 chars)" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <textarea required rows={5} value={cmsBody} onChange={(e) => setCmsBody(e.target.value)} placeholder="Article body (min 20 chars)" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Save Draft
          </button>
        </form>
      )}

      {tab === 'resources' && (
        <form onSubmit={(e) => void handleResourceDraft(e)} className="neo-surface-card rounded-[8px] p-5 max-w-2xl space-y-3">
          <h2 className="text-sm font-semibold">Create Public Resource Draft</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={resSlug} onChange={(e) => setResSlug(e.target.value)} placeholder="resource-slug" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <select value={resCat} onChange={(e) => setResCat(e.target.value as PublicResourceCategory)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
              <option value="BUSINESS_GUIDES">BUSINESS GUIDES</option>
              <option value="KNOWLEDGE_CENTRE">KNOWLEDGE CENTRE</option>
              <option value="ENTREPRENEURSHIP">ENTREPRENEURSHIP</option>
              <option value="FINANCE_AND_ACCOUNTING">FINANCE & ACCOUNTING</option>
              <option value="BANKING_AND_CREDIT">BANKING & CREDIT</option>
              <option value="GOVERNMENT_SCHEMES">GOVERNMENT SCHEMES</option>
              <option value="COMPLIANCE">COMPLIANCE</option>
              <option value="TEMPLATES">TEMPLATES</option>
            </select>
          </div>
          <input required value={resTitle} onChange={(e) => setResTitle(e.target.value)} placeholder="Resource title" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <input required value={resSummary} onChange={(e) => setResSummary(e.target.value)} placeholder="Summary (min 10 chars)" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <textarea required rows={5} value={resBody} onChange={(e) => setResBody(e.target.value)} placeholder="Body content (min 20 chars)" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Save Draft
          </button>
        </form>
      )}
    </div>
  );
}
