import { expect, test } from '@playwright/test';
import {
  clearAllEmulators,
  fetchLatestOobCode,
  seedBaselinePublicContent,
  verifyEmailViaEmulatorOob,
} from './helpers/emulatorClient.ts';
import { TEST_USERS } from './fixtures/testData.ts';
import {
  attachRuntimeErrorTracker,
  signInViaUi,
  signOutViaAccountMenu,
} from './helpers/uiHelpers.ts';

test.describe('Authentication & Verification Flows', () => {
  test.beforeEach(async () => {
    await clearAllEmulators();
    await seedBaselinePublicContent();
  });

  test('redirects signed-out visitors away from protected workspace and admin routes', async ({
    page,
  }) => {
    for (const protectedPath of ['/app', '/app/accounting', '/app/team', '/admin']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 15_000 });
    }
  });

  test('shows accessible validation errors for invalid login and registration forms', async ({
    page,
  }) => {
    await page.goto('/auth/sign-in');
    await page.locator('#signin-email').fill('invalid@vepari-test.invalid');
    await page.locator('#signin-password').fill('WrongPass!123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });

    await page.goto('/auth/register');
    await page.locator('#register-name').fill('Test Founder');
    await page.locator('#register-email').fill('mismatch@vepari-test.invalid');
    await page.locator('#register-password').fill('VepariStrong!2026');
    await page.locator('#register-confirm').fill('DifferentStrong!2026');
    await page.locator('#register-terms').check();
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('alert')).toContainText(/do not match/i);
  });

  test('registers user, forces email verification, completes verification via Auth Emulator oobCode, logs out, logs back in, and sends password reset', async ({
    page,
  }) => {
    const tracker = attachRuntimeErrorTracker(page);
    const email = `e2e.flow.${Date.now().toString(36)}@vepari-test.invalid`;
    const password = TEST_USERS.owner.password;

    // 1. Register
    await page.goto('/auth/register');
    await page.locator('#register-name').fill('Aarav Joshi');
    await page.locator('#register-email').fill(email);
    await page.locator('#register-password').fill(password);
    await page.locator('#register-confirm').fill(password);
    await page.locator('#register-terms').check();
    await page.locator('form button[type="submit"]').click();

    // 2. Must land on /auth/verify-email and be blocked from /app while unverified
    await expect(page).toHaveURL(/\/auth\/verify-email/, { timeout: 20_000 });
    await page.goto('/app');
    await expect(page).toHaveURL(/\/auth\/verify-email/, { timeout: 15_000 });

    // 3. Complete genuine email verification via Auth Emulator oobCode endpoint
    const verified = await verifyEmailViaEmulatorOob(email);
    expect(verified, 'Expected Auth Emulator to emit and accept VERIFY_EMAIL oobCode').toBe(true);

    // 4. Refresh session token from VerifyEmailPage button -> unlocks workspace
    await page.getByRole('button', { name: /Check Verification Status/i }).click();
    await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });

    // 5. Logout
    await signOutViaAccountMenu(page);

    // 6. Login with verified account
    await signInViaUi(page, email, password);
    await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });

    // 7. Password reset flow (emulator oobCode check)
    await signOutViaAccountMenu(page);
    await page.goto('/auth/reset-password');
    await page.locator('#reset-email').fill(email);
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole('status')).toBeVisible({ timeout: 15_000 });

    const resetEntry = await fetchLatestOobCode(email, 'PASSWORD_RESET');
    expect(resetEntry?.oobCode, 'Expected PASSWORD_RESET oobCode in Auth Emulator').toBeTruthy();

    tracker.assertClean('auth end-to-end flow');
  });
});
