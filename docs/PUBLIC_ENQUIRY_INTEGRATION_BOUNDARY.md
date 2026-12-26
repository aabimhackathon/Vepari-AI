# Public Enquiry Integration Boundary & Hosting Security Headers

> Status: **Active Firebase Spark client-side intake** — public enquiries persist directly to Cloud Firestore (`publicEnquiries/{referenceCode}`) under hardened Security Rules, with honest fallback to a sanitised `mailto:` draft when Firestore is unavailable or offline. **No automated server-side email dispatch exists on the Spark plan.**

## 1. Current Public Form Behaviour

All public contact routes (`/contact`, `/contact/general`, `/contact/partnerships`, `/contact/media`, and `/contact/support`) use `apps/web/src/services/enquiries/enquiryService.ts` and `enquiryValidation.ts`:

1. **Client-side validation & sanitisation**
   - Allowlisted `channel` values (`GENERAL`, `PARTNERSHIPS`, `MEDIA`, `SUPPORT`).
   - Required field checks (`topic >= 2`, `name >= 2`, RFC-style email format, `message >= 15`, explicit consent checkbox with `consentVersion: "2026-04-dpdp"`).
   - Maximum lengths (`topic <= 120`, `name <= 120`, `email <= 180`, `message <= 2000`).
   - ASCII control-character stripping via `sanitizeSingleLine` / `sanitizeMultiline`.
   - Hidden honeypot field (`name="website"`, `tabIndex={-1}`, `aria-hidden="true"`).
   - Accessible error announcements (`aria-invalid`, `aria-describedby`, `role="alert"`, `role="status"`).
2. **Persistence & Honest Response Semantics**
   - Valid submissions write directly to `publicEnquiries/{referenceCode}` with `status: "NEW"` and server timestamps.
   - Reference codes (`VEP-ENQ-YYYY-XXXXXX`) are returned only after Firestore confirms persistence.
   - `emailNotificationStatus` is always reported honestly as `'NOT_CONFIGURED'` because Spark has no trusted server or Cloud Functions for automated email delivery.
   - When Firestore is unconfigured, offline, or rejects a write, nothing is marked as submitted and a sanitised `mailto:` draft fallback is offered.
3. **Client-Side Duplicate Protection (NOT Server-Side Rate Limiting)**
   - Computes a SHA-256 `dedupeHash` from normalized channel, email, topic, and message.
   - Stores **only** `{ [dedupeHash]: timestampMs }` in `sessionStorage` under `vepari:enquiry_dedupe_v1` (24-hour TTL, capped at 25 entries, no raw enquiry contents or PII stored).
   - Safely degrades to an in-memory `Map` fallback if `sessionStorage` is unavailable, corrupted, or throws `SecurityError`/`QuotaExceededError`.
   - **Important Spark limitation**: Client-side deduplication prevents accidental double-submissions within a browser session; it is **not** server-side or cross-visitor IP rate limiting. Pair with Firebase App Check (reCAPTCHA v3) once configured in the Firebase Console.
4. **Admin Triage Boundary**
   - Public callers have create-only access to `publicEnquiries`. Reads and status transitions (`NEW → REVIEWED → RESPONDED → ARCHIVED`) require verified Firebase Auth plus a Console-managed `/admins/{uid}` marker with `ENQUIRY_MANAGER` or `SUPER_ADMIN` role.
5. **Privacy & Error Logging**
   - Production Firestore error diagnostics (`apps/web/src/lib/firebase/firebaseErrors.ts`) omit email addresses, provider emails, tokens, and user IDs while retaining error codes, operation types, and paths.
   - Forms advise visitors not to submit PAN, Aadhaar, GSTIN certificates, bank statements, or credentials.

## 2. Firebase Hosting Security Headers (`/firebase.json`)

The following headers are configured in `/firebase.json` under `hosting.headers` for `"source": "**"` (**repository-configured; not yet deployed**):

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`
- `Content-Security-Policy-Report-Only`: Permits `'self'`, Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`), inline SVG data URL textures (`img-src 'self' data: https:`), Firebase Auth popups (`apis.google.com`, `accounts.google.com`, `gen-lang-client-0356651259.firebaseapp.com`), Firestore HTTP/WebSocket APIs, Firebase SDK telemetry/config endpoints, reCAPTCHA v3 (`www.google.com`, `www.gstatic.com`, `recaptcha.google.com`), and Google Analytics for Firebase (`www.google-analytics.com`, `www.googletagmanager.com`). Starts in **Report-Only** mode so violations can be reviewed before enforcing.

*(Pending owner action: once the verified production domain is confirmed, replace `https://YOUR-VERIFIED-DOMAIN.example` in `/public/robots.txt` and `/public/sitemap.xml`, add the domain to Firebase Auth Authorized Domains, and verify CSP reports before switching from Report-Only to enforcing.)*
