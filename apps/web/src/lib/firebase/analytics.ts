import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import {
  sanitizeAnalyticsParams,
  type VepariAnalyticsEventName,
} from './analyticsSanitizer.ts';
import { getFirebaseApp } from './client.ts';
import { getFirebaseRuntimeConfig } from './config.ts';

export { sanitizeAnalyticsParams, type VepariAnalyticsEventName };

let cachedAnalytics: Analytics | null = null;
let initAttempted = false;
const lastEventAt = new Map<string, number>();

async function resolveAnalytics(hasConsent: boolean): Promise<Analytics | null> {
  if (!hasConsent) return null;
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured || !cfg.enableAnalytics || !cfg.measurementId) {
    return null;
  }
  if (cachedAnalytics) return cachedAnalytics;
  if (initAttempted) return null;
  initAttempted = true;
  if (typeof window === 'undefined' || !(await isSupported())) {
    return null;
  }
  const app = getFirebaseApp();
  if (!app) return null;
  cachedAnalytics = getAnalytics(app);
  return cachedAnalytics;
}

export async function trackAnalyticsEvent(
  eventName: VepariAnalyticsEventName,
  params: Record<string, string | number | boolean> = {},
  options: { hasConsent?: boolean } = {},
): Promise<boolean> {
  const analytics = await resolveAnalytics(options.hasConsent === true);
  if (!analytics) {
    return false;
  }

  const dedupeKey = `${eventName}:${JSON.stringify(params)}`;
  const now = Date.now();
  const prev = lastEventAt.get(dedupeKey) ?? 0;
  if (now - prev < 1500) {
    return false;
  }
  lastEventAt.set(dedupeKey, now);

  logEvent(analytics, eventName, sanitizeAnalyticsParams(params));
  return true;
}
