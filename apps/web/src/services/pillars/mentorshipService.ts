import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';

export type MentorStatus = 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED';
export type BookingStatus = 'REQUESTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface PublicMentorRecord {
  readonly id: string;
  readonly uid: string;
  readonly displayName: string;
  readonly headline: string;
  readonly expertise: readonly string[];
  readonly languages: readonly string[];
  readonly city: string;
  readonly experienceYears: number;
  readonly bio: string;
  readonly status: MentorStatus;
  readonly verified: boolean;
  readonly updatedAt?: unknown;
}

export interface MentorshipBookingRecord {
  readonly id: string;
  readonly founderUid: string;
  readonly founderName: string;
  readonly mentorUid: string;
  readonly mentorName: string;
  readonly businessId?: string;
  readonly topic: string;
  readonly scheduledStartIso: string;
  readonly durationMinutes: number;
  readonly status: BookingStatus;
  readonly sessionNotes?: string;
  readonly actionItems?: readonly string[];
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function buildMentorshipIcs(booking: MentorshipBookingRecord): string {
  const start = new Date(booking.scheduledStartIso);
  if (Number.isNaN(start.getTime())) {
    throw new Error('Invalid session date for calendar export.');
  }
  const end = new Date(start.getTime() + Math.max(15, booking.durationMinutes) * 60 * 1000);
  const dtStamp = formatIcsUtc(new Date().toISOString());
  const dtStart = formatIcsUtc(start.toISOString());
  const dtEnd = formatIcsUtc(end.toISOString());
  const summary = escapeIcsText(`Vepari AI Mentorship: ${booking.topic}`);
  const desc = escapeIcsText(
    `Mentor: ${booking.mentorName}\nFounder: ${booking.founderName}\nStatus: ${booking.status}\n${booking.sessionNotes ?? ''}`,
  );
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vepari AI//Mentorship Pillar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@vepari.ai`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadMentorshipIcs(booking: MentorshipBookingRecord): void {
  const ics = buildMentorshipIcs(booking);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vepari-mentorship-${booking.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function listApprovedMentors(): Promise<PublicMentorRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, 'publicMentors'), where('status', '==', 'APPROVED'), limit(50)),
  );
  return snap.docs.map((d) => ({ ...(d.data() as PublicMentorRecord), id: d.id }));
}

export async function listAllMentorsAdmin(): Promise<PublicMentorRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, 'publicMentors'), limit(50)));
  return snap.docs.map((d) => ({ ...(d.data() as PublicMentorRecord), id: d.id }));
}

export async function applyAsMentor(input: {
  readonly displayName: string;
  readonly headline: string;
  readonly expertise: readonly string[];
  readonly languages: readonly string[];
  readonly city: string;
  readonly experienceYears: number;
  readonly bio: string;
}): Promise<void> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication is required to apply as a mentor.');
  }
  await setDocumentSafe(`publicMentors/${user.uid}`, {
    uid: user.uid,
    displayName: input.displayName.trim().slice(0, 120),
    headline: input.headline.trim().slice(0, 180),
    expertise: input.expertise.map((e) => e.trim()).filter(Boolean).slice(0, 10),
    languages: input.languages.map((l) => l.trim()).filter(Boolean).slice(0, 10),
    city: input.city.trim().slice(0, 80),
    experienceYears: Math.max(0, Math.min(60, Math.floor(input.experienceYears))),
    bio: input.bio.trim().slice(0, 1200),
    status: 'PENDING_REVIEW',
    verified: false,
    updatedAt: serverNow(),
  });
}

export async function updateMentorReviewAdmin(
  mentorUid: string,
  status: MentorStatus,
  verified: boolean,
): Promise<void> {
  if (!VALID_ID_REGEX.test(mentorUid)) throw new Error('Invalid mentor ID.');
  await updateDocumentSafe(`publicMentors/${mentorUid}`, {
    status,
    verified,
    updatedAt: serverNow(),
  });
}

