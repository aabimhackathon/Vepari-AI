import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { edpRepository } from '../server/edp/dist/store/edpRepository.js';
import { edpService } from '../server/edp/dist/services/edpService.js';
import { EndpointRateLimiter } from '../server/edp/dist/security/edpSecurity.js';
import { handleEdpApiRequest } from '../server/edp/dist/routes/edpHttpHandlers.js';

const REPO_ROOT = process.cwd();

test('Phase 07 (A): EDP Programmes catalog contains global and national tracks', () => {
  const progs = edpRepository.listProgrammes();
  assert.ok(progs.length >= 4);
  const gedp = edpRepository.getProgramme('prog-global-edp-2026');
  assert.ok(gedp);
  assert.equal(gedp.targetDemographic, 'FIRST_TIME_FOUNDER');
});

test('Phase 07 (B): Authoritative 15 curriculum modules exist with correct sequencing', () => {
  const modules = edpRepository.listModules();
  assert.equal(modules.length, 15);
  assert.equal(modules[0].moduleNumber, 1);
  assert.equal(modules[14].moduleNumber, 15);
  assert.equal(modules[0].title, 'Entrepreneurial Mindset & Opportunity Discovery');
  assert.equal(modules[14].title, 'Scale-Up Strategy & Long-Term Governance');
});

test('Phase 07 (C): Readiness Assessment & TNA computes normalized score and recommendations', async () => {
  const submission = await edpService.submitReadinessAssessment('user-test-1', [
    { questionId: 'q1', selectedOptionId: 'opt-1', scoreValue: 4 },
    { questionId: 'q2', selectedOptionId: 'opt-2', scoreValue: 3 },
    { questionId: 'q3', selectedOptionId: 'opt-1', scoreValue: 5 },
  ], {
    fullName: 'Test Entrepreneur',
    targetDemographic: 'FIRST_TIME_FOUNDER',
  });

  assert.equal(submission.userId, 'user-test-1');
  assert.ok(submission.totalScore >= 10 && submission.totalScore <= 100);
  assert.ok(submission.recommendedModules.length >= 1);
  assert.ok(submission.summaryAnalysis.includes('readiness score'));

  const profile = edpRepository.getProfile('user-test-1');
  assert.ok(profile);
  assert.equal(profile.fullName, 'Test Entrepreneur');
});

test('Phase 07 (D): Cohort enrollment and participant tracking', async () => {
  const part = await edpService.enrollProgramme('user-test-2', 'prog-global-edp-2026', 'Jane Founder', 'jane@example.com');
  assert.equal(part.programmeId, 'prog-global-edp-2026');
  assert.equal(part.userId, 'user-test-2');
  assert.equal(part.status, 'ENROLLED');

  const participants = edpRepository.listParticipants('prog-global-edp-2026');
  assert.ok(participants.some((p) => p.userId === 'user-test-2'));
});

test('Phase 07 (E): Post-Training Implementation Plan CRUD', async () => {
  const plan = await edpService.saveImplementationPlan('user-test-1', {
    businessName: 'Vepari ScaleVentures',
    executiveSummary: 'AI operational intelligence platform for MSMEs',
    visionStatement: 'Unlocking growth for millions of businesses',
    targetMarket: 'MSMEs and first-time founders',
    revenueModel: 'SaaS subscription',
    capitalRequired: 2500000,
    currencyCode: 'INR',
    milestones: [
      { milestoneId: 'm1', title: 'Company Registration', targetDate: '2026-03-31', status: 'IN_PROGRESS', deliverable: 'Pvt Ltd incorporation' },
    ],
    riskAssessment: [
      { riskId: 'r1', riskDescription: 'Regulatory shifts', mitigationStrategy: 'Regular CA consultation' },
    ],
  });

  assert.equal(plan.businessName, 'Vepari ScaleVentures');
  assert.equal(plan.capitalRequired, 2500000);

  const fetched = edpRepository.getImplementationPlan('user-test-1');
  assert.ok(fetched);
  assert.equal(fetched.planId, plan.planId);
});

test('Phase 07 (F): Follow-up scheduling and business outcome tracking', async () => {
  const fu = await edpService.recordFollowUp({
    userId: 'user-test-1',
    scheduledDate: '2026-03-15',
    status: 'SCHEDULED',
    mentorName: 'Dr. Alistair Vance',
    discussionNotes: 'Reviewed unit economics and financial model',
    keyActionItems: ['Refine customer acquisition cost assumptions'],
    satisfactionScore: 5,
  });
  assert.ok(fu.followUpId);

  const outcome = await edpService.updateBusinessOutcome('user-test-1', {
    businessName: 'Vepari ScaleVentures',
    registrationStatus: 'PRIVATE_LIMITED',
    registrationDate: '2026-02-15',
    jobsCreated: 8,
    monthlyRevenue: 450000,
    currencyCode: 'INR',
    fundingRaised: 0,
    exportActive: false,
  });
  assert.equal(outcome.registrationStatus, 'PRIVATE_LIMITED');
  assert.equal(outcome.jobsCreated, 8);
});

test('Phase 07 (G): HTTP API endpoints enforce auth (401) and success responses', async () => {
  const limiter = new EndpointRateLimiter(100);

  // Unauthenticated request to protected route
  let statusCaptured = 0;
  let bodyCaptured = null;
  const mockReq = {
    method: 'GET',
    url: '/api/edp/profile',
    headers: { host: 'localhost' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  const mockRes = {
    writableEnded: false,
    setHeader: () => {},
    end: (payload) => {
      bodyCaptured = JSON.parse(payload);
    },
    set statusCode(s) {
      statusCaptured = s;
    },
    get statusCode() {
      return statusCaptured;
    },
  };

  await handleEdpApiRequest(mockReq, mockRes);
  assert.equal(statusCaptured, 401);
  assert.equal(bodyCaptured.code, 'UNAUTHORIZED');

  // Public programmes endpoint works without auth
  const progReq = {
    method: 'GET',
    url: '/api/edp/programmes',
    headers: { host: 'localhost' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  let progStatus = 0;
  let progBody = null;
  const progRes = {
    writableEnded: false,
    setHeader: () => {},
    end: (payload) => {
      progBody = JSON.parse(payload);
    },
    set statusCode(s) {
      progStatus = s;
    },
    get statusCode() {
      return progStatus;
    },
  };

  await handleEdpApiRequest(progReq, progRes);
  assert.equal(progStatus, 200);
  assert.equal(progBody.success, true);
  assert.ok(progBody.programmes.length >= 4);
});

test('Phase 07 (H): Critical structural files preservation', () => {
  const edpPageExists = fs.existsSync(path.join(REPO_ROOT, 'apps/web/src/pages/app/EdpPage.tsx'));
  assert.equal(edpPageExists, true);

  const apiEntryExists = fs.existsSync(path.join(REPO_ROOT, 'api/edp/[...route].ts'));
  assert.equal(apiEntryExists, true);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercelJson.rewrites.some((r) => r.destination === '/index.html'));
});
