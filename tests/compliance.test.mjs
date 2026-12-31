import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  CURATED_COMPLIANCE_PORTALS,
  CURATED_COMPLIANCE_REQUIREMENTS,
  CURATED_REGULATORY_CHANGES,
  ComplianceService,
  DEFAULT_B2_S3_BUCKET,
  DEFAULT_B2_S3_ENDPOINT,
  DEFAULT_B2_S3_REGION,
  DownloadTicketService,
  FirebaseStorageRestAdapter,
  FirestoreRestComplianceRepository,
  S3CompatibleComplianceStorageAdapter,
  buildComplianceCalendarIcs,
  buildSafeContentDisposition,
  buildServerControlledObjectPath,
  createComplianceApiHandler,
  createComplianceStorageAdapterFromEnv,
  deriveDeadlineStatus,
  deriveRenewalStatus,
  evaluateComplianceApplicability,
  resolveComplianceRoutePath,
  validateBinaryUpload,
  validateDocumentMetadata,
  verifyComplianceCaller,
} from '../server/compliance/dist/index.js';
import { decodeDocument, encodeDocumentFields } from '../server/network/dist/store/firestoreRestClient.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXPECTED_DB_SEGMENT =
  'projects/gen-lang-client-0356651259/databases/ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0/documents';

/**
 * Simulated Firestore REST backend implementing GET, :runQuery, and :commit
 * so two independent FirestoreRestComplianceRepository instances prove durable persistence.
 */
