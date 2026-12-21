import {
  sanitizeAnalyticsParams,
  trackAnalyticsEvent,
  type VepariAnalyticsEventName,
} from '../../lib/firebase/index.ts';

export async function trackNavigationClick(
  routePath: string,
  hasConsent: boolean,
): Promise<boolean> {
  return trackAnalyticsEvent(
    'navigation_clicked',
    { route_path: routePath },
    { hasConsent },
  );
}

export async function trackLanguageChange(
  localeCode: string,
  hasConsent: boolean,
): Promise<boolean> {
  return trackAnalyticsEvent(
    'language_changed',
    { locale_code: localeCode },
    { hasConsent },
  );
}

export async function trackFeatureAccess(
  featureName: string,
  hasConsent: boolean,
): Promise<boolean> {
  return trackAnalyticsEvent(
    'feature_accessed',
    { feature_name: featureName },
    { hasConsent },
  );
}

export { sanitizeAnalyticsParams, trackAnalyticsEvent, type VepariAnalyticsEventName };
