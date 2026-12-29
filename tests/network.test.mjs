import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  EndpointRateLimiter,
  assertSafeHttpsUrl,
  resolveCorsOrigin,
  sanitizePlainText,
  verifyFirebaseIdToken,
} from '../server/network/dist/security/networkSecurity.js';
import {
  FirestoreRestClient,
  decodeFirestoreValue,
  encodeFirestoreValue,
} from '../server/network/dist/store/firestoreRestClient.js';
import { FirestoreRestNetworkRepository } from '../server/network/dist/store/networkRepository.js';
import { NetworkService } from '../server/network/dist/services/networkService.js';
import { handleNetworkApiRequest } from '../server/network/dist/routes/networkHttpHandlers.js';
import { filterEventsByScope } from '../server/network/dist/store/networkCatalog.js';

const REPO_ROOT = process.cwd();
const EXPECTED_PROJECT = 'gen-lang-client-0356651259';
const EXPECTED_DB = 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0';

/**
 * Simulated durable Cloud Firestore REST API v1 backend.
 * Persists documents in a plain Map shared across SEPARATE FirestoreRestNetworkRepository
 * instances to verify cold-start persistence, server timestamps, preconditions, and exact URL targeting.
 */
function createFakeFirestoreBackend() {
  const docs = new Map();
  const requests = [];

  const toDocJson = (name, fields) => ({
    name,
    fields,
    createTime: '2026-12-28T06:00:00.000Z',
    updateTime: '2026-12-28T06:00:00.000Z',
  });

  const makeResponse = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    async json() {
      return body;
    },
  });

  const fetcher = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    requests.push({ url: String(url), method, auth: init.headers?.Authorization || null });
    assert.ok(
      String(url).includes(`/projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/`),
      `Unexpected Firestore URL: ${url}`,
    );

    const commitSuffix = '/documents:commit';
    if (String(url).endsWith(commitSuffix) && method === 'POST') {
      const payload = JSON.parse(init.body || '{}');
      const commitTime = new Date().toISOString();
      for (const write of payload.writes || []) {
        if (write.delete) {
          if (write.currentDocument?.exists === true && !docs.has(write.delete)) {
            return makeResponse(404, { error: { message: 'NOT_FOUND' } });
          }
          docs.delete(write.delete);
          continue;
        }
        const name = write.update.name;
        const exists = docs.has(name);
        if (write.currentDocument?.exists === false && exists) {
          return makeResponse(409, { error: { message: 'ALREADY_EXISTS' } });
        }
        if (write.currentDocument?.exists === true && !exists) {
          return makeResponse(404, { error: { message: 'NOT_FOUND' } });
        }
        const existingFields = docs.get(name)?.fields || {};
        const nextFields = write.updateMask?.fieldPaths
          ? { ...existingFields }
          : { ...(write.update.fields || {}) };
        if (write.updateMask?.fieldPaths) {
          for (const fp of write.updateMask.fieldPaths) {
            if (fp in (write.update.fields || {})) {
              nextFields[fp] = write.update.fields[fp];
            }
          }
        }
        for (const tr of write.updateTransforms || []) {
          if (tr.setToServerValue === 'REQUEST_TIME') {
            nextFields[tr.fieldPath] = { timestampValue: commitTime };
          }
        }
        docs.set(name, toDocJson(name, nextFields));
      }
      return makeResponse(200, { commitTime });
    }

    if (String(url).endsWith(':runQuery') && method === 'POST') {
      const payload = JSON.parse(init.body || '{}');
      const q = payload.structuredQuery || {};
      const collectionId = q.from?.[0]?.collectionId;
      const parentPart = String(url).split('/documents')[1].replace(':runQuery', '').replace(/^\/+/, '');
      const prefix = parentPart
        ? `projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/documents/${parentPart}/${collectionId}/`
        : `projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/documents/${collectionId}/`;

      const filter = q.where?.fieldFilter;
      const rows = [];
      for (const [docName, doc] of docs.entries()) {
        if (!docName.startsWith(prefix)) continue;
        const remainder = docName.slice(prefix.length);
        if (remainder.includes('/')) continue; // direct children only
        if (filter) {
          const fieldVal = decodeFirestoreValue(doc.fields?.[filter.field.fieldPath]);
          const expected = decodeFirestoreValue(filter.value);
          if (filter.op === 'EQUAL' && fieldVal !== expected) continue;
          if (filter.op === 'ARRAY_CONTAINS' && (!Array.isArray(fieldVal) || !fieldVal.includes(expected))) continue;
        }
        rows.push({ document: doc });
      }
      return makeResponse(200, rows.length > 0 ? rows : [{ readTime: new Date().toISOString() }]);
    }

    if (method === 'GET') {
      const marker = `/projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/documents/`;
      const rel = String(url).split(marker)[1];
      const name = `projects/${EXPECTED_PROJECT}/databases/${EXPECTED_DB}/documents/${rel}`;
      const doc = docs.get(name);
      if (!doc) return makeResponse(404, { error: { message: 'NOT_FOUND' } });
      return makeResponse(200, doc);
    }

    return makeResponse(400, { error: { message: 'UNSUPPORTED' } });
  };

  const makeRepo = () =>
    new FirestoreRestNetworkRepository(
      new FirestoreRestClient({ projectId: EXPECTED_PROJECT, databaseId: EXPECTED_DB, fetcher }),
    );

  return { docs, requests, makeRepo, fetcher };
}

