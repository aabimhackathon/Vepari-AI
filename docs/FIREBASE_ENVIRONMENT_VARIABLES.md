# VEPARI AI — Firebase Environment Variables Reference

All placeholder variables live in `/.env.example`. **Never commit real `.env` files, service-account JSON private keys, or secrets to Git.**

## Frontend (`apps/web`, `VITE_*` public build-time vars)

| Variable | Required? | Default | Purpose |
|----------|-----------|---------|---------|
| `VITE_FIREBASE_ENV` | Recommended (`production` in prod) | Production in Vite prod builds; `development` in local dev/test | Environment mode (`development` or `production`). Invalid values fail loudly. Production rejects `demo-*` project IDs, missing/placeholder fields, and emulator flags. |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional | `""` | Google Analytics Web measurement ID (`G-...`) |
| `VITE_FIREBASE_VAPID_KEY` | Optional | `""` | FCM Web Push public certificate key (also requires `public/firebase-messaging-sw.js`) |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | Optional | `""` | App Check reCAPTCHA v3 public site key |
| `VITE_FIREBASE_ENABLE_ANALYTICS` | No | `false` | Enables Analytics SDK when `true` + consent given |
| `VITE_FIREBASE_ENABLE_APP_CHECK` | No | `false` | Enables App Check when `true` + site key set |
| `VITE_FIREBASE_ENABLE_REMOTE_CONFIG` | No | `false` | Enables Remote Config fetches (defaults used when `false`) |
| `VITE_FIREBASE_ENABLE_PERFORMANCE` | No | `false` | Enables Web Performance Monitoring when `true` |
| `VITE_FIREBASE_USE_EMULATORS` | No | `false` | Connects Auth (`:9099`) & Firestore (`:8080`) emulators in development only (rejected in production) |

Core Firebase Web config (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`, `messagingSenderId`) is loaded from `/firebase-applet-config.json`.

## Never Allowed in Repository or Client Code
- Service account private key JSON files (`service-account*.json`, gitignored)
- `GOOGLE_APPLICATION_CREDENTIALS` pointing to committed files
- Legacy backend secrets (`ADMIN_TOKEN_SECRET`, `IP_HASH_SALT`, `DATABASE_URL`)
