# VEPARI AI — iOS Integration Blueprint (Bare React Native, No Expo)

> **Status**: Deferred to the iOS expansion phase. No iOS native project exists in this repository yet.

## 1. Planned Stack
- Bare React Native iOS (Swift/Obj-C Pods, no Expo)
- Matching `@react-native-firebase/*` modules: `app`, `auth`, `messaging`, `crashlytics`, `perf`, `app-check` (App Attest / DeviceCheck), `analytics`, `remote-config`, `in-app-messaging`.

## 2. Firebase Console & Apple Developer Setup (When Starting iOS Phase)
1. Register iOS Bundle ID in project `gen-lang-client-0356651259`.
2. Download `GoogleService-Info.plist` locally (manage per environment via CI secrets).
3. Create and upload an APNs Auth Key (`.p8`) under **Project Settings → Cloud Messaging → Apple app configuration**.
4. Enable Push Notifications and Background Modes (`Remote notifications`) capabilities in Xcode.
5. Configure App Attest (DeviceCheck fallback on older devices) for App Check.
6. Upload dSYM symbols automatically during release builds for readable Crashlytics stack traces.

## 3. Shared Firestore Contract Reuse
- Register device token SHA-256 hash directly into `/users/{uid}/devices/{deviceKey}` with `platform: "IOS"` and remove on logout.
- Maintain strict Spark-plan privacy rules (no PII or financial records in push payloads, Analytics, or Crashlytics).
