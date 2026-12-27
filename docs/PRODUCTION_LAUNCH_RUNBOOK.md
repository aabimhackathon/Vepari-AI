# VEPARI AI — Production Launch & Operational Runbook (Stage 20)

This runbook captures the exact code configuration, external console setup, backup/recovery plan, monitoring model, deployment steps, rollback procedure, and authorized smoke test checklist for launching **VEPARI AI** on Firebase Hosting + Cloud Firestore.

> **Important:** Do **not** enable Blaze billing, paid backup schedules, or App Check enforcement without explicit owner authorization and verified production domains.

---

## 1. Architecture & Runtime Configuration

- **Frontend**: React 19, Vite 8, TypeScript, Tailwind CSS v4, React Router v7, 23-language foundation (`@vepari/i18n-heritage`).
- **Build output**: `apps/web/dist` (`sourcemap: false`, ES2022 target, manual chunks for `firebase-sdk` and `react-vendor`).
- **Firebase project**: `gen-lang-client-0356651259` (`firebase-applet-config.json`).
- **Named Firestore database**: `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` (explicitly passed to `getFirestore(app, cfg.firestoreDatabaseId)` — never `(default)`).
- **Production fail-safe (`apps/web/src/lib/firebase/config.ts`)**: Production builds (`PROD=true` or `NODE_ENV=production`) automatically resolve `environment = 'production'`, reject `demo-*` project IDs, reject placeholder/missing fields, and prohibit `VITE_FIREBASE_USE_EMULATORS=true`.
- **Public environment variables** (documented in `.env.example`):
  - `VITE_FIREBASE_ENV`: `"production"` (explicitly set for prod builds).
  - `VITE_FIREBASE_ENABLE_APP_CHECK`: keep `"false"` until reCAPTCHA v3 site key is registered for the verified production domain.
  - `VITE_FIREBASE_RECAPTCHA_SITE_KEY`: public reCAPTCHA v3 site key (only after domain registration).
  - `VITE_FIREBASE_ENABLE_ANALYTICS` / `VITE_FIREBASE_MEASUREMENT_ID`: optional; analytics params are PII-sanitized via `analyticsSanitizer.ts`.
  - `VITE_FIREBASE_ENABLE_PERFORMANCE`: optional performance telemetry.
  - `VITE_FIREBASE_VAPID_KEY`: optional FCM Web Push key (server fan-out unavailable on Spark plan).

---

## 2. Firebase Production Security Checklist (Console)

1. **Authentication providers** (*Firebase Console → Authentication → Sign-in method*):
   - Confirm **Email/Password** and **Google** are enabled; keep Anonymous disabled.
   - Verify email verification and password reset templates include the production domain.
2. **Authorized domains** (*Authentication → Settings → Authorized domains*):
   - Add the verified production custom domain(s) and staging preview domain(s).
   - Remove temporary/obsolete test domains once verified.
3. **Firestore security rules & indexes**:
   - `firestore.rules` (including Stage 19B `mentorshipBookings` strict state machine and immutable `activityLogs`) and `firestore.indexes.json` (20 composite indexes).
   - Confirm deployed rules match the GitHub commit SHA being released.
4. **Firebase App Check (staged rollout)**:
   - Register the Web app under *Build → App Check* using **reCAPTCHA v3** (do **not** enforce yet).
   - Add the production & staging domains to the reCAPTCHA key allowlist.
   - Set `VITE_FIREBASE_RECAPTCHA_SITE_KEY` and `VITE_FIREBASE_ENABLE_APP_CHECK="true"` on **staging** first.
   - Rebuild and inspect App Check metrics for 24–48 hours to confirm verified traffic approaches 100%.
   - Only after verified clean metrics and owner approval, click **Enforce** for Cloud Firestore and Authentication.

---

## 3. Content Security Policy (CSP) Promotion Plan

`firebase.json` currently sends `Content-Security-Policy-Report-Only`:

- `default-src 'self'`
- `script-src 'self' https://apis.google.com https://www.google.com https://www.gstatic.com https://www.googletagmanager.com` (no `'unsafe-inline'`, no `'unsafe-eval'`)
- `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` (`'unsafe-inline'` retained for Tailwind/dynamic style attributes)
- `font-src 'self' https://fonts.gstatic.com data:`
- `img-src 'self' data: https:` (required for Google profile avatars & data URIs)
- `connect-src`: Firestore (`https://` + `wss://`), Identity Toolkit, Secure Token, Firebase App Check, Remote Config, Performance, FCM, reCAPTCHA, Google Analytics
- `frame-src`: `'self'`, `https://<authDomain>`, `https://accounts.google.com`, `https://www.google.com`, `https://recaptcha.google.com`
- `object-src 'none'`, `base-uri 'self'`, `form-action 'self' mailto:`, `frame-ancestors 'self'`