function createFakeFirestoreFetch({ failCommitPredicate = null } = {}) {
  const docs = new Map();
  const seenUrls = [];

  const seedDoc = (relPath, data) => {
    const now = new Date().toISOString();
    const fullName = `${EXPECTED_DB_SEGMENT}/${relPath}`;
    docs.set(fullName, {
      name: fullName,
      fields: encodeDocumentFields(data),
      createTime: now,
      updateTime: now,
    });
  };

  const fetcher = async (url, init = {}) => {
    const urlStr = String(url);
    seenUrls.push(urlStr);
    const method = (init.method ?? 'GET').toUpperCase();

    if (urlStr.endsWith(':commit') && method === 'POST') {
      const body = JSON.parse(String(init.body ?? '{}'));
      if (failCommitPredicate && failCommitPredicate(body)) {
        return new Response(JSON.stringify({ error: { code: 500, status: 'INTERNAL', message: 'Injected Firestore commit failure' } }), { status: 500 });
      }
      const now = new Date().toISOString();
      for (const write of body.writes ?? []) {
        if (write.delete) {
          docs.delete(write.delete);
          continue;
        }
        const update = write.update;
        if (!update) continue;
        const name = update.name;
        const existing = docs.get(name) ?? { name, fields: {}, createTime: now, updateTime: now };
        const nextFields = write.updateMask?.fieldPaths
          ? { ...(existing.fields ?? {}), ...(update.fields ?? {}) }
          : { ...(update.fields ?? {}) };
        if (write.updateTransforms) {
          for (const t of write.updateTransforms) {
            if (t.setToServerValue === 'REQUEST_TIME') {
              nextFields[t.fieldPath] = { timestampValue: now };
            }
          }
        }
        docs.set(name, {
          name,
          fields: nextFields,
          createTime: existing.createTime ?? now,
          updateTime: now,
        });
      }
      return new Response(JSON.stringify({ commitTime: now, writeResults: [] }), { status: 200 });
    }

    if (urlStr.endsWith(':runQuery') && method === 'POST') {
      const body = JSON.parse(String(init.body ?? '{}'));
      const basePrefix = urlStr.replace(':runQuery', '');
      const colId = body.structuredQuery?.from?.[0]?.collectionId;
      const where = body.structuredQuery?.where;
      const filters = where?.fieldFilter
        ? [where.fieldFilter]
        : Array.isArray(where?.compositeFilter?.filters)
          ? where.compositeFilter.filters.map((f) => f.fieldFilter).filter(Boolean)
          : [];
      const prefix = `${basePrefix}/${colId}/`;
      const results = [];
      for (const [docName, doc] of docs.entries()) {
        if (!docName.includes(prefix.replace(/^https?:\/\/[^/]+\/v1\//, ''))) continue;
        const tail = docName.slice(docName.indexOf(`/${colId}/`) + colId.length + 2);
        if (tail.includes('/')) continue;
        if (filters.length > 0) {
          const decoded = decodeDocument(doc);
          let matched = true;
          for (const filter of filters) {
            const fieldName = filter.field?.fieldPath;
            const expected =
              filter.value?.stringValue ??
              filter.value?.booleanValue ??
              (filter.value?.integerValue !== undefined ? Number(filter.value.integerValue) : undefined);
            if (filter.op === 'EQUAL' && decoded[fieldName] !== expected) {
              matched = false;
              break;
            }
          }
          if (!matched) continue;
        }
        results.push({ document: doc });
      }
      return new Response(JSON.stringify(results), { status: 200 });
    }

    if (method === 'GET') {
      const rel = urlStr.replace(/^https?:\/\/[^/]+\/v1\//, '').split('?')[0];
      const doc = docs.get(rel);
      if (!doc) {
        return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      }
      return new Response(JSON.stringify(doc), { status: 200 });
    }

    return new Response(JSON.stringify({ error: { status: 'UNSUPPORTED' } }), { status: 400 });
  };

  return { fetcher, docs, seenUrls, seedDoc };
}

function makeReq({ method = 'GET', url = '/api/compliance/summary', headers = {}, body } = {}) {
  const payload = body !== undefined ? Buffer.from(JSON.stringify(body)) : Buffer.alloc(0);
  const stream = Readable.from(payload.length > 0 ? [payload] : []);
  stream.method = method;
  stream.url = url;
  stream.headers = { host: 'localhost:3000', ...headers };
  return stream;
}

function makeRes() {
  const out = { status: 0, headers: {}, body: '' };
  return {
    out,
    get statusCode() {
      return out.status;
    },
    get headers() {
      return out.headers;
    },
    get body() {
      return out.body;
    },
    writeHead(status, headers) {
      out.status = status;
      out.headers = { ...headers };
    },
    end(chunk) {
      out.body = chunk ? String(chunk) : '';
    },
  };
}

test('Phase 11 security: rejects missing, demo, and mock bearer tokens without calling Firestore', async () => {
  for (const header of [undefined, '', 'Bearer demo-user-1', 'Bearer mock-abc', 'Basic xyz']) {
    await assert.rejects(
      () => verifyComplianceCaller(header),
      (err) => err?.httpStatus === 401 && err?.payload?.code === 'UNAUTHENTICATED',
    );
  }
});

test('Phase 11 HTTP: enforces verified email, strict CORS allowlist, and blocks foreign origins', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({
    projectId: 'gen-lang-client-0356651259',
    databaseId: 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0',
    fetcher: fakeDb.fetcher,
  });
  const service = new ComplianceService({ store: repo });

  const unverifiedHandler = createComplianceApiHandler({
    service,
    verifyCaller: async () => ({
      caller: { uid: 'u_unv', email: 'u@example.com', emailVerified: false, projectId: 'p' },
      idToken: 'tok_unv',
    }),
  });
  const r1 = makeRes();
  await unverifiedHandler(makeReq({ url: '/api/compliance/summary' }), r1);
  assert.equal(r1.out.status, 403);
  assert.match(r1.out.body, /EMAIL_NOT_VERIFIED/);

  const verifiedHandler = createComplianceApiHandler({
    service,
    verifyCaller: async () => ({
      caller: { uid: 'u_ok', email: 'ok@example.com', emailVerified: true, projectId: 'p' },
      idToken: 'tok_ok',
    }),
  });
  const r2 = makeRes();
  await verifiedHandler(
    makeReq({ url: '/api/compliance/summary', headers: { origin: 'https://evil.example.com' } }),
    r2,
  );
  assert.equal(r2.out.status, 403);
  assert.match(r2.out.body, /ORIGIN_FORBIDDEN/);
  assert.equal(r2.out.headers['Access-Control-Allow-Origin'], undefined);

  const r3 = makeRes();
  await verifiedHandler(
    makeReq({ url: '/api/compliance/cross-pillar', headers: { origin: 'http://localhost:3000' } }),
    r3,
  );
  assert.equal(r3.out.status, 200);
  assert.equal(r3.out.headers['Access-Control-Allow-Origin'], 'http://localhost:3000');
});

test('Phase 11 catalog: all curated India & global requirements, portals, and changes use official HTTPS URLs and verification dates', () => {
  assert.ok(CURATED_COMPLIANCE_REQUIREMENTS.length >= 12);
  assert.ok(CURATED_COMPLIANCE_PORTALS.length >= 15);
  assert.ok(CURATED_REGULATORY_CHANGES.length >= 3);

  for (const r of CURATED_COMPLIANCE_REQUIREMENTS) {
    assert.match(r.officialSourceUrl, /^https:\/\//);
    assert.match(r.lastVerifiedDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(r.disclaimer, /does NOT provide legal advice/i);
  }
  for (const p of CURATED_COMPLIANCE_PORTALS) {
    assert.match(p.officialUrl, /^https:\/\//);
    assert.match(p.lastVerifiedDate, /^\d{4}-\d{2}-\d{2}$/);
  }
  for (const c of CURATED_REGULATORY_CHANGES) {
    assert.match(c.officialSourceUrl, /^https:\/\//);
    assert.match(c.publishedDate, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('Phase 11 applicability engine: deterministically matches food/export/employee profile flags', () => {
  const profile = {
    profileId: 'prof_1',
    ownerUid: 'owner_a',
    businessName: 'Spice Export Co',
    countryCode: 'IN',
    jurisdiction: 'Gujarat',
    entityType: 'PRIVATE_LIMITED',
    lifecycleStage: 'EARLY_OPERATION',
    employeeBand: 'SMALL_10_49',
    annualTurnoverBand: 'BETWEEN_40L_1CR',
    currencyCode: 'INR',
    flags: ['FOOD_BUSINESS', 'EXPORTER', 'MSME_ELIGIBILITY'],
    provenanceType: 'USER_DECLARATION',
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
  };
  const result = evaluateComplianceApplicability(profile, CURATED_COMPLIANCE_REQUIREMENTS);
  assert.ok(result.matchedRequirementIds.includes('in_mca_incorporation'));
  assert.ok(result.matchedRequirementIds.includes('in_fssai_licence'));
  assert.ok(result.matchedRequirementIds.includes('in_dgft_iec'));
  assert.ok(result.matchedRequirementIds.includes('in_gst_registration'));
  assert.ok(result.conditionalRequirementIds.includes('in_epfo_pf'));
  assert.match(result.disclaimer, /does NOT provide legal advice/i);
});

test('Phase 11 end-to-end durable Firestore persistence across two service instances + tenant isolation + admin RBAC + notifications + ICS export', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const notifications = [];
  const repoA = new FirestoreRestComplianceRepository({
    projectId: 'gen-lang-client-0356651259',
    databaseId: 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0',
    fetcher: fakeDb.fetcher,
  });
  const repoB = new FirestoreRestComplianceRepository({
    projectId: 'gen-lang-client-0356651259',
    databaseId: 'ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0',
    fetcher: fakeDb.fetcher,
  });
  const serviceA = new ComplianceService({
    store: repoA,
    adminUids: new Set(['admin_1']),
    onNotification: (evt) => notifications.push(evt),
  });
  const serviceB = new ComplianceService({
    store: repoB,
    adminUids: new Set(['admin_1']),
  });

  const ownerA = { uid: 'user_a', email: 'a@example.com', emailVerified: true, projectId: 'p' };
  const ownerB = { uid: 'user_b', email: 'b@example.com', emailVerified: true, projectId: 'p' };
  const admin = { uid: 'admin_1', email: 'adm@example.com', emailVerified: true, projectId: 'p' };

  // Create profile on instance A, read & assess on instance B (durable round-trip)
  const profile = await serviceA.saveProfile(ownerA, 'tok_a', {
    businessName: 'Deccan Precision LLP',
    countryCode: 'IN',
    jurisdiction: 'Maharashtra',
    entityType: 'LLP',
    lifecycleStage: 'EARLY_OPERATION',
    employeeBand: 'MICRO_1_9',
    annualTurnoverBand: 'UNDER_20L',
    currencyCode: 'INR',
    flags: ['BRAND_OR_IP'],
  });
  const profilesOnB = await serviceB.listProfiles(ownerA, 'tok_a');
  assert.equal(profilesOnB.length, 1);
  assert.equal(profilesOnB[0].profileId, profile.profileId);

  // Verify Firestore URL targets named database exclusively
  assert.ok(fakeDb.seenUrls.some((u) => u.includes(EXPECTED_DB_SEGMENT)));
  assert.ok(!fakeDb.seenUrls.some((u) => u.includes('/databases/(default)/')));

  // Tenant isolation: user_b cannot assess user_a's profile
  await assert.rejects(
    () => serviceB.runApplicabilityAssessment(ownerB, 'tok_b', profile.profileId),
    (err) => err?.httpStatus === 403,
  );

  // Checklist lifecycle & live progress %
  const createdChk = await serviceA.createChecklistFromProfile(ownerA, 'tok_a', {
    profileId: profile.profileId,
    title: 'LLP Starter Checklist',
    countryCode: 'IN',
    includeConditional: false,
  });
  assert.ok(createdChk.items.length >= 2);
  const firstItem = createdChk.items[0];
  const updated = await serviceB.updateChecklistItem(
    ownerA,
    'tok_a',
    createdChk.checklist.checklistId,
    firstItem.itemId,
    { status: 'COMPLETED' },
  );
  assert.equal(updated.checklist.completedItems, 1);

  // Private document vault metadata + tenant isolation
  const doc = await serviceA.createDocument(ownerA, 'tok_a', {
    title: 'LLP Agreement Copy',
    category: 'INCORPORATION',
    fileName: 'llp-agreement.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 204800,
    visibility: 'PRIVATE',
  });
  await assert.rejects(
    () => serviceB.deleteDocument(ownerB, 'tok_b', doc.docId),
    (err) => err?.httpStatus === 403,
  );

  // Filing cannot self-verify authority status
  const filing = await serviceA.createFiling(ownerA, 'tok_a', {
    title: 'Annual LLP Filing',
    authorityName: 'MCA',
    portalUrl: 'https://www.mca.gov.in/',
    referenceNumber: 'SRN-USER-123',
    status: 'SUBMITTED_BY_USER',
  });
  assert.equal(filing.authorityVerificationStatus, 'USER_RECORDED_REF');
  await assert.rejects(
    () =>
      serviceA.updateFiling(ownerA, 'tok_a', filing.filingId, {
        authorityVerificationStatus: 'ADMIN_REVIEWED',
      }),
    (err) => err?.httpStatus === 400,
  );
  const adminReviewed = await serviceB.updateFiling(admin, 'tok_adm', filing.filingId, {
    authorityVerificationStatus: 'ADMIN_REVIEWED',
  });
  assert.equal(adminReviewed.authorityVerificationStatus, 'ADMIN_REVIEWED');

  // Admin-only canonical registry write
  await assert.rejects(
    () =>
      serviceA.upsertPortalAdmin(ownerA, 'tok_a', {
        name: 'Fake Portal',
        authorityName: 'Nobody',
        countryCode: 'IN',
        jurisdictionScope: 'India',
        category: 'OTHER',
        officialUrl: 'https://www.mca.gov.in/',
        description: 'Unauthorized attempt to modify canonical portal registry.',
        lastVerifiedDate: '2026-12-28',
        status: 'ACTIVE',
      }),
    (err) => err?.httpStatus === 403,
  );

  // Overdue deadline & due-soon renewal trigger Phase 04 notification hook + ICS export
  const deadline = await serviceA.createDeadline(ownerA, 'tok_a', {
    title: 'GST Review Check',
    dueDate: '2025-01-15',
    category: 'TAX',
  });
  assert.equal(deadline.status, 'OVERDUE');
  const dueSoonDate = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const renewal = await serviceA.createRenewal(ownerA, 'tok_a', {
    title: 'FSSAI Licence Check',
    expiryDate: dueSoonDate,
    reminderDaysBefore: 30,
  });
  assert.equal(renewal.status, 'DUE_SOON');
  assert.ok(notifications.length >= 2);

  const ics = await serviceB.exportCalendarIcs(ownerA, 'tok_a');
  assert.match(ics, /^BEGIN:VCALENDAR/);
  assert.match(ics, /GST Review Check/);
  assert.match(ics, /FSSAI Licence Check/);
  assert.match(ics, /END:VCALENDAR/);

  // Honest AI preparation helper
  const ai = await serviceA.getAiPreparationAssistance('tok_a', {
    prompt: 'What documents should I prepare for GST and FSSAI registration?',
    countryCode: 'IN',
  });
  assert.equal(ai.mode, 'DETERMINISTIC_PREPARATION_HELPER');
  assert.equal(ai.liveGenerativeAiStatus, 'UNAVAILABLE_NOT_CONFIGURED');
  assert.ok(ai.officialReferences.length > 0);
  assert.ok(ai.professionalHelpLinks.some((l) => l.href === '/app/network'));
  assert.ok(ai.professionalHelpLinks.some((l) => l.href === '/app/mentorship'));

  // Cross-pillar context reads Phases 01, 05, 07, 08, 09, 10
  const xp = serviceA.getCrossPillarContext();
  assert.ok(xp.supportedCountriesCount >= 200);
  assert.ok(xp.supportedLanguagesCount >= 20);
  assert.ok(xp.networkOrganisationsCount > 0);
  assert.ok(xp.mentorshipCategoriesCount > 0);
});

test('Phase 11 validation: blocks path traversal, disallowed MIME types, and unsafe URLs', () => {
  assert.throws(
    () =>
      validateDocumentMetadata({
        fileName: '../../etc/passwd',
        mimeType: 'application/pdf',
        fileSizeBytes: 1024,
      }),
    (err) => err?.httpStatus === 400,
  );
  assert.throws(
    () =>
      validateDocumentMetadata({
        fileName: 'shell.sh',
        mimeType: 'application/x-sh',
        fileSizeBytes: 1024,
      }),
    (err) => err?.httpStatus === 400,
  );
  assert.throws(
    () =>
      validateDocumentMetadata({
        fileName: 'ok.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 1024,
        storageRefUrl: 'http://127.0.0.1/secret.pdf',
      }),
    (err) => err?.httpStatus === 400,
  );
  assert.equal(
    deriveRenewalStatus({ expiryDate: '2026-12-20', reminderDaysBefore: 15, status: 'UPCOMING' }, '2026-12-28'),
    'OVERDUE',
  );
  assert.equal(
    deriveDeadlineStatus({ dueDate: '2027-01-05', status: 'SCHEDULED' }, '2026-12-28'),
    'DUE_SOON',
  );
  const ics = buildComplianceCalendarIcs([], []);
  assert.match(ics, /BEGIN:VCALENDAR/);
  // Sanity check encoder helper re-export compatibility
  const encoded = encodeDocumentFields({ ok: true });
  assert.equal(encoded.ok.booleanValue, true);
});

test('Phase 11 frontend hygiene & phase preservation: no demo tokens, no alerts, legacy /app/paperwork preserved', () => {
  const clientSrc = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/services/compliance/complianceApiClient.ts'),
    'utf8',
  );
  const uiSrc = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/components/compliance/ComplianceDashboardWorkspace.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(path.join(ROOT, 'apps/web/src/App.tsx'), 'utf8');
  const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

  assert.doesNotMatch(clientSrc, /demo-|localStorage\.getItem/);
  assert.doesNotMatch(uiSrc, /window\.alert|window\.confirm|dangerouslySetInnerHTML/);
  assert.match(appSrc, /path="\/app\/paperwork"/);
  assert.match(appSrc, /path="\/app\/compliance"/);
  assert.doesNotMatch(rulesSrc, /allow\s+(read|list|write)\s*:\s*if\s+true\s*;/);
});

/**
 * Simulated Firebase Storage REST v0 backend for testing put/get/head/delete
 * without claiming live cloud bucket availability.
 */
function createFakeStorageFetch({ forceStatus = null, failDelete = false } = {}) {
  const objects = new Map();
  const requests = [];

  const fetcher = async (url, init = {}) => {
    const urlObj = new URL(String(url));
    const method = (init.method ?? 'GET').toUpperCase();
    requests.push({ url: String(url), method, headers: init.headers ?? {} });

    if (forceStatus !== null) {
      return new Response(JSON.stringify({ error: { code: forceStatus, message: 'Not Found.' } }), {
        status: forceStatus,
      });
    }

    if (method === 'POST' && urlObj.searchParams.get('uploadType') === 'media') {
      const name = urlObj.searchParams.get('name') ?? '';
      const bytes = Buffer.from(init.body ?? new Uint8Array());
      const contentType = init.headers?.['Content-Type'] ?? 'application/octet-stream';
      objects.set(name, { bytes, contentType });
      return new Response(
        JSON.stringify({
          name,
          size: String(bytes.length),
          contentType,
          generation: String(Date.now()),
        }),
        { status: 200 },
      );
    }

    const match = urlObj.pathname.match(/\/o\/(.+)$/);
    if (!match) {
      return new Response(JSON.stringify({ error: { code: 403, message: 'Permission denied' } }), { status: 403 });
    }
    const name = decodeURIComponent(match[1]);

    if (method === 'GET' && urlObj.searchParams.get('alt') === 'media') {
      const entry = objects.get(name);
      if (!entry) return new Response('Not Found', { status: 404 });
      return new Response(new Uint8Array(entry.bytes), {
        status: 200,
        headers: { 'content-type': entry.contentType },
      });
    }

    if (method === 'GET') {
      const entry = objects.get(name);
      if (!entry) return new Response('Not Found', { status: 404 });
      return new Response(
        JSON.stringify({ name, size: String(entry.bytes.length), contentType: entry.contentType }),
        { status: 200 },
      );
    }

    if (method === 'DELETE') {
      if (failDelete) {
        return new Response(JSON.stringify({ error: { code: 500, message: 'Injected delete failure' } }), { status: 500 });
      }
      objects.delete(name);
      return new Response('', { status: 204 });
    }

    return new Response('Unsupported', { status: 400 });
  };

  return { fetcher, objects, requests };
}

function makeSamplePdf(label = 'V1') {
  return Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% ${label}\n%%EOF\n`, 'utf8');
}

function makeSamplePng() {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
  ]);
}

function makeVaultHandler({ store, storageAdapter, ticketService }) {
  const service = new ComplianceService({ store, storageAdapter, ticketService });
  const verifyCaller = async (authHeader) => {
    if (!authHeader || !authHeader.startsWith('Bearer valid-')) {
      const err = new Error('Unauthenticated');
      err.httpStatus = 401;
      throw Object.assign(err, { payload: { code: 'UNAUTHENTICATED', message: 'Valid token required.' } });
    }
    const token = authHeader.slice('Bearer '.length);
    if (token === 'valid-alice') {
      return {
        caller: { uid: 'uid_alice', email: 'alice@example.com', emailVerified: true, projectId: 'gen-lang-client-0356651259', authTime: 1, issuedAt: 1, expiresAt: 9999999999 },
        idToken: token,
      };
    }
    if (token === 'valid-bob') {
      return {
        caller: { uid: 'uid_bob', email: 'bob@example.com', emailVerified: true, projectId: 'gen-lang-client-0356651259', authTime: 1, issuedAt: 1, expiresAt: 9999999999 },
        idToken: token,
      };
    }
    return {
      caller: { uid: 'uid_carol', email: 'carol@example.com', emailVerified: true, projectId: 'gen-lang-client-0356651259', authTime: 1, issuedAt: 1, expiresAt: 9999999999 },
      idToken: token,
    };
  };
  return createComplianceApiHandler({
    service,
    verifyCaller: async (auth) => {
      try {
        return await verifyCaller(auth);
      } catch {
        const { ComplianceError } = await import('../server/compliance/dist/index.js');
        throw new ComplianceError({ code: 'UNAUTHENTICATED', message: 'Valid Firebase ID token required.' }, 401);
      }
    },
  });
}

test('Phase 11 Vault: file signature, MIME mismatch, double extension, path traversal, and oversized checks', () => {
  const validPdf = validateBinaryUpload({
    fileName: 'certificate.pdf',
    mimeType: 'application/pdf',
    contentBase64: makeSamplePdf('ok').toString('base64'),
  });
  assert.equal(validPdf.safeFileName, 'certificate.pdf');
  assert.equal(validPdf.sha256.length, 64);

  const validPng = validateBinaryUpload({
    fileName: 'stamp.png',
    mimeType: 'image/png',
    contentBase64: makeSamplePng().toString('base64'),
  });
  assert.equal(validPng.mimeType, 'image/png');

  // Spoofed magic bytes (text pretending to be PDF)
  assert.throws(
    () =>
      validateBinaryUpload({
        fileName: 'fake.pdf',
        mimeType: 'application/pdf',
        contentBase64: Buffer.from('not a pdf at all').toString('base64'),
      }),
    (err) => err?.httpStatus === 400 && /signature/i.test(err.message),
  );

  // Double/executable extension
  assert.throws(
    () =>
      validateBinaryUpload({
        fileName: 'invoice.pdf.exe',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf().toString('base64'),
      }),
    (err) => err?.httpStatus === 400,
  );

  // Invalid MIME type
  assert.throws(
    () =>
      validateBinaryUpload({
        fileName: 'evil.svg',
        mimeType: 'image/svg+xml',
        contentBase64: Buffer.from('<svg></svg>').toString('base64'),
      }),
    (err) => err?.httpStatus === 400,
  );

  // Path traversal filename
  assert.throws(
    () =>
      validateBinaryUpload({
        fileName: '../etc/passwd.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf().toString('base64'),
      }),
    (err) => err?.httpStatus === 400,
  );

  // Oversized file (> 10 MiB)
  const tooBig = Buffer.alloc(10 * 1024 * 1024 + 16, 0x41);
  tooBig.write('%PDF-', 0);
  assert.throws(
    () =>
      validateBinaryUpload({
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        contentBase64: tooBig.toString('base64'),
      }),
    (err) => err?.httpStatus === 413,
  );

  // Server-controlled object path & safe Content-Disposition
  const serverPath = buildServerControlledObjectPath({
    ownerUid: 'uid_alice',
    docId: 'doc_123',
    versionNumber: 2,
    safeFileName: 'certificate.pdf',
  });
  assert.equal(serverPath, 'complianceVault/uid_alice/doc_123/v2/certificate.pdf');
  assert.equal(
    buildSafeContentDisposition('attachment', 'my"file\r\n.pdf'),
    'attachment; filename="my_file__.pdf"; filename*=UTF-8\'\'my%22file__.pdf',
  );
});

test('Phase 11 Vault: full lifecycle — auth, upload, cross-tenant isolation, sharing, tickets, versions, archive, retention, durable reload', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const fakeStorage = createFakeStorageFetch();
  const ticketService = new DownloadTicketService('test-compliance-ticket-secret-32-bytes-ok!!');

  const store1 = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const storageAdapter = new FirebaseStorageRestAdapter({
    bucket: 'test-bucket.firebasestorage.app',
    fetcher: fakeStorage.fetcher,
    enableLiveProbe: true,
  });
  const handler = makeVaultHandler({ store: store1, storageAdapter, ticketService });

  // 1. Unauthenticated upload rejected (401)
  const unauthRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      body: { title: 'Test', category: 'TAX', fileName: 'a.pdf', mimeType: 'application/pdf', contentBase64: makeSamplePdf().toString('base64') },
    }),
    unauthRes,
  );
  assert.equal(unauthRes.statusCode, 401);

  // 2. Reject client-supplied storageObjectPath (400)
  const badPathRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Injected Path',
        category: 'TAX',
        fileName: 'a.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf().toString('base64'),
        storageObjectPath: 'complianceVault/uid_bob/hijack/v1/a.pdf',
      },
    }),
    badPathRes,
  );
  assert.equal(badPathRes.statusCode, 400);

  // 3. Authenticated upload succeeds with server-controlled path and retention hold
  const futureDate = '2030-01-01';
  const uploadRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'GST Registration Certificate',
        category: 'TAX',
        fileName: 'gst-cert.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('VERSION_ONE').toString('base64'),
        visibility: 'PRIVATE',
        retentionUntil: futureDate,
        changeNote: 'Initial official copy',
      },
    }),
    uploadRes,
  );
  assert.equal(uploadRes.statusCode, 201);
  const uploaded = JSON.parse(uploadRes.body).data;
  const docId = uploaded.document.docId;
  assert.equal(uploaded.document.storageProvider, 'FIREBASE_STORAGE_REST');
  assert.equal(uploaded.document.currentVersion, 1);
  assert.equal(uploaded.document.retentionHold, true);
  assert.match(uploaded.document.storageObjectPath, new RegExp(`^complianceVault/uid_alice/${docId}/v1/gst-cert\\.pdf$`));
  assert.equal(fakeStorage.objects.size, 1);

  // 4. Cross-tenant user (Bob) denied read, download, version replace, share, archive, delete, access-logs
  for (const reqCfg of [
    { method: 'GET', url: `/api/compliance/documents/${docId}` },
    { method: 'GET', url: `/api/compliance/documents/${docId}/download` },
    { method: 'GET', url: `/api/compliance/documents/${docId}/preview` },
    { method: 'GET', url: `/api/compliance/documents/${docId}/versions` },
    { method: 'GET', url: `/api/compliance/documents/${docId}/access-logs` },
    {
      method: 'POST',
      url: `/api/compliance/documents/${docId}/share`,
      body: { recipientUid: 'uid_carol' },
    },
    {
      method: 'POST',
      url: `/api/compliance/documents/${docId}/archive`,
      body: { reason: 'Unauthorized archive attempt' },
    },
    {
      method: 'POST',
      url: `/api/compliance/documents/${docId}/versions`,
      body: { fileName: 'evil.pdf', mimeType: 'application/pdf', contentBase64: makeSamplePdf('EVIL').toString('base64') },
    },
    { method: 'DELETE', url: `/api/compliance/documents/${docId}` },
  ]) {
    const r = makeRes();
    await handler(
      makeReq({ ...reqCfg, headers: { authorization: 'Bearer valid-bob' } }),
      r,
    );
    assert.equal(r.statusCode, 403, `Expected 403 for Bob on ${reqCfg.method} ${reqCfg.url}`);
  }

  // 5. Private download by owner returns safe headers & exact bytes
  const dlRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/download`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    dlRes,
  );
  assert.equal(dlRes.statusCode, 200);
  assert.equal(dlRes.headers['Content-Disposition'].startsWith('attachment;'), true);
  assert.equal(dlRes.headers['X-Content-Type-Options'], 'nosniff');
  assert.match(dlRes.headers['Cache-Control'], /no-store/);
  assert.match(dlRes.body, /VERSION_ONE/);

  // 6. Owner shares with Bob; Bob can now download & preview; Bob STILL cannot share/revoke
  const shareRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/share`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { recipientUid: 'uid_bob' },
    }),
    shareRes,
  );
  assert.equal(shareRes.statusCode, 200);

  const bobDlRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/download`,
      headers: { authorization: 'Bearer valid-bob' },
    }),
    bobDlRes,
  );
  assert.equal(bobDlRes.statusCode, 200);
  assert.match(bobDlRes.body, /VERSION_ONE/);

  const bobTicketRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { action: 'preview' },
    }),
    bobTicketRes,
  );
  assert.equal(bobTicketRes.statusCode, 201);
  const bobTicket = JSON.parse(bobTicketRes.body).data;

  // Carol cannot reuse Bob's signed ticket (403)
  const carolReplay = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: bobTicket.url,
      headers: { authorization: 'Bearer valid-carol' },
    }),
    carolReplay,
  );
  assert.equal(carolReplay.statusCode, 403);

  // Expired ticket rejected (403)
  const expired = ticketService.issueTicket({
    docId,
    versionNumber: 1,
    recipientUid: 'uid_bob',
    action: 'download',
    ttlSeconds: 10,
    nowMs: Date.now() - 60_000,
  });
  assert.throws(
    () =>
      ticketService.verifyTicket({
        ticket: expired.ticket,
        expectedDocId: docId,
        expectedRecipientUid: 'uid_bob',
        expectedAction: 'download',
      }),
    (err) => err?.httpStatus === 403 && /expired/i.test(err.message),
  );

  // Revoke Bob's share -> Bob denied again
  const revokeRes = makeRes();
  await handler(
    makeReq({
      method: 'DELETE',
      url: `/api/compliance/documents/${docId}/share/uid_bob`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    revokeRes,
  );
  assert.equal(revokeRes.statusCode, 200);
  const bobAfterRevoke = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/download`,
      headers: { authorization: 'Bearer valid-bob' },
    }),
    bobAfterRevoke,
  );
  assert.equal(bobAfterRevoke.statusCode, 403);

  // 7. Version replacement preserves v1 object and metadata immutably
  const replaceRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/versions`,
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        fileName: 'gst-cert-amended.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('VERSION_TWO').toString('base64'),
        changeNote: 'Amended address certificate',
      },
    }),
    replaceRes,
  );
  assert.equal(replaceRes.statusCode, 201);
  assert.equal(JSON.parse(replaceRes.body).data.document.currentVersion, 2);
  assert.equal(fakeStorage.objects.size, 2);

  // Download v1 explicitly still returns VERSION_ONE
  const dlV1 = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/download?version=1`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    dlV1,
  );
  assert.equal(dlV1.statusCode, 200);
  assert.match(dlV1.body, /VERSION_ONE/);

  // 8. Retention hold blocks deletion (409); owner can still archive
  const delBlocked = makeRes();
  await handler(
    makeReq({
      method: 'DELETE',
      url: `/api/compliance/documents/${docId}`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    delBlocked,
  );
  assert.equal(delBlocked.statusCode, 409);

  const archiveRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/archive`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { reason: 'Superseded fiscal year statutory record' },
    }),
    archiveRes,
  );
  assert.equal(archiveRes.statusCode, 200);
  assert.equal(JSON.parse(archiveRes.body).data.status, 'ARCHIVED');

  // 9. Durable metadata, version history, and access logs survive a second repository instance
  const store2 = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const reloadedHandler = makeVaultHandler({ store: store2, storageAdapter, ticketService });
  const versRes = makeRes();
  await reloadedHandler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/versions`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    versRes,
  );
  assert.equal(versRes.statusCode, 200);
  assert.equal(JSON.parse(versRes.body).data.length, 2);

  const logsRes = makeRes();
  await reloadedHandler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${docId}/access-logs`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    logsRes,
  );
  assert.equal(logsRes.statusCode, 200);
  const actions = new Set(JSON.parse(logsRes.body).data.map((l) => l.action));
  assert.ok(actions.has('UPLOAD'));
  assert.ok(actions.has('DOWNLOAD'));
  assert.ok(actions.has('SHARE'));
  assert.ok(actions.has('REVOKE_SHARE'));
  assert.ok(actions.has('REPLACE_VERSION'));
  assert.ok(actions.has('ARCHIVE'));
});

