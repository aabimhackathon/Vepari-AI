import { expect, test } from '@playwright/test';
import {
  clearAllEmulators,
  seedBaselinePublicContent,
} from './helpers/emulatorClient.ts';
import { CANONICAL_PUBLIC_ROUTES, DYNAMIC_UPDATE_SLUG } from './helpers/routes.ts';
import {
  assertNoHorizontalOverflow,
  attachRuntimeErrorTracker,
} from './helpers/uiHelpers.ts';

test.describe('Public Website Verification', () => {
  test.beforeAll(async () => {
    if (process.env.E2E_LOCAL_EMULATORS === 'true') {
      await clearAllEmulators();
      await seedBaselinePublicContent();
    }
  });

  test('renders homepage with shell navigation, header, footer, and zero runtime errors', async ({
    page,
  }, testInfo) => {
    const tracker = attachRuntimeErrorTracker(page);
    await page.goto('/');

    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).not.toBeEmpty();
    await expect(page.locator('footer')).toBeVisible();
    await expect(page.locator('header').first()).toBeVisible();
    if (testInfo.project.name === 'chromium-mobile') {
      await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeVisible();
    } else {
      await expect(page.locator('[aria-label="Desktop navigation sidebar"]')).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, '/');

    tracker.assertClean('/');
  });

  test('renders all 69 canonical public routes without crashes or horizontal overflow', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    expect(CANONICAL_PUBLIC_ROUTES).toHaveLength(69);

    const tracker = attachRuntimeErrorTracker(page);
    const failures: string[] = [];

    // Sample all 69 routes on desktop; keep mobile fast with core representative routes
    const routesToCheck =
      testInfo.project.name === 'chromium-mobile'
        ? [
            '/',
            '/platform',
            '/business-journey',
            '/business-growth-network',
            '/solutions',
            '/resources',
            '/updates',
            '/about',
            '/contact',
          ]
        : CANONICAL_PUBLIC_ROUTES;

    for (const route of routesToCheck) {
      tracker.reset();
      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (response && response.status() >= 400) {
        failures.push(`${route}: HTTP ${response.status()}`);
        continue;
      }

      const mainVisible = await page.locator('main').isVisible().catch(() => false);
      const mainText = mainVisible ? (await page.locator('main').innerText()).trim() : '';
      if (!mainVisible || mainText.length < 20) {
        failures.push(`${route}: empty or missing <main> content`);
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (overflow > 2) {
        failures.push(`${route}: horizontal overflow ${overflow}px`);
      }

      if (tracker.pageErrors.length > 0 || tracker.consoleErrors.length > 0) {
        failures.push(
          `${route}: runtime errors [${[...tracker.pageErrors, ...tracker.consoleErrors].join(' | ')}]`,
        );
      }
    }

    expect(failures, `Public route failures:\n${failures.join('\n')}`).toEqual([]);
  });

  test('supports dynamic /updates/:slug and /404 fallback route', async ({ page }) => {
    const tracker = attachRuntimeErrorTracker(page);

    await page.goto(`/updates/${DYNAMIC_UPDATE_SLUG}`);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).not.toBeEmpty();

    await page.goto('/404');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).toContainText(/not found|404|page/i);

    await page.goto('/definitely-does-not-exist-e2e-route');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).toContainText(/not found|404|page/i);

    tracker.assertClean('dynamic updates & 404');
  });

  test('internal navigation links on homepage resolve to valid canonical routes', async ({
    page,
  }) => {
    await page.goto('/');
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((anchors) =>
      Array.from(
        new Set(
          anchors
            .map((a) => a.getAttribute('href') || '')
            .filter(
              (h) =>
                h.startsWith('/') &&
                !h.startsWith('//') &&
                !h.startsWith('/auth/') &&
                !h.startsWith('/app') &&
                !h.startsWith('/admin'),
            )
            .map((h) => h.split('#')[0]!.split('?')[0]!),
        ),
      ),
    );

    expect(hrefs.length).toBeGreaterThan(5);
    const canonicalSet = new Set(CANONICAL_PUBLIC_ROUTES);
    const brokenOrUnknown = hrefs.filter(
      (href) =>
        href !== '' &&
        !canonicalSet.has(href) &&
        !href.startsWith('/updates/'),
    );
    expect(
      brokenOrUnknown,
      `Unknown internal public link(s) found on homepage: ${brokenOrUnknown.join(', ')}`,
    ).toEqual([]);
  });
});
