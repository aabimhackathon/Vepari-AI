# Vepari AI — Playwright End-to-End Test Suite

Automated Chromium browser tests covering:

- **`public.spec.ts`** — Homepage, all 69 canonical public routes, dynamic `/updates/:slug`, `/404`, internal link integrity, and responsive overflow checks (desktop + Pixel 7 mobile).
- **`auth.spec.ts`** — Protected route redirects, validation errors, registration, genuine email verification via the local Auth Emulator `oobCodes` endpoint, login, logout, and password reset request.
- **`workspace-routes.spec.ts`** — All authenticated `/app/*` workspace routes plus `/admin` role guard verification.
- **`workflows.spec.ts`** — 15 end-to-end business workflows: onboarding, multi-company isolation, team invite & acceptance, RBAC enforcement, double-entry accounting, GST invoicing, expenses, credit intelligence, Paperwork Vault, capital readiness & funding applications, mentorship, Business Growth Network, Explore/Establish/Grow journeys, deterministic AI Co-Founder briefing, and notifications.

## Isolation & Security Guarantees

- `@playwright/test` is installed strictly in the **root** `package.json` `devDependencies` (zero impact on `apps/web/dist` production bundle).
- `e2e/helpers/emulatorClient.ts` hard-aborts if `FIREBASE_AUTH_EMULATOR_HOST` or `FIRESTORE_EMULATOR_HOST` is not `127.0.0.1` or `localhost`.
- Tests never deploy, never call live cloud APIs, and never store real credentials.
- Synthetic test user overrides are optional via environment variables (`E2E_OWNER_EMAIL`, `E2E_SALES_EMAIL`, `E2E_SUPPORT_EMAIL`, `E2E_PARTNER_EMAIL`, `E2E_ADMIN_EMAIL`, `E2E_TEST_PASSWORD`).

## Email Verification Note

- Against the **local Firebase Auth Emulator** (and in GitHub Actions CI), `auth.spec.ts` completes genuine email verification by reading the generated `VERIFY_EMAIL` link from `http://127.0.0.1:9099/emulator/v1/projects/<projectId>/oobCodes`.
- Against a **live staging** project, the emulator `oobCodes` endpoint does not exist; staging verification requires an external test inbox or manual confirmation.

## Running Locally (Requires Java 21 + Chromium)

```bash
# 1. Install Chromium once (from workspace root)
pnpm exec playwright install --with-deps chromium

# 2. Run the full E2E suite against local Auth + Firestore emulators
pnpm run test:e2e:emulator

# 3. Inspect test discovery without launching Chromium
pnpm exec playwright test --list
```

## Optional: Run Against an Already Running Local Emulator / Server

```bash
E2E_START_SERVER=false \
E2E_BASE_URL=http://127.0.0.1:3000 \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
pnpm exec playwright test
```

## Artifacts

Failures capture screenshots, traces (on first retry), and video in `test-results/`. HTML reports are emitted to `playwright-report/`. Both directories are git-ignored.
