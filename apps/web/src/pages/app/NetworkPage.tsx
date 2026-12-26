import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Handshake, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { getBusinessMemoryProfile } from '../../services/businesses/businessService.ts';
import {
  computeListingMatchScore,
  createNetworkListing,
  listActiveNetworkListings,
  listMyNetworkConnections,
  listMyNetworkEnquiries,
  listPublicDirectoryProfiles,
  respondNetworkEnquiry,
  saveMyDirectoryProfile,
  sendNetworkEnquiry,
  type DirectoryVisibility,
  type ListingKind,
  type NetworkConnectionRecord,
  type NetworkEnquiryRecord,
  type NetworkListingRecord,
  type PublicDirectoryProfileRecord,
} from '../../services/pillars/networkService.ts';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type NetworkTab = 'directory' | 'listings' | 'enquiries' | 'connections' | 'profile';

export default function NetworkPage() {
  const { user, profile, activeBusinessId, activeMembership } = useAuth();
  const [tab, setTab] = useState<NetworkTab>('listings');
  const [profiles, setProfiles] = useState<PublicDirectoryProfileRecord[]>([]);
  const [listings, setListings] = useState<NetworkListingRecord[]>([]);
  const [enquiries, setEnquiries] = useState<NetworkEnquiryRecord[]>([]);
  const [connections, setConnections] = useState<NetworkConnectionRecord[]>([]);
  const [mySector, setMySector] = useState('');
  const [myCity, setMyCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Listing composer
  const [kind, setKind] = useState<ListingKind>('SUPPLIER');
  const [lTitle, setLTitle] = useState('');
  const [lSector, setLSector] = useState('');
  const [lCity, setLCity] = useState('');
  const [lDetails, setLDetails] = useState('');
  const [lTags, setLTags] = useState('');

  // Opt-in directory profile
  const [pName, setPName] = useState('');
  const [pSector, setPSector] = useState('');
  const [pCity, setPCity] = useState('');
  const [pState, setPState] = useState('');
  const [pSummary, setPSummary] = useState('');
  const [pSkills, setPSkills] = useState('');
  const [pVisibility, setPVisibility] = useState<DirectoryVisibility>('PRIVATE');

  // Enquiry modal
  const [target, setTarget] = useState<{ uid: string; name: string; listingId?: string } | null>(null);
  const [enqSubject, setEnqSubject] = useState('');
  const [enqMsg, setEnqMsg] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const [pList, lList, eList, cList] = await Promise.all([
        listPublicDirectoryProfiles().catch(() => []),
        listActiveNetworkListings().catch(() => []),
        user ? listMyNetworkEnquiries(user.uid).catch(() => []) : Promise.resolve([]),
        user ? listMyNetworkConnections(user.uid).catch(() => []) : Promise.resolve([]),
      ]);
      setProfiles(pList);
      setListings(lList);
      setEnquiries(eList);
      setConnections(cList);
      if (activeBusinessId) {
        const mem = await getBusinessMemoryProfile(activeBusinessId).catch(() => null);
        if (mem?.sector) setMySector(mem.sector);
        if (mem?.city) setMyCity(mem.city);
      }
    } catch {
      setError('Unable to load Network pillar data.');
    }
  }, [activeBusinessId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateListing(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await createNetworkListing({
        businessName: activeMembership?.legalName ?? profile?.displayName ?? 'Member Business',
        kind,
        title: lTitle,
        sector: lSector || mySector || 'General',
        city: lCity || myCity || 'India',
        details: lDetails,
        tags: lTags.split(','),
      });
      setLTitle('');
      setLDetails('');
      setLTags('');
      setFeedback('Collaboration listing published to the Network.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish listing.');
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setFeedback(null);
    try {
      await saveMyDirectoryProfile({
        profileId: activeBusinessId ?? `prof_${user.uid.slice(0, 16)}`,
        businessName: pName || activeMembership?.legalName || profile?.displayName || 'Business',
        sector: pSector || mySector || 'General',
        city: pCity || myCity || 'India',
        state: pState || 'India',
        summary: pSummary,
        skillsOrOfferings: pSkills.split(','),
        visibility: pVisibility,
      });
      setFeedback(`Directory profile saved (${pVisibility}).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save directory profile.');
    }
  }

  async function handleSendEnquiry() {
    if (!target || !user) return;
    try {
      await sendNetworkEnquiry({
        recipientUid: target.uid,
        recipientName: target.name,
        senderName: activeMembership?.legalName ?? profile?.displayName ?? 'Founder',
        subject: enqSubject,
        message: enqMsg,
        listingId: target.listingId,
      });
      setTarget(null);
      setEnqSubject('');
      setEnqMsg('');
      setFeedback('Private enquiry sent.');
      setTab('enquiries');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send enquiry.');
    }
  }

  const rankedListings = [...listings].sort(
    (a, b) => computeListingMatchScore(b, mySector, myCity) - computeListingMatchScore(a, mySector, myCity),
  );

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Four Pillars · Network"
        title="Business Network & Matchmaking"
        subtitle="Private by default. Only profiles explicitly set to PUBLIC appear in the directory. Financial ledgers are never shared through the Network."
      />

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">
          {feedback}
        </div>
      )}

      <TabStrip<NetworkTab>
        ariaLabel="Network pillar sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'listings', label: `Listings (${listings.length})` },
          { id: 'directory', label: `Opt-In Directory (${profiles.length})` },
          { id: 'enquiries', label: `Enquiries (${enquiries.length})` },
          { id: 'connections', label: `Connections (${connections.length})` },
          { id: 'profile', label: 'My Visibility' },
        ]}
      />

      {tab === 'listings' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleCreateListing(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3">
            <h2 className="text-sm font-semibold">Post Co-Founder, Buyer, or Supplier Listing</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select value={kind} onChange={(e) => setKind(e.target.value as ListingKind)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
                <option value="SUPPLIER">Supplier</option>
                <option value="BUYER">Buyer</option>
                <option value="CO_FOUNDER">Co-Founder</option>
                <option value="PARTNER">Partner</option>
                <option value="DISTRIBUTOR">Distributor</option>
              </select>
              <input required value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder="Listing headline" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
              <input value={lSector} onChange={(e) => setLSector(e.target.value)} placeholder={mySector || 'Sector'} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
              <input value={lCity} onChange={(e) => setLCity(e.target.value)} placeholder={myCity || 'City'} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={lDetails} onChange={(e) => setLDetails(e.target.value)} placeholder="Requirements, MOQ, or partnership scope" className="neo-inset-well sm:col-span-2 px-3 py-2 text-sm rounded-[4px]" />
              <input value={lTags} onChange={(e) => setLTags(e.target.value)} placeholder="Tags (comma-separated)" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            </div>
            <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
              Publish Listing
            </button>
          </form>

          {rankedListings.length === 0 ? (
            <EmptyStateCard
              icon={<Handshake className="h-5 w-5" />}
              title="No active listings yet"
              description="Publish your first buyer, supplier, distributor, or co-founder listing above."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rankedListings.map((l) => {
                const match = computeListingMatchScore(l, mySector, myCity);
                return (
                  <div key={l.id} className="neo-surface-card rounded-[8px] p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">{l.title}</h3>
                        <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                          {l.businessName} · {l.sector} · {l.city}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {match > 0 && <StatusBadge label={`${match}% MATCH`} tone="olive" />}
                        <StatusBadge label={l.kind} tone="neutral" />
                      </div>
                    </div>
                    <p className="text-xs opacity-80 leading-relaxed">{l.details}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1">
                        {l.tags.map((t) => (
                          <StatusBadge key={t} label={t} tone="neutral" />
                        ))}
                      </div>
                      {l.ownerUid !== user?.uid && (
                        <button
                          type="button"
                          onClick={() => setTarget({ uid: l.ownerUid, name: l.businessName, listingId: l.id })}
                          className="neo-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                        >
                          <Send className="h-3 w-3" /> Enquire
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'directory' && (
        profiles.length === 0 ? (
          <EmptyStateCard
            title="No public directory profiles yet"
            description="Profiles only appear here when a business explicitly switches visibility to PUBLIC in the 'My Visibility' tab."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map((p) => (
              <div key={p.id} className="neo-surface-card rounded-[8px] p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{p.businessName}</h3>
                    <p className="text-xs opacity-75">{p.sector} · {p.city}, {p.state}</p>
                  </div>
                  <StatusBadge label={p.verificationStatus} tone={p.verificationStatus === 'VERIFIED' ? 'olive' : 'neutral'} />
                </div>
                <p className="text-xs opacity-80">{p.summary}</p>
                {p.ownerUid !== user?.uid && (
                  <button
                    type="button"
                    onClick={() => setTarget({ uid: p.ownerUid, name: p.businessName })}
                    className="neo-btn-secondary w-full py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                  >
                    Send Private Enquiry
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'enquiries' && (
        enquiries.length === 0 ? (
          <EmptyStateCard title="No enquiries yet" description="Private enquiries sent or received appear here." />
        ) : (
          <div className="space-y-3">
            {enquiries.map((enq) => {
              const isRecipient = enq.recipientUid === user?.uid;
              return (
                <div key={enq.id} className="neo-surface-card rounded-[8px] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold">{enq.subject}</div>
                      <div className="text-xs opacity-70">
                        {isRecipient ? `From: ${enq.senderName}` : `To: ${enq.recipientName}`}
                      </div>
                    </div>
                    <StatusBadge label={enq.status} />
                  </div>
                  <p className="text-xs opacity-85 whitespace-pre-wrap">{enq.message}</p>
                  {isRecipient && enq.status === 'OPEN' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void respondNetworkEnquiry(enq, 'ACCEPTED')
                            .then(load)
                            .catch(() => setError('Could not accept enquiry and create connection. Please try again.'))
                        }
                        className="neo-btn-primary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                      >
                        Accept & Connect
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void respondNetworkEnquiry(enq, 'DECLINED')
                            .then(load)
                            .catch(() => setError('Could not decline enquiry. Please try again.'))
                        }
                        className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'connections' && (
        connections.length === 0 ? (
          <EmptyStateCard title="No mutual connections yet" description="Accepting an enquiry creates a mutual connection record here." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {connections.map((c) => (
              <div key={c.id} className="neo-surface-card rounded-[8px] p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{c.participantNames.join(' × ')}</span>
                  <StatusBadge label="CONNECTED" tone="olive" />
                </div>
                <p className="text-xs opacity-75">{c.context}</p>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'profile' && (
        <form onSubmit={(e) => void handleSaveProfile(e)} className="neo-surface-card rounded-[8px] p-6 max-w-2xl space-y-4">
          <h2 className="text-sm font-semibold">Directory Visibility Settings (Opt-In)</h2>
          <p className="text-xs opacity-75">
            Your business stays <strong>PRIVATE</strong> until you explicitly choose PUBLIC. No accounting numbers or contact phone/email are exposed in public directory cards.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required={!activeMembership?.legalName} value={pName} onChange={(e) => setPName(e.target.value)} placeholder={activeMembership?.legalName ?? 'Business display name'} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <input required value={pSector} onChange={(e) => setPSector(e.target.value)} placeholder="Sector" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <input required value={pCity} onChange={(e) => setPCity(e.target.value)} placeholder="City" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <input required value={pState} onChange={(e) => setPState(e.target.value)} placeholder="State" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <input value={pSkills} onChange={(e) => setPSkills(e.target.value)} placeholder="Offerings / tags (comma-separated)" className="neo-inset-well sm:col-span-2 px-3 py-2 text-sm rounded-[4px]" />
            <textarea required rows={3} value={pSummary} onChange={(e) => setPSummary(e.target.value)} placeholder="Public summary of what your business offers or seeks" className="neo-inset-well sm:col-span-2 px-3 py-2 text-sm rounded-[4px]" />
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium">Visibility</span>
              <select value={pVisibility} onChange={(e) => setPVisibility(e.target.value as DirectoryVisibility)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                <option value="PRIVATE">PRIVATE (Hidden from directory)</option>
                <option value="PUBLIC">PUBLIC (Opt-in visible to visitors)</option>
              </select>
            </label>
          </div>
          <button type="submit" className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Save Visibility Profile
          </button>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title={`Send private enquiry to ${target?.name ?? ''}`}
        confirmLabel="Send Enquiry"
        onClose={() => setTarget(null)}
        onConfirm={() => void handleSendEnquiry()}
      >
        <div className="space-y-3">
          <input value={enqSubject} onChange={(e) => setEnqSubject(e.target.value)} placeholder="Subject" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          <textarea rows={4} value={enqMsg} onChange={(e) => setEnqMsg(e.target.value)} placeholder="Introduce your business and proposal…" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
        </div>
      </ConfirmDialog>
    </div>
  );
}
