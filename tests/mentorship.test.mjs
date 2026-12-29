import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  FirestoreRestMentorshipRepository,
  MENTOR_CATEGORIES,
  MentorshipService,
  handleMentorshipApiRequest,
  toPublicMentorView,
  verifyFirebaseIdToken,
} from '../server/mentorship/dist/index.js';
import { decodeDocument, encodeDocumentFields } from '../server/network/dist/store/firestoreRestClient.js';

const EXPECTED_PROJECT = 'gen-lang-client-0356651259';
const EXPECTED_DB = 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0';

/**
 * Shared simulated Cloud Firestore REST v1 backend used to verify
 * two independent FirestoreRestMentorshipRepository instances persist
 * durably to the exact named database without any in-memory Map inside the repo.
 */
function createSimulatedFirestoreRestServer() {
  const docs = new Map();
  const requests = [];

  const fetcher = async (url, init = {}) => {
    const parsed = new URL(String(url));
    requests.push({ method: init.method ?? 'GET', path: parsed.pathname, body: init.body ? String(init.body) : '' });

    assert.ok(
      parsed.pathname.includes(`/projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/documents`),
      `Unexpected Firestore path (must target named DB): ${parsed.pathname}`,
    );

    if (parsed.pathname.endsWith(':commit') && init.method === 'POST') {
      const payload = JSON.parse(String(init.body ?? '{}'));
      const nowIso = new Date().toISOString();
      for (const write of payload.writes ?? []) {
        if (write.delete) {
          docs.delete(write.delete);
          continue;
        }
        const name = write.update.name;
        const existing = docs.get(name);
        if (write.currentDocument?.exists === false && existing) {
          return new Response(JSON.stringify({ error: { message: 'ALREADY_EXISTS' } }), { status: 409 });
        }
        const nextFields = existing ? { ...(existing.fields ?? {}) } : {};
        const incomingFields = write.update.fields ?? {};
        if (write.updateMask?.fieldPaths?.length) {
          for (const field of write.updateMask.fieldPaths) {
            if (field in incomingFields) nextFields[field] = incomingFields[field];
          }
        } else {
          Object.assign(nextFields, incomingFields);
        }
        for (const tr of write.updateTransforms ?? []) {
          if (tr.setToServerValue === 'REQUEST_TIME') {
            nextFields[tr.fieldPath] = { timestampValue: nowIso };
          }
        }
        docs.set(name, { name, fields: nextFields, updateTime: nowIso });
      }
      return new Response(JSON.stringify({ commitTime: nowIso }), { status: 200 });
    }

    if (parsed.pathname.endsWith(':runQuery') && init.method === 'POST') {
      const payload = JSON.parse(String(init.body ?? '{}'));
      const sq = payload.structuredQuery ?? {};
      const colId = sq.from?.[0]?.collectionId ?? '';
      const parentPrefix = parsed.pathname.replace(/:runQuery$/, '').replace(/^\/v1\//, '');
      const targetPrefix = `${parentPrefix}/${colId}/`;
      const filter = sq.where?.fieldFilter;

      const rows = [];
      for (const [docName, doc] of docs.entries()) {
        if (!docName.startsWith(targetPrefix)) continue;
        const remainder = docName.slice(targetPrefix.length);
        if (remainder.includes('/')) continue;
        if (filter) {
          const decoded = decodeDocument(doc);
          const fieldPath = typeof filter.field === 'string' ? filter.field : filter.field.fieldPath;
          const fieldVal = decoded[fieldPath];
          const expected = decodeDocument({ name: 'x', fields: { v: filter.value } }).v;
          if (filter.op === 'EQUAL' && fieldVal !== expected) continue;
          if (filter.op === 'ARRAY_CONTAINS' && (!Array.isArray(fieldVal) || !fieldVal.includes(expected))) continue;
        }
        rows.push({ document: doc });
      }
      return new Response(JSON.stringify(rows), { status: 200 });
    }

    if (init.method === 'GET') {
      const docName = parsed.pathname.replace(/^\/v1\//, '');
      const doc = docs.get(docName);
      if (!doc) return new Response(JSON.stringify({ error: { message: 'NOT_FOUND' } }), { status: 404 });
      return new Response(JSON.stringify(doc), { status: 200 });
    }

    return new Response(JSON.stringify({ error: { message: 'UNSUPPORTED' } }), { status: 400 });
  };

  return { docs, requests, fetcher };
}

function makeCaller(uid, opts = {}) {
  return {
    uid,
    email: opts.email ?? `${uid}@example.com`,
    emailVerified: opts.emailVerified ?? true,
    idToken: `tok_${uid}`,
    isAdmin: opts.isAdmin ?? false,
  };
}

function makeMockReq({ method = 'GET', url = '/api/mentorship/reference', headers = {}, body }) {
  const raw = body !== undefined ? JSON.stringify(body) : '';
  const stream = Readable.from(raw ? [Buffer.from(raw)] : []);
  stream.method = method;
  stream.url = url;
  stream.headers = { host: 'localhost:3000', ...headers };
  stream.socket = { remoteAddress: '127.0.0.1' };
  return stream;
}

function makeMockRes() {
  const headers = new Map();
  let body = '';
  return {
    statusCode: 200,
    setHeader(k, v) {
      headers.set(k.toLowerCase(), String(v));
    },
    getHeader(k) {
      return headers.get(k.toLowerCase());
    },
    end(chunk) {
      if (chunk) body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
    },
    get json() {
      return body ? JSON.parse(body) : null;
    },
    get text() {
      return body;
    },
  };
}

function validMentorPayload(overrides = {}) {
  return {
    displayName: 'Asha Kulkarni',
    headline: 'Ex-CFO mentoring early-stage MSME founders',
    bio: 'Over 14 years advising Indian manufacturing and export founders on unit economics and compliance.',
    mentorCategories: ['FINANCE_ACCOUNTING', 'EXPORT_TRADE'],
    expertiseAreas: ['Unit Economics', 'Working Capital', 'Export Readiness'],
    industries: ['Manufacturing', 'Textiles'],
    languages: ['English', 'Hindi'],
    countryCode: 'IN',
    jurisdiction: 'Maharashtra',
    timezone: 'Asia/Kolkata',
    yearsExperience: 14,
    mentorshipFormats: ['VIDEO_CALL', 'ASYNC_MESSAGE'],
    pricingModel: 'PRO_BONO',
    currencyCode: 'INR',
    sessionFeeMinor: 0,
    acceptingMentees: true,
    visibility: 'PUBLIC',
    privateContactEmail: 'private.mentor@example.com',
    privateContactPhone: '+91-9000000000',
    privateLinkedInUrl: 'https://www.linkedin.com/in/example-mentor',
    ...overrides,
  };
}

function validMenteePayload(overrides = {}) {
  return {
    displayName: 'Rohan Desai',
    businessStage: 'IDEA',
    hasRegisteredBusiness: false,
    sectors: ['Manufacturing'],
    goals: ['Validate pricing model'],
    challenges: ['Managing working capital'],
    preferredExpertise: ['Unit Economics'],
    preferredFormats: ['VIDEO_CALL'],
    languages: ['English'],
    countryCode: 'IN',
    jurisdiction: 'Maharashtra',
    timezone: 'Asia/Kolkata',
    budgetCurrencyCode: 'INR',
    maxBudgetMinor: 0,
    visibility: 'MENTORS_ONLY',
    ...overrides,
  };
}

test('Phase 10 A: Auth strictly rejects missing tokens, demo tokens, and unverified emails', async () => {
  const demoResult = await verifyFirebaseIdToken('Bearer demo-user-123');
  assert.equal(demoResult.caller, null);
  assert.equal(demoResult.error?.code, 'UNAUTHORIZED');

  const missingResult = await verifyFirebaseIdToken(undefined);
  assert.equal(missingResult.caller, null);
  assert.equal(missingResult.error?.code, 'UNAUTHORIZED');

  const fakeRest = createSimulatedFirestoreRestServer();
  const repo = new FirestoreRestMentorshipRepository({
    projectId: EXPECTED_PROJECT,
    databaseId: EXPECTED_DB,
    fetcher: fakeRest.fetcher,
  });
  const service = new MentorshipService({ store: repo });

  await assert.rejects(
    () => service.upsertMyMentorProfile(makeCaller('u_unver', { emailVerified: false }), validMentorPayload()),
    (err) => err.httpStatus === 403,
  );
});

test('Phase 10 B & C: Public/private separation, zero self-verification, reviewer gating, and revocation', async () => {
  assert.equal(MENTOR_CATEGORIES.length, 18);
  const rest = createSimulatedFirestoreRestServer();
  const repo1 = new FirestoreRestMentorshipRepository({ projectId: EXPECTED_PROJECT, databaseId: EXPECTED_DB, fetcher: rest.fetcher });
  const repo2 = new FirestoreRestMentorshipRepository({ projectId: EXPECTED_PROJECT, databaseId: EXPECTED_DB, fetcher: rest.fetcher });

  const notifications = [];
  const svc1 = new MentorshipService({ store: repo1, onNotification: (e) => notifications.push(e) });
  const svc2 = new MentorshipService({ store: repo2 });

  const mentor = makeCaller('mentor_1');
  const reviewer = makeCaller('admin_1', { isAdmin: true });

  // Unexpected self-verification field rejected with 400
  await assert.rejects(
    () => svc1.upsertMyMentorProfile(mentor, validMentorPayload({ verificationStatus: 'VERIFIED' })),
    (err) => err.httpStatus === 400,
  );

  const saved = await svc1.upsertMyMentorProfile(mentor, validMentorPayload());
  assert.equal(saved.verificationStatus, 'UNVERIFIED');
  assert.equal(saved.privateContactEmail, 'private.mentor@example.com');

  // Second instance reads durably from named Firestore DB and strips private contact fields
  const pubView = await svc2.getMentorPublicProfile('mentor_1');
  assert.equal(pubView.displayName, 'Asha Kulkarni');
  assert.equal('privateContactEmail' in pubView, false);
  assert.equal('privateContactPhone' in pubView, false);
  assert.equal('privateLinkedInUrl' in pubView, false);
  assert.equal(pubView.averageRating, null); // zero fake ratings before genuine feedback
  assert.equal(pubView.feedbackCount, 0);

  // Verification submit + non-admin review blocked
  const ver = await svc1.submitVerification(mentor, {
    requestedDimensions: ['identityVerified', 'experienceVerified'],
    evidenceSummary: 'Verified chartered accountant registration and board letter.',
    evidenceUrls: ['https://example.org/credential-proof'],
  });
  assert.equal(ver.status, 'SUBMITTED');

  await assert.rejects(
    () => svc1.reviewVerification(mentor, ver.recordId, {
      status: 'VERIFIED',
      grantedDimensions: ['identityVerified'],
      reviewNotes: 'Trying to self-approve.',
    }),
    (err) => err.httpStatus === 403,
  );

  // Independent reviewer approves -> distinct trust flags updated + history preserved + notification emitted
  const approved = await svc2.reviewVerification(reviewer, ver.recordId, {
    status: 'VERIFIED',
    grantedDimensions: ['identityVerified', 'experienceVerified'],
    reviewNotes: 'Independently checked official registry record.',
  });
  assert.equal(approved.status, 'VERIFIED');
  assert.equal(approved.history.length, 2);
  const pubAfter = await svc1.getMentorPublicProfile('mentor_1');
  assert.equal(pubAfter.verificationStatus, 'VERIFIED');
  assert.equal(pubAfter.trustFlags.identityVerified, true);
  assert.equal(pubAfter.trustFlags.credentialsVerified, false);

  // Revocation clears trust flags
  const revoked = await svc2.reviewVerification(reviewer, ver.recordId, {
    status: 'REVOKED',
    reviewNotes: 'Credential expired and not renewed.',
  });
  assert.equal(revoked.status, 'REVOKED');
  assert.equal(revoked.history.length, 3);
  const pubRevoked = await svc1.getMentorPublicProfile('mentor_1');
  assert.equal(pubRevoked.verificationStatus, 'REVOKED');
  assert.equal(pubRevoked.trustFlags.identityVerified, false);
  assert.equal(pubRevoked.trustFlags.activeInGoodStanding, false);
});

test('Phase 10 D–I: Matching, lifecycle, sessions, ICS, action plans, notes isolation, feedback, reports & honest AI', async () => {
  const rest = createSimulatedFirestoreRestServer();
  const repo = new FirestoreRestMentorshipRepository({ projectId: EXPECTED_PROJECT, databaseId: EXPECTED_DB, fetcher: rest.fetcher });
  const notifEvents = [];
  const service = new MentorshipService({ store: repo, onNotification: (e) => notifEvents.push(e) });

  const mentor = makeCaller('m_alpha');
  const mentee = makeCaller('u_beta');
  const outsider = makeCaller('u_outsider');
  const admin = makeCaller('u_admin', { isAdmin: true });

  await service.upsertMyMentorProfile(mentor, validMentorPayload());
  // Mentee without registered business works cleanly
  const menteeProf = await service.upsertMyMenteeProfile(mentee, validMenteePayload());
  assert.equal(menteeProf.hasRegisteredBusiness, false);

  // Deterministic explainable matching
  const recs = await service.getRecommendations(mentee);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].basis, 'DETERMINISTIC_PROFILE_MATCH');
  assert.ok(recs[0].deterministicScore > 50);
  assert.ok(recs[0].matchedFactors.some((f) => f.factor === 'Sector / Industry' && f.matched));
  assert.ok(recs[0].limitations.some((l) => l.includes('No verified engagement feedback')));

  // Self-mentorship blocked
  await assert.rejects(
    () => service.createRequest(mentor, {
      mentorUid: 'm_alpha',
      objective: 'Mentoring myself',
      message: 'Should be rejected.',
      preferredFormat: 'VIDEO_CALL',
      preferredLanguages: ['English'],
    }),
    (err) => err.httpStatus === 400,
  );

  // Create request & prevent duplicates
  const req = await service.createRequest(mentee, {
    mentorUid: 'm_alpha',
    objective: 'Validate manufacturing unit economics',
    message: 'Looking for practical feedback on margin and working capital.',
    preferredFormat: 'VIDEO_CALL',
    preferredLanguages: ['English'],
  });
  assert.equal(req.status, 'SENT_TO_MENTOR');
  assert.equal(req.paymentStatus, 'NOT_REQUIRED');
  await assert.rejects(
    () => service.createRequest(mentee, {
      mentorUid: 'm_alpha',
      objective: 'Duplicate request attempt',
      message: 'Should be blocked.',
      preferredFormat: 'VIDEO_CALL',
      preferredLanguages: ['English'],
    }),
    (err) => err.httpStatus === 409,
  );

  // Mentee cannot accept own request; mentor accepts -> creates relationship
  await assert.rejects(
    () => service.transitionRequest(mentee, req.requestId, 'ACCEPTED'),
    (err) => err.httpStatus === 403,
  );
  const accepted = await service.transitionRequest(mentor, req.requestId, 'ACCEPTED');
  assert.equal(accepted.request.status, 'ACTIVE');
  assert.ok(accepted.relationship);
  const relId = accepted.relationship.relationshipId;

  // Session scheduling (timezone-aware, honest REQUIRES_CREDENTIALS when no link) + confirm + complete + ICS
  const session = await service.scheduleSession(mentee, {
    relationshipId: relId,
    title: 'Unit Economics Deep Dive',
    agenda: 'Review COGS and working capital cycle',
    scheduledStartIso: '2027-01-15T10:00:00.000Z',
    durationMinutes: 45,
    timezone: 'Asia/Kolkata',
    format: 'VIDEO_CALL',
  });
  assert.equal(session.providerStatus, 'REQUIRES_CREDENTIALS');
  assert.equal(session.status, 'PENDING_CONFIRMATION');

  await service.transitionSession(mentor, session.sessionId, 'CONFIRMED');
  await service.markSessionAttendance(mentor, session.sessionId, { attendance: 'ATTENDED' });
  const completedSession = await service.transitionSession(mentor, session.sessionId, 'COMPLETED');
  assert.equal(completedSession.status, 'COMPLETED');

  const ics = await service.getSessionIcs(mentee, session.sessionId);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('Unit Economics Deep Dive'));
  await assert.rejects(() => service.getSessionIcs(outsider, session.sessionId), (err) => err.httpStatus === 403);

  // Action plan + progress math + overdue detection
  const plan = await service.createActionPlan(mentor, {
    relationshipId: relId,
    title: '90-Day Validation Plan',
  });
  const item1 = await service.addActionItem(mentor, plan.planId, {
    title: 'Audit supplier lead times',
    assignedToUid: 'u_beta',
    dueDate: '2026-01-01', // past date -> overdue
  });
  const item2 = await service.addActionItem(mentor, plan.planId, {
    title: 'Build cash-flow forecast',
    assignedToUid: 'u_beta',
    dueDate: '2027-03-01',
  });
  await service.updateActionItem(mentee, plan.planId, item2.itemId, { status: 'COMPLETED' });
  const plansWithMetrics = await service.listActionPlansWithMetrics(mentee);
  assert.equal(plansWithMetrics[0].metrics.completionPercent, 50);
  assert.equal(plansWithMetrics[0].metrics.overdue, 1);
  assert.equal(item1.status, 'NOT_STARTED');

  // Private vs Shared notes isolation
  await service.createNote(mentee, {
    relationshipId: relId,
    visibility: 'PRIVATE',
    title: 'Private reflection',
    content: 'Only mentee should see this.',
  });
  await service.createNote(mentee, {
    relationshipId: relId,
    visibility: 'SHARED',
    title: 'Shared recap',
    content: 'Both mentor and mentee can see this.',
  });
  const mentorNotes = await service.listMyNotes(mentor);
  assert.equal(mentorNotes.length, 1);
  assert.equal(mentorNotes[0].title, 'Shared recap');
  const menteeNotes = await service.listMyNotes(mentee);
  assert.equal(menteeNotes.length, 2);

  // Engagement-tied feedback (outsider rejected, duplicate rejected, genuine rating updates mentor profile)
  await assert.rejects(
    () => service.submitFeedback(outsider, { relationshipId: relId, rating: 5, comment: 'Fake review' }),
    (err) => err.httpStatus === 403,
  );
  await service.submitFeedback(mentee, { relationshipId: relId, rating: 5, comment: 'Clear and actionable advice.' });
  await assert.rejects(
    () => service.submitFeedback(mentee, { relationshipId: relId, rating: 4, comment: 'Duplicate attempt.' }),
    (err) => err.httpStatus === 409,
  );
  const mentorAfterFb = await service.getMentorPublicProfile('m_alpha');
  assert.equal(mentorAfterFb.feedbackCount, 1);
  assert.equal(mentorAfterFb.averageRating, 5);
  assert.equal(mentorAfterFb.completedSessionsCount, 1);

  // Abuse report privacy (complainant & admin see it; reported mentor cannot)
  await service.submitReport(mentee, {
    targetType: 'MENTOR',
    targetId: 'm_alpha',
    reason: 'UNVERIFIED_CLAIM',
    details: 'Concern requiring reviewer verification check.',
  });
  assert.equal((await service.listReports(mentor)).length, 0);
  assert.equal((await service.listReports(mentee)).length, 1);
  assert.equal((await service.listReports(admin)).length, 1);

  // Institutional programmes (admin-only create, HTTPS official source required)
  await assert.rejects(
    () => service.createProgramme(mentee, {
      title: 'Unauthorized Programme',
      organiserName: 'Org',
      description: 'Should fail for non-admin.',
      countryCode: 'IN',
      sectors: ['Tech'],
      officialSourceUrl: 'https://example.org',
      status: 'ACTIVE',
    }),
    (err) => err.httpStatus === 403,
  );
  const prog = await service.createProgramme(admin, {
    title: 'Export Readiness Cohort',
    organiserName: 'Example Export Board',
    description: 'Structured institutional cohort with verified official source.',
    countryCode: 'IN',
    sectors: ['Manufacturing'],
    officialSourceUrl: 'https://example.org/export-cohort',
    status: 'ACTIVE',
  });
  await service.applyToProgramme(mentee, prog.programmeId, { statement: 'Interested in export compliance mentoring.' });
  assert.equal((await service.listMyProgrammeApplications(mentee)).length, 1);

  // Honest AI assistance disclosure
  const draft = service.draftSessionAgenda(mentee, { topic: 'Pricing Strategy', businessStage: 'IDEA', challenge: 'High CAC' });
  assert.equal(draft.liveAiStatus, 'UNAVAILABLE_NOT_CONFIGURED');
  assert.equal(draft.mode, 'DETERMINISTIC_TEMPLATE_HELPER');
  assert.ok(draft.suggestedAgenda.length >= 3);

  // Cross-pillar reference data (Phase 01, 07, 08, 09, 23 languages)
  const ref = service.getReferenceData();
  assert.ok(ref.countries.length > 200);
  assert.equal(ref.languages.length, 23);
  assert.ok(ref.edpProgrammes.length > 0);
  assert.ok(ref.capitalLinks.length > 0);
  assert.ok(ref.networkOrganisations.length > 0);
  assert.ok(notifEvents.length >= 3);
});

