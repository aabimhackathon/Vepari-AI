import {
  fetchAndActivate,
  getBoolean,
  getRemoteConfig,
  getString,
  type RemoteConfig,
} from 'firebase/remote-config';
import { getFirebaseApp } from './client.ts';
import { getFirebaseRuntimeConfig } from './config.ts';

/**
 * Non-sensitive UI & rollout defaults ONLY.
 * Never store secrets, statutory rules, or financial calculations in Remote Config.
 */
export interface VepariRemoteUiConfig {
  readonly announcementBannerEnabled: boolean;
  readonly publicUpdatesLiveFeedEnabled: boolean;
  readonly onboardingHintVariant: 'standard' | 'concise';
}

export const DEFAULT_REMOTE_UI_CONFIG: VepariRemoteUiConfig = {
  announcementBannerEnabled: false,
  publicUpdatesLiveFeedEnabled: true,
  onboardingHintVariant: 'standard',
};

let cachedRc: RemoteConfig | null = null;

export async function loadRemoteUiConfig(): Promise<VepariRemoteUiConfig> {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured || !cfg.enableRemoteConfig || typeof window === 'undefined') {
    return DEFAULT_REMOTE_UI_CONFIG;
  }
  const app = getFirebaseApp();
  if (!app) return DEFAULT_REMOTE_UI_CONFIG;

  try {
    if (!cachedRc) {
      cachedRc = getRemoteConfig(app);
      cachedRc.settings.minimumFetchIntervalMillis =
        cfg.environment === 'production' ? 3_600_000 : 60_000;
      cachedRc.defaultConfig = {
        announcement_banner_enabled: DEFAULT_REMOTE_UI_CONFIG.announcementBannerEnabled,
        public_updates_live_feed_enabled:
          DEFAULT_REMOTE_UI_CONFIG.publicUpdatesLiveFeedEnabled,
        onboarding_hint_variant: DEFAULT_REMOTE_UI_CONFIG.onboardingHintVariant,
      };
    }
    await fetchAndActivate(cachedRc);
    const variantRaw = getString(cachedRc, 'onboarding_hint_variant');
    return {
      announcementBannerEnabled: getBoolean(cachedRc, 'announcement_banner_enabled'),
      publicUpdatesLiveFeedEnabled: getBoolean(cachedRc, 'public_updates_live_feed_enabled'),
      onboardingHintVariant: variantRaw === 'concise' ? 'concise' : 'standard',
    };
  } catch {
    return DEFAULT_REMOTE_UI_CONFIG;
  }
}
