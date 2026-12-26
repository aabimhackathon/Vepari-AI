import { expect, type Page } from '@playwright/test';

export interface RuntimeErrorTracker {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  assertClean(contextLabel: string): void;
  reset(): void;
}

const IGNORABLE_CONSOLE_PATTERNS: readonly RegExp[] = [
  /WebSocket connection to .* failed/i, // Vite HMR disabled in CI/iframe environments
  /favicon\.ico.*404/i,
];

export function attachRuntimeErrorTracker(page: Page): RuntimeErrorTracker {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (IGNORABLE_CONSOLE_PATTERNS.some((pattern) => pattern.test(text))) {
      return;
    }
    consoleErrors.push(text);
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });

  return {
    consoleErrors,
    pageErrors,
    reset() {
      consoleErrors.length = 0;
      pageErrors.length = 0;
    },
    assertClean(contextLabel: string) {
      expect(
        pageErrors,
        `Uncaught pageerror(s) on ${contextLabel}: ${pageErrors.join(' | ')}`,
      ).toEqual([]);
      expect(
        consoleErrors,
        `Console error(s) on ${contextLabel}: ${consoleErrors.join(' | ')}`,
      ).toEqual([]);
    },
  };
}

export async function assertNoHorizontalOverflow(page: Page, route: string): Promise<void> {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  expect(
    overflow,
    `Horizontal overflow of ${overflow}px detected on ${route}`,
  ).toBeLessThanOrEqual(2);
}

export async function signInViaUi(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/auth/sign-in');
  await page.locator('#signin-email').fill(email);
  await page.locator('#signin-password').fill(password);
  await page.locator('form button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/auth\/sign-in/, { timeout: 20_000 });
}

export async function signOutViaAccountMenu(page: Page): Promise<void> {
  const accountBtn = page.getByRole('button', { name: 'Account menu' });
  await accountBtn.click();
  await page.getByRole('menuitem', { name: /sign out/i }).or(
    page.getByRole('button', { name: /sign out/i }),
  ).first().click();
  await expect(page).toHaveURL(/\/auth\/sign-in|\/$/, { timeout: 15_000 });
}

export async function createCompanyViaOnboarding(
  page: Page,
  company: {
    readonly legalName: string;
    readonly sector?: string;
    readonly city?: string;
    readonly stateCode?: string;
  },
): Promise<void> {
  await page.goto('/app/onboarding');
  await page.locator('#onboard-name').fill(company.legalName);
  if (company.sector) {
    await page.locator('#onboard-sector').fill(company.sector);
  }
  if (company.city) {
    await page.locator('#onboard-city').fill(company.city);
  }
  if (company.stateCode) {
    await page.locator('#onboard-state').fill(company.stateCode);
  }
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/app\/explore(?:\/)?$/, { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Switch active company' })).toContainText(
    company.legalName,
    { timeout: 12_000 },
  );
}

export async function switchCompanyViaSwitcher(
  page: Page,
  legalName: string,
): Promise<void> {
  const switcherBtn = page.getByRole('button', { name: 'Switch active company' });
  await switcherBtn.click();
  const dropdown = page.locator('header .spatial-glass-overlay');
  await dropdown.getByRole('button', { name: new RegExp(legalName, 'i') }).first().click();
  await expect(switcherBtn).toContainText(legalName, { timeout: 12_000 });
}
