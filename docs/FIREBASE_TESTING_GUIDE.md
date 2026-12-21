# VEPARI AI — Firebase Testing & Validation Guide

## 1. Automated Static & Domain Tests Executed in This Repository
Run the full domain service and Firestore security invariant suite (23 tests):
```bash
corepack pnpm test
```
Covered by `tests/services.test.mjs` (11 tests) and `tests/firestore-rules.test.mjs` (12 tests):
- Integer-paise conversion (`rupeesToPaise`, `paiseToRupeesString`) with zero floating-point drift
- Double-entry voucher validation (`totalDebitPaise == totalCreditPaise > 0`, CGST Rule 46B serial format, open fiscal period enforcement)
- Trial Balance, Profit & Loss, Balance Sheet equation, Cash Flow summary, and Credit exposure / overdue limit breach checks
- Public enquiry sanitization, consent enforcement, reference code format (`VEP-ENQ-YYYY-XXXXXX`), and status transition rules
- CMS workflow RBAC (`CONTENT_EDITOR` blocked from publishing/archiving) and HTTPS URL validation
- Notification payload PII guard (blocking PAN, GSTIN, Aadhaar-like digits, and external deep links)
- Analytics parameter sanitizer stripping PII/financial keys
- Blueprint-to-rules parity across all 23 Firestore paths, global default deny, Dirty Dozen invariants, named database check (`cfg.firestoreDatabaseId`), and Phase 4 replay-lock assertions

## 2. Firestore Security Rules Static Lint
```bash
corepack pnpm run lint:rules
```
Verified with `@firebase/eslint-plugin-security-rules` (0 errors).

## 3. Live Firebase Emulator Suite Tests (Auth + Firestore)
`firebase.json` configures isolated local emulators:
- Auth emulator: `127.0.0.1:9099`
- Firestore emulator: `127.0.0.1:8080`
- `singleProjectMode: true`
- Test project ID: `demo-vepari-ai` (never contacts production)

### Prerequisites
- Node.js `22.x`
- pnpm `10.x`
- Java `17+` (CI pins Eclipse Temurin Java `21`)
- Firebase CLI `15.39.0` (`npm install -g firebase-tools@15.39.0`)

### Run Live Emulator Suite (19 test cases across 2 files)
```bash
corepack pnpm run test:emulator
```
Runs:
```bash
firebase emulators:exec --project demo-vepari-ai --only auth,firestore "node --test --test-concurrency=1 tests/emulator/*.test.mjs"
```
`--test-concurrency=1` is mandatory because both emulator test files target the shared isolated `demo-vepari-ai` `(default)` database; parallel execution causes `clearFirestore()` to hit `ABORTED: Transaction lock timeout` and wipe `biz-alpha` fixtures out from under concurrently running transactions.
- `tests/emulator/security-rules.test.mjs` (14 test cases): positive & negative coverage across all 23 blueprint collections (`A–T`) including unauthenticated access, verified/unverified users, suspended user lockdown, admin markers, atomic business creation & hard-delete deny, membership management, cross-business isolation, direct balance tampering & stale `lastTransactionId` replay denial, ledger/audit immutability, notifications, issued/paid invoice & expense locks, credit record bounds, fiscal period `HARD_LOCKED` immutability, CMS draft privacy & RBAC, public enquiries, and `systemConfiguration` scoping.
- `tests/emulator/accounting-concurrency.test.mjs` (5 test cases): multi-document `runTransaction` atomicity (`getAfter()`/`existsAfter()`), unbalanced/missing-line/wrong-`lastTransactionId`/wrong-`accountId` rejections, atomic reversal (`POSTED -> REVERSED`), closed fiscal period block, and 5 concurrency scenarios (duplicate `txId` race, concurrent distinct balanced vouchers, simultaneous invoice numbering confirming Spark's non-gapless boundary, concurrent credit record settlement/overdue race, and conflicting `OWNER` vs `CO_FOUNDER` membership updates).

### Start Interactive Local Emulators for Manual Web Testing
```bash
firebase emulators:start --project demo-vepari-ai --only auth,firestore
```
Set `VITE_FIREBASE_USE_EMULATORS=true` and `VITE_FIREBASE_ENV=development` in local `.env` to point the web SDK to `127.0.0.1:9099` (Auth) and `127.0.0.1:8080` (Firestore).

## 4. Reproducible GitHub Actions CI Workflow
`/.github/workflows/ci-firebase.yml` installs Temurin Java `21`, caches `~/.cache/firebase/emulators`, installs pinned `firebase-tools@15.39.0`, runs `pnpm install --frozen-lockfile`, lints `firestore.rules`, builds shared packages, runs `pnpm test`, runs `pnpm run test:emulator` against `demo-vepari-ai`, and finishes with `pnpm run lint && pnpm run build`. Any failure exits non-zero.

## 5. What Is NOT Claimed as Live-Verified Inside This Container
- **Live Firebase Emulator Suite execution**: Java (`java`/`javac`) is not installed in the AI Studio container, so `corepack pnpm run test:emulator` could not execute locally here. Push to GitHub to run the CI workflow or execute locally with Java 17+.
- **Live Google Sign-In browser popup end-to-end flow**: No headless browser in container.
- **Live FCM push delivery**: Requires `VITE_FIREBASE_VAPID_KEY` and server push dispatch unavailable on Spark.
- **Live Analytics event ingestion**: Requires `measurementId` + user consent.
- **Same-transaction mathematical sum of per-account ledger deltas**: Firestore Security Rules cannot iterate over arbitrary `ledgerEntries` collections to prove `delta(currentBalancePaise) == sum(accountLines)` inside a brand-new balanced `POSTED` transaction; stale replay and orphan-entry forgery are blocked, while full server-side journal aggregation remains deferred beyond Spark.

