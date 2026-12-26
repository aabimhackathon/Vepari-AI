# VEPARI AI — Firebase Spark (Free Plan) Matrix

This project strictly enforces the **Firebase Spark (no-cost) plan**. No Cloud Billing account or Blaze upgrade is required.

| Service | Spark Available? | Key Free Quota / Limit | Billing / Upgrade Trigger | Status in VEPARI AI | VEPARI Use Case |
|---------|------------------|------------------------|---------------------------|---------------------|-----------------|
| **Firebase Authentication** | Yes | Spark tier (Google Sign-In, Email/Password, verification, reset); SMS OTP requires Blaze beyond minimal free caps | Phone SMS OTP / Identity Platform advanced features | Implemented (Google Sign-In provisioned; Email/Password requires Console toggle) | Client authentication & verified identity (`email_verified == true`) |
| **Cloud Firestore (Enterprise Edition via AI Studio)** | Yes | 50K free daily read units (4 KiB), 40K write units (1 KiB), 50K real-time update units (resets midnight Pacific) | Exceeding daily free tier units | Implemented (`firestore.rules` deployed; `firestore.indexes.json` defined in repo, pending deployment) | Primary database for users, businesses, accounting, enquiries, CMS & resources |
| **Firebase Cloud Messaging (FCM)** | Yes | Free client token registration & foreground handling (`4 KB` payload limit) | None for client registration | Client token-hash registration implemented (`users/{uid}/devices/{deviceKey}`); automated server dispatch **Deferred** | Web Push opt-in & device token lifecycle |
| **Google Analytics for Firebase** | Yes | Free event reporting | BigQuery streaming export requires Blaze | Web helper implemented, consent-gated (awaiting `measurementId`) | Non-PII navigation & language selection telemetry |
| **Firebase Remote Config** | Yes | Free parameter storage & fetches (min interval 1h+ in prod) | None | Web helper implemented with safe local defaults | Non-sensitive UI flags (never statutory rules) |
| **Firebase App Check** | Yes | Free client attestation within provider quotas | High reCAPTCHA Enterprise volumes | Web helper implemented (awaiting `recaptchaSiteKey`) | Client abuse protection |
| **Firebase Performance Monitoring** | Yes | Free startup, rendering, and trace reporting | None | Web helper implemented (opt-in flag); mobile deferred | Client responsiveness diagnostics |
| **Firebase Crashlytics** | Yes | Free crash reporting | None | Deferred to bare React Native Android/iOS | Mobile crash diagnostics |
| **Firebase App Distribution** | Yes | Free internal tester distribution | None | Deferred to Android/iOS build phase | Internal APK/AAB distribution |
| **Firebase In-App Messaging** | Yes | Free contextual campaigns | None | Deferred to mobile phase | Onboarding prompts |
| **Firebase A/B Testing** | Yes | Free experiments tied to Remote Config / Analytics | None | Ready once Analytics + Remote Config enabled | UI variations |
| **Firebase Hosting** | Yes | 10 GB storage, 360 MB/day transfer | Exceeding bandwidth | Optional static deploy target configured in `firebase.json` (`apps/web/dist`) | Static SPA hosting |
| **Realtime Database** | Yes | 1 GB stored, 10 GB/month download | Exceeding storage/bandwidth | **Not adopted** (Cloud Firestore covers all collections) | None |
| **Cloud Storage for Firebase** | Restricted | New default buckets generally require Blaze plan depending on project policy | Requires Blaze on newer projects | **Deferred** (document index metadata stored in Firestore without binary uploads) | Deferred |
| **Cloud Functions** | **No** | Requires Blaze plan + Cloud Billing account | **Requires Blaze** | **Excluded / Unavailable on Spark** | Deferred server workflows documented honestly |
| **Firebase Extensions** | **No** | Most require Cloud Functions / Blaze | **Requires Blaze** | **Excluded / Unavailable on Spark** | Not used |

## Quota Exceeded Behaviour
If Firestore free daily units are exhausted, operations return `"Quota exceeded."` until reset at midnight Pacific. Public marketing routes and static fallback content (`PROJECT_UPDATES` and `mailto:` enquiry draft fallback) continue operating cleanly. Check the Spark column at `https://firebase.google.com/pricing#cloud-firestore`.