**Safe Promotion Steps**:
1. Deploy to a staging preview channel with `Content-Security-Policy-Report-Only`.
2. Exercise Google Sign-In, email verification, onboarding, vouchers, invoices, expenses, paperless vault, capital, mentorship, network, and admin console while watching DevTools Console for `Content Security Policy` report-only notices.
3. If using a custom `authDomain`, add it to `frame-src` (and keep `gen-lang-client-0356651259.firebaseapp.com` if still active).
4. Once zero unintended violations appear across desktop and mobile, rename `Content-Security-Policy-Report-Only` → `Content-Security-Policy` in `firebase.json` and redeploy.

---

## 4. Data Backup, Retention & Recovery Plan

> Requires **Blaze plan** (pay-as-you-go) for scheduled Firestore backups and PITR. Do **not** enable billing without explicit owner approval.

| Control | Target | Notes |
| --- | --- | --- |
| **Point-in-Time Recovery (PITR)** | 7-day rolling window | Console → *Firestore Database → Backups → Enable PITR* |
| **Scheduled backups** | Daily (30-day retention) + Weekly (12-week retention) | Export/backup targeting named DB `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` |
| **RPO / RTO** | RPO ≤ 1 hour (with PITR) / RTO ≤ 4 hours | Spark-only manual JSON exports yield RPO = last export |
| **Accidental deletion guard** | Hard deletes blocked by rules on ledgers, transactions, invoices, expenses, credit records, invites, bookings, `activityLogs` | `allow delete: if false` across financial & audit collections |
| **Financial record recovery** | Reversal vouchers (`reversePostedVoucher`) for accounting errors | Never mutate or delete posted ledger rows |
| **Recovery drill** | Quarterly restore into a **separate non-prod database** | Verify Trial Balance equality & row counts before closing drill |

**Incident procedure (data loss / corruption)**:
1. Freeze affected writes (or notify admins / switch hosting to maintenance notice if widespread).
2. Identify last known-good timestamp from `activityLogs` and Cloud Monitoring.
3. Restore to a **new staging database** first; verify Trial Balance and tenant isolation.
4. Obtain owner sign-off before replaying or cutting over corrected records.

---

## 5. Monitoring, Privacy-Safe Logging & Alerting

- **Privacy rule**: Never log passwords, tokens, raw emails, PAN, GSTIN, Aadhaar, or financial amounts. `apps/web/src/lib/firebase/firebaseErrors.ts` (`redactPotentialPii` + `buildFirestoreErrorInfo`) redacts Bearer tokens, JWTs, emails, GSTINs, PANs, and Aadhaar-shaped numbers, and omits `userId`/`tenantId` in production logs.
- **Signals to monitor** (Firebase Console / Google Cloud Monitoring):
  - Authentication failures (`auth/unauthorized-domain`, `auth/too-many-requests`, `auth/operation-not-allowed`)
  - Firestore `permission-denied` and `unavailable` spikes
  - Failed financial transactions (voucher posting, invoice/expense status transitions)
  - Client JS runtime errors (`SiteErrorBoundary`) and Performance traces
  - Daily Spark/Blaze read/write/delete quota utilization (alert at 70% and 90% of daily cap)
- **Severity levels**:
  - **SEV-1 (Critical)**: Auth/Firestore outage, cross-tenant exposure, or broken voucher balance invariant — immediate rollback/containment (<15 min response).
  - **SEV-2 (High)**: Invoice/expense transitions blocked, rules rejecting legitimate users, quota ≥90% — respond <1 hour.
  - **SEV-3 (Medium)**: Non-critical pillar error (e.g., Network/Mentorship/Admin), elevated latency, CSP violations — respond <1 business day.
  - **SEV-4 (Low)**: Visual glitch, copy issue, non-blocking warning — track in backlog.

---

## 6. Hosting, Custom Domain, Deployment & Rollback

