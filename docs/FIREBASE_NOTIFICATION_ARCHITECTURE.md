# VEPARI AI — Firebase Cloud Messaging & Notification Architecture

## 1. Core Principle (Spark-Only Architecture)
In VEPARI AI's zero-cost Spark architecture, user notification preferences, device token hashes, and in-app notification reads live in **Cloud Firestore** under `firestore.rules`. **No Cloud Functions, NestJS server, or Blaze billing are used.**

- Client apps register Web Push device token hashes into `/users/{uid}/devices/{deviceKey}` and store preferences in `/users/{uid}/preferences/{prefId}`.
- In-app notifications at `/businesses/{businessId}/notifications/{notificationId}` are **read-only + mark-read (`read: true`)** for active business members (`allow create, delete: if false` prevents client notification spoofing).
- Automated server-originated FCM push fanout and email dispatch remain **deferred** until trusted server execution is introduced.

## 2. Supported Notification Categories
- `BUSINESS_ACTIVITY`
- `CREDIT_PAYMENT_REMINDER`
- `CUSTOMER_PAYMENT_REMINDER`
- `BUSINESS_UPDATE`
- `INVENTORY_ALERT`
- `SYSTEM_ANNOUNCEMENT`
- `SECURITY_ALERT`
- `ACCOUNT_NOTICE`

## 3. Payload Privacy & Safety Rules
`validateSafeNotificationPayload` in `apps/web/src/services/notifications/notificationValidation.ts` enforces:
- Title: `3–140` chars.
- Body summary: `5–320` chars.
- Blocks sensitive identifiers (PAN, GSTIN, Aadhaar-like 12-digit numeric sequences).
- Deep link: relative single-leading-slash path only (rejects `//` protocol-relative or external URLs).

## 4. Token Lifecycle (`apps/web/src/lib/firebase/messaging.ts`)
- `registerWebPushDevice(deviceKey)`: Obtains Notification permission + FCM registration token, computes SHA-256 `tokenHash`, and writes to `/users/{uid}/devices/{deviceKey}` with `platform: 'WEB'` and `isActive: true`.
- `unregisterWebPushDevice(deviceKey)`: Removes `/users/{uid}/devices/{deviceKey}` on device removal/sign-out.

## 5. Analytics Event Taxonomy (Reference)
Events are emitted exclusively when `VITE_FIREBASE_ENABLE_ANALYTICS=true`, `measurementId` is set, and user consent is granted:
`app_opened`, `onboarding_started`, `onboarding_completed`, `login_completed`, `feature_accessed`, `navigation_clicked`, `language_changed`, `notification_received`, `notification_opened`.
Blocked parameter keys: `email`, `phone`, `mobile`, `pan`, `gstin`, `aadhaar`, `password`, `token`, `amount`, `balance`, `account_number`, `customer_name`, `bank_details`.