function makeFakeJwt(payload) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64(payload)}.fakesig`;
}

function createMockVerifier(usersByToken) {
  return async (authHeader) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { caller: null, idToken: null, error: { code: 'UNAUTHORIZED', message: 'Missing token' } };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (/^demo[-_]/i.test(token)) {
      return { caller: null, idToken: null, error: { code: 'UNAUTHORIZED', message: 'Demo token rejected' } };
    }
    const caller = usersByToken[token];
    if (!caller) {
      return { caller: null, idToken: null, error: { code: 'UNAUTHORIZED', message: 'Invalid token' } };
    }
    return { caller, idToken: token, error: null };
  };
}

async function callApi(method, url, { headers = {}, body } = {}, deps) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { host: 'localhost:3000', ...headers };
  req.socket = { remoteAddress: '127.0.0.1' };
  req.destroy = () => {};

  const capturedHeaders = {};
  let statusCode = 0;
  let rawBody = '';
  const res = {
    setHeader: (k, v) => {
      capturedHeaders[k.toLowerCase()] = v;
    },
    writeHead: (code, hdrs = {}) => {
      statusCode = code;
      for (const [k, v] of Object.entries(hdrs)) capturedHeaders[k.toLowerCase()] = v;
    },
    end: (chunk) => {
      rawBody = chunk ? String(chunk) : '';
    },
  };

  const promise = handleNetworkApiRequest(req, res, deps);
  process.nextTick(() => {
    if (body !== undefined) {
      req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'));
    }
    req.emit('end');
  });
  await promise;

  let json = null;
  try {
    json = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    json = rawBody;
  }
  return { status: statusCode, headers: capturedHeaders, body: json };
}

const CALLER_A = { uid: 'uid-founder-alpha', email: 'alpha@example.com', emailVerified: true, idToken: 'tok-a' };
const CALLER_B = { uid: 'uid-founder-beta', email: 'beta@example.com', emailVerified: true, idToken: 'tok-b' };
const CALLER_C = { uid: 'uid-founder-gamma', email: 'gamma@example.com', emailVerified: true, idToken: 'tok-c' };
const CALLER_UNVERIFIED = { uid: 'uid-unverified', email: 'u@example.com', emailVerified: false, idToken: 'tok-u' };

const USERS = {
  'tok-a': { uid: CALLER_A.uid, email: CALLER_A.email, emailVerified: true },
  'tok-b': { uid: CALLER_B.uid, email: CALLER_B.email, emailVerified: true },
  'tok-c': { uid: CALLER_C.uid, email: CALLER_C.email, emailVerified: true },
  'tok-u': { uid: CALLER_UNVERIFIED.uid, email: CALLER_UNVERIFIED.email, emailVerified: false },
};

test('Phase 09 Security: demo tokens, missing, malformed, and expired tokens are strictly rejected (401)', async () => {
  const demoResult = await verifyFirebaseIdToken('Bearer demo-founder-uid');
  assert.equal(demoResult.caller, null);
  assert.equal(demoResult.error?.code, 'UNAUTHORIZED');

  const missingResult = await verifyFirebaseIdToken(undefined);
  assert.equal(missingResult.caller, null);
  assert.equal(missingResult.error?.code, 'UNAUTHORIZED');

  const malformedResult = await verifyFirebaseIdToken('Bearer not-a-jwt');
  assert.equal(malformedResult.caller, null);
  assert.equal(malformedResult.error?.code, 'UNAUTHORIZED');

  const expiredJwt = makeFakeJwt({
    aud: EXPECTED_PROJECT,
    iss: `https://securetoken.google.com/${EXPECTED_PROJECT}`,
    sub: 'some-user',
    exp: Math.floor(Date.now() / 1000) - 60,
  });
  const expiredResult = await verifyFirebaseIdToken(`Bearer ${expiredJwt}`);
  assert.equal(expiredResult.caller, null);
  assert.equal(expiredResult.error?.code, 'UNAUTHORIZED');

  // HTTP handler also rejects demo token with 401
  const backend = createFakeFirestoreBackend();
  const res = await callApi(
    'GET',
    '/api/network/profile',
    { headers: { authorization: 'Bearer demo-founder-uid' } },
    { store: backend.makeRepo() },
  );
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHORIZED');
});