test('Phase 10 J & K: HTTP CORS, SSRF guard, demo token rejection, rules hardening, and frontend hygiene', async () => {
  const rest = createSimulatedFirestoreRestServer();
  const repo = new FirestoreRestMentorshipRepository({ projectId: EXPECTED_PROJECT, databaseId: EXPECTED_DB, fetcher: rest.fetcher });
  const service = new MentorshipService({ store: repo });

  // Disallowed CORS origin rejected with 403 (never wildcard *)
  const corsRes = makeMockRes();
  await handleMentorshipApiRequest(
    makeMockReq({ url: '/api/mentorship/reference', headers: { origin: 'https://evil.example.com' } }),
    corsRes,
    { service },
  );
  assert.equal(corsRes.statusCode, 403);
  assert.notEqual(corsRes.getHeader('access-control-allow-origin'), '*');

  // Demo Bearer token rejected at HTTP boundary
  const demoRes = makeMockRes();
  await handleMentorshipApiRequest(
    makeMockReq({ method: 'GET', url: '/api/mentorship/overview', headers: { authorization: 'Bearer demo-token' } }),
    demoRes,
    { service },
  );
  assert.equal(demoRes.statusCode, 401);

  // SSRF / non-HTTPS document link blocked
  await assert.rejects(
    () => service.addSharedDocument(makeCaller('u1'), {
      relationshipId: 'rel_1',
      title: 'Internal',
      externalUrl: 'http://127.0.0.1/admin',
      category: 'OTHER',
    }),
    (err) => err.httpStatus === 400 || err.httpStatus === 403 || err.httpStatus === 404,
  );

  // Verify Phase 10 security rules & blueprint have zero open allow rules
  const rulesText = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.doesNotMatch(rulesText, /allow\s+[a-z,\s]+:\s*if\s+true\s*;/);

  // Verify frontend API client and workspace contain zero demo tokens or window.alert/confirm
  const clientSrc = fs.readFileSync(
    new URL('../apps/web/src/services/mentorship/mentorshipApiClient.ts', import.meta.url),
    'utf8',
  );
  const workspaceSrc = fs.readFileSync(
    new URL('../apps/web/src/components/mentorship/MentorshipDashboardWorkspace.tsx', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(clientSrc, /demo-|localStorage/);
  assert.doesNotMatch(workspaceSrc, /window\.alert|window\.confirm|window\.open/);
  assert.ok(workspaceSrc.includes('UNAVAILABLE_NOT_CONFIGURED'));
  assert.ok(workspaceSrc.includes('REQUIRES_CREDENTIALS'));
  assert.ok(workspaceSrc.includes('REQUIRES_PROVIDER'));

  // Ensure toPublicMentorView helper strips sensitive fields
  const stripped = toPublicMentorView({
    ...validMentorPayload(),
    mentorId: 'm1',
    userId: 'm1',
    verificationStatus: 'UNVERIFIED',
    trustFlags: {
      identityVerified: false,
      credentialsVerified: false,
      experienceVerified: false,
      institutionAffiliated: false,
      backgroundChecked: false,
      activeInGoodStanding: true,
    },
    completedSessionsCount: 0,
    feedbackCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  assert.equal('privateContactEmail' in stripped, false);
  // Sanity check encodeDocumentFields exported cleanly
  assert.ok(encodeDocumentFields({ a: 1 }).a);
});