test('Phase 11 Vault: storage provider failure fails closed (503) and leaves no orphan metadata', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const brokenStorage = createFakeStorageFetch({ forceStatus: 404 });
  const store = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const storageAdapter = new FirebaseStorageRestAdapter({
    bucket: 'unprovisioned-bucket.firebasestorage.app',
    fetcher: brokenStorage.fetcher,
    enableLiveProbe: true,
  });
  const handler = makeVaultHandler({ store, storageAdapter, ticketService: new DownloadTicketService('test-compliance-ticket-secret-32-bytes-ok!!') });

  // Probe honestly reports BUCKET_NOT_PROVISIONED
  const statusRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/storage/status',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    statusRes,
  );
  assert.equal(statusRes.statusCode, 200);
  assert.equal(JSON.parse(statusRes.body).data.liveProbeStatus, 'BUCKET_NOT_PROVISIONED');
  assert.equal(JSON.parse(statusRes.body).data.configured, false);

  // Upload fails closed with 503 STORAGE_UNAVAILABLE and writes zero metadata records
  const uploadRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Must Not Fabricate',
        category: 'LICENCE',
        fileName: 'licence.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('FAIL').toString('base64'),
      },
    }),
    uploadRes,
  );
  assert.equal(uploadRes.statusCode, 503);
  assert.equal(JSON.parse(uploadRes.body).error.code, 'STORAGE_UNAVAILABLE');
  assert.equal(fakeDb.docs.size, 0);
});

test('Phase 11 Vault: storage.rules enforces default-deny, immutable versioned paths, 10 MiB limit, verified users, and canonical BUSINESS_MEMBERS parity', () => {
  const storageRules = fs.readFileSync(path.join(ROOT, 'storage.rules'), 'utf8');
  assert.match(storageRules, /match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(storageRules, /request\.auth\.token\.email_verified == true/);
  assert.match(storageRules, /match \/complianceVault\/\{ownerUid\}\/\{docId\}\/\{versionFolder\}\/\{fileName\}/);
  assert.match(storageRules, /allow list: if false;/);
  assert.match(storageRules, /allow update: if false;/);
  assert.match(storageRules, /request\.resource\.size <= 10485760/);
  assert.match(storageRules, /isRetentionCleared\(docId\)/);
  assert.match(storageRules, /isUserActiveInFirestore\(\)/);
  assert.match(storageRules, /accountStatus == 'ACTIVE'/);
  assert.match(storageRules, /isActiveBusinessMemberInFirestore\(businessId\)/);
  assert.match(storageRules, /lifecycleStage != 'PAUSED_CLOSED'/);
  assert.match(storageRules, /BUSINESS_MEMBERS/);
  assert.doesNotMatch(storageRules, /allow\s+(read|write|get|list|create|update|delete)\s*:\s*if\s+true\s*;/);
});

// ---------------------------------------------------------------------------
// Phase 11 Consolidated Remediation Security & Regression Tests
// ---------------------------------------------------------------------------

const VALID_32B_SECRET = 'vepari-prod-like-compliance-ticket-secret-32b!';

function makeSampleJpeg() {
  return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
}

function makeSampleZipDoc() {
  return Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00]);
}

function makeLargePdf(targetBytes) {
  const header = Buffer.from('%PDF-1.4\n% large compliance document\n', 'utf8');
  const footer = Buffer.from('\n%%EOF\n', 'utf8');
  const padSize = Math.max(0, targetBytes - header.length - footer.length);
  return Buffer.concat([header, Buffer.alloc(padSize, 0x20), footer]);
}

test('Phase 11 Remediation (Defect 1 & 7): vercel.json excludes /api/* from SPA rewrite, keeps /api-docs, and unauthenticated compliance API returns JSON 401', async () => {
  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8'));
  const complianceRewrite = vercelJson.rewrites.find(
    (r) => r.source === '/api/compliance/(.*)' && r.destination === '/api/compliance?complianceRoute=$1',
  );
  const spaRewrite = vercelJson.rewrites.find((r) => r.destination === '/index.html');
  assert.ok(complianceRewrite, 'vercel.json must define an explicit /api/compliance rewrite');
  assert.ok(spaRewrite, 'vercel.json must define the SPA fallback rewrite');
  assert.ok(
    vercelJson.rewrites.indexOf(complianceRewrite) < vercelJson.rewrites.indexOf(spaRewrite),
    'Compliance API rewrite must precede SPA fallback rewrite',
  );
  const re = new RegExp(`^${spaRewrite.source}$`);

  assert.equal(re.test('/api'), false);
  assert.equal(re.test('/api/compliance/storage/status'), false);
  assert.equal(re.test('/api/compliance/documents/upload-sessions'), false);
  assert.equal(re.test('/api/market/overview'), false);
  assert.equal(re.test('/api-docs'), true);
  assert.equal(re.test('/app/compliance'), true);

  const vcCsp = vercelJson.headers.find((h) => h.source === '/(.*)').headers.find((h) => h.key === 'Content-Security-Policy-Report-Only').value;
  const fbCsp = firebaseJson.hosting.headers.find((h) => h.source === '**').headers.find((h) => h.key === 'Content-Security-Policy-Report-Only').value;
  assert.equal(vcCsp, fbCsp);
  assert.match(vcCsp, /img-src[^;]*blob:/);
  assert.match(vcCsp, /frame-src[^;]*blob:/);
  assert.match(vcCsp, /connect-src[^;]*https:\/\/s3\.eu-central-003\.backblazeb2\.com/);

  const handler = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: createFakeFirestoreFetch().fetcher }),
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: createFakeStorageFetch().fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });
  const res = makeRes();
  await handler(makeReq({ method: 'GET', url: '/api/compliance/storage/status' }), res);
  assert.equal(res.statusCode, 401);
  assert.equal(res.headers['Content-Type'] ?? res.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(JSON.parse(res.body).error.code, 'UNAUTHENTICATED');
});

test('Phase 11 Remediation (Defect 2): two-stage direct upload supports up to 10 MiB, all allowlisted types, rejects spoofing/oversize/forged fields, idempotent finalize, abort cleanup, and DIRECT_STORAGE ticket for > 3 MiB', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const fakeStorage = createFakeStorageFetch();
  const store = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const storageAdapter = new FirebaseStorageRestAdapter({
    bucket: 'test-bucket.firebasestorage.app',
    fetcher: fakeStorage.fetcher,
    enableLiveProbe: true,
  });
  const ticketService = new DownloadTicketService(VALID_32B_SECRET);
  const handler = makeVaultHandler({ store, storageAdapter, ticketService });

  // 1. Direct upload of near-10 MiB PDF (~9.5 MiB) succeeds end-to-end without sending binary through serverless JSON
  const largePdf = makeLargePdf(9_500_000);
  const initLargeRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Annual Audited Financials 9.5MB',
        category: 'FINANCIAL',
        fileName: 'annual-audit-2026.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: largePdf.length,
        visibility: 'PRIVATE',
      },
    }),
    initLargeRes,
  );
  assert.equal(initLargeRes.statusCode, 201);
  const largeInit = JSON.parse(initLargeRes.body).data;
  assert.ok(largeInit.storageObjectPath.startsWith('complianceVault/uid_alice/'));
  assert.ok(largeInit.uploadUrl.includes('uploadType=media'));

  // Client uploads bytes directly to Storage REST endpoint
  const directPut = await fakeStorage.fetcher(largeInit.uploadUrl, {
    method: 'POST',
    headers: { Authorization: 'Firebase valid-alice', 'Content-Type': 'application/pdf' },
    body: largePdf,
  });
  assert.equal(directPut.status, 200);

  // Bob cannot finalize Alice's upload session
  const bobFinalizeRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${largeInit.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { uploadToken: largeInit.uploadToken },
    }),
    bobFinalizeRes,
  );
  assert.equal(bobFinalizeRes.statusCode, 403);

  // Alice finalizes cleanly
  const finLargeRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${largeInit.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: largeInit.uploadToken },
    }),
    finLargeRes,
  );
  assert.equal(finLargeRes.statusCode, 201);
  const finData = JSON.parse(finLargeRes.body).data;
  assert.equal(finData.idempotent, false);
  assert.equal(finData.document.fileSizeBytes, largePdf.length);
  assert.equal(finData.document.currentVersion, 1);

  // Duplicate finalize is idempotent
  const dupFinRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${largeInit.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: largeInit.uploadToken },
    }),
    dupFinRes,
  );
  assert.equal(dupFinRes.statusCode, 200);
  assert.equal(JSON.parse(dupFinRes.body).data.idempotent, true);

  // Download ticket for > 3 MiB document returns DIRECT_STORAGE transferMode & proxy download rejects with 413
  const largeTicketRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${finData.document.docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { action: 'download' },
    }),
    largeTicketRes,
  );
  assert.equal(largeTicketRes.statusCode, 201);
  const largeTicket = JSON.parse(largeTicketRes.body).data;
  assert.equal(largeTicket.transferMode, 'DIRECT_STORAGE');
  assert.ok(largeTicket.directStorageUrl.includes('alt=media'));
  assert.equal(largeTicket.sha256, finData.document.sha256);

  const proxyTooBigRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/documents/${finData.document.docId}/download?ticket=${encodeURIComponent(largeTicket.ticket)}`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    proxyTooBigRes,
  );
  assert.equal(proxyTooBigRes.statusCode, 413);

  // 2. Direct upload works across all allowlisted MIME types (PNG, JPEG, DOCX, XLSX, CSV, TXT)
  const samples = [
    { fileName: 'logo.png', mimeType: 'image/png', bytes: makeSamplePng() },
    { fileName: 'scan.jpg', mimeType: 'image/jpeg', bytes: makeSampleJpeg() },
    { fileName: 'contract.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: makeSampleZipDoc() },
    { fileName: 'ledger.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: makeSampleZipDoc() },
    { fileName: 'filings.csv', mimeType: 'text/csv', bytes: Buffer.from('col1,col2\na,b\n', 'utf8') },
    { fileName: 'notes.txt', mimeType: 'text/plain', bytes: Buffer.from('Compliance notes', 'utf8') },
  ];
  for (const s of samples) {
    const iRes = makeRes();
    await handler(
      makeReq({
        method: 'POST',
        url: '/api/compliance/documents/upload-sessions',
        headers: { authorization: 'Bearer valid-alice' },
        body: { title: `Doc ${s.fileName}`, category: 'OTHER', fileName: s.fileName, mimeType: s.mimeType, fileSizeBytes: s.bytes.length },
      }),
      iRes,
    );
    assert.equal(iRes.statusCode, 201, `init failed for ${s.fileName}`);
    const sess = JSON.parse(iRes.body).data;
    await fakeStorage.fetcher(sess.uploadUrl, {
      method: 'POST',
      headers: { Authorization: 'Firebase valid-alice', 'Content-Type': s.mimeType },
      body: s.bytes,
    });
    const fRes = makeRes();
    await handler(
      makeReq({
        method: 'POST',
        url: `/api/compliance/documents/upload-sessions/${sess.sessionId}/finalize`,
        headers: { authorization: 'Bearer valid-alice' },
        body: { uploadToken: sess.uploadToken },
      }),
      fRes,
    );
    assert.equal(fRes.statusCode, 201, `finalize failed for ${s.fileName}`);
  }

  // 3. Reject > 10 MiB at session init (413)
  const over10Res = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: { title: 'Too Big', category: 'TAX', fileName: 'huge.pdf', mimeType: 'application/pdf', fileSizeBytes: 10 * 1024 * 1024 + 1 },
    }),
    over10Res,
  );
  assert.equal(over10Res.statusCode, 413);

  // 4. Reject client-supplied forged server-controlled fields (400)
  for (const forged of [
    { ownerUid: 'uid_bob' },
    { storageObjectPath: 'complianceVault/uid_bob/hack/v1/x.pdf' },
    { storageProvider: 'FAKE' },
    { sha256: 'a'.repeat(64) },
    { retentionHold: true },
  ]) {
    const fRes = makeRes();
    await handler(
      makeReq({
        method: 'POST',
        url: '/api/compliance/documents/upload-sessions',
        headers: { authorization: 'Bearer valid-alice' },
        body: { title: 'Forged', category: 'TAX', fileName: 'a.pdf', mimeType: 'application/pdf', fileSizeBytes: 128, ...forged },
      }),
      fRes,
    );
    assert.equal(fRes.statusCode, 400, `forged field ${Object.keys(forged)[0]} must be rejected`);
  }

  // 5. Spoofed magic bytes during finalize deletes staged Storage object & leaves no document
  const spoofInitRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: { title: 'Spoofed PDF', category: 'TAX', fileName: 'spoof.pdf', mimeType: 'application/pdf', fileSizeBytes: 20 },
    }),
    spoofInitRes,
  );
  const spoofSess = JSON.parse(spoofInitRes.body).data;
  await fakeStorage.fetcher(spoofSess.uploadUrl, {
    method: 'POST',
    headers: { Authorization: 'Firebase valid-alice', 'Content-Type': 'application/pdf' },
    body: Buffer.from('NOT A REAL PDF FILE!'),
  });
  assert.equal(fakeStorage.objects.has(spoofSess.storageObjectPath), true);
  const spoofFinRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${spoofSess.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: spoofSess.uploadToken },
    }),
    spoofFinRes,
  );
  assert.equal(spoofFinRes.statusCode, 400);
  assert.equal(fakeStorage.objects.has(spoofSess.storageObjectPath), false, 'Spoofed binary must be deleted from Storage');

  // 6. Aborted upload cleans up Storage object and never creates a document
  const abortInitRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: { title: 'Aborted Doc', category: 'TAX', fileName: 'abort.pdf', mimeType: 'application/pdf', fileSizeBytes: 64 },
    }),
    abortInitRes,
  );
  const abortSess = JSON.parse(abortInitRes.body).data;
  await fakeStorage.fetcher(abortSess.uploadUrl, {
    method: 'POST',
    headers: { Authorization: 'Firebase valid-alice', 'Content-Type': 'application/pdf' },
    body: makeSamplePdf('ABORT'),
  });
  const abortRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${abortSess.sessionId}/abort`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { reason: 'User cancelled' },
    }),
    abortRes,
  );
  assert.equal(abortRes.statusCode, 200);
  assert.equal(fakeStorage.objects.has(abortSess.storageObjectPath), false);

  // 7. Legacy JSON /documents/upload rejects > 3 MiB payloads cleanly with 413
  const over3M = makeLargePdf(3 * 1024 * 1024 + 512);
  const legacyBigRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Too Big For Legacy Proxy',
        category: 'TAX',
        fileName: 'big.pdf',
        mimeType: 'application/pdf',
        contentBase64: over3M.toString('base64'),
      },
    }),
    legacyBigRes,
  );
  assert.equal(legacyBigRes.statusCode, 413);
});