- **Cache headers (`firebase.json`)**:
  - `/assets/*.@(js|css)`: `public, max-age=31536000, immutable`
  - `/assets/aistudio/**`: `public, max-age=604800`
  - `/index.html`: `no-cache`
  - `/site.webmanifest`, `/robots.txt`, `/sitemap.xml`: `public, max-age=3600`
- **SPA rewrites**: `** → /index.html` preserves all 69 public routes plus `/auth/*`, `/app/*`, `/admin`.
- **Pre-launch domain steps**:
  1. Replace `https://YOUR-VERIFIED-DOMAIN.example` in `/public/robots.txt` and `/public/sitemap.xml` with the verified production domain.
  2. In *Firebase Console → Hosting → Add custom domain*, configure the provided `A` and `TXT` DNS records and wait for automatic TLS/HTTPS provisioning.
  3. Add the domain to *Authentication → Authorized domains* and reCAPTCHA App Check allowlist.
- **Deployment & verification commands (run only when authorized with an authenticated Firebase session)**:
  - `firebase.json` explicitly sets `"database": "ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0"` (remote DB location `asia-south1`; `location` is intentionally omitted from `firebase.json` because it is only used when creating a new DB). Never use `--force` on index deployments.
  ```bash
  corepack pnpm run lint:rules
  corepack pnpm test
  NODE_ENV=production corepack pnpm run build
  # Read-only check of existing remote indexes (requires auth + datastore.indexes.list):
  firebase firestore:indexes --database ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0 --project gen-lang-client-0356651259 --pretty
  # Deploy indexes only to the named database (omitting --force preserves any unrepresented live indexes):
  firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:indexes --project gen-lang-client-0356651259 --non-interactive
  # Deploy rules only to the named database when rule changes are approved:
  firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:rules --project gen-lang-client-0356651259
  # Hosting staging & production (if deploying via Firebase Hosting):
  firebase hosting:channel:deploy staging --project gen-lang-client-0356651259
  # After staging smoke test & CSP check:
  firebase deploy --only hosting --project gen-lang-client-0356651259
  ```
- **Rollback strategy**:
  - **Hosting**: *Firebase Console → Hosting → Release history → Roll back* (or `firebase hosting:rollback`), restoring the prior release instantaneously with zero rebuild.
  - **Firestore rules**: Keep the previous `firestore.rules` git tag handy and redeploy via `git checkout <prev-tag> -- firestore.rules && firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:rules --project gen-lang-client-0356651259` (never delete/wipe data).

---

## 7. Authorized Production Smoke Test Checklist (20 Points)

> Use **authorized test accounts** and clearly labeled test company records only (never pollute real customer books).

1. **Homepage**: Loads cleanly over HTTPS, header/footer/fonts/icons render, zero console errors.
2. **Registration**: Create authorized test user, confirm password validation.
3. **Email verification**: Verify email link works with production domain; unverified access stays blocked.
4. **Login & logout**: Sign in and sign out cleanly; verify redirect guards.
5. **Founder onboarding**: Complete onboarding flow without errors.
6. **Business creation**: Create clearly named test company (e.g., `SMOKE TEST PRIVATE LIMITED`).
7. **Company switching**: Switch active company and verify state resets cleanly.
8. **Accounting voucher posting**: Seed starter CoA and post a balanced test voucher.
9. **Trial Balance**: Confirm Trial Balance, P&L, Balance Sheet, and Cash Flow balance cleanly.
10. **GST invoice creation & issuance**: Save `DRAFT`, verify GST scope note is shown, transition `DRAFT -> ISSUED`.
11. **Expense recording & payment**: Save `DRAFT`, transition `DRAFT -> ISSUED -> PAID`.
12. **Credit Intelligence**: Record a receivable and verify ageing/exposure metrics update.
13. **Paperwork Vault**: Create a metadata record and verify expiry status badge.
14. **Capital**: Verify readiness score and calculator outputs load cleanly.
15. **Mentorship**: Confirm approved mentors list loads and booking lifecycle enforces mentor-only confirm/complete.
16. **Network**: Confirm opt-in directory and listings load without exposing private profiles.
17. **AI Co-Founder**: Confirm deterministic briefing respects role permissions and `MISSING_DATA` rules.
18. **Notifications**: Confirm notifications page loads with zero PII leaks.
19. **Role-based permissions**: Confirm restricted role cannot access `/admin` or unauthorized ledger writes.
20. **Mobile responsiveness**: Verify key public and workspace pages on a mobile viewport with no horizontal overflow.
