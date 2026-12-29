import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { capitalRepository } from '../server/capital/dist/store/capitalRepository.js';
import { capitalService } from '../server/capital/dist/services/capitalService.js';
import { EndpointRateLimiter } from '../server/capital/dist/security/capitalSecurity.js';
import { handleCapitalApiRequest } from '../server/capital/dist/routes/capitalHttpHandlers.js';

const REPO_ROOT = process.cwd();

test('Phase 08 Correction (1): Startup India Seed Fund is EXPIRED and excluded from active matching', () => {
  const sis = capitalRepository.getOpportunity('opp-startup-india-seed');
  assert.ok(sis);
  assert.equal(sis.status, 'EXPIRED');
  assert.equal(sis.applicationDeadline, '2026-05-31');
  assert.ok(sis.historicalStatusChanges.some((h) => h.status === 'EXPIRED'));

  const matches = capitalService.matchOpportunities('test-user-sis');
  assert.ok(!matches.some((m) => m.opportunityId === 'opp-startup-india-seed'));
});

test('Phase 08 Correction (2): MUDRA sub-schemes include Shishu, Kishor, Tarun, and Tarun Plus with lender-dependent rates', () => {
  const shishu = capitalRepository.getOpportunity('opp-mudra-shishu');
  const kishor = capitalRepository.getOpportunity('opp-mudra-kishor');
  const tarun = capitalRepository.getOpportunity('opp-mudra-tarun');
  const tarunPlus = capitalRepository.getOpportunity('opp-mudra-tarun-plus');

  assert.ok(shishu && kishor && tarun && tarunPlus);
  assert.equal(shishu.maxAmountMinor, 50_000_00);
  assert.equal(tarunPlus.minAmountMinor, 1_000_000_00);
  assert.match(tarunPlus.eligibilityCriteria[0], /fully repaid a previous Tarun MUDRA loan/i);
  assert.match(shishu.interestRateTerms, /lender-dependent/i);
});

test('Phase 08 Correction (3): CGTMSE ceiling is ₹10 Crore effective 1 April 2025 with guarantee provider provenance', () => {
  const cgtmse = capitalRepository.getOpportunity('opp-cgtmse-credit-guarantee');
  assert.ok(cgtmse);
  assert.equal(cgtmse.maxAmountMinor, 100_000_000_00); // ₹10 Crore
  assert.match(cgtmse.applicationProcess, /guarantee provider, not a direct lender/i);
});

test('Phase 08 Correction (4): US SBA 7(a) has purpose-dependent maturity up to 10 or 25 years', () => {
  const sba = capitalRepository.getOpportunity('opp-us-sba-7a');
  assert.ok(sba);
  assert.equal(sba.maxAmountMinor, 5_000_000_00); // $5M
  assert.match(sba.tenureTerms, /purpose-dependent/i);
});

test('Phase 08 Correction (5): EIC Accelerator has €2.5M grant + €10M investment ceiling', () => {
  const eic = capitalRepository.getOpportunity('opp-eic-accelerator');
  assert.ok(eic);
  assert.equal(eic.maxAmountMinor, 12_500_000_00); // €2.5M grant + €10M investment
  assert.match(eic.repaymentConditions, /distinct from EIC STEP Scale Up/i);
});

test('Phase 08 Correction (6): Investor syndicates are classified as internal directory placeholders', () => {
  const investors = capitalRepository.listInvestors();
  assert.ok(investors.length >= 2);
  assert.equal(investors[0].verificationStatus, 'INTERNAL_DIRECTORY');
  assert.match(investors[0].investmentThesis, /Unverified internal directory placeholder/i);
});

test('Phase 08 Correction (7): Expired opportunities block application creation with conflict error', async () => {
  await assert.rejects(
    () => capitalService.createApplication('user-err', 'opp-startup-india-seed', 1000000, 'INR'),
    /status is EXPIRED/i,
  );
});

test('Phase 08 (H): Critical structural files preservation', () => {
  const capitalPageExists = fs.existsSync(path.join(REPO_ROOT, 'apps/web/src/pages/app/CapitalPage.tsx'));
  assert.equal(capitalPageExists, true);

  const apiEntryExists = fs.existsSync(path.join(REPO_ROOT, 'api/capital/[...route].ts'));
  assert.equal(apiEntryExists, true);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercelJson.rewrites.some((r) => r.destination === '/index.html'));
});