test('Phase 11 Remediation (Defect 4): compensating Storage rollback on Firestore failure, version-replace preserves v1, reconciliation queue on delete failure, and retry succeeds', async () => {
  // Part A: Firestore failure on initial upload triggers compensating Storage delete
  let failDocWrite = true;
  const fakeDbA = createFakeFirestoreFetch({
    failCommitPredicate: (body) =>
      failDocWrite && (body.writes ?? []).some((w) => w.update?.name?.includes('/complianceDocuments/')),
  });
  const fakeStorageA = createFakeStorageFetch();
  const handlerA = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: fakeDbA.fetcher }),
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: fakeStorageA.fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  const failRes = makeRes();
  await handlerA(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Should Rollback',
        category: 'LICENCE',
        fileName: 'rollback.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('ROLLBACK').toString('base64'),
      },
    }),
    failRes,
  );
  assert.equal(failRes.statusCode, 502);
  assert.equal(fakeStorageA.objects.size, 0, 'Uploaded object must be deleted on Firestore write failure');

  // Retry after transient failure succeeds
  failDocWrite = false;
  const retryRes = makeRes();
  await handlerA(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Retry Succeeds',
        category: 'LICENCE',
        fileName: 'retry.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('V1_OK').toString('base64'),
      },
    }),
    retryRes,
  );
  assert.equal(retryRes.statusCode, 201);
  const v1Doc = JSON.parse(retryRes.body).data.document;
  assert.equal(fakeStorageA.objects.size, 1);

  // Part B: Version replacement Firestore failure deletes ONLY v2 and keeps v1 intact
  failDocWrite = true;
  const v2FailRes = makeRes();
  await handlerA(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${v1Doc.docId}/versions`,
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        fileName: 'retry-v2.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('V2_FAIL').toString('base64'),
      },
    }),
    v2FailRes,
  );
  assert.equal(v2FailRes.statusCode, 502);
  assert.equal(fakeStorageA.objects.size, 1, 'Only v1 must remain in Storage after failed v2 metadata write');
  assert.equal(fakeStorageA.objects.has(v1Doc.storageObjectPath), true, 'v1 object must remain untouched');

  // Part C: Compensating delete failure writes durable PENDING_CLEANUP reconciliation job and preserves original error
  const fakeDbC = createFakeFirestoreFetch({
    failCommitPredicate: (body) =>
      (body.writes ?? []).some((w) => w.update?.name?.includes('/complianceDocuments/')),
  });
  const fakeStorageC = createFakeStorageFetch({ failDelete: true });
  const handlerC = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: fakeDbC.fetcher }),
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: fakeStorageC.fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  const reconFailRes = makeRes();
  await handlerC(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Reconcile Me',
        category: 'TAX',
        fileName: 'orphan.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('ORPHAN').toString('base64'),
      },
    }),
    reconFailRes,
  );
  assert.equal(reconFailRes.statusCode, 502);

  const reconListRes = makeRes();
  await handlerC(
    makeReq({
      method: 'GET',
      url: '/api/compliance/storage/reconciliation',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    reconListRes,
  );
  assert.equal(reconListRes.statusCode, 200);
  const jobs = JSON.parse(reconListRes.body).data;
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].status, 'PENDING_CLEANUP');
  assert.ok(jobs[0].storageObjectPath.startsWith('complianceVault/uid_alice/'));
});

test('Phase 11 Remediation (Defect 5): BUSINESS_MEMBERS authorization parity matrix (active member, revoked member, suspended user, PAUSED_CLOSED business, PRIVATE doc)', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const fakeStorage = createFakeStorageFetch();
  const bizId = 'biz_vepari_001';

  // Seed canonical VEPARI AI users, business, and memberships
  fakeDb.seedDoc('users/uid_alice', { uid: 'uid_alice', accountStatus: 'ACTIVE' });
  fakeDb.seedDoc('users/uid_bob', { uid: 'uid_bob', accountStatus: 'ACTIVE' });
  fakeDb.seedDoc('users/uid_carol', { uid: 'uid_carol', accountStatus: 'ACTIVE' });
  fakeDb.seedDoc(`businesses/${bizId}`, { businessId: bizId, ownerUid: 'uid_alice', lifecycleStage: 'OPERATING' });
  fakeDb.seedDoc(`businesses/${bizId}/members/uid_alice`, { uid: 'uid_alice', role: 'OWNER', status: 'ACTIVE' });
  fakeDb.seedDoc(`businesses/${bizId}/members/uid_bob`, { uid: 'uid_bob', role: 'MANAGER', status: 'ACTIVE' });

  const handler = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher }),
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: fakeStorage.fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  // BUSINESS_MEMBERS without businessId rejected (400)
  const missingBizRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Missing Biz',
        category: 'TAX',
        visibility: 'BUSINESS_MEMBERS',
        fileName: 'x.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('X').toString('base64'),
      },
    }),
    missingBizRes,
  );
  assert.equal(missingBizRes.statusCode, 400);

  // Upload BUSINESS_MEMBERS document & PRIVATE document
  const bizUpRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        businessId: bizId,
        title: 'Shared Team GST Cert',
        category: 'TAX',
        visibility: 'BUSINESS_MEMBERS',
        fileName: 'team-gst.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('TEAM_GST').toString('base64'),
      },
    }),
    bizUpRes,
  );
  assert.equal(bizUpRes.statusCode, 201);
  const bizDocId = JSON.parse(bizUpRes.body).data.document.docId;

  const privUpRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        businessId: bizId,
        title: 'Founder Private ID',
        category: 'IDENTITY',
        visibility: 'PRIVATE',
        fileName: 'private-id.pdf',
        mimeType: 'application/pdf',
        contentBase64: makeSamplePdf('PRIV').toString('base64'),
      },
    }),
    privUpRes,
  );
  assert.equal(privUpRes.statusCode, 201);
  const privDocId = JSON.parse(privUpRes.body).data.document.docId;

  // 1. Active member Bob can read versions, issue ticket, and download BUSINESS_MEMBERS doc
  const bobVersRes = makeRes();
  await handler(makeReq({ method: 'GET', url: `/api/compliance/documents/${bizDocId}/versions`, headers: { authorization: 'Bearer valid-bob' } }), bobVersRes);
  assert.equal(bobVersRes.statusCode, 200);

  const bobTicketRes = makeRes();
  await handler(
    makeReq({ method: 'POST', url: `/api/compliance/documents/${bizDocId}/download-ticket`, headers: { authorization: 'Bearer valid-bob' }, body: { action: 'download' } }),
    bobTicketRes,
  );
  assert.equal(bobTicketRes.statusCode, 201);
  const bobTicket = JSON.parse(bobTicketRes.body).data.ticket;

  const bobDlRes = makeRes();
  await handler(
    makeReq({ method: 'GET', url: `/api/compliance/documents/${bizDocId}/download?ticket=${encodeURIComponent(bobTicket)}`, headers: { authorization: 'Bearer valid-bob' } }),
    bobDlRes,
  );
  assert.equal(bobDlRes.statusCode, 200);

  // 2. Active member Bob CANNOT access PRIVATE document of the same business
  const bobPrivRes = makeRes();
  await handler(
    makeReq({ method: 'POST', url: `/api/compliance/documents/${privDocId}/download-ticket`, headers: { authorization: 'Bearer valid-bob' }, body: { action: 'download' } }),
    bobPrivRes,
  );
  assert.equal(bobPrivRes.statusCode, 403);

  // 3. Non-member Carol denied (403)
  const carolRes = makeRes();
  await handler(
    makeReq({ method: 'POST', url: `/api/compliance/documents/${bizDocId}/download-ticket`, headers: { authorization: 'Bearer valid-carol' }, body: { action: 'download' } }),
    carolRes,
  );
  assert.equal(carolRes.statusCode, 403);

  // 4. Suspended user Bob denied even while member record is ACTIVE
  fakeDb.seedDoc('users/uid_bob', { uid: 'uid_bob', accountStatus: 'SUSPENDED' });
  const suspRes = makeRes();
  await handler(
    makeReq({ method: 'POST', url: `/api/compliance/documents/${bizDocId}/download-ticket`, headers: { authorization: 'Bearer valid-bob' }, body: { action: 'download' } }),
    suspRes,
  );
  assert.equal(suspRes.statusCode, 403);
  fakeDb.seedDoc('users/uid_bob', { uid: 'uid_bob', accountStatus: 'ACTIVE' });

  // 5. PAUSED_CLOSED business denies Bob
  fakeDb.seedDoc(`businesses/${bizId}`, { businessId: bizId, ownerUid: 'uid_alice', lifecycleStage: 'PAUSED_CLOSED' });
  const closedRes = makeRes();
  await handler(
    makeReq({ method: 'POST', url: `/api/compliance/documents/${bizDocId}/download-ticket`, headers: { authorization: 'Bearer valid-bob' }, body: { action: 'download' } }),
    closedRes,
  );
  assert.equal(closedRes.statusCode, 403);
  fakeDb.seedDoc(`businesses/${bizId}`, { businessId: bizId, ownerUid: 'uid_alice', lifecycleStage: 'OPERATING' });

  // 6. Revoking Bob's membership immediately denies access (including replay of prior ticket)
  fakeDb.seedDoc(`businesses/${bizId}/members/uid_bob`, { uid: 'uid_bob', role: 'MANAGER', status: 'REVOKED' });
  const revokedRes = makeRes();
  await handler(
    makeReq({ method: 'GET', url: `/api/compliance/documents/${bizDocId}/download?ticket=${encodeURIComponent(bobTicket)}`, headers: { authorization: 'Bearer valid-bob' } }),
    revokedRes,
  );
  assert.equal(revokedRes.statusCode, 403);
});

test('Phase 11 Remediation (Defect 6): DownloadTicketService fails closed when secret is unset or < 32 bytes, verifies across separate instances, and rejects tampered/expired/wrong-secret tickets', async () => {
  const prevEnv = process.env.COMPLIANCE_TICKET_SECRET;
  delete process.env.COMPLIANCE_TICKET_SECRET;
  try {
    // Unset secret -> fail closed (503 TICKET_SECRET_UNAVAILABLE), never ephemeral random secret
    const unconfigured = new DownloadTicketService();
    assert.equal(unconfigured.isConfigured(), false);
    assert.throws(
      () => unconfigured.issueTicket({ docId: 'd1', recipientUid: 'u1', versionNumber: 1, action: 'download' }),
      (err) => err?.httpStatus === 503 && err?.payload?.code === 'TICKET_SECRET_UNAVAILABLE',
    );
    assert.throws(
      () => unconfigured.issueUploadToken({ sessionId: 's1', docId: 'd1', ownerUid: 'u1', versionNumber: 1, storageObjectPath: 'complianceVault/u1/d1/v1/a.pdf' }),
      (err) => err?.httpStatus === 503 && err?.payload?.code === 'TICKET_SECRET_UNAVAILABLE',
    );

    // Too short secret (< 32 UTF-8 bytes) -> fail closed
    const shortSvc = new DownloadTicketService('short-secret-29-bytes-only!!!');
    assert.equal(shortSvc.isConfigured(), false);
    assert.throws(
      () => shortSvc.issueTicket({ docId: 'd1', recipientUid: 'u1', versionNumber: 1, action: 'download' }),
      (err) => err?.httpStatus === 503 && err?.payload?.code === 'TICKET_SECRET_UNAVAILABLE',
    );

    // Cross-instance verification with shared >= 32-byte secret (simulating separate Vercel serverless cold starts)
    const instanceA = new DownloadTicketService(VALID_32B_SECRET);
    const instanceB = new DownloadTicketService(VALID_32B_SECRET);
    const wrongInstance = new DownloadTicketService('different-valid-32-byte-secret-value-here!!');

    const nowMs = Date.now();
    const issued = instanceA.issueTicket({
      docId: 'doc_1',
      recipientUid: 'uid_bob',
      versionNumber: 2,
      action: 'preview',
      ttlSeconds: 60,
      nowMs,
    });
    const verified = instanceB.verifyTicket({
      ticket: issued.ticket,
      expectedDocId: 'doc_1',
      expectedRecipientUid: 'uid_bob',
      expectedAction: 'preview',
      nowMs: nowMs + 5_000,
    });
    assert.equal(verified.versionNumber, 2);

    // Wrong secret rejected (403)
    assert.throws(
      () =>
        wrongInstance.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_1',
          expectedRecipientUid: 'uid_bob',
          expectedAction: 'preview',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );

    // Tampered payload rejected (403)
    const [, sig] = issued.ticket.split('.');
    const tamperedPayload = Buffer.from(JSON.stringify({ ...verified, recipientUid: 'uid_carol' })).toString('base64url');
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: `${tamperedPayload}.${sig}`,
          expectedDocId: 'doc_1',
          expectedRecipientUid: 'uid_carol',
          expectedAction: 'preview',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );

    // Recipient / action / docId / version mismatch rejected (403)
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_1',
          expectedRecipientUid: 'uid_carol',
          expectedAction: 'preview',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_1',
          expectedRecipientUid: 'uid_bob',
          expectedAction: 'download',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_other',
          expectedRecipientUid: 'uid_bob',
          expectedAction: 'preview',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_1',
          expectedVersionNumber: 1,
          expectedRecipientUid: 'uid_bob',
          expectedAction: 'preview',
          nowMs: nowMs + 5_000,
        }),
      (err) => err?.httpStatus === 403,
    );

    // Expired ticket rejected (403)
    assert.throws(
      () =>
        instanceB.verifyTicket({
          ticket: issued.ticket,
          expectedDocId: 'doc_1',
          expectedRecipientUid: 'uid_bob',
          expectedAction: 'preview',
          nowMs: nowMs + 120_000,
        }),
      (err) => err?.httpStatus === 403,
    );

    // getStorageStatus honestly reports ticketSigningConfigured: false and never leaks secret value
    const fakeDb = createFakeFirestoreFetch();
    const fakeStorage = createFakeStorageFetch();
    const handler = makeVaultHandler({
      store: new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher }),
      storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: fakeStorage.fetcher }),
      ticketService: unconfigured,
    });
    const statusRes = makeRes();
    await handler(
      makeReq({ method: 'GET', url: '/api/compliance/storage/status', headers: { authorization: 'Bearer valid-alice' } }),
      statusRes,
    );
    assert.equal(statusRes.statusCode, 200);
    const statusData = JSON.parse(statusRes.body).data;
    assert.equal(statusData.ticketSigningConfigured, false);
    assert.equal(statusRes.body.includes(VALID_32B_SECRET), false);
  } finally {
    if (prevEnv !== undefined) process.env.COMPLIANCE_TICKET_SECRET = prevEnv;
  }
});

// ============================================================================
// Phase 11 Backblaze B2 (S3-Compatible API) Storage Migration Tests (Mocked S3)
// Note: These tests exercise the real @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner
// SigV4 implementation against an in-memory S3 mock transport — NO live B2 secrets or
// network calls are performed here.
// ============================================================================

function createFakeS3Client({ failDelete = false, errorMode = null } = {}) {
  const objects = new Map();
  const operations = [];

  const makeAwsError = (name, statusCode, message) => {
    const err = new Error(message ?? name);
    err.name = name;
    err.$metadata = { httpStatusCode: statusCode };
    return err;
  };

  const client = {
    async send(command) {
      const cmdName = command.constructor?.name ?? 'UnknownCommand';
      const input = command.input ?? {};
      operations.push({ cmdName, bucket: input.Bucket, key: input.Key, contentType: input.ContentType });

      if (errorMode === 'AUTH_FAILED') {
        throw makeAwsError('InvalidAccessKeyId', 403, 'Access denied for key');
      }
      if (errorMode === 'BUCKET_NOT_FOUND') {
        throw makeAwsError('NoSuchBucket', 404, 'The specified bucket does not exist');
      }
      if (errorMode === 'RATE_LIMITED') {
        throw makeAwsError('SlowDown', 429, 'Please reduce your request rate');
      }
      if (errorMode === 'NETWORK_ERROR') {
        const err = new Error('connect ECONNREFUSED s3.eu-central-003.backblazeb2.com');
        err.code = 'ECONNREFUSED';
        throw err;
      }

      if (cmdName === 'PutObjectCommand') {
        const bytes = Buffer.isBuffer(input.Body) ? Buffer.from(input.Body) : Buffer.from(input.Body);
        objects.set(input.Key, {
          bytes,
          contentType: input.ContentType ?? 'application/octet-stream',
          etag: `"etag-${bytes.length}"`,
        });
        return { ETag: `"etag-${bytes.length}"` };
      }
      if (cmdName === 'HeadObjectCommand') {
        const entry = objects.get(input.Key);
        if (!entry) {
          throw makeAwsError('NotFound', 404, 'Not Found');
        }
        return {
          ContentLength: entry.bytes.length,
          ContentType: entry.contentType,
          ETag: entry.etag,
        };
      }
      if (cmdName === 'GetObjectCommand') {
        const entry = objects.get(input.Key);
        if (!entry) {
          throw makeAwsError('NoSuchKey', 404, 'The specified key does not exist.');
        }
        return {
          ContentType: entry.contentType,
          ContentLength: entry.bytes.length,
          Body: {
            async transformToByteArray() {
              return new Uint8Array(entry.bytes);
            },
          },
        };
      }
      if (cmdName === 'DeleteObjectCommand') {
        if (failDelete) {
          throw makeAwsError('InternalError', 500, 'Injected S3 delete failure');
        }
        objects.delete(input.Key);
        return {};
      }
      throw new Error(`Unsupported mock S3 command: ${cmdName}`);
    },
  };

  return { client, objects, operations };
}

test('Phase 11 B2 Migration (Adapter & Factory): default B2 selection, config validation, real SigV4 presigned PUT/GET URLs, failure mapping, and zero secret leakage', async () => {
  // 1. Default factory selects Backblaze B2 with approved non-secret defaults
  const defaultAdapter = createComplianceStorageAdapterFromEnv({});
  assert.equal(defaultAdapter.providerName, 'BACKBLAZE_B2_S3');
  assert.equal(defaultAdapter.bucket, DEFAULT_B2_S3_BUCKET);
  assert.equal(defaultAdapter.endpoint, DEFAULT_B2_S3_ENDPOINT);
  assert.equal(defaultAdapter.region, DEFAULT_B2_S3_REGION);
  assert.equal(defaultAdapter.isConfigured(), false);

  const unconfiguredStatus = await defaultAdapter.getStatus();
  assert.equal(unconfiguredStatus.provider, 'BACKBLAZE_B2_S3');
  assert.equal(unconfiguredStatus.providerKey, 'b2');
  assert.equal(unconfiguredStatus.bucketConfigured, true);
  assert.equal(unconfiguredStatus.endpointConfigured, true);
  assert.equal(unconfiguredStatus.credentialsConfigured, false);
  assert.equal(unconfiguredStatus.configured, false);
  assert.equal(unconfiguredStatus.connectivityStatus, 'NOT_CONFIGURED');
  assert.equal(unconfiguredStatus.liveProbeStatus, 'NOT_CONFIGURED');
  await assert.rejects(
    () =>
      defaultAdapter.createPresignedPutUrl({
        objectPath: 'complianceVault/uid_alice/doc_1/v1/cert.pdf',
        contentType: 'application/pdf',
        contentLengthBytes: 128,
      }),
    (err) => err?.httpStatus === 503 && err?.payload?.code === 'STORAGE_UNAVAILABLE',
  );

  // 2. Non-HTTPS endpoint is rejected (fail-closed)
  const insecureAdapter = new S3CompatibleComplianceStorageAdapter({
    endpoint: 'http://s3.eu-central-003.backblazeb2.com',
    region: 'eu-central-003',
    bucket: DEFAULT_B2_S3_BUCKET,
    accessKeyId: 'test-b2-key-id-0001',
    secretAccessKey: 'test-b2-secret-value-never-leak-9999',
  });
  assert.equal(insecureAdapter.isConfigured(), false);

  // 3. Real AWS SDK SigV4 presigned PUT & GET URLs with dummy test-only credentials
  const TEST_KEY_ID = '003testkeyid0000000001';
  const TEST_SECRET = 'K003TestOnlySecretDoNotUseInProd99999';
  const fakeS3 = createFakeS3Client();
  const b2Adapter = new S3CompatibleComplianceStorageAdapter({
    endpoint: DEFAULT_B2_S3_ENDPOINT,
    region: DEFAULT_B2_S3_REGION,
    bucket: DEFAULT_B2_S3_BUCKET,
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: fakeS3.client,
    enableLiveProbe: true,
  });
  assert.equal(b2Adapter.isConfigured(), true);

  const objectPath = 'complianceVault/uid_alice/doc_b2/v1/incorporation.pdf';
  const presignedPut = await b2Adapter.createPresignedPutUrl({
    objectPath,
    contentType: 'application/pdf',
    contentLengthBytes: 2048,
    expiresInSeconds: 600,
  });
  assert.equal(presignedPut.httpMethod, 'PUT');
  assert.equal(presignedPut.authHeaderScheme, 'PRESIGNED');
  assert.equal(presignedPut.requiredHeaders['Content-Type'], 'application/pdf');
  assert.ok(presignedPut.url.startsWith(`${DEFAULT_B2_S3_ENDPOINT}/${DEFAULT_B2_S3_BUCKET}/${objectPath}?`));
  const putUrlObj = new URL(presignedPut.url);
  assert.equal(putUrlObj.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.ok(putUrlObj.searchParams.get('X-Amz-Credential')?.includes('/eu-central-003/s3/aws4_request'));
  assert.equal(putUrlObj.searchParams.get('X-Amz-Expires'), '600');
  assert.ok(putUrlObj.searchParams.get('X-Amz-Signature'));
  assert.equal(putUrlObj.searchParams.has('x-amz-checksum-crc32'), false, 'Presigned PUT must not force CRC32 checksum header for browser uploads');

  const presignedGet = await b2Adapter.createPresignedGetUrl({
    objectPath,
    expiresInSeconds: 60,
    responseContentDisposition: 'attachment; filename="incorporation.pdf"',
    responseContentType: 'application/pdf',
  });
  assert.equal(presignedGet.httpMethod, 'GET');
  assert.equal(presignedGet.authHeaderScheme, 'PRESIGNED');
  assert.equal(presignedGet.ttlSeconds, 60);
  const getUrlObj = new URL(presignedGet.url);
  assert.equal(getUrlObj.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.equal(getUrlObj.searchParams.get('X-Amz-Expires'), '60');
  assert.equal(getUrlObj.searchParams.get('response-content-type'), 'application/pdf');
  assert.equal(getUrlObj.searchParams.get('response-content-disposition'), 'attachment; filename="incorporation.pdf"');

  // 4. Object operations (put, head, get, delete) + 404 probe means CONNECTED
  const samplePdf = makeSamplePdf('B2-ADAPTER-UNIT');
  const putRes = await b2Adapter.putObject({
    objectPath,
    contentType: 'application/pdf',
    bytes: samplePdf,
    idToken: 'unused-for-s3',
  });
  assert.equal(putRes.bucket, DEFAULT_B2_S3_BUCKET);
  assert.equal(putRes.sizeBytes, samplePdf.length);

  const headOk = await b2Adapter.headObject({ objectPath, idToken: 'unused' });
  assert.equal(headOk.exists, true);
  assert.equal(headOk.sizeBytes, samplePdf.length);
  assert.equal(headOk.contentType, 'application/pdf');

  const getOk = await b2Adapter.getObject({ objectPath, idToken: 'unused' });
  assert.equal(Buffer.compare(getOk.bytes, samplePdf), 0);

  await b2Adapter.deleteObject({ objectPath, idToken: 'unused' });
  const headGone = await b2Adapter.headObject({ objectPath, idToken: 'unused' });
  assert.equal(headGone.exists, false);

  const connectedStatus = await b2Adapter.getStatus();
  assert.equal(connectedStatus.connectivityStatus, 'CONNECTED');
  assert.equal(connectedStatus.liveProbeStatus, 'ACCESSIBLE');
  assert.equal(connectedStatus.credentialsConfigured, true);
  const statusSerialized = JSON.stringify(connectedStatus);
  assert.equal(statusSerialized.includes(TEST_SECRET), false, 'Status must never leak secretAccessKey');
  assert.equal(statusSerialized.includes(TEST_KEY_ID), false, 'Status must never leak accessKeyId');
  assert.equal(statusSerialized.includes('X-Amz-Signature'), false, 'Status must never leak presigned URLs');

  // 5. Failure mapping: AUTH_FAILED, BUCKET_NOT_FOUND, RATE_LIMITED, UNREACHABLE
  const authFailAdapter = new S3CompatibleComplianceStorageAdapter({
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: createFakeS3Client({ errorMode: 'AUTH_FAILED' }).client,
    enableLiveProbe: true,
  });
  const authStatus = await authFailAdapter.getStatus();
  assert.equal(authStatus.connectivityStatus, 'AUTH_FAILED');
  assert.equal(authStatus.liveProbeStatus, 'AUTH_FAILED');
  await assert.rejects(
    () => authFailAdapter.headObject({ objectPath, idToken: 'x' }),
    (err) => err?.httpStatus === 503 && err?.payload?.code === 'STORAGE_UNAVAILABLE',
  );

  const noBucketAdapter = new S3CompatibleComplianceStorageAdapter({
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: createFakeS3Client({ errorMode: 'BUCKET_NOT_FOUND' }).client,
    enableLiveProbe: true,
  });
  const noBucketStatus = await noBucketAdapter.getStatus();
  assert.equal(noBucketStatus.connectivityStatus, 'BUCKET_NOT_FOUND');
  assert.equal(noBucketStatus.liveProbeStatus, 'BUCKET_NOT_PROVISIONED');

  const rateLimitAdapter = new S3CompatibleComplianceStorageAdapter({
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: createFakeS3Client({ errorMode: 'RATE_LIMITED' }).client,
  });
  await assert.rejects(
    () => rateLimitAdapter.getObject({ objectPath, idToken: 'x' }),
    (err) => err?.httpStatus === 429 && err?.payload?.code === 'RATE_LIMITED',
  );

  const netErrAdapter = new S3CompatibleComplianceStorageAdapter({
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: createFakeS3Client({ errorMode: 'NETWORK_ERROR' }).client,
    enableLiveProbe: true,
  });
  const netStatus = await netErrAdapter.getStatus();
  assert.equal(netStatus.connectivityStatus, 'UNREACHABLE');
  assert.equal(netStatus.liveProbeStatus, 'UNREACHABLE');
});

test('Phase 11 B2 Migration (Security, E2E Presigned Upload/Download, Versioning, RBAC, Retention, Rollback & Reconciliation)', async () => {
  const TEST_KEY_ID = '003testkeyid0000000002';
  const TEST_SECRET = 'K003TestOnlySecretVaultE2E99999999999';
  const fakeDb = createFakeFirestoreFetch();
  fakeDb.seedDoc('businesses/biz_b2', { businessId: 'biz_b2', status: 'ACTIVE', ownerUid: 'uid_alice' });
  fakeDb.seedDoc('businesses/biz_b2/members/uid_alice', { uid: 'uid_alice', status: 'ACTIVE', role: 'OWNER' });
  fakeDb.seedDoc('businesses/biz_b2/members/uid_carol', { uid: 'uid_carol', status: 'ACTIVE', role: 'MEMBER' });
  fakeDb.seedDoc('businesses/biz_b2/members/uid_revoked', { uid: 'uid_revoked', status: 'REVOKED', role: 'MEMBER' });
  fakeDb.seedDoc('businesses/biz_closed', { businessId: 'biz_closed', status: 'PAUSED_CLOSED', ownerUid: 'uid_alice' });
  fakeDb.seedDoc('businesses/biz_closed/members/uid_alice', { uid: 'uid_alice', status: 'ACTIVE', role: 'OWNER' });

  const fakeS3 = createFakeS3Client();
  const store = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const storageAdapter = new S3CompatibleComplianceStorageAdapter({
    endpoint: DEFAULT_B2_S3_ENDPOINT,
    region: DEFAULT_B2_S3_REGION,
    bucket: DEFAULT_B2_S3_BUCKET,
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: fakeS3.client,
    enableLiveProbe: true,
  });
  const ticketService = new DownloadTicketService(VALID_32B_SECRET);
  const handler = makeVaultHandler({ store, storageAdapter, ticketService });

  // 1. Unauthenticated upload-session init fails with 401
  const unauthRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      body: { title: 'Unauth', category: 'TAX', fileName: 'a.pdf', mimeType: 'application/pdf', fileSizeBytes: 128 },
    }),
    unauthRes,
  );
  assert.equal(unauthRes.statusCode, 401);

  // 2a. Path traversal filename is strictly rejected (400)
  const v1Bytes = makeLargePdf(9_500_000);
  const traversalRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Path Traversal Attempt',
        category: 'INCORPORATION',
        businessId: 'biz_b2',
        visibility: 'BUSINESS_MEMBERS',
        fileName: '../../evil/incorporation.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: v1Bytes.length,
      },
    }),
    traversalRes,
  );
  assert.equal(traversalRes.statusCode, 400, 'Path traversal filename must be rejected with 400');

  // 2b. Authenticated 9.5 MiB B2 direct presigned PUT upload -> finalize -> SHA-256 & BACKBLAZE_B2_S3 metadata
  const initRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Certificate of Incorporation',
        category: 'INCORPORATION',
        businessId: 'biz_b2',
        visibility: 'BUSINESS_MEMBERS',
        fileName: 'incorporation.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: v1Bytes.length,
        retentionUntil: '2099-12-31',
      },
    }),
    initRes,
  );
  assert.equal(initRes.statusCode, 201);
  const initData = JSON.parse(initRes.body).data;
  assert.equal(initData.httpMethod, 'PUT');
  assert.equal(initData.authHeaderScheme, 'PRESIGNED');
  assert.equal(initData.requiredHeaders['Content-Type'], 'application/pdf');
  assert.ok(initData.storageObjectPath.startsWith('complianceVault/uid_alice/'));
  assert.equal(initData.storageObjectPath.includes('..'), false);
  assert.ok(initData.uploadUrl.startsWith(`${DEFAULT_B2_S3_ENDPOINT}/${DEFAULT_B2_S3_BUCKET}/complianceVault/uid_alice/`));

  // Simulate browser PUT directly to B2 private bucket using presigned URL
  fakeS3.objects.set(initData.storageObjectPath, {
    bytes: v1Bytes,
    contentType: 'application/pdf',
    etag: '"b2-v1"',
  });

  // Finalize with tampered uploadToken fails (403)
  const badTokRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${initData.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: `${initData.uploadToken}tampered` },
    }),
    badTokRes,
  );
  assert.equal(badTokRes.statusCode, 403);

  // Valid finalize verifies magic bytes & SHA-256 and records BACKBLAZE_B2_S3
  const finRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${initData.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: initData.uploadToken },
    }),
    finRes,
  );
  assert.equal(finRes.statusCode, 201);
  const finData = JSON.parse(finRes.body).data;
  const docId = finData.document.docId;
  assert.equal(finData.document.storageProvider, 'BACKBLAZE_B2_S3');
  assert.equal(finData.version.storageProvider, 'BACKBLAZE_B2_S3');
  assert.equal(finData.document.retentionHold, true);

  // 3. Download & preview tickets issue 60s B2 presigned GET URLs with DIRECT_STORAGE + PRESIGNED
  const dlTicketRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { action: 'download' },
    }),
    dlTicketRes,
  );
  assert.equal(dlTicketRes.statusCode, 201);
  const dlTicket = JSON.parse(dlTicketRes.body).data;
  assert.equal(dlTicket.transferMode, 'DIRECT_STORAGE');
  assert.equal(dlTicket.directAuthScheme, 'PRESIGNED');
  assert.equal(dlTicket.ttlSeconds, 60);
  const dlUrl = new URL(dlTicket.directStorageUrl);
  assert.equal(dlUrl.searchParams.get('X-Amz-Expires'), '60');
  assert.match(dlUrl.searchParams.get('response-content-disposition') ?? '', /^attachment;/);

  const previewTicketRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { action: 'preview' },
    }),
    previewTicketRes,
  );
  assert.equal(previewTicketRes.statusCode, 201);
  const previewTicket = JSON.parse(previewTicketRes.body).data;
  assert.equal(previewTicket.transferMode, 'DIRECT_STORAGE');
  assert.equal(previewTicket.directAuthScheme, 'PRESIGNED');
  assert.match(new URL(previewTicket.directStorageUrl).searchParams.get('response-content-disposition') ?? '', /^inline;/);

  // Verify NO presigned URLs are ever persisted in Firestore documents or access logs
  for (const [, rawDoc] of fakeDb.docs.entries()) {
    const serialized = JSON.stringify(rawDoc);
    assert.equal(serialized.includes('X-Amz-Signature'), false, 'Firestore must never persist presigned URLs');
    assert.equal(serialized.includes(TEST_SECRET), false, 'Firestore must never persist B2 secrets');
  }

  // 4. RBAC: Active BUSINESS_MEMBERS peer (Carol) succeeds; non-member (Bob) denied (403);
  // revoking Carol's membership immediately denies access (403)
  const carolTicketRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-carol' },
      body: { action: 'download' },
    }),
    carolTicketRes,
  );
  assert.equal(carolTicketRes.statusCode, 201);

  const bobDeniedRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { action: 'download' },
    }),
    bobDeniedRes,
  );
  assert.equal(bobDeniedRes.statusCode, 403, 'Non-member Bob must be denied access');

  // Revoke Carol's business membership and confirm immediate 403 denial
  fakeDb.seedDoc('businesses/biz_b2/members/uid_carol', { uid: 'uid_carol', status: 'REVOKED', role: 'MEMBER' });
  const revokedCarolRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/download-ticket`,
      headers: { authorization: 'Bearer valid-carol' },
      body: { action: 'download' },
    }),
    revokedCarolRes,
  );
  assert.equal(revokedCarolRes.statusCode, 403, 'Revoked business member Carol must be denied access');

  // 5. Immutable versioning: upload v2 to B2 preserves v1 binary and allows versioned ticket
  const v2Bytes = makeSamplePdf('B2-VERSION-2');
  const v2InitRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/version-sessions`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { fileName: 'incorporation-v2.pdf', mimeType: 'application/pdf', fileSizeBytes: v2Bytes.length, changeNote: 'Updated seal' },
    }),
    v2InitRes,
  );
  assert.equal(v2InitRes.statusCode, 201);
  const v2Init = JSON.parse(v2InitRes.body).data;
  assert.equal(v2Init.versionNumber, 2);
  assert.equal(v2Init.httpMethod, 'PUT');
  assert.equal(v2Init.authHeaderScheme, 'PRESIGNED');
  fakeS3.objects.set(v2Init.storageObjectPath, { bytes: v2Bytes, contentType: 'application/pdf', etag: '"b2-v2"' });

  const v2FinRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${v2Init.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: v2Init.uploadToken },
    }),
    v2FinRes,
  );
  assert.equal(v2FinRes.statusCode, 201);
  assert.equal(fakeS3.objects.has(initData.storageObjectPath), true, 'v1 binary must remain intact in B2');
  assert.equal(fakeS3.objects.has(v2Init.storageObjectPath), true, 'v2 binary must exist in B2');

  // 6. Retention hold blocks DELETE (409) and preserves B2 objects, while ARCHIVE succeeds (200)
  const delBlockedRes = makeRes();
  await handler(
    makeReq({
      method: 'DELETE',
      url: `/api/compliance/documents/${docId}`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    delBlockedRes,
  );
  assert.equal(delBlockedRes.statusCode, 409);
  assert.equal(fakeS3.objects.has(initData.storageObjectPath), true);
  assert.equal(fakeS3.objects.has(v2Init.storageObjectPath), true);

  const archiveRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/${docId}/archive`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { reason: 'Superseded fiscal year' },
    }),
    archiveRes,
  );
  assert.equal(archiveRes.statusCode, 200);
  assert.equal(JSON.parse(archiveRes.body).data.status, 'ARCHIVED');

  // 7. Spoofed binary bytes during B2 finalize deletes staged B2 object
  const spoofInitRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: { title: 'Spoofed', category: 'TAX', fileName: 'fake.pdf', mimeType: 'application/pdf', fileSizeBytes: 18 },
    }),
    spoofInitRes,
  );
  const spoofSess = JSON.parse(spoofInitRes.body).data;
  fakeS3.objects.set(spoofSess.storageObjectPath, {
    bytes: Buffer.from('NOT-A-VALID-PDF!!X'),
    contentType: 'application/pdf',
    etag: '"bad"',
  });
  const spoofFinRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${spoofSess.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: spoofSess.uploadToken },
    }),
    spoofFinRes,
  );
  assert.equal(spoofFinRes.statusCode, 400);
  assert.equal(fakeS3.objects.has(spoofSess.storageObjectPath), false, 'Spoofed B2 object must be deleted');

  // 8. Firestore failure + failed B2 DeleteObject creates durable reconciliation PENDING_CLEANUP record
  const failReconDb = createFakeFirestoreFetch({
    failCommitPredicate: (body) =>
      (body.writes ?? []).some((w) => w.update?.name?.includes('/complianceDocuments/')),
  });
  const failDelS3 = createFakeS3Client({ failDelete: true });
  const reconAdapter = new S3CompatibleComplianceStorageAdapter({
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: failDelS3.client,
  });
  const reconHandler = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: failReconDb.fetcher }),
    storageAdapter: reconAdapter,
    ticketService,
  });
  const recPdf = makeSamplePdf('RECON-B2');
  const recInitRes = makeRes();
  await reconHandler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents/upload-sessions',
      headers: { authorization: 'Bearer valid-alice' },
      body: { title: 'Recon Test', category: 'TAX', fileName: 'rec.pdf', mimeType: 'application/pdf', fileSizeBytes: recPdf.length },
    }),
    recInitRes,
  );
  const recSess = JSON.parse(recInitRes.body).data;
  failDelS3.objects.set(recSess.storageObjectPath, { bytes: recPdf, contentType: 'application/pdf', etag: '"rec"' });

  const recFinRes = makeRes();
  await reconHandler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/documents/upload-sessions/${recSess.sessionId}/finalize`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { uploadToken: recSess.uploadToken },
    }),
    recFinRes,
  );
  assert.equal(recFinRes.statusCode, 502);

  const listReconRes = makeRes();
  await reconHandler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/storage/reconciliation',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    listReconRes,
  );
  assert.equal(listReconRes.statusCode, 200);
  const jobs = JSON.parse(listReconRes.body).data;
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].status, 'PENDING_CLEANUP');
  assert.equal(jobs[0].storageObjectPath, recSess.storageObjectPath);
});

test('Phase 11 Production API Routing Remediation: /api/compliance.ts entrypoint, Vercel rewrite resolution, 401 JSON unauthenticated, 200 authenticated status, and zero SPA interception', async () => {
  // 1. Canonical static Vercel Serverless Function entrypoint exists (no broken Next.js [...route].ts)
  const entrypointPath = path.join(ROOT, 'api/compliance.ts');
  const legacyCatchAllPath = path.join(ROOT, 'api/compliance/[...route].ts');
  assert.equal(fs.existsSync(entrypointPath), true, '/api/compliance.ts must exist');
  assert.equal(fs.existsSync(legacyCatchAllPath), false, 'legacy /api/compliance/[...route].ts must be removed');

  // 2. Verify vercel.json rewrite precedence and SPA fallback non-interception
  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.deepEqual(vercelJson.rewrites[0], {
    source: '/api/compliance/(.*)',
    destination: '/api/compliance?complianceRoute=$1',
  });
  const spaRule = vercelJson.rewrites[1];
  assert.equal(spaRule.destination, '/index.html');
  const spaRegex = new RegExp(`^${spaRule.source}$`);

  // API endpoints must NEVER match the SPA fallback
  for (const apiPath of [
    '/api',
    '/api/',
    '/api/compliance',
    '/api/compliance/',
    '/api/compliance/storage/status',
    '/api/compliance/storage/status/',
    '/api/compliance/documents/upload-sessions',
    '/api/compliance/documents/doc_1/download-ticket',
  ]) {
    assert.equal(spaRegex.test(apiPath), false, `SPA fallback must never intercept ${apiPath}`);
  }

  // Public & app routes must still match the SPA fallback
  for (const publicOrAppPath of [
    '/',
    '/platform',
    '/business-journey',
    '/business-growth-network',
    '/solutions',
    '/resources',
    '/about',
    '/privacy-policy',
    '/api-docs',
    '/auth/sign-in',
    '/app/compliance',
  ]) {
    assert.equal(spaRegex.test(publicOrAppPath), true, `SPA fallback must continue serving ${publicOrAppPath}`);
  }

  // 3. resolveComplianceRoutePath handles direct paths, Vercel rewritten query params, and routing headers
  const resolveCases = [
    {
      req: { url: '/api/compliance/storage/status', headers: {} },
      expected: 'storage/status',
    },
    {
      req: { url: '/api/compliance/storage/status/', headers: {} },
      expected: 'storage/status',
    },
    {
      req: { url: '/api/compliance?complianceRoute=storage%2Fstatus', headers: {} },
      expected: 'storage/status',
    },
    {
      req: { url: '/api/compliance?complianceRoute=storage&complianceRoute=status', headers: {} },
      expected: 'storage/status',
    },
    {
      req: { url: '/api/compliance?complianceRoute=documents%2Fdoc_1%2Fdownload&version=2&ticket=abc', headers: {} },
      expected: 'documents/doc_1/download',
    },
    {
      req: { url: '/api/compliance', headers: { 'x-invoke-path': '/api/compliance/storage/status' } },
      expected: 'storage/status',
    },
  ];
  for (const tc of resolveCases) {
    const parsedUrl = new URL(tc.req.url, 'https://vepari-ai.vercel.app');
    assert.equal(resolveComplianceRoutePath(tc.req, parsedUrl), tc.expected);
  }

  // 4. Actual /api/compliance.ts default handler returns HTTP 401 JSON (never HTML) for unauthenticated requests
  const { default: vercelEntrypointHandler } = await import('../api/compliance.ts');
  assert.equal(typeof vercelEntrypointHandler, 'function');

  for (const testUrl of [
    '/api/compliance/storage/status',
    '/api/compliance?complianceRoute=storage%2Fstatus',
    '/api/compliance?complianceRoute=storage&complianceRoute=status',
  ]) {
    const unauthRes = makeRes();
    await vercelEntrypointHandler(
      makeReq({ method: 'GET', url: testUrl, headers: { host: 'vepari-ai.vercel.app' } }),
      unauthRes,
    );
    assert.equal(unauthRes.statusCode, 401, `Unauthenticated ${testUrl} must return HTTP 401`);
    assert.equal(
      unauthRes.headers['Content-Type'] ?? unauthRes.headers['content-type'],
      'application/json; charset=utf-8',
      `Unauthenticated ${testUrl} must return JSON`,
    );
    const parsedBody = JSON.parse(unauthRes.body);
    assert.equal(parsedBody.error.code, 'UNAUTHENTICATED');
    assert.equal(unauthRes.body.includes('<!doctype html>'), false);
  }

  // 5. Authenticated request through Vercel-rewritten URL reaches real ComplianceService.getStorageStatus()
  const TEST_KEY_ID = '003routingtestkey0001';
  const TEST_SECRET = 'K003RoutingTestSecretDoNotUseInProd99';
  const fakeDb = createFakeFirestoreFetch();
  const fakeS3 = createFakeS3Client();
  const storageAdapter = new S3CompatibleComplianceStorageAdapter({
    endpoint: DEFAULT_B2_S3_ENDPOINT,
    region: DEFAULT_B2_S3_REGION,
    bucket: DEFAULT_B2_S3_BUCKET,
    accessKeyId: TEST_KEY_ID,
    secretAccessKey: TEST_SECRET,
    client: fakeS3.client,
    enableLiveProbe: true,
  });
  const handler = makeVaultHandler({
    store: new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher }),
    storageAdapter,
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  for (const rewrittenUrl of [
    '/api/compliance?complianceRoute=storage%2Fstatus',
    '/api/compliance?complianceRoute=storage&complianceRoute=status',
  ]) {
    const authRes = makeRes();
    await handler(
      makeReq({
        method: 'GET',
        url: rewrittenUrl,
        headers: {
          host: 'vepari-ai.vercel.app',
          authorization: 'Bearer valid-alice',
        },
      }),
      authRes,
    );
    assert.equal(authRes.statusCode, 200, `Authenticated ${rewrittenUrl} must reach storage/status handler`);
    const payload = JSON.parse(authRes.body);
    assert.equal(payload.data.provider, 'BACKBLAZE_B2_S3');
    assert.equal(payload.data.bucket, DEFAULT_B2_S3_BUCKET);
    assert.equal(payload.data.endpoint, DEFAULT_B2_S3_ENDPOINT);
    assert.equal(payload.data.region, DEFAULT_B2_S3_REGION);
    assert.equal(payload.data.connectivityStatus, 'CONNECTED');
    assert.equal(payload.data.ticketSigningConfigured, true);
    assert.equal(authRes.body.includes(TEST_SECRET), false);
    assert.equal(authRes.body.includes(TEST_KEY_ID), false);
  }

  // 6. User query parameters survive Vercel rewrite cleanly (e.g. countryCode=IN on /requirements)
  const reqsRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance?complianceRoute=requirements&countryCode=IN',
      headers: {
        host: 'vepari-ai.vercel.app',
        authorization: 'Bearer valid-alice',
      },
    }),
    reqsRes,
  );
  assert.equal(reqsRes.statusCode, 200);
  const reqsPayload = JSON.parse(reqsRes.body);
  assert.ok(Array.isArray(reqsPayload.data) && reqsPayload.data.length > 0);
  assert.ok(reqsPayload.data.every((r) => r.countryCode === 'IN'));
});

// ---------------------------------------------------------------------------
// Phase 11 Internal Functionality Completion Verification Tests (3A - 3N)
// ---------------------------------------------------------------------------

test('Phase 11 Completion (3A–3D): global 249-country registry, 36 India subdivisions, all 13 Indian portals, document catalog, and honest penalty provenance', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const handler = makeVaultHandler({
    store: repo,
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: createFakeStorageFetch().fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  // 1. Jurisdiction directory returns all 249 ISO countries + all 36 India states/UTs
  const jurRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/jurisdictions?countryCode=IN',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    jurRes,
  );
  assert.equal(jurRes.statusCode, 200);
  const jur = JSON.parse(jurRes.body).data;
  assert.equal(jur.totalCountriesSupported, 249);
  assert.equal(jur.selectedCountryCode, 'IN');
  assert.equal(jur.subdivisions.length, 36);
  assert.ok(jur.subdivisions.some((s) => s.code === 'IN-MH' && /Maharashtra/i.test(s.name)));

  // 2. All 13 required Indian government portals exist with verified HTTPS links, purpose, prerequisites
  const prtRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/portals?countryCode=IN',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    prtRes,
  );
  assert.equal(prtRes.statusCode, 200);
  const inPortals = JSON.parse(prtRes.body).data;
  assert.ok(inPortals.length >= 13, `Expected >= 13 Indian portals, got ${inPortals.length}`);
  const portalNames = inPortals.map((p) => `${p.portalId} ${p.name} ${p.officialUrl}`).join(' | ');
  for (const requiredPortal of [
    'mca.gov.in',
    'gst.gov.in',
    'incometax.gov.in',
    'udyamregistration.gov.in',
    'foscos.fssai.gov.in',
    'epfindia.gov.in',
    'esic.gov.in',
    'dgft.gov.in',
    'ipindia.gov.in',
    'startupindia.gov.in',
    'shramsuvidha.gov.in',
    'gem.gov.in',
    'nsws.gov.in',
  ]) {
    assert.ok(portalNames.includes(requiredPortal), `Missing required Indian portal: ${requiredPortal}`);
  }
  for (const p of inPortals) {
    assert.match(p.officialUrl, /^https:\/\//);
    assert.ok(typeof p.purpose === 'string' && p.purpose.length > 10);
    assert.ok(Array.isArray(p.prerequisites) && p.prerequisites.length > 0);
  }

  // 3. Curated requirements carry effectiveDate, deadline/renewal rules, versionHistory, and honest UNAVAILABLE penalty provenance
  const reqRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/requirements?countryCode=IN',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    reqRes,
  );
  assert.equal(reqRes.statusCode, 200);
  const inReqs = JSON.parse(reqRes.body).data;
  assert.ok(inReqs.length >= 14);
  for (const r of inReqs) {
    assert.equal(r.penaltyProvenance, 'UNAVAILABLE');
    assert.ok(typeof r.deadlineRule === 'string' && r.deadlineRule.length > 5);
    assert.ok(Array.isArray(r.versionHistory) && r.versionHistory.length >= 1);
  }

  // 4. Document preparation catalogue returns structured guides and non-legal template outlines
  const catRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/document-catalog?countryCode=IN',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    catRes,
  );
  assert.equal(catRes.statusCode, 200);
  const catalog = JSON.parse(catRes.body).data;
  assert.ok(catalog.length >= 5);
  assert.ok(catalog.every((t) => t.preparationInstructions.length > 0 && t.templateOutline.length > 0));
});

test('Phase 11 Completion (3B, 3E, 3F, 3G): profile versioning, deterministic applicability recalculation, checklist lifecycle/archive, and metadata vault', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const handler = makeVaultHandler({
    store: repo,
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: createFakeStorageFetch().fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  // 1. Create profile v1 (missing subdivision, solo founder, no food/export flags)
  const createProfRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/profiles',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        businessName: 'Kaveri Crafts',
        countryCode: 'IN',
        jurisdiction: 'India — National',
        entityType: 'SOLE_PROPRIETORSHIP',
        lifecycleStage: 'PRE_REGISTRATION',
        employeeBand: 'SOLO',
        annualTurnoverBand: 'UNDER_20L',
        currencyCode: 'INR',
        flags: ['MSME_ELIGIBILITY'],
      },
    }),
    createProfRes,
  );
  assert.equal(createProfRes.statusCode, 200);
  const profV1 = JSON.parse(createProfRes.body).data;
  assert.equal(profV1.versionNumber, 1);

  // Assess v1 -> flags missing state subdivision & marks food/export/company requirements NOT_APPLICABLE
  const assessV1Res = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/profiles/${profV1.profileId}/assess`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    assessV1Res,
  );
  assert.equal(assessV1Res.statusCode, 201);
  const assessV1 = JSON.parse(assessV1Res.body).data;
  assert.ok(assessV1.missingInformation.some((m) => /state|subdivision/i.test(m)));
  assert.ok(assessV1.notApplicableMatches.some((m) => m.requirementId === 'in_mca_incorporation'));
  assert.equal(
    assessV1.matches.find((m) => m.requirementId === 'in_fssai_licence')?.applicability,
    'CONDITIONAL_CHECK_REQUIRED',
  );

  // 2. Update same profile -> v2 with IN-MH subdivision, food + export flags, existing registrations
  const updateProfRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/profiles',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        profileId: profV1.profileId,
        businessName: 'Kaveri Gourmet Exports Pvt Ltd',
        countryCode: 'IN',
        jurisdiction: 'Maharashtra, India',
        subdivisionCode: 'IN-MH',
        localJurisdiction: 'Pune Municipal Corporation',
        operatingJurisdictions: ['Maharashtra', 'Gujarat'],
        entityType: 'PRIVATE_LIMITED',
        lifecycleStage: 'EARLY_OPERATION',
        businessActivity: 'Packaged food manufacturing and export',
        industryLabels: ['Food Processing', 'Exports'],
        employeeBand: 'SMALL_10_49',
        annualTurnoverBand: 'BETWEEN_1CR_5CR',
        currencyCode: 'INR',
        flags: ['MSME_ELIGIBILITY', 'FOOD_BUSINESS', 'EXPORTER', 'HAS_EMPLOYEES'],
        existingRegistrations: ['PAN', 'Udyam'],
      },
    }),
    updateProfRes,
  );
  assert.equal(updateProfRes.statusCode, 200);
  const profV2 = JSON.parse(updateProfRes.body).data;
  assert.equal(profV2.versionNumber, 2);

  // Verify immutable profile version history (2 snapshots) and cross-tenant isolation (Bob -> 403)
  const versRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/profiles/${profV1.profileId}/versions`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    versRes,
  );
  assert.equal(versRes.statusCode, 200);
  const versions = JSON.parse(versRes.body).data;
  assert.equal(versions.length, 2);

  const bobVersRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/profiles/${profV1.profileId}/versions`,
      headers: { authorization: 'Bearer valid-bob' },
    }),
    bobVersRes,
  );
  assert.equal(bobVersRes.statusCode, 403);

  // Re-assess v2 -> FSSAI & DGFT IEC move into LIKELY_APPLICABLE with triggeredByInputs
  const assessV2Res = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/profiles/${profV1.profileId}/assess`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    assessV2Res,
  );
  assert.equal(assessV2Res.statusCode, 201);
  const assessV2 = JSON.parse(assessV2Res.body).data;
  const fssaiMatch = assessV2.matches.find((m) => m.requirementId === 'in_fssai_licence');
  assert.equal(fssaiMatch?.applicability, 'LIKELY_APPLICABLE');
  assert.ok(Array.isArray(fssaiMatch?.triggeredByInputs) && fssaiMatch.triggeredByInputs.length > 0);

  // 3. Dynamic checklist generation -> custom item -> assignee/evidence/doc link -> archive/restore
  const chkRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/checklists',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        profileId: profV1.profileId,
        title: 'Kaveri Export Readiness',
        countryCode: 'IN',
        includeConditional: true,
      },
    }),
    chkRes,
  );
  assert.equal(chkRes.statusCode, 201);
  const createdChk = JSON.parse(chkRes.body).data;
  assert.ok(createdChk.items.some((i) => Array.isArray(i.requiredDocuments) && i.requiredDocuments.length > 0));

  // Metadata vault record linked to checklist
  const docRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/documents',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'Premises Rent NOC',
        category: 'LICENCE',
        fileName: 'premises-noc.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 120000,
        checklistId: createdChk.checklist.checklistId,
        renewalRequired: true,
        preparationNotes: 'Notarised landlord NOC + latest utility bill.',
        visibility: 'PRIVATE',
      },
    }),
    docRes,
  );
  assert.equal(docRes.statusCode, 201);
  const doc = JSON.parse(docRes.body).data;
  assert.equal(doc.storageProvider, 'METADATA_ONLY');
  assert.equal(doc.renewalRequired, true);

  // Update checklist item with READY_TO_FILE -> COMPLETED, assignee, evidence, linkedDocId
  const patchItemRes = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/checklists/${createdChk.checklist.checklistId}/items/${createdChk.items[0].itemId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        status: 'COMPLETED',
        assigneeName: 'Ananya Rao',
        completionEvidence: 'Verified against official portal acknowledgement',
        linkedDocId: doc.docId,
      },
    }),
    patchItemRes,
  );
  assert.equal(patchItemRes.statusCode, 200);
  const patchedItem = JSON.parse(patchItemRes.body).data;
  assert.equal(patchedItem.item.assigneeName, 'Ananya Rao');
  assert.equal(patchedItem.item.linkedDocId, doc.docId);
  assert.equal(patchedItem.checklist.completedItems, 1);

  // Archive and restore checklist + tenant isolation check
  const bobArchiveChk = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/checklists/${createdChk.checklist.checklistId}`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { status: 'ARCHIVED' },
    }),
    bobArchiveChk,
  );
  assert.equal(bobArchiveChk.statusCode, 403);

  const archiveChkRes = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/checklists/${createdChk.checklist.checklistId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { status: 'ARCHIVED' },
    }),
    archiveChkRes,
  );
  assert.equal(archiveChkRes.statusCode, 200);
  assert.equal(JSON.parse(archiveChkRes.body).data.status, 'ARCHIVED');
});

