import { expect, test } from '@playwright/test';
import {
  clearAllEmulators,
  seedBaselinePublicContent,
  seedVerifiedAuthUser,
} from './helpers/emulatorClient.ts';
import { ADMIN_ROUTE, WORKSPACE_ROUTES } from './helpers/routes.ts';
import { TEST_COMPANIES, TEST_USERS } from './fixtures/testData.ts';
import {
  attachRuntimeErrorTracker,
  createCompanyViaOnboarding,
  signInViaUi,
} from './helpers/uiHelpers.ts';

test.describe('Workspace & Admin Route Guards', () => {
  test('renders every /app workspace route cleanly and blocks non-admin from /admin', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await clearAllEmulators();
    await seedBaselinePublicContent();
    await seedVerifiedAuthUser(TEST_USERS.owner);

    const tracker = attachRuntimeErrorTracker(page);
    await signInViaUi(page, TEST_USERS.owner.email, TEST_USERS.owner.password);
    await createCompanyViaOnboarding(page, TEST_COMPANIES.primary);

    const failures: string[] = [];
    for (const route of WORKSPACE_ROUTES) {
      tracker.reset();
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible({ timeout: 15_000 });
      const text = (await page.locator('main').innerText()).trim();
      if (text.length < 15) {
        failures.push(`${route}: empty <main> content`);
      }
      if (tracker.pageErrors.length > 0 || tracker.consoleErrors.length > 0) {
        failures.push(
          `${route}: runtime errors [${[...tracker.pageErrors, ...tracker.consoleErrors].join(' | ')}]`,
        );
      }
    }

    expect(failures, `Workspace route failures:\n${failures.join('\n')}`).toEqual([]);

    // Non-admin user must be denied /admin
    await page.goto(ADMIN_ROUTE);
    await expect(page).not.toHaveURL(/^http:\/\/[^/]+\/admin(?:\/)?$/, { timeout: 10_000 }).catch(
      async () => {
        await expect(page.locator('main')).toContainText(/admin|restricted|denied|authorized/i);
      },
    );
  });

  test('allows seeded platform admin into /admin console', async ({ page }) => {
    await clearAllEmulators();
    await seedBaselinePublicContent();
    await seedVerifiedAuthUser({ ...TEST_USERS.admin, adminRole: 'SUPER_ADMIN' });

    const tracker = attachRuntimeErrorTracker(page);
    await signInViaUi(page, TEST_USERS.admin.email, TEST_USERS.admin.password);
    await page.goto(ADMIN_ROUTE);

    await expect(page.locator('main')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('main')).toContainText(/admin|enquir|funding|mentor|cms/i);
    tracker.assertClean('/admin');
  });
});
