# VEPARI AI — Firebase-Only Architecture (Spark Plan)

## 1. Architectural Principle

VEPARI AI operates **exclusively on the Firebase Spark (no-cost) plan** without NestJS, Express, MySQL, Prisma, Cloud Functions, or Cloud Run backend infrastructure:

- **Authoritative Database**: Cloud Firestore (named database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`, region `asia-south1`, schema documented in `/firebase-blueprint.json` and `/docs/FIRESTORE_DATA_MODEL.md`).
- **Security Enforcement**: Hardened Firestore Security Rules (`/firestore.rules` + `/security_spec.md`) verified by `@firebase/eslint-plugin-security-rules`, with client-side Firebase Authentication (`email_verified == true` for authenticated writes).
- **Frontend & Domain Services Layer**: React 19 + Vite 8 + Tailwind CSS 4 + React Router (`apps/web`), consuming modular Firebase SDK wrappers (`apps/web/src/lib/firebase/`) and typed domain services (`apps/web/src/services/`).
- **Shared Contracts**: Pure ESM TypeScript domain contracts (`@vepari/accounting-core`, `@vepari/auth-contracts`, `@vepari/statutory-rules`, `@vepari/i18n-heritage`).
- **Future Mobile**: Bare React Native Android (no Expo) and iOS expansion sharing the exact same Firestore collections and security rules.

## 2. Provisioned Firebase Project Context

| Property | Value |
|----------|-------|
| Project ID | `gen-lang-client-0356651259` |
| Web App ID | `1:1069677034289:web:fd1b219bbeb98ab9ca8e10` |
| Firestore Database ID | `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` |
| Firestore Region | `asia-south1` |
| Auth Configured by Provisioning | Google Sign-In (`signInWithPopup`) |
| Cloud Functions / Blaze Dependency | **None** (prohibited on Spark plan) |

## 3. Codebase Integration Map

### Firebase Client Layer (`apps/web/src/lib/firebase/`)
- `config.ts`: Loads `firebase-applet-config.json` + optional `VITE_FIREBASE_*` overrides, enforces fail-safe production resolution, and rejects `demo-*` project IDs, missing/placeholder fields, and emulators in production.
- `client.ts`: Initializes `FirebaseApp`, `Auth`, named `Firestore` (`cfg.firestoreDatabaseId`), optional local emulators (development only), and startup `testConnection()`.
- `firebaseErrors.ts`: Centralized Auth & Firestore error mapping (`OperationType`, `FirestoreErrorInfo`, `handleFirestoreError`, `isFirebaseUnavailableError`, `redactPotentialPii`) with email/token PII omitted from logs.
- `firestore.ts`: Bounded queries (`clampPageSize <= 50`), typed CRUD helpers, atomic `runFirestoreTransaction`, and `sha256Hex`.
- `auth.ts`, `messaging.ts` (direct Firestore `users/{uid}/devices/{deviceKey}` token-hash storage), `analytics.ts` + `analyticsSanitizer.ts`, `remoteConfig.ts`, `appCheck.ts`, `performance.ts`.

### Domain Application Services (`apps/web/src/services/`)
- `auth/authService.ts`: Authentication & session lifecycle facade.
- `users/userService.ts`: Owner-only profile & 23-language/theme preferences (`users/{uid}`).
- `businesses/businessService.ts`: Atomic tenant business + owner membership + Business Memory creation & counterparties (`businesses/{businessId}`).
- `enquiries/enquiryService.ts` + `enquiryValidation.ts`: Public enquiry intake (`publicEnquiries/{referenceCode}`), sanitization, `sessionStorage` SHA-256 dedupe (with safe in-memory fallback), and admin triage.
- `cms/cmsService.ts` + `cmsValidation.ts`: Published-only public announcements (`publicAnnouncements`) + RBAC editorial workflow.
- `resources/resourceService.ts`: Published-only knowledge/compliance guides (`publicResources`) with semver & HTTPS validation.
- `accounting/accountingService.ts` + `accountingDomain.ts`: Integer-paise double-entry engine (`transactions`, `ledgerEntries`, `creditRecords`, Trial Balance, P&L, Balance Sheet, Cash Flow).
- `notifications/notificationService.ts` + `notificationValidation.ts`: Category preferences, Web Push registration, PAN/GSTIN/Aadhaar payload guard, and Spark server-dispatch boundary.
- `administration/adminService.ts`: Read-only `/admins/{uid}` check, user moderation, system configuration, and immutable `activityLogs` inspection.
- `analytics/analyticsService.ts`: Consent-gated analytics facade.

## 4. Service Status Summary

| Status | Services |
|--------|----------|
| **Implemented & Deployed** | Firebase Auth client, Cloud Firestore client (named DB), all 35 Firestore blueprint collections, hardened `firestore.rules` linted & configured, all domain services, `ContactPage` & `UpdatesPage` Firestore cutover |
| **Defined in Repository — Pending Authenticated Deployment** | `firestore.indexes.json` (20 composite indexes), `firebase.json` named DB safeguard (`ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`, location `asia-south1` on provisioned DB), Hosting security headers & Report-Only CSP |
| **Configured — Awaiting Console/Env Setup** | Email/Password Auth toggle, Analytics (`VITE_FIREBASE_MEASUREMENT_ID`), FCM Web Push (`VITE_FIREBASE_VAPID_KEY` + service worker), App Check (`VITE_FIREBASE_RECAPTCHA_SITE_KEY`), Remote Config, Performance Monitoring, verified production domain |
| **Deferred to Bare React Native Phase** | Crashlytics, Native FCM (Android/iOS), Native App Check (Play Integrity / DeviceCheck), App Distribution, In-App Messaging |
| **Deferred Due to Spark Plan Limits** | Server-side custom claims, automated background email/FCM push schedulers, cross-client IP rate limiting, cross-client gapless statutory invoice locking, Blaze-restricted Storage uploads |
