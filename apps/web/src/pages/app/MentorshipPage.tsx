import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarPlus, GraduationCap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  applyAsMentor,
  canEditBookingNotes,
  canTransitionBookingStatus,
  downloadMentorshipIcs,
  listApprovedMentors,
  listMyMentorshipBookings,
  requestMentorshipBooking,
  updateMentorshipBooking,
  type BookingStatus,
  type MentorshipBookingRecord,
  type PublicMentorRecord,
} from '../../services/pillars/mentorshipService.ts';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type MentorTab = 'discover' | 'bookings' | 'apply';

export default function MentorshipPage() {
  const { user, profile, activeBusinessId } = useAuth();
  const [tab, setTab] = useState<MentorTab>('discover');
  const [mentors, setMentors] = useState<PublicMentorRecord[]>([]);
  const [bookings, setBookings] = useState<MentorshipBookingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Booking dialog
  const [bookingMentor, setBookingMentor] = useState<PublicMentorRecord | null>(null);
  const [topic, setTopic] = useState('');
  const [slotLocal, setSlotLocal] = useState('');
  const [duration, setDuration] = useState('45');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Mentor application form
  const [mName, setMName] = useState('');
  const [mHeadline, setMHeadline] = useState('');
  const [mExpertise, setMExpertise] = useState('');
  const [mLanguages, setMLanguages] = useState('English, Hindi');
  const [mCity, setMCity] = useState('');
  const [mYears, setMYears] = useState('8');
  const [mBio, setMBio] = useState('');

  // Notes editor state
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [actionsDraft, setActionsDraft] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mList, bList] = await Promise.all([
        listApprovedMentors().catch(() => []),
        user ? listMyMentorshipBookings(user.uid).catch(() => []) : Promise.resolve([]),
      ]);
      setMentors(mList);
      setBookings(bList);
    } catch {
      setError('Unable to load mentorship data right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredMentors = mentors.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.headline.toLowerCase().includes(q) ||
      m.city.toLowerCase().includes(q) ||
      m.expertise.some((e) => e.toLowerCase().includes(q))
    );
  });

  async function handleBook() {
    if (!bookingMentor || !user) return;
    if (!topic.trim() || !slotLocal) {
      setError('Provide a session topic and preferred date/time.');
      return;
    }
    setBookingBusy(true);
    setError(null);
    try {
      const iso = new Date(slotLocal).toISOString();
      await requestMentorshipBooking({
        mentorUid: bookingMentor.uid,
        mentorName: bookingMentor.displayName,
        founderName: profile?.displayName ?? user.displayName ?? user.email ?? 'Founder',
        businessId: activeBusinessId ?? undefined,
        topic,
        scheduledStartIso: iso,
        durationMinutes: Number(duration) || 45,
      });
      setBookingMentor(null);
      setTopic('');
      setSlotLocal('');
      setFeedback('Session request sent to mentor.');
      setTab('bookings');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request booking.');
    } finally {
      setBookingBusy(false);
    }
  }

  async function handleApply(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await applyAsMentor({
        displayName: mName || profile?.displayName || '',
        headline: mHeadline,
        expertise: mExpertise.split(','),
        languages: mLanguages.split(','),
        city: mCity,
        experienceYears: Number(mYears) || 0,
        bio: mBio,
      });
      setFeedback('Mentor application submitted with status PENDING REVIEW. Admins verify profiles before listing.');
      setMHeadline('');
      setMExpertise('');
      setMBio('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit mentor application.');
    }
  }

  async function handleSaveNotes(bookingId: string) {
    setError(null);
    setFeedback(null);
    try {
      await updateMentorshipBooking(bookingId, {
        sessionNotes: notesDraft,
        actionItems: actionsDraft.split('\n').filter((l) => l.trim().length > 0),
      });
      setEditingNotesId(null);
      setFeedback('Session notes and action plan saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save session notes.');
    }
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Four Pillars · Mentorship"
        title="Mentorship & Advisory"
        subtitle="Connect with admin-verified domain experts, manage session notes and action plans, and export .ics calendar invites."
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

      <TabStrip<MentorTab>
        ariaLabel="Mentorship sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'discover', label: `Discover Mentors (${mentors.length})` },
          { id: 'bookings', label: `My Sessions (${bookings.length})` },
          { id: 'apply', label: 'Apply as Mentor' },
        ]}
      />

      {tab === 'discover' && (
        <div className="space-y-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by sector, city, skill, or name…"
            className="neo-inset-well w-full max-w-md px-3.5 py-2 text-sm rounded-[4px]"
          />
          {!loading && filteredMentors.length === 0 ? (
            <EmptyStateCard
              icon={<GraduationCap className="h-5 w-5" />}
              title="No approved mentors listed yet"
              description="Mentors apply in the 'Apply as Mentor' tab and appear publicly after Admin Console verification."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMentors.map((m) => (
                <div key={m.id} className="neo-surface-card rounded-[8px] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">{m.displayName}</h3>
                        <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">{m.headline}</p>
                      </div>
                      {m.verified && <StatusBadge label="VERIFIED" tone="olive" />}
                    </div>
                    <p className="text-xs opacity-80 leading-relaxed">{m.bio}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.expertise.map((e) => (
                        <StatusBadge key={e} label={e} tone="neutral" />
                      ))}
                    </div>
                    <p className="text-[11px] font-mono-tabular opacity-70">
                      {m.city} · {m.experienceYears} yrs · {m.languages.join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={m.uid === user?.uid}
                    onClick={() => setBookingMentor(m)}
                    className="neo-btn-primary w-full py-2 text-xs font-semibold rounded-[4px] disabled:opacity-50 cursor-pointer"
                  >
                    {m.uid === user?.uid ? 'Your Profile' : 'Request Session'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <EmptyStateCard
              title="No sessions booked"
              description="Request a mentorship session from the Discover tab to track agendas, notes, and action items."
            />
          ) : (
            bookings.map((b) => {
              const isMentor = user?.uid === b.mentorUid;
              const isEditing = editingNotesId === b.id;
              return (
                <div key={b.id} className="neo-surface-card rounded-[8px] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">{b.topic}</h3>
                      <p className="text-xs opacity-75">
                        {isMentor ? `Founder: ${b.founderName}` : `Mentor: ${b.mentorName}`} ·{' '}
                        <span className="font-mono-tabular">{new Date(b.scheduledStartIso).toLocaleString()}</span> ({b.durationMinutes} min)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={b.status} />
                      <button
                        type="button"
                        onClick={() => downloadMentorshipIcs(b)}
                        className="neo-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-[4px] cursor-pointer"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" /> .ics
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(['CONFIRMED', 'COMPLETED', 'CANCELLED'] as readonly BookingStatus[]).map((next) => {
                      const allowed = canTransitionBookingStatus(b.status, next, isMentor);
                      return (
                        <button
                          key={next}
                          type="button"
                          disabled={!allowed}
                          onClick={() => {
                            setError(null);
                            setFeedback(null);
                            void updateMentorshipBooking(b.id, { status: next })
                              .then(async () => {
                                setEditingNotesId(null);
                                setFeedback(`Session status updated to ${next}.`);
                                await load();
                              })
                              .catch((err) =>
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not update booking status. Check booking permissions and try again.',
                                ),
                              );
                          }}
                          className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] disabled:opacity-40 cursor-pointer"
                        >
                          Mark {next}
                        </button>
                      );
                    })}
                    {canEditBookingNotes(b.status, isMentor) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNotesId(isEditing ? null : b.id);
                          setNotesDraft(b.sessionNotes ?? '');
                          setActionsDraft((b.actionItems ?? []).join('\n'));
                        }}
                        className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] ml-auto cursor-pointer"
                      >
                        {isEditing ? 'Close Notes' : 'Notes & Action Plan'}
                      </button>
                    ) : (
                      <span className="text-[11px] opacity-60 ml-auto">
                        {b.status === 'CANCELLED' ? 'Cancelled (read-only)' : 'Finalized by mentor'}
                      </span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-3 pt-2 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/14">
                      <textarea
                        rows={3}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        placeholder="Key discussion notes and guidance…"
                        className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                      />
                      <textarea
                        rows={3}
                        value={actionsDraft}
                        onChange={(e) => setActionsDraft(e.target.value)}
                        placeholder="One action item per line…"
                        className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveNotes(b.id)}
                        className="neo-btn-primary px-4 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                      >
                        Save Notes
                      </button>
                    </div>
                  ) : (
                    (b.sessionNotes || (b.actionItems && b.actionItems.length > 0)) && (
                      <div className="neo-inset-well rounded-[6px] p-3 space-y-2 text-xs">
                        {b.sessionNotes && <p className="whitespace-pre-wrap">{b.sessionNotes}</p>}
                        {b.actionItems && b.actionItems.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {b.actionItems.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'apply' && (
        <form onSubmit={(e) => void handleApply(e)} className="neo-surface-card rounded-[8px] p-6 max-w-2xl space-y-4">
          <h2 className="text-sm font-semibold">Apply to Join the Mentor Directory</h2>
          <p className="text-xs opacity-75">
            Applications enter <strong>PENDING REVIEW</strong> status. A Vepari AI administrator must verify and approve your profile before it appears publicly.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium">Display Name *</span>
              <input required value={mName} onChange={(e) => setMName(e.target.value)} placeholder={profile?.displayName ?? 'Your name'} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium">City *</span>
              <input required value={mCity} onChange={(e) => setMCity(e.target.value)} placeholder="e.g. Bengaluru" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium">Headline *</span>
              <input required value={mHeadline} onChange={(e) => setMHeadline(e.target.value)} placeholder="e.g. Former CFO & MSME Working Capital Advisor" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium">Expertise (comma-separated)</span>
              <input required value={mExpertise} onChange={(e) => setMExpertise(e.target.value)} placeholder="GST, Funding, Retail Ops" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium">Languages & Years</span>
              <div className="flex gap-2">
                <input value={mLanguages} onChange={(e) => setMLanguages(e.target.value)} className="neo-inset-well flex-1 px-3 py-2 text-sm rounded-[4px]" />
                <input type="number" min="0" max="60" value={mYears} onChange={(e) => setMYears(e.target.value)} className="neo-inset-well w-20 px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </div>
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium">Short Bio *</span>
              <textarea required rows={4} value={mBio} onChange={(e) => setMBio(e.target.value)} placeholder="Share sectors, founder stages, and how you help MSMEs." className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
          </div>
          <button type="submit" className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Submit for Admin Review
          </button>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(bookingMentor)}
        title={`Request session with ${bookingMentor?.displayName ?? ''}`}
        description="Choose a topic and preferred date/time. You can export an .ics invite right after."
        confirmLabel="Send Request"
        busy={bookingBusy}
        onClose={() => setBookingMentor(null)}
        onConfirm={() => void handleBook()}
      >
        <div className="space-y-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Topic / Agenda *</span>
            <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Working capital loan readiness review" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Preferred Date & Time *</span>
              <input type="datetime-local" value={slotLocal} onChange={(e) => setSlotLocal(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Duration (minutes)</span>
              <select value={duration} onChange={(e) => setDuration(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </label>
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