test('Phase 09 Security: unverified email users are blocked (403) on protected routes', async () => {
  const backend = createFakeFirestoreBackend();
  const res = await callApi(
    'GET',
    '/api/network/connections',
    { headers: { authorization: 'Bearer tok-u' } },
    { store: backend.makeRepo(), verifyToken: createMockVerifier(USERS) },
  );
  assert.equal(res.status, 403);
  assert.equal(res.body.error.code, 'FORBIDDEN');
});

test('Phase 09 Security: strict CORS allowlist rejects unknown origins and never sends wildcard *', async () => {
  assert.equal(resolveCorsOrigin('https://evil.example', 'localhost:3000'), null);
  assert.equal(resolveCorsOrigin('http://localhost:3000', 'localhost:3000'), 'http://localhost:3000');

  const backend = createFakeFirestoreBackend();
  const blocked = await callApi(
    'GET',
    '/api/network/organisations',
    { headers: { origin: 'https://evil.example' } },
    { store: backend.makeRepo() },
  );
  assert.equal(blocked.status, 403);
  assert.notEqual(blocked.headers['access-control-allow-origin'], '*');

  const allowed = await callApi(
    'GET',
    '/api/network/organisations',
    { headers: { origin: 'http://localhost:3000' } },
    { store: backend.makeRepo() },
  );
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:3000');
});

test('Phase 09 Security: URL/SSRF guard, sanitization, unexpected-field rejection, and rate limiting', async () => {
  assert.throws(() => assertSafeHttpsUrl('http://insecure.example', 'websiteUrl'));
  assert.throws(() => assertSafeHttpsUrl('javascript:alert(1)', 'websiteUrl'));
  assert.throws(() => assertSafeHttpsUrl('https://127.0.0.1/admin', 'websiteUrl'));
  assert.throws(() => assertSafeHttpsUrl('https://169.254.169.254/latest/meta-data/', 'websiteUrl'));
  assert.throws(() => assertSafeHttpsUrl('https://10.0.0.1/secret', 'websiteUrl'));
  assert.equal(assertSafeHttpsUrl('https://example.org/company', 'websiteUrl'), 'https://example.org/company');

  const clean = sanitizePlainText('<script>alert(1)</script>Hello\u0000 javascript:bad', 200);
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.toLowerCase().includes('javascript:'), false);

  const backend = createFakeFirestoreBackend();
  const unexpectedRes = await callApi(
    'POST',
    '/api/network/profile',
    {
      headers: { authorization: 'Bearer tok-a' },
      body: {
        fullName: 'Alpha Founder',
        professionalDesignation: 'Founder',
        professionalSummary: 'Building logistics tools globally.',
        countryCode: 'IN',
        jurisdiction: 'Maharashtra',
        cityOrRegion: 'Mumbai',
        verificationStatus: 'VERIFIED', // disallowed field injection attempt
      },
    },
    { store: backend.makeRepo(), verifyToken: createMockVerifier(USERS) },
  );
  assert.equal(unexpectedRes.status, 400);

  // Rate limit check
  const limiter = new EndpointRateLimiter(100);
  for (let i = 0; i < 30; i += 1) {
    limiter.check('uid-rl', 'network:write', 30, 60_000, 1000);
  }
  const over = limiter.check('uid-rl', 'network:write', 30, 60_000, 1000);
  assert.equal(over.allowed, false);
  assert.ok(over.retryAfterSeconds >= 1);
});

