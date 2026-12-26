# VEPARI AI — Firebase Spark Limits & Cost Control

> **Hard Requirement**: VEPARI AI operates **exclusively on the Firebase Spark (no-cost) plan** with zero Cloud Billing account, zero Blaze upgrade, zero Cloud Functions, and zero MySQL/NestJS/Prisma backend infrastructure.

## 1. Official Spark Plan Service Matrix

| Service | Available on Spark? | Free Tier Quota / Limits | Billing Required? | Quota Exhaustion Behaviour | VEPARI AI Usage & Status |
|---------|---------------------|--------------------------|-------------------|---------------------------|--------------------------|
| **Firebase Authentication** | **Yes** | Free Google Sign-In, Email/Password, email verification, password reset (Phone SMS auth excluded — SMS requires Blaze beyond tiny daily caps) | No | Auth rate-limiting (`auth/too-many-requests`) | **Implemented** (`apps/web/src/lib/firebase/auth.ts`, `services/auth/`). Public self-registration withheld unless explicitly enabled. |
| **Cloud Firestore (Enterprise Edition via AI Studio)** | **Yes** | **50,000 read units/day** (4 KiB doc/index scans), **40,000 write units/day** (1 KiB doc + indexed fields), **50,000 real-time update units/day** (resets midnight Pacific); 1 MiB max doc size | No | Returns runtime `"Quota exceeded."` until midnight Pacific reset | **Implemented** (`ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`, `asia-south1`). Primary database; `firestore.indexes.json` defined in repository (**pending deployment**). |
| **Firebase Security Rules** | **Yes** | Bundled free with Firestore | No | N/A | **Implemented & Deployed** (`firestore.rules`, zero-trust ABAC + validation). |
| **Firebase Cloud Messaging (FCM)** | **Yes** | Free client token registration & topic/push delivery (4 KB payload limit) | No (unless sending via paid external server; **Cloud Functions unavailable**) | Throttled/deferred delivery | Client token-hash registration **Implemented** (awaiting `VITE_FIREBASE_VAPID_KEY` & `public/firebase-messaging-sw.js`); automated server push scheduler **Deferred due to Spark** (no trusted server). |
| **Google Analytics for Firebase** | **Yes** | Free standard event reporting (consent-gated; BigQuery export requires Blaze) | No | Sampling/rate capping on excessive event bursts | **Implemented (awaiting Console `measurementId`)**; PII & financial params stripped. |
| **Firebase App Check** | **Yes** | Free attestation with reCAPTCHA v3 / Play Integrity / App Attest within provider caps | No | Requests without valid tokens fail enforcement | **Wired in code (awaiting Console reCAPTCHA v3 site key & `VITE_FIREBASE_ENABLE_APP_CHECK=true`)**. |
| **Firebase Remote Config** | **Yes** | Free flag delivery & caching | No | Serves cached/default local values | **Implemented** with safe local defaults (`>= 1h` fetch interval in production). |
| **Firebase Performance Monitoring** | **Yes** | Free automatic web/mobile startup & network traces | No | Drops excess trace samples silently | **Implemented (opt-in flag)** on web; mobile deferred. |
| **Firebase Hosting** | **Yes** | 10 GB storage, 360 MB/day transfer (`firebase.json` compatible) | No | Serves quota error / throttled when daily transfer exceeded | **Configured (`firebase.json`)** for static Vite output (`apps/web/dist`) with security headers & Report-Only CSP (**not yet deployed**). |
| **Firebase Crashlytics** | **Yes** | Free native + JS crash reporting on Android/iOS | No | Trace throttling only | **Deferred to bare React Native Android/iOS phase** (`docs/FIREBASE_ANDROID_INTEGRATION.md`). |
| **Firebase App Distribution** | **Yes** | Free internal Android/iOS tester releases | No | N/A | **Deferred to Android/iOS phase**. |
| **Cloud Storage for Firebase** | **Restricted** | Default bucket creation on newer projects generally requires Blaze | Yes on restricted projects | Upload rejected | **Evaluated — NOT made a mandatory dependency**; no unrestricted file uploads added. |
| **Cloud Functions / Extensions** | **No** | Not available on Spark | **Requires Blaze** | Blocked without billing | **Strictly excluded** from architecture. |

## 2. Read/Write Quota Protection Built Into Code

1. **Bounded Queries (`limit <= 50`)**: All public CMS, resource, enquiry, ledger, and credit queries cap page sizes and support cursor pagination (`startAfter`) rather than loading entire collections.
2. **One-Time Reads Over Uncontrolled Listeners**: `getDoc` / `getDocs` are the default for CMS, Resources, and Reports; real-time listeners are strictly scoped and unsubscribed on unmount.
3. **Zero Polling**: No `setInterval` Firestore polling exists anywhere in `apps/web`.
4. **Compact Documents**: Growing lists (`ledgerEntries`, `activityLogs`, `customers`, `suppliers`) live in subcollections rather than arrays that bloat parent document write units.
5. **Client-Side In-Session Deduplication**: Public enquiry submissions compute deterministic SHA-256 `dedupeHash` values and store only hashes and timestamps (24h TTL, max 25 entries, no enquiry PII) in `sessionStorage` under `vepari:enquiry_dedupe_v1`, with a safe in-memory `Map` fallback when `sessionStorage` is unavailable or restricted. This protects against accidental double-submits, **not** cross-visitor abuse or server-side rate limiting.
6. **Single Startup Connection Probe**: `testConnection()` executes at most once per page load against `/test/connection`.

## 3. Capabilities Explicitly Deferred Because Spark Has No Trusted Server

- **Cross-visitor IP rate limiting** on anonymous `publicEnquiries` writes (mitigate via App Check reCAPTCHA v3 once key is configured).
- **Automated server-side email dispatch** on enquiry receipt (`emailNotificationStatus: 'NOT_CONFIGURED'`; honest `mailto:` draft fallback offered when unavailable, plus admin inbox triage in Firestore).
- **Server-signed Firebase Auth Custom Claims** (admin role authorization uses Console-managed `admins/{uid}` documents verified via `exists()` / `get()` in `firestore.rules`; client writes are denied).
- **Automated background push notification scheduler** (FCM tokens & preferences are stored; no server cron or Cloud Functions trigger exists).
- **Multi-client concurrent gapless statutory invoice sequence locking & external GSTN/KYB API calls** (cannot run safely without trusted server secrets/locking).
