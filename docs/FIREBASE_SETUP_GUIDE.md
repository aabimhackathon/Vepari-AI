# VEPARI AI — Firebase Setup Guide (Owner Console Actions)

## 1. Already Provisioned Automatically
- Firebase Project ID: `gen-lang-client-0356651259`
- Web App ID: `1:1069677034289:web:fd1b219bbeb98ab9ca8e10`
- Firestore Database (`asia-south1`): `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`
- Google Sign-In OAuth client configured via provisioning.
- Hardened Firestore Security Rules deployed from `/firestore.rules`.

## 2. Manual Firebase Console Actions Required

### A. Enable Email/Password Sign-In (Optional)
1. Open Firebase Console → **Build → Authentication → Sign-in method**.
2. Enable **Email/Password** if password-based logins are desired for pre-provisioned accounts.
3. Add your production web domain under **Authentication → Settings → Authorized domains**.

### B. Configure Admin Role Markers (Required for CMS / Enquiry Triage Admins)
1. Client apps cannot write to `/admins/{uid}` (`firestore.rules` denies all client writes).
2. In Firebase Console → **Firestore Database (`ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`)**, create `/admins/<firebaseAuthUid>` with:
   - `role`: `'SUPER_ADMIN' | 'CONTENT_PUBLISHER' | 'CONTENT_EDITOR' | 'ENQUIRY_MANAGER'`
   - `createdAt`: server timestamp.

### C. Configure Google Analytics (Optional)
1. Open **Project Settings → General** and link/create a Google Analytics property (free).
2. Copy the Web `measurementId` (`G-XXXXXXXXXX`) into `VITE_FIREBASE_MEASUREMENT_ID` and set `VITE_FIREBASE_ENABLE_ANALYTICS=true`.

### D. Configure Web Push / FCM Client Registration (Optional)
1. Open **Project Settings → Cloud Messaging → Web Push certificates**.
2. Generate a Web Push key pair and set `VITE_FIREBASE_VAPID_KEY`.
3. Add `public/firebase-messaging-sw.js` with public web config values (no secrets).
4. Note: Automated push fanout requires trusted server dispatch and is unavailable on the Spark plan without Cloud Billing.

### E. Configure App Check (Recommended Before Public Auth Launch)
1. Open **Build → App Check → Apps**.
2. Register the Web app with **reCAPTCHA v3** and copy the site key into `VITE_FIREBASE_RECAPTCHA_SITE_KEY`.
3. Set `VITE_FIREBASE_ENABLE_APP_CHECK=true`.
4. Leave enforcement in monitor mode until verified, then enforce.

### F. Register Future Mobile Apps
- Android (bare React Native): Add package name, SHA-1/SHA-256 fingerprints, download `google-services.json` (never commit secrets). See `FIREBASE_ANDROID_INTEGRATION.md`.
- iOS (bare React Native): Add bundle ID, download `GoogleService-Info.plist`, configure APNs key for FCM. See `FIREBASE_IOS_INTEGRATION.md`.