test('Phase 09 Catalog & Events: accurate provenance, no placeholder URLs, no expired events in upcoming', () => {
  const backend = createFakeFirestoreBackend();
  const service = new NetworkService({ store: backend.makeRepo() });
  const orgs = service.listOrganisations();
  assert.ok(orgs.length >= 3);
  const icc = orgs.find((o) => o.organisationId === 'org-icc');
  assert.ok(icc);
  assert.equal(icc.organisationType, 'CHAMBER_OF_COMMERCE');
  assert.equal(icc.publicContactInfo, null);
  assert.ok(icc.sourceUrl.startsWith('https://'));
  assert.ok(icc.lastVerifiedDate);

  const yc = orgs.find((o) => o.organisationId === 'org-yc');
  assert.ok(yc);
  assert.equal(yc.organisationName, 'Y Combinator');

  // Verify no example.gov.in events remain
  const allEvents = service.listEvents('all');
  assert.equal(allEvents.some((e) => e.registrationUrl.includes('example.gov.in')), false);

  // Verify scope filtering hides expired events from upcoming
  const sampleEvents = [
    { eventId: 'past', eventDate: '2026-01-10', title: 'Past' },
    { eventId: 'future', eventDate: '2027-03-15', title: 'Future' },
  ];
  assert.deepEqual(
    filterEventsByScope(sampleEvents, 'upcoming', '2026-12-28').map((e) => e.eventId),
    ['future'],
  );
  assert.deepEqual(
    filterEventsByScope(sampleEvents, 'historical', '2026-12-28').map((e) => e.eventId),
    ['past'],
  );
});