test('Phase 11 Completion (3H, 3I, 3J): renewals history + persisted in-app notifications, filings REJECTED + statusHistory, and recurring calendar deadlines', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const handler = makeVaultHandler({
    store: repo,
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: createFakeStorageFetch().fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  // 1. Renewal creation (due soon triggers persisted in-app notification) + mark RENEWED appends renewalHistory
  const renCreateRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/renewals',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        category: 'LICENCE_RENEWAL',
        title: 'FSSAI State Licence',
        expiryDate: '2026-12-30',
        reminderDaysBefore: 60,
        reminderScheduleDays: [60, 30, 7],
        checklistSteps: ['Check fee schedule on FoSCoS', 'Upload annual return'],
      },
    }),
    renCreateRes,
  );
  assert.equal(renCreateRes.statusCode, 201);
  const ren = JSON.parse(renCreateRes.body).data;
  assert.equal(ren.category, 'LICENCE_RENEWAL');
  assert.deepEqual(ren.reminderScheduleDays, [60, 30, 7]);

  const renRenewedRes = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/renewals/${ren.renewalId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        status: 'RENEWED',
        expiryDate: '2027-12-30',
        renewalNote: 'Renewed via FoSCoS ref #2026-998',
      },
    }),
    renRenewedRes,
  );
  assert.equal(renRenewedRes.statusCode, 200);
  const renewed = JSON.parse(renRenewedRes.body).data;
  assert.equal(renewed.status, 'RENEWED');
  assert.equal(renewed.renewalHistory.length, 1);
  assert.equal(renewed.renewalHistory[0].previousExpiryDate, '2026-12-30');
  assert.equal(renewed.renewalHistory[0].nextExpiryDate, '2027-12-30');

  // 2. Filing application -> REJECTED with rejectionReason -> statusHistory recorded + notification persisted
  const filRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/filings',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        recordType: 'APPLICATION',
        filingCategory: 'FOOD_SAFETY',
        title: 'FSSAI Modification Application',
        authorityName: 'FSSAI',
        portalUrl: 'https://foscos.fssai.gov.in/',
        followUpDate: '2027-01-10',
        expectedResponseDate: '2027-01-20',
        requiredDocuments: ['Layout Plan', 'Water Test Report'],
        status: 'SUBMITTED_BY_USER',
        referenceNumber: 'FOSCOS-2026-77',
      },
    }),
    filRes,
  );
  assert.equal(filRes.statusCode, 201);
  const fil = JSON.parse(filRes.body).data;
  assert.equal(fil.recordType, 'APPLICATION');
  assert.equal(fil.statusHistory.length, 1);

  const filRejRes = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/filings/${fil.filingId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        status: 'REJECTED',
        rejectionReason: 'Updated water test report older than 6 months.',
        statusNote: 'Need fresh NABL lab report',
      },
    }),
    filRejRes,
  );
  assert.equal(filRejRes.statusCode, 200);
  const filRej = JSON.parse(filRejRes.body).data;
  assert.equal(filRej.status, 'REJECTED');
  assert.equal(filRej.statusHistory.length, 2);
  assert.match(filRej.rejectionReason, /water test report/i);

  // 3. Recurring monthly deadline auto-spawns next occurrence when COMPLETED
  const ddlRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/deadlines',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        title: 'GSTR-3B Monthly Filing',
        dueDate: '2027-01-31',
        category: 'TAX',
        priority: 'HIGH',
        recurrence: 'MONTHLY',
        reminderDaysBefore: 5,
      },
    }),
    ddlRes,
  );
  assert.equal(ddlRes.statusCode, 201);
  const ddl = JSON.parse(ddlRes.body).data;

  const completeDdlRes = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/deadlines/${ddl.deadlineId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { status: 'COMPLETED' },
    }),
    completeDdlRes,
  );
  assert.equal(completeDdlRes.statusCode, 200);
  const completedDdl = JSON.parse(completeDdlRes.body).data;
  assert.equal(completedDdl.status, 'COMPLETED');
  assert.ok(completedDdl.completedAt);
  assert.ok(completedDdl.nextRecurringDeadline);
  // UTC month-end clamp: Jan 31 -> Feb 28, 2027
  assert.equal(completedDdl.nextRecurringDeadline.dueDate, '2027-02-28');

  // 4. Persisted in-app notifications list, read/dismiss update, and Bob tenant isolation (403)
  const ntfListRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/notifications',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    ntfListRes,
  );
  assert.equal(ntfListRes.statusCode, 200);
  const ntfs = JSON.parse(ntfListRes.body).data;
  assert.ok(ntfs.length >= 2);
  assert.ok(ntfs.every((n) => n.deliveryChannel === 'IN_APP_ONLY'));

  const bobNtfPatch = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/notifications/${ntfs[0].notificationId}`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { read: true },
    }),
    bobNtfPatch,
  );
  assert.equal(bobNtfPatch.statusCode, 403);

  const aliceNtfPatch = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/notifications/${ntfs[0].notificationId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { read: true, dismissed: true },
    }),
    aliceNtfPatch,
  );
  assert.equal(aliceNtfPatch.statusCode, 200);
  assert.equal(JSON.parse(aliceNtfPatch.body).data.read, true);
  assert.equal(JSON.parse(aliceNtfPatch.body).data.dismissed, true);
});

test('Phase 11 Completion (3K, 3L, 3M, 3N): regulatory change relevance & review, referrals directory (zero fake practitioners) & tracker, profile-aware AI helper, and 12-tab UI hygiene', async () => {
  const fakeDb = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({ fetcher: fakeDb.fetcher });
  const handler = makeVaultHandler({
    store: repo,
    storageAdapter: new FirebaseStorageRestAdapter({ bucket: 'test.firebasestorage.app', fetcher: createFakeStorageFetch().fetcher }),
    ticketService: new DownloadTicketService(VALID_32B_SECRET),
  });

  // Create Alice's profile
  const profRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/profiles',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        businessName: 'Narmada Agro Pvt Ltd',
        countryCode: 'IN',
        jurisdiction: 'Gujarat, India',
        subdivisionCode: 'IN-GJ',
        entityType: 'PRIVATE_LIMITED',
        lifecycleStage: 'GROWTH',
        employeeBand: 'SMALL_10_49',
        annualTurnoverBand: 'BETWEEN_1CR_5CR',
        currencyCode: 'INR',
        flags: ['FOOD_BUSINESS', 'TAXABLE_SUPPLIES'],
      },
    }),
    profRes,
  );
  const profile = JSON.parse(profRes.body).data;

  // 1. Assessed regulatory changes with Phase 03 portals + persisted per-user review
  const chgRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: `/api/compliance/regulatory-changes/assessed?countryCode=IN&profileId=${profile.profileId}`,
      headers: { authorization: 'Bearer valid-alice' },
    }),
    chgRes,
  );
  assert.equal(chgRes.statusCode, 200);
  const chgData = JSON.parse(chgRes.body).data;
  assert.ok(chgData.changes.length >= 3);
  assert.ok(chgData.phase03PolicyPortals.length > 0);
  assert.match(chgData.monitoringFeedDisclosure, /deferred/i);
  assert.ok(chgData.changes.some((c) => c.businessRelevance === 'HIGH'));

  const targetChangeId = chgData.changes[0].changeId;
  const revRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: `/api/compliance/regulatory-changes/${targetChangeId}/review`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { reviewStatus: 'UNDER_REVIEW', impactNotes: 'Reviewing with finance team before next filing.' },
    }),
    revRes,
  );
  assert.equal(revRes.statusCode, 200);
  assert.equal(JSON.parse(revRes.body).data.reviewStatus, 'UNDER_REVIEW');

  // Re-fetch confirms review persisted for Alice and NOT leaked to Bob
  const chgReloadAlice = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/regulatory-changes/assessed?countryCode=IN',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    chgReloadAlice,
  );
  const aliceReviewed = JSON.parse(chgReloadAlice.body).data.changes.find((c) => c.changeId === targetChangeId);
  assert.equal(aliceReviewed.reviewStatus, 'UNDER_REVIEW');

  const chgReloadBob = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/regulatory-changes/assessed?countryCode=IN',
      headers: { authorization: 'Bearer valid-bob' },
    }),
    chgReloadBob,
  );
  const bobReviewed = JSON.parse(chgReloadBob.body).data.changes.find((c) => c.changeId === targetChangeId);
  assert.equal(bobReviewed.reviewStatus, 'NEW');

  // 2. Referral directory (zero fake practitioners, real Phase 09 & Phase 10 data) + referral lifecycle & tenant isolation
  const dirRes = makeRes();
  await handler(
    makeReq({
      method: 'GET',
      url: '/api/compliance/referrals/directory',
      headers: { authorization: 'Bearer valid-alice' },
    }),
    dirRes,
  );
  assert.equal(dirRes.statusCode, 200);
  const refDir = JSON.parse(dirRes.body).data;
  assert.equal(refDir.externalVerificationStatus, 'DEFERRED_NOT_CONFIGURED');
  assert.ok(refDir.professionalCategories.length >= 6);
  assert.ok(refDir.curatedNetworkOrganisations.length > 0);
  assert.ok(refDir.mentorshipCategories.length > 0);

  const createRefRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/referrals',
      headers: { authorization: 'Bearer valid-alice' },
      body: {
        category: 'CHARTERED_ACCOUNTANT',
        contactName: 'Independent GST Consultant (User Contact)',
        connectionSource: 'USER_RECORDED',
        verificationStatus: 'USER_RECORDED',
        status: 'REQUESTED',
        followUpDate: '2027-01-15',
        notes: 'Quarterly GST reconciliation query',
      },
    }),
    createRefRes,
  );
  assert.equal(createRefRes.statusCode, 201);
  const referral = JSON.parse(createRefRes.body).data;

  const bobRefPatch = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/referrals/${referral.referralId}`,
      headers: { authorization: 'Bearer valid-bob' },
      body: { status: 'CONNECTED' },
    }),
    bobRefPatch,
  );
  assert.equal(bobRefPatch.statusCode, 403);

  const aliceRefPatch = makeRes();
  await handler(
    makeReq({
      method: 'PATCH',
      url: `/api/compliance/referrals/${referral.referralId}`,
      headers: { authorization: 'Bearer valid-alice' },
      body: { status: 'CONNECTED', statusNote: 'Initial call scheduled' },
    }),
    aliceRefPatch,
  );
  assert.equal(aliceRefPatch.statusCode, 200);
  assert.equal(JSON.parse(aliceRefPatch.body).data.statusHistory.length, 2);

  // 3. Profile-aware deterministic AI compliance assistance + cross-tenant profileId protection
  const bobAiRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/ai-assist',
      headers: { authorization: 'Bearer valid-bob' },
      body: { prompt: 'Explain my GST and FSSAI steps', profileId: profile.profileId },
    }),
    bobAiRes,
  );
  assert.equal(bobAiRes.statusCode, 403);

  const aliceAiRes = makeRes();
  await handler(
    makeReq({
      method: 'POST',
      url: '/api/compliance/ai-assist',
      headers: { authorization: 'Bearer valid-alice' },
      body: { prompt: 'Explain my GST and FSSAI filing steps', profileId: profile.profileId },
    }),
    aliceAiRes,
  );
  assert.equal(aliceAiRes.statusCode, 200);
  const aiData = JSON.parse(aliceAiRes.body).data;
  assert.equal(aiData.liveGenerativeAiStatus, 'UNAVAILABLE_NOT_CONFIGURED');
  assert.equal(aiData.profileContextUsed.profileId, profile.profileId);
  assert.ok(aiData.applicabilityExplanations.length > 0);
  assert.ok(aiData.filingProcessSummary.length >= 4);
  assert.match(aiData.verifiedVsUnverifiedNotice, /UNAVAILABLE/);
  assert.match(aiData.disclaimer, /does NOT provide legal advice/i);

  // 4. Static UI verification: all 12 workspace tabs, deferred B2 disclosure, no unsafe DOM patterns
  const helpersSrc = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/components/compliance/complianceUiHelpers.ts'),
    'utf8',
  );
  for (const tabId of [
    'overview',
    'profile',
    'requirements',
    'checklists',
    'vault',
    'renewals',
    'portals',
    'filings',
    'calendar',
    'changes',
    'referrals',
    'assistance',
  ]) {
    assert.match(helpersSrc, new RegExp(`id:\\s*'${tabId}'`), `Missing compliance workspace tab: ${tabId}`);
  }
  const complianceUiFiles = fs.readdirSync(path.join(ROOT, 'apps/web/src/components/compliance'));
  for (const file of complianceUiFiles) {
    const content = fs.readFileSync(path.join(ROOT, 'apps/web/src/components/compliance', file), 'utf8');
    assert.doesNotMatch(content, /window\.alert|window\.confirm|dangerouslySetInnerHTML/);
  }
  const vaultPanelSrc = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/components/compliance/ComplianceChecklistsAndVaultPanels.tsx'),
    'utf8',
  );
  assert.match(vaultPanelSrc, /External Binary Storage Transfer \(Backblaze B2\) Deferred/);
});

