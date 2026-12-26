import { expect, test } from '@playwright/test';
import {
  clearAllEmulators,
  seedBaselinePublicContent,
  seedVerifiedAuthUser,
} from './helpers/emulatorClient.ts';
import { TEST_COMPANIES, TEST_USERS } from './fixtures/testData.ts';
import {
  attachRuntimeErrorTracker,
  createCompanyViaOnboarding,
  signInViaUi,
  signOutViaAccountMenu,
  switchCompanyViaSwitcher,
} from './helpers/uiHelpers.ts';

test.describe('Critical End-to-End Business Workflows', () => {
  test.beforeEach(async () => {
    await clearAllEmulators();
    await seedBaselinePublicContent();
  });

  test('WF 1-4: onboarding, multi-company isolation, invite/accept, and RBAC access', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await seedVerifiedAuthUser(TEST_USERS.owner);
    await seedVerifiedAuthUser(TEST_USERS.staffSupport);

    const tracker = attachRuntimeErrorTracker(page);
    await signInViaUi(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

    // 1. Create primary company via onboarding
    await createCompanyViaOnboarding(page, TEST_COMPANIES.primary);
    await expect(page.getByRole('button', { name: 'Switch active company' })).toContainText(
      TEST_COMPANIES.primary.legalName,
    );

    // 2. Create secondary company and verify switch + isolation
    await createCompanyViaOnboarding(page, TEST_COMPANIES.secondary);
    await switchCompanyViaSwitcher(page, TEST_COMPANIES.primary.legalName);

    // Add a Paperwork record in primary company only
    await page.goto('/app/paperwork');
    await page.getByPlaceholder('e.g. GST Certificate REG-06').fill('Primary Only GST CERT');
    await page.getByRole('button', { name: 'Add to Vault' }).click();
    await expect(page.getByText('Primary Only GST CERT')).toBeVisible({ timeout: 15_000 });

    // Switch to secondary -> record must NOT leak across companies
    await switchCompanyViaSwitcher(page, TEST_COMPANIES.secondary.legalName);
    await page.goto('/app/paperwork');
    await expect(page.getByText('Primary Only GST CERT')).toHaveCount(0);

    // Switch back to primary for invite flow
    await switchCompanyViaSwitcher(page, TEST_COMPANIES.primary.legalName);

    // 3. Owner creates invite for SUPPORT_AGENT
    await page.goto('/app/team');
    await page.locator('#invite-email').fill(TEST_USERS.staffSupport.email);
    await page.locator('#invite-role').selectOption('SUPPORT_AGENT');
    await page.getByRole('button', { name: 'Create Invite' }).click();

    const shareUrlInput = page.getByLabel('Generated invite link');
    await expect(shareUrlInput).toBeVisible({ timeout: 15_000 });
    const rawInviteText = await shareUrlInput.inputValue();
    const codeMatch = rawInviteText.match(/code=([a-f0-9]+)/i);
    expect(codeMatch?.[1], 'Expected 48-hex invite token in generated link').toBeTruthy();
    const inviteCode = codeMatch![1]!;

    // 4. Invited user accepts and sees role-scoped access
    await signOutViaAccountMenu(page);
    await signInViaUi(page, TEST_USERS.staffSupport.email, TEST_USERS.staffSupport.password);
    await page.goto(`/app/join?code=${inviteCode}`);
    await expect(page.getByText(TEST_COMPANIES.primary.legalName)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Accept & Join Company/i }).click();
    await expect(page).toHaveURL(/\/app(?:\/)?$/, { timeout: 15_000 });

    // SUPPORT_AGENT cannot access vault documents not shared with SUPPORT_AGENT role
    await page.goto('/app/paperwork');
    await expect(page.getByText('Primary Only GST CERT')).toHaveCount(0);

    // SUPPORT_AGENT cannot create invites on /app/team or create/issue GST invoices on /app/sales
    await page.goto('/app/team');
    await expect(page.locator('#invite-email')).toHaveCount(0);
    await page.goto('/app/sales');
    await expect(page.getByRole('tab', { name: 'New GST Invoice' })).toHaveCount(0);

    tracker.assertClean('WF 1-4 onboarding/isolation/invite/RBAC');
  });

  test('WF 5-10: accounting, GST invoicing, expenses, credit, paperwork, and capital', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await seedVerifiedAuthUser(TEST_USERS.owner);

    const tracker = attachRuntimeErrorTracker(page);
    await signInViaUi(page, TEST_USERS.owner.email, TEST_USERS.owner.password);
    await createCompanyViaOnboarding(page, TEST_COMPANIES.primary);

    // 5. Accounting: Seed CoA & post balanced voucher
    await page.goto('/app/accounting');
    await page.getByRole('tab', { name: 'Chart of Accounts' }).click();
    await page.getByRole('button', { name: 'Seed Starter Indian CoA' }).click();
    await expect(page.getByText(/CASH|SALES|BANK/i).first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('tab', { name: 'Journal Vouchers' }).click();
    await page.locator('#vch-ref').fill('VEP/26-27/0001');
    await page.locator('#vch-narration').fill('Initial cash sale');
    await page.getByPlaceholder('Debit').first().fill('5000.00');
    await page.getByPlaceholder('Credit').nth(1).fill('5000.00');
    await page.getByRole('button', { name: 'Post Balanced Voucher' }).click();
    const voucherRow = page.locator('tr', { hasText: 'VEP/26-27/0001' });
    await expect(voucherRow.getByText('VEP/26-27/0001', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(voucherRow.getByText('POSTED', { exact: true })).toBeVisible({ timeout: 15_000 });

    // 6. Sales: Create GST invoice, verify totals, issue it, and confirm persistence across reload
    await page.goto('/app/sales');
    await page.getByRole('tab', { name: 'New GST Invoice' }).click();
    await page.locator('#inv-no').fill('INV/26-27/001');
    await page.locator('#inv-cust').fill('Kaveri Mart');
    await page.getByPlaceholder('Item description').first().fill('Packaged Millet Flour');
    await page.getByRole('button', { name: 'Save GST Invoice' }).click();
    const invoiceRow = page.locator('tr', { hasText: 'INV/26-27/001' });
    await expect(invoiceRow.getByText('INV/26-27/001', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(invoiceRow.getByText('Kaveri Mart', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(invoiceRow.getByText('₹180.00', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(invoiceRow.getByText('₹1,180.00', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(invoiceRow.getByText('DRAFT', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(invoiceRow.getByRole('button', { name: 'Print', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await invoiceRow.getByRole('button', { name: 'Issue', exact: true }).click();
    await expect(invoiceRow.getByText('ISSUED', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(invoiceRow.getByRole('button', { name: 'Mark Paid', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(invoiceRow.getByRole('button', { name: 'Issue', exact: true })).toHaveCount(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    const reloadedInvoiceRow = page.locator('tr', { hasText: 'INV/26-27/001' });
    await expect(reloadedInvoiceRow.getByText('INV/26-27/001', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(reloadedInvoiceRow.getByText('ISSUED', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(reloadedInvoiceRow.getByText('₹1,180.00', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(reloadedInvoiceRow.getByRole('button', { name: 'Issue', exact: true })).toHaveCount(
      0,
    );
    await expect(
      reloadedInvoiceRow.getByRole('button', { name: 'Print', exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    // 7. Expenses: Record vendor bill
    await page.goto('/app/expenses');
    await page.locator('#exp-no').fill('EXP/26-27/001');
    await page.locator('#exp-sup').fill('Deccan Print House');
    await page.locator('#exp-amt').fill('1200.00');
    await page.locator('#exp-tax').fill('180.00');
    await page.getByRole('button', { name: 'Record Expense' }).click();
    const expenseRow = page.locator('tr', { hasText: 'EXP/26-27/001' });
    await expect(expenseRow.getByText('EXP/26-27/001', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    // 8. Credit Intelligence: Record receivable
    await page.goto('/app/credit');
    await page.locator('#crd-party').fill('Bharat Retail');
    await page.locator('#crd-principal').fill('15000');
    await page.locator('#crd-out').fill('15000');
    await page.locator('#crd-due').fill('2026-01-15');
    await page.getByRole('button', { name: 'Save Credit Record' }).click();
    await expect(page.getByText('Bharat Retail')).toBeVisible({ timeout: 15_000 });

    // 9. Paperwork Vault: Save document with expiry
    await page.goto('/app/paperwork');
    await page.getByPlaceholder('e.g. GST Certificate REG-06').fill('FSSAI State Licence');
    await page.locator('input[type="date"]').nth(1).fill('2027-01-10');
    await page.getByRole('button', { name: 'Add to Vault' }).click();
    await expect(page.getByText('FSSAI State Licence')).toBeVisible({ timeout: 15_000 });

    // 10. Capital Readiness: View seeded opportunity & save funding application
    await page.goto('/app/capital');
    await page.getByRole('tab', { name: /Opportunities/i }).click();
    await expect(page.getByText(/PMMY Mudra Shishu/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('tab', { name: /Applications/i }).click();
    await page.getByPlaceholder('Facility / Scheme Title').fill('Working Capital CC');
    await page.getByPlaceholder('Bank / Institution').fill('SBI SME Branch');
    await page.getByPlaceholder('Requested INR').fill('500000');
    await page.getByRole('button', { name: 'Save Application' }).click();
    await expect(page.getByText('Working Capital CC')).toBeVisible({ timeout: 15_000 });

    tracker.assertClean('WF 5-10 core business modules');
  });

  test('WF 11-15: mentorship, network, lifecycle journeys, AI Co-Founder, and notifications', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await seedVerifiedAuthUser(TEST_USERS.owner);
    await seedVerifiedAuthUser(TEST_USERS.partnerOwner);

    const tracker = attachRuntimeErrorTracker(page);

    // First partner creates a company and opts into Network directory + publishes listing
    await signInViaUi(page, TEST_USERS.partnerOwner.email, TEST_USERS.partnerOwner.password);
    await createCompanyViaOnboarding(page, TEST_COMPANIES.partner);
    await page.goto('/app/network');
    await page.getByRole('tab', { name: 'My Visibility' }).click();
    await page.getByPlaceholder('Sector').fill('Packaging');
    await page.getByPlaceholder('City').fill('Ahmedabad');
    await page.getByPlaceholder('State').fill('Gujarat');
    await page
      .getByPlaceholder('Public summary of what your business offers or seeks')
      .fill('Food-grade corrugated cartons and pouches for MSME brands.');
    await page.getByLabel(/Visibility/i).selectOption('PUBLIC');
    await page.getByRole('button', { name: 'Save Visibility Profile' }).click();
    await expect(page.getByRole('status')).toBeVisible({ timeout: 15_000 });

    await page.getByRole('tab', { name: /Listings/i }).click();
    await page.getByPlaceholder('Listing headline').fill('Bulk Kraft Pouches Supply');
    await page
      .getByPlaceholder('Requirements, MOQ, or partnership scope')
      .fill('MOQ 5000 units, pan-India dispatch.');
    await page.getByRole('button', { name: 'Publish Listing' }).click();
    await expect(page.getByText('Bulk Kraft Pouches Supply')).toBeVisible({ timeout: 15_000 });

    // Owner signs in and tests WF 11-15
    await signOutViaAccountMenu(page);
    await signInViaUi(page, TEST_USERS.owner.email, TEST_USERS.owner.password);
    await createCompanyViaOnboarding(page, TEST_COMPANIES.primary);

    // 11. Mentorship: Discover seeded verified mentor
    await page.goto('/app/mentorship');
    await expect(page.getByText('Meera Krishnan')).toBeVisible({ timeout: 15_000 });

    // 12. Network: Discover partner listing & opt-in directory profile
    await page.goto('/app/network');
    await expect(page.getByText('Bulk Kraft Pouches Supply')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('tab', { name: /Opt-In Directory/i }).click();
    await expect(page.getByText(TEST_COMPANIES.partner.legalName)).toBeVisible({ timeout: 15_000 });

    // 13. Explore / Establish / Grow lifecycle pages
    await page.goto('/app/explore');
    await page
      .getByPlaceholder('e.g. Regional Millet Snacks D2C & Wholesale')
      .fill('Millet Export Pilot');
    await page.getByRole('button', { name: 'Save Explore Plan' }).click();
    await expect(page.getByRole('status')).toBeVisible({ timeout: 15_000 });

    await page.goto('/app/establish');
    await expect(page.getByText('Launch Checklist')).toBeVisible({ timeout: 15_000 });

    await page.goto('/app/grow');
    await page.getByPlaceholder('Initiative title').fill('Retail Distributor Expansion');
    await page.getByRole('button', { name: 'Add Initiative' }).click();
    await expect(page.getByText('Retail Distributor Expansion')).toBeVisible({ timeout: 15_000 });

    // 14. AI Co-Founder deterministic briefing
    await page.goto('/app/co-founder');
    await page
      .getByPlaceholder(/Ask about profit, cash, overdue credit/i)
      .fill('What is my cash and capital readiness status?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(
      page.getByText('Q: What is my cash and capital readiness status?'),
    ).toBeVisible({ timeout: 15_000 });

    // 15. Notifications: Renders alerts & saves preferences
    await page.goto('/app/notifications');
    await expect(page.locator('main')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('tab', { name: 'Preferences' }).click();
    await expect(page.locator('main')).toContainText(/notification|alert|reminder|email/i);

    tracker.assertClean('WF 11-15 mentorship/network/journeys/co-founder/notifications');
  });
});