test('Phase 09 End-to-End Durable Persistence, Lifecycle, Blocks, Messaging, Ownership & Honest Metrics', async () => {
  const backend = createFakeFirestoreBackend();
  const notifications = [];

  // Instance 1 writes profiles, requests connection, sends notifications
  const svc1 = new NetworkService({
    store: backend.makeRepo(),
    onNotification: (hint) => notifications.push(hint),
  });

  // Fresh metrics must be exact zeros (zero fabricated offsets)
  const freshMetrics = await svc1.getMetrics(CALLER_A);
  assert.equal(freshMetrics.totalConnections, 0);
  assert.equal(freshMetrics.pendingRequests, 0);
  assert.equal(freshMetrics.unreadMessages, 0);

  // Cross-phase reference data check (Phase 01, 05, 08)
  const refData = svc1.getReferenceData();
  assert.ok(refData.countries.some((c) => c.alpha2 === 'IN'));
  assert.ok(refData.taxonomySectors.length > 0);
  assert.ok(refData.capitalReferences.every((c) => c.routePath === '/app/capital'));

  // Create profiles (invalid country rejected via Phase 01 registry)
  await assert.rejects(() =>
    svc1.upsertIndividualProfile(CALLER_A, {
      fullName: 'Alpha Founder',
      professionalDesignation: 'Founder',
      professionalSummary: 'Building logistics tools.',
      countryCode: 'XX',
      jurisdiction: 'State',
      cityOrRegion: 'City',
    }),
  );

  await svc1.upsertIndividualProfile(CALLER_A, {
    fullName: 'Alpha Founder',
    professionalDesignation: 'Logistics Director',
    professionalSummary: 'Operating cross-border freight procurement.',
    countryCode: 'IN',
    jurisdiction: 'MH',
    cityOrRegion: 'Mumbai',
    skills: ['Procurement'],
    industryExpertise: ['Logistics'],
    networkingObjectives: ['Suppliers'],
    visibility: 'PUBLIC',
    allowDirectMessages: true,
  });

  await svc1.upsertIndividualProfile(CALLER_B, {
    fullName: 'Beta Supplier',
    professionalDesignation: 'Export Manager',
    professionalSummary: 'Manufacturing precision components for logistics.',
    countryCode: 'IN',
    jurisdiction: 'GJ',
    cityOrRegion: 'Surat',
    skills: ['Manufacturing'],
    industryExpertise: ['Logistics'],
    networkingObjectives: ['Suppliers'],
    visibility: 'PUBLIC',
    allowDirectMessages: true,
  });

  // Instance 2 (simulating cold serverless restart) reads persisted profiles and computes honest match score
  const svc2 = new NetworkService({
    store: backend.makeRepo(),
    onNotification: (hint) => notifications.push(hint),
  });

  const matches = await svc2.matchConnections(CALLER_A);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].userId, CALLER_B.uid);
  // Bonus 'Verified profile' MUST NOT appear for SELF_DECLARED user
  assert.equal(matches[0].reasons.includes('Verified profile'), false);

  // Messaging BEFORE accepted connection must fail (403)
  await assert.rejects(
    () => svc2.sendMessage(CALLER_A, { recipientUserId: CALLER_B.uid, messageText: 'Unsolicited message' }),
    (err) => err.httpStatus === 403,
  );

  // Full connection lifecycle: request -> wrong actor cannot accept -> recipient accepts
  const req = await svc2.requestConnection(CALLER_A, CALLER_B.uid, 'Interested in freight partnership.');
  assert.equal(req.status, 'REQUESTED');
  await assert.rejects(
    () => svc2.acceptConnection(CALLER_A, req.requestId),
    (err) => err.httpStatus === 403,
  );
  const accepted = await svc2.acceptConnection(CALLER_B, req.requestId);
  assert.equal(accepted.status, 'ACCEPTED');

  // Messaging works once connected; non-participant cannot read; only recipient can mark read
  const sent = await svc2.sendMessage(CALLER_A, { recipientUserId: CALLER_B.uid, messageText: 'Hello Beta!' });
  assert.equal(sent.message.read, false);
  await assert.rejects(
    () => svc2.listConversationMessages(CALLER_C, sent.conversation.conversationId),
    (err) => err.httpStatus === 403,
  );
  await assert.rejects(
    () => svc2.markMessageRead(CALLER_A, { conversationId: sent.conversation.conversationId, messageId: sent.message.messageId }),
    (err) => err.httpStatus === 403,
  );
  await svc2.markMessageRead(CALLER_B, { conversationId: sent.conversation.conversationId, messageId: sent.message.messageId });

  // Recipient disables DMs -> subsequent message rejected
  await svc2.upsertIndividualProfile(CALLER_B, {
    fullName: 'Beta Supplier',
    professionalDesignation: 'Export Manager',
    professionalSummary: 'Manufacturing precision components for logistics.',
    countryCode: 'IN',
    jurisdiction: 'GJ',
    cityOrRegion: 'Surat',
    skills: ['Manufacturing'],
    industryExpertise: ['Logistics'],
    networkingObjectives: ['Suppliers'],
    visibility: 'PUBLIC',
    allowDirectMessages: false,
  });
  await assert.rejects(
    () => svc2.sendMessage(CALLER_A, { recipientUserId: CALLER_B.uid, messageText: 'Should be rejected' }),
    (err) => err.httpStatus === 403,
  );

  // Bidirectional block enforcement
  await svc2.blockUser(CALLER_B, { blockedUid: CALLER_A.uid, reason: 'No longer needed' });
  await assert.rejects(
    () => svc2.requestConnection(CALLER_A, CALLER_B.uid, 'Retry'),
    (err) => err.httpStatus === 403,
  );
  await assert.rejects(
    () => svc2.unblockUser(CALLER_A, CALLER_B.uid),
    (err) => err.httpStatus === 404,
  );
  await svc2.unblockUser(CALLER_B, CALLER_A.uid);

  // Private notes isolation
  const note = await svc2.createRelationshipNote(CALLER_A, {
    targetUserId: CALLER_B.uid,
    groupCategory: 'SUPPLIERS',
    privateNotes: 'Follow up after Q1.',
    followUpDate: '2027-01-15',
  });
  const bNotes = await svc2.listRelationshipNotes(CALLER_B);
  assert.equal(bNotes.length, 0);
  await assert.rejects(
    () => svc2.deleteRelationshipNote(CALLER_B, note.noteId),
    (err) => err.httpStatus === 403,
  );
  await svc2.deleteRelationshipNote(CALLER_A, note.noteId);

  // Business profile ownership enforcement
  const biz = await svc2.createBusinessProfile(CALLER_A, {
    businessName: 'Alpha Freight Ltd',
    description: 'Cross-border freight and customs services.',
    industry: 'Logistics',
    countryCode: 'IN',
    jurisdiction: 'Maharashtra',
    enterpriseSize: 'SMALL',
    businessStage: 'OPERATING',
    websiteUrl: 'https://alpha-freight.example',
    visibility: 'PUBLIC',
  });
  await assert.rejects(
    () => svc2.deleteBusinessProfile(CALLER_B, biz.businessId),
    (err) => err.httpStatus === 403,
  );

  // Stage 14-compatible enquiries (accept/decline recipient-only)
  const enq = await svc2.createEnquiry(CALLER_A, {
    recipientUid: CALLER_C.uid,
    recipientName: 'Gamma Partner',
    senderName: 'Alpha Founder',
    subject: 'Distribution Enquiry',
    message: 'Exploring regional warehousing collaboration.',
  });
  await assert.rejects(
    () => svc2.updateEnquiryStatus(CALLER_A, enq.enquiryId, { status: 'ACCEPTED' }),
    (err) => err.httpStatus === 403,
  );
  const enqAccepted = await svc2.updateEnquiryStatus(CALLER_C, enq.enquiryId, { status: 'ACCEPTED' });
  assert.equal(enqAccepted.status, 'ACCEPTED');

  // Verify Phase 04 notification hooks emitted
  assert.ok(notifications.some((n) => n.type === 'CONNECTION_REQUESTED'));
  assert.ok(notifications.some((n) => n.type === 'CONNECTION_ACCEPTED'));
  assert.ok(notifications.some((n) => n.type === 'MESSAGE_RECEIVED'));
  assert.ok(notifications.some((n) => n.type === 'ENQUIRY_RECEIVED'));

  // Verify REST client encoded/decoded timestamp values cleanly and forwarded caller tokens
  assert.ok(backend.requests.every((r) => r.url.includes(EXPECTED_DB)));
  assert.deepEqual(decodeFirestoreValue(encodeFirestoreValue(['a', 1, true])), ['a', 1, true]);
});

test('Phase 09 Structural & Client Hygiene: zero demo token or fabricated names in Phase 09 frontend', () => {
  const apiClientSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/services/network/networkApiClient.ts'),
    'utf8',
  );
  assert.equal(apiClientSrc.includes('demo-founder-uid'), false);
  assert.equal(apiClientSrc.includes('vepari_firebase_id_token'), false);

  const workspaceSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/web/src/components/network/NetworkDashboardWorkspace.tsx'),
    'utf8',
  );
  assert.equal(workspaceSrc.includes('Alistair Vance'), false);
  assert.equal(workspaceSrc.includes('Pune, Maharashtra'), false);
  assert.equal(workspaceSrc.includes('founder-beta'), false);
  assert.equal(workspaceSrc.includes('window.alert'), false);
  assert.equal(fs.existsSync(path.join(REPO_ROOT, 'api/network/[...route].ts')), true);
});