export async function listMyMentorshipBookings(uid: string): Promise<MentorshipBookingRecord[]> {
  if (!VALID_ID_REGEX.test(uid)) return [];
  const db = getFirebaseFirestore();
  if (!db) return [];
  const [asFounder, asMentor] = await Promise.all([
    getDocs(
      query(
        collection(db, 'mentorshipBookings'),
        where('founderUid', '==', uid),
        orderBy('scheduledStartIso', 'desc'),
        limit(30),
      ),
    ),
    getDocs(
      query(
        collection(db, 'mentorshipBookings'),
        where('mentorUid', '==', uid),
        orderBy('scheduledStartIso', 'desc'),
        limit(30),
      ),
    ),
  ]);
  const map = new Map<string, MentorshipBookingRecord>();
  for (const d of [...asFounder.docs, ...asMentor.docs]) {
    map.set(d.id, { ...(d.data() as MentorshipBookingRecord), id: d.id });
  }
  return Array.from(map.values()).sort((a, b) =>
    b.scheduledStartIso.localeCompare(a.scheduledStartIso),
  );
}

export async function requestMentorshipBooking(input: {
  readonly mentorUid: string;
  readonly mentorName: string;
  readonly founderName: string;
  readonly businessId?: string;
  readonly topic: string;
  readonly scheduledStartIso: string;
  readonly durationMinutes: number;
}): Promise<string> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) throw new Error('Verified sign-in required.');
  if (input.mentorUid === user.uid) throw new Error('You cannot book a session with yourself.');
  const bookingId = `mbk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = serverNow();
  await setDocumentSafe(`mentorshipBookings/${bookingId}`, {
    founderUid: user.uid,
    founderName: input.founderName.trim().slice(0, 120) || 'Founder',
    mentorUid: input.mentorUid,
    mentorName: input.mentorName.trim().slice(0, 120),
    ...(input.businessId ? { businessId: input.businessId } : {}),
    topic: input.topic.trim().slice(0, 200),
    scheduledStartIso: input.scheduledStartIso,
    durationMinutes: Math.max(15, Math.min(180, Math.floor(input.durationMinutes))),
    status: 'REQUESTED',
    sessionNotes: '',
    actionItems: [],
    createdAt: now,
    updatedAt: now,
  });
  return bookingId;
}

export function canTransitionBookingStatus(
  from: BookingStatus,
  to: BookingStatus,
  isMentor: boolean,
): boolean {
  if (from === 'CANCELLED' || from === 'COMPLETED') return false;
  if (from === 'REQUESTED') {
    if (to === 'CONFIRMED') return isMentor;
    if (to === 'CANCELLED') return true;
    return false;
  }
  if (from === 'CONFIRMED') {
    if (to === 'COMPLETED') return isMentor;
    if (to === 'CANCELLED') return true;
    return false;
  }
  return false;
}

export function canEditBookingNotes(status: BookingStatus, isMentor: boolean): boolean {
  if (status === 'CANCELLED') return false;
  if (status === 'COMPLETED') return isMentor;
  return true;
}

export async function updateMentorshipBooking(
  bookingId: string,
  patch: {
    readonly status?: BookingStatus;
    readonly sessionNotes?: string;
    readonly actionItems?: readonly string[];
  },
): Promise<void> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication is required to update a mentorship booking.');
  }
  if (!VALID_ID_REGEX.test(bookingId)) throw new Error('Invalid booking ID.');
  const update: Record<string, unknown> = { updatedAt: serverNow() };
  if (patch.status) update.status = patch.status;
  if (patch.sessionNotes !== undefined) update.sessionNotes = patch.sessionNotes.trim().slice(0, 2000);
  if (patch.actionItems !== undefined) {
    update.actionItems = patch.actionItems.map((i) => i.trim()).filter(Boolean).slice(0, 20);
  }
  await updateDocumentSafe(`mentorshipBookings/${bookingId}`, update);
}
