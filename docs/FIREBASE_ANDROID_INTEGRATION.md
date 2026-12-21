# VEPARI AI — Android Integration Blueprint (Bare React Native, No Expo)

> **Status**: Deferred to the Android application development phase. No Android app files exist in this repository yet, and **no Expo packages** are introduced.

## 1. Planned Stack
- Bare React Native (TypeScript)
- `@react-native-firebase/app`
- `@react-native-firebase/auth` (Google Sign-In + optional Email/Password)
- `@react-native-firebase/messaging` (FCM push notifications)
- `@react-native-firebase/crashlytics` (native + JS crash reporting & non-fatal errors)
- `@react-native-firebase/perf` (startup, screen rendering, network monitoring)
- `@react-native-firebase/app-check` (Play Integrity provider)
- `@react-native-firebase/analytics` (consent-gated shared taxonomy)
- `@react-native-firebase/remote-config` (non-sensitive UI flags)
- `@react-native-firebase/in-app-messaging` (contextual non-intrusive campaigns)

## 2. Firebase Console Setup (When Starting Android Phase)
1. Register Android app with final package name (e.g., `com.vepari.ai`) in project `gen-lang-client-0356651259`.
2. Add debug & release SHA-1 / SHA-256 signing fingerprints.
3. Download `google-services.json` locally (**add to `.gitignore`** for private builds or supply via CI secrets).
4. Enable Play Integrity API in Google Cloud Console for App Check.
5. Configure Firebase App Distribution internal tester groups (zero fabricated testers or builds created today).

## 3. Shared Firestore Contract Reuse
- Authenticate via Firebase Auth (`email_verified == true`) and read/write `/users/{uid}`, `/users/{uid}/devices/{deviceKey}` (`platform: "ANDROID"`), `/users/{uid}/preferences/{prefId}`, and `/businesses/{businessId}/...` governed by `/firestore.rules`.
- Report build version (`appVersion`) and environment (`development` / `production`) only — never attach PII, PAN, GSTIN, or financial amounts to Crashlytics or Analytics.
