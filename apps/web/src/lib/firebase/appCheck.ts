import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { getFirebaseApp } from './client.ts';
import { getFirebaseRuntimeConfig } from './config.ts';

let cachedAppCheck: AppCheck | null = null;

/**
 * Initializes Firebase App Check (reCAPTCHA v3) ONLY when explicitly enabled
 * and a verified site key is provided.
 *
 * App Check protects Firebase resources from abusive traffic; it does NOT
 * replace Firebase Authentication or Firestore Security Rules RBAC.
 */
export function initFirebaseAppCheck(): AppCheck | null {
  if (cachedAppCheck) return cachedAppCheck;
  const cfg = getFirebaseRuntimeConfig();
  if (
    !cfg.isConfigured ||
    !cfg.enableAppCheck ||
    !cfg.recaptchaSiteKey ||
    typeof window === 'undefined'
  ) {
    return null;
  }
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    cachedAppCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(cfg.recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    return cachedAppCheck;
  } catch {
    return null;
  }
}