test('Phase 11 Production API Error Remediation: Vercel rewrite forwarding, trailing slashes, 405 Method Not Allowed, malformed payloads, pre-parsed req.body, and Firestore error surfacing', async () => {
  const { ComplianceError } = await import('../server/compliance/dist/index.js');
  const makeTestVerifyCaller = () => async (authHeader) => {
    if (!authHeader || !authHeader.startsWith('Bearer valid-')) {
      throw new ComplianceError({ code: 'UNAUTHENTICATED', message: 'Valid Firebase ID token required.' }, 401);
    }
    const token = authHeader.slice('Bearer '.length);
    if (token === 'valid-unverified') {
      throw new ComplianceError({ code: 'EMAIL_NOT_VERIFIED', message: 'Verified email required.' }, 403);
    }
    return {
      caller: {
        uid: token === 'valid-bob' ? 'uid_bob' : 'uid_alice',
        email: token === 'valid-bob' ? 'bob@example.com' : 'alice@example.com',
        emailVerified: true,
        projectId: 'gen-lang-client-0356651259',
        authTime: 1,
        issuedAt: 1,
        expiresAt: 9999999999,
      },
      idToken: token,
    };
  };
  const { fetcher } = createFakeFirestoreFetch();
  const repo = new FirestoreRestComplianceRepository({ fetcher });
  const service = new ComplianceService({ store: repo });
  const handler = createComplianceApiHandler({
    service,
    verifyCaller: makeTestVerifyCaller(),
  });

  // A. Verify resolveComplianceRoutePath across direct paths, trailing slashes, double slashes,
  //    Vercel ?complianceRoute=$1, x-now-route-matches, and x-vercel-original-path
  const routeCases = [
    { req: { url: '/api/compliance/summary', headers: {} }, expected: 'summary' },
    { req: { url: '/api/compliance/summary/', headers: {} }, expected: 'summary' },
    { req: { url: '/api/compliance/profiles//p_1/versions/', headers: {} }, expected: 'profiles/p_1/versions' },
    { req: { url: '/api/compliance?complianceRoute=summary%2F', headers: {} }, expected: 'summary' },
    {
      req: { url: '/api/compliance?complianceRoute=regulatory-changes%2Fassessed&countryCode=IN', headers: {} },
      expected: 'regulatory-changes/assessed',
    },
    {
      req: {
        url: '/api/compliance?countryCode=IN',
        headers: { 'x-now-route-matches': 'complianceRoute=regulatory-changes%2Fassessed' },
      },
      expected: 'regulatory-changes/assessed',
    },
    {
      req: {
        url: '/api/compliance',
        headers: { 'x-now-route-matches': '1=profiles%2Fp_1%2Fassess' },
      },
      expected: 'profiles/p_1/assess',
    },
    {
      req: {
        url: '/api/compliance',
        headers: { 'x-vercel-original-path': '/api/compliance/referrals/directory/' },
      },
      expected: 'referrals/directory',
    },
  ];
  for (const tc of routeCases) {
    const parsed = new URL(tc.req.url, 'https://vepari-ai.vercel.app');
    assert.equal(resolveComplianceRoutePath(tc.req, parsed), tc.expected);
  }

  // A2. Every core GET endpoint succeeds with HTTP 200 JSON under BOTH direct path and Vercel ?complianceRoute=$1 (including trailing slash)
  const getEndpoints = [
    'summary',
    'cross-pillar',
    'jurisdictions',
    'requirements',
    'portals',
    'document-catalog',
    'regulatory-changes',
    'regulatory-changes/assessed',
    'profiles',
    'checklists',
    'documents',
    'renewals',
    'filings',
    'deadlines',
    'notifications',
    'referrals/directory',
    'referrals',
    'storage/status',
    'storage/reconciliation',
  ];
  const getHeader = (res, name) => {
    const target = name.toLowerCase();
    for (const [k, v] of Object.entries(res.headers ?? {})) {
      if (k.toLowerCase() === target) return String(v);
    }
    return '';
  };

  for (const ep of getEndpoints) {
    for (const url of [
      `/api/compliance/${ep}`,
      `/api/compliance/${ep}/`,
      `/api/compliance?complianceRoute=${encodeURIComponent(ep)}`,
      `/api/compliance?complianceRoute=${encodeURIComponent(`${ep}/`)}`,
    ]) {
      const res = makeRes();
      await handler(
        makeReq({ method: 'GET', url, headers: { authorization: 'Bearer valid-alice' } }),
        res,
      );
      assert.equal(res.statusCode, 200, `Expected HTTP 200 for ${url}, got ${res.statusCode}: ${res.body}`);
      assert.match(getHeader(res, 'content-type'), /application\/json/i);
      const parsed = JSON.parse(res.body);
      assert.ok('data' in parsed && parsed.data !== undefined, `Expected { data } envelope for ${url}`);
    }
  }

  // Calendar .ics export succeeds via both direct path and Vercel rewrite
  for (const url of ['/api/compliance/calendar.ics', '/api/compliance?complianceRoute=calendar.ics']) {
    const res = makeRes();
    await handler(
      makeReq({ method: 'GET', url, headers: { authorization: 'Bearer valid-alice' } }),
      res,
    );
    assert.equal(res.statusCode, 200);
    assert.match(getHeader(res, 'content-type'), /text\/calendar/i);
    assert.ok(res.body.includes('BEGIN:VCALENDAR'));
  }

  // OPTIONS preflight from same origin returns 204 No Content with empty body; untrusted origin returns 403
  const optRes = makeRes();
  await handler(
    makeReq({
      method: 'OPTIONS',
      url: '/api/compliance/summary',
      headers: { host: 'vepari-ai.vercel.app', origin: 'https://vepari-ai.vercel.app' },
    }),
    optRes,
  );
  assert.equal(optRes.statusCode, 204);
  assert.equal(optRes.body, '');

  const badOptRes = makeRes();
  await handler(
    makeReq({
      method: 'OPTIONS',
      url: '/api/compliance/summary',
      headers: { host: 'vepari-ai.vercel.app', origin: 'https://untrusted.example' },
    }),
    badOptRes,
  );
  assert.equal(badOptRes.statusCode, 403);
  assert.equal(JSON.parse(badOptRes.body).error.code, 'ORIGIN_FORBIDDEN');

  // D. Missing / unknown endpoints return JSON 404 NOT_FOUND (never HTML, never 200)
  for (const badUrl of [
    '/api/compliance',
    '/api/compliance/',
    '/api/compliance/non-existent-endpoint',
    '/api/compliance?complianceRoute=does-not-exist',
  ]) {
    const res = makeRes();
    await handler(
      makeReq({ method: 'GET', url: badUrl, headers: { authorization: 'Bearer valid-alice' } }),
      res,
    );
    assert.equal(res.statusCode, 404, `Expected 404 for ${badUrl}`);
    assert.match(getHeader(res, 'content-type'), /application\/json/i);
    const body = JSON.parse(res.body);
    assert.equal(body.error.code, 'NOT_FOUND');
  }

  // E. Valid registered endpoints called with unsupported HTTP method return JSON 405 METHOD_NOT_ALLOWED + Allow header
  const wrongMethodCases = [
    { method: 'POST', url: '/api/compliance/summary', allow: /GET/ },
    { method: 'GET', url: '/api/compliance/ai-assist', allow: /POST/ },
    { method: 'DELETE', url: '/api/compliance/profiles', allow: /GET, POST/ },
    { method: 'PUT', url: '/api/compliance/calendar.ics', allow: /GET/ },
  ];
  for (const tc of wrongMethodCases) {
    const res = makeRes();
    await handler(
      makeReq({ method: tc.method, url: tc.url, headers: { authorization: 'Bearer valid-alice' } }),
      res,
    );
    assert.equal(res.statusCode, 405, `Expected 405 for ${tc.method} ${tc.url}, got ${res.statusCode}`);
    assert.match(getHeader(res, 'content-type'), /application\/json/i);
    assert.match(getHeader(res, 'allow'), tc.allow);
    const body = JSON.parse(res.body);
    assert.equal(body.error.code, 'METHOD_NOT_ALLOWED');
  }

  // G1. Malformed JSON payload returns 400 VALIDATION_ERROR
  const badJsonReq = Readable.from([Buffer.from('{ invalid json', 'utf8')]);
  badJsonReq.method = 'POST';
  badJsonReq.url = '/api/compliance/ai-assist';
  badJsonReq.headers = {
    authorization: 'Bearer valid-alice',
    'content-type': 'application/json',
  };
  const badJsonRes = makeRes();
  await handler(badJsonReq, badJsonRes);
  assert.equal(badJsonRes.statusCode, 400);
  assert.equal(JSON.parse(badJsonRes.body).error.code, 'VALIDATION_ERROR');

  // G2. Pre-parsed req.body (Vercel Node runtime where stream is already consumed) works cleanly
  const preParsedReq = Readable.from([]);
  preParsedReq.resume();
  await new Promise((resolve) => preParsedReq.on('end', resolve));
  preParsedReq.method = 'POST';
  preParsedReq.url = '/api/compliance?complianceRoute=ai-assist';
  preParsedReq.headers = {
    authorization: 'Bearer valid-alice',
    'content-type': 'application/json',
  };
  preParsedReq.body = { prompt: 'Summarize GST registration steps', countryCode: 'IN' };
  const preParsedRes = makeRes();
  await handler(preParsedReq, preParsedRes);
  assert.equal(preParsedRes.statusCode, 200);
  assert.ok(JSON.parse(preParsedRes.body).data.disclaimer);

  // F. Auth failures remain clearly distinguishable from routing errors
  const unauthRes = makeRes();
  await handler(makeReq({ method: 'GET', url: '/api/compliance/summary' }), unauthRes);
  assert.equal(unauthRes.statusCode, 401);
  assert.equal(JSON.parse(unauthRes.body).error.code, 'UNAUTHENTICATED');

  const unverifiedRes = makeRes();
  await handler(
    makeReq({ method: 'GET', url: '/api/compliance/summary', headers: { authorization: 'Bearer valid-unverified' } }),
    unverifiedRes,
  );
  assert.equal(unverifiedRes.statusCode, 403);
  assert.equal(JSON.parse(unverifiedRes.body).error.code, 'EMAIL_NOT_VERIFIED');

  // H. Firestore failure surfaces structured JSON error (502 STORE_ERROR / 403 FORBIDDEN)
  const failingStoreHandler = createComplianceApiHandler({
    service: new ComplianceService({
      store: new FirestoreRestComplianceRepository({
        fetcher: async () => ({
          ok: false,
          status: 503,
          text: async () => 'Firestore temporarily unavailable',
        }),
      }),
    }),
    verifyCaller: makeTestVerifyCaller(),
  });
  const fsErrRes = makeRes();
  await failingStoreHandler(
    makeReq({ method: 'GET', url: '/api/compliance/profiles', headers: { authorization: 'Bearer valid-alice' } }),
    fsErrRes,
  );
  assert.equal(fsErrRes.statusCode, 502);
  assert.equal(JSON.parse(fsErrRes.body).error.code, 'STORE_ERROR');

  const deniedStoreHandler = createComplianceApiHandler({
    service: new ComplianceService({
      store: new FirestoreRestComplianceRepository({
        fetcher: async () => ({
          ok: false,
          status: 403,
          text: async () =>
            JSON.stringify({
              error: {
                code: 403,
                status: 'PERMISSION_DENIED',
                message: 'Missing or insufficient permissions.',
              },
            }),
        }),
      }),
    }),
    verifyCaller: makeTestVerifyCaller(),
  });
  const fsDeniedRes = makeRes();
  await deniedStoreHandler(
    makeReq({ method: 'GET', url: '/api/compliance/profiles', headers: { authorization: 'Bearer valid-alice' } }),
    fsDeniedRes,
  );
  assert.equal(fsDeniedRes.statusCode, 403);
  assert.equal(JSON.parse(fsDeniedRes.body).error.code, 'FORBIDDEN');
});

