import { getPerformance, type FirebasePerformance } from 'firebase/performance';
import { getFirebaseApp } from './client.ts';
import { getFirebaseRuntimeConfig } from './config.ts';

let cachedPerformance: FirebasePerformance | null = null;

/**
 * Initializes Firebase Performance Monitoring on web ONLY when explicitly
 * enabled via VITE_FIREBASE_ENABLE_PERFORMANCE=true and configured.
 * Does not fabricate custom performance metrics.
 */
export function initFirebasePerformance(): FirebasePerformance | null {
  if (cachedPerformance) return cachedPerformance;
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured || !cfg.enablePerformance || typeof window === 'undefined') {
    return null;
  }
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    cachedPerformance = getPerformance(app);
    return cachedPerformance;
  } catch {
    return null;
  }
}
