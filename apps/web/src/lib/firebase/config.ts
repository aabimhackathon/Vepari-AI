import rawAppletConfig from '../../../../../firebase-applet-config.json' with { type: 'json' };

export type FirebaseEnvironmentName = 'development' | 'production';

export interface FirebaseRuntimeConfig {
  readonly environment: FirebaseEnvironmentName;
  readonly isConfigured: boolean;
  readonly projectId: string;
  readonly appId: string;
  readonly apiKey: string;
  readonly authDomain: string;
  readonly firestoreDatabaseId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly measurementId: string;
  readonly vapidKey: string;
  readonly recaptchaSiteKey: string;
  readonly enableAnalytics: boolean;
  readonly enableAppCheck: boolean;
  readonly enableRemoteConfig: boolean;
  readonly enablePerformance: boolean;
  readonly useEmulators: boolean;
}

const PLACEHOLDER_IDS = new Set([
  '',
  'remixed-project-id',
  'remixed-firestore-database-id',
  'DEFAULT_GHP_PROJECT',
]);

function readEnvFlag(name: string): boolean {
  const env = (import.meta as { env?: Record<string, unknown> }).env;
  return String(env?.[name] ?? '').toLowerCase() === 'true';
}

function readEnvString(name: string): string {
  const env = (import.meta as { env?: Record<string, unknown> }).env;
  const val = env?.[name];
  return typeof val === 'string' ? val.trim() : '';
}

export function getFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  const projectId = rawAppletConfig.projectId?.trim() || '';
  const firestoreDatabaseId = rawAppletConfig.firestoreDatabaseId?.trim() || '';
  const isConfigured =
    !PLACEHOLDER_IDS.has(projectId) &&
    !PLACEHOLDER_IDS.has(firestoreDatabaseId) &&
    Boolean(rawAppletConfig.apiKey?.trim()) &&
    Boolean(rawAppletConfig.appId?.trim());

  const envRaw = readEnvString('VITE_FIREBASE_ENV');
  const environment: FirebaseEnvironmentName =
    envRaw === 'production' ? 'production' : 'development';

  return {
    environment,
    isConfigured,
    projectId,
    appId: rawAppletConfig.appId?.trim() || '',
    apiKey: rawAppletConfig.apiKey?.trim() || '',
    authDomain: rawAppletConfig.authDomain?.trim() || '',
    firestoreDatabaseId,
    storageBucket: rawAppletConfig.storageBucket?.trim() || '',
    messagingSenderId: rawAppletConfig.messagingSenderId?.trim() || '',
    measurementId:
      readEnvString('VITE_FIREBASE_MEASUREMENT_ID') ||
      rawAppletConfig.measurementId?.trim() ||
      '',
    vapidKey: readEnvString('VITE_FIREBASE_VAPID_KEY'),
    recaptchaSiteKey:
      readEnvString('VITE_FIREBASE_RECAPTCHA_SITE_KEY') ||
      rawAppletConfig.recaptchaSiteKey?.trim() ||
      '',
    enableAnalytics: readEnvFlag('VITE_FIREBASE_ENABLE_ANALYTICS'),
    enableAppCheck: readEnvFlag('VITE_FIREBASE_ENABLE_APP_CHECK'),
    enableRemoteConfig: readEnvFlag('VITE_FIREBASE_ENABLE_REMOTE_CONFIG'),
    enablePerformance: readEnvFlag('VITE_FIREBASE_ENABLE_PERFORMANCE'),
    useEmulators: readEnvFlag('VITE_FIREBASE_USE_EMULATORS'),
  };
}