test('Phase 11 Frontend Compliance Response Parser: eliminates false HTTP 200 errors, classifies HTML/404/405/401/empty/malformed responses, and normalizes paths', async () => {
  const {
    ComplianceApiError,
    normalizeComplianceClientPath,
    parseComplianceApiResponse,
    requireCompliancePathId,
  } = await import('../apps/web/src/services/compliance/complianceResponseParser.ts');

  const makeMockRes = (status, body, contentType = 'application/json; charset=utf-8') => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(contentType ? { 'content-type': contentType } : {}),
    text: async () => body,
  });

  // B. Valid HTTP 200 JSON responses (including empty array, null, false, summary object) MUST succeed
  assert.deepEqual(
    await parseComplianceApiResponse(makeMockRes(200, JSON.stringify({ data: [] })), '/api/compliance/profiles'),
    [],
  );
  assert.deepEqual(
    await parseComplianceApiResponse(
      makeMockRes(200, JSON.stringify({ data: { profilesCount: 0 } })),
      '/api/compliance/summary',
    ),
    { profilesCount: 0 },
  );
  assert.equal(
    await parseComplianceApiResponse(makeMockRes(200, JSON.stringify({ data: false })), '/api/compliance/check'),
    false,
  );
  assert.equal(
    await parseComplianceApiResponse(makeMockRes(200, JSON.stringify({ data: null })), '/api/compliance/check'),
    null,
  );

  // C. Unexpected HTML responses (HTTP 200 SPA fallback & HTTP 404 HTML) are classified as HTML_RESPONSE — never "Compliance API request failed (200)"
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(200, '<!doctype html><html><body>VEPARI AI</body></html>', 'text/html; charset=utf-8'),
        '/api/compliance/summary',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'HTML_RESPONSE');
      assert.equal(err.code, 'UNEXPECTED_HTML_RESPONSE');
      assert.equal(err.status, 200);
      assert.doesNotMatch(err.message, /Compliance API request failed \(200\)/);
      assert.match(err.message, /HTML page instead of JSON/i);
      return true;
    },
  );
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(404, '<!doctype html><html><body>404 Route Unavailable</body></html>', 'text/html'),
        '/api/compliance/missing',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'HTML_RESPONSE');
      assert.equal(err.status, 404);
      return true;
    },
  );

  // D. 404 responses (both JSON and Vercel plain-text NOT_FOUND) are classified as NOT_FOUND with endpoint context
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(404, 'The page could not be found\n\nNOT_FOUND', 'text/plain; charset=utf-8'),
        '/api/compliance/summary',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'NOT_FOUND');
      assert.equal(err.status, 404);
      assert.doesNotMatch(err.message, /Compliance API request failed \(404\)/);
      assert.match(err.message, /\/api\/compliance\/summary/);
      return true;
    },
  );
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(404, JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Compliance profile not found.' } })),
        '/api/compliance/profiles/missing',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'NOT_FOUND');
      assert.equal(err.message, 'Compliance profile not found.');
      return true;
    },
  );

  // E. 405 Method Not Allowed
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(405, JSON.stringify({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method POST is not allowed on /api/compliance/summary.' } })),
        '/api/compliance/summary',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'METHOD_NOT_ALLOWED');
      assert.equal(err.status, 405);
      return true;
    },
  );

  // F. 401 & 403 Auth errors remain clearly classified as AUTH
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(401, JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Missing or invalid Bearer Firebase ID token.' } })),
        '/api/compliance/summary',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'AUTH');
      assert.equal(err.code, 'UNAUTHENTICATED');
      return true;
    },
  );
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(403, JSON.stringify({ error: { code: 'EMAIL_NOT_VERIFIED', message: 'Verified email required.' } })),
        '/api/compliance/summary',
      ),
    (err) => {
      assert.ok(err instanceof ComplianceApiError);
      assert.equal(err.kind, 'AUTH');
      assert.equal(err.code, 'EMAIL_NOT_VERIFIED');
      return true;
    },
  );

  // G. Empty body, application error inside HTTP 200, missing data key, unexpected Content-Type, path normalization
  await assert.rejects(
    () => parseComplianceApiResponse(makeMockRes(200, '', 'application/json'), '/api/compliance/summary'),
    (err) => err instanceof ComplianceApiError && err.kind === 'EMPTY_RESPONSE',
  );
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(200, JSON.stringify({ error: { code: 'STORE_ERROR', message: 'Backend issue.' } })),
        '/api/compliance/summary',
      ),
    (err) => err instanceof ComplianceApiError && err.kind === 'APPLICATION_ERROR' && err.message === 'Backend issue.',
  );
  await assert.rejects(
    () => parseComplianceApiResponse(makeMockRes(200, JSON.stringify({ ok: true })), '/api/compliance/summary'),
    (err) => err instanceof ComplianceApiError && err.kind === 'INVALID_JSON' && err.code === 'INVALID_ENVELOPE',
  );
  await assert.rejects(
    () =>
      parseComplianceApiResponse(
        makeMockRes(200, JSON.stringify({ data: [] }), 'text/plain; charset=utf-8'),
        '/api/compliance/summary',
      ),
    (err) => err instanceof ComplianceApiError && err.kind === 'INVALID_JSON' && err.code === 'UNEXPECTED_CONTENT_TYPE',
  );

  assert.equal(normalizeComplianceClientPath('/summary/'), 'summary');
  assert.equal(normalizeComplianceClientPath('//profiles//p_1/versions/?foo=bar'), 'profiles/p_1/versions?foo=bar');
  assert.equal(requireCompliancePathId(' prof_1 ', 'profileId'), 'prof_1');
  assert.throws(
    () => requireCompliancePathId('   ', 'profileId'),
    (err) => err instanceof ComplianceApiError && err.code === 'VALIDATION_ERROR',
  );

  // I. Verify ComplianceDashboardWorkspace uses Promise.allSettled with deduplicated errors and no reload loop
  const workspaceSrc = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/components/compliance/ComplianceDashboardWorkspace.tsx'),
    'utf8',
  );
  assert.match(workspaceSrc, /Promise\.allSettled/);
  assert.match(workspaceSrc, /changesProfileIdRef/);
  assert.doesNotMatch(
    workspaceSrc,
    /useCallback\([\s\S]*?\}, \[countryFilter, emailVerified, selectedChecklistId, changesProfileId\]\)/,
  );
});






