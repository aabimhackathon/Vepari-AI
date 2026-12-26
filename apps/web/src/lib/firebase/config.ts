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

export interface RawFirebaseAppletConfig {
  readonly projectId?: string;
  readonly appId?: string;
  readonly apiKey?: string;
  readonly authDomain?: string;
  readonly firestoreDatabaseId?: string;
  readonly storageBucket?: string;
  readonly messagingSenderId?: string;
  readonly measurementId?: string;
  readonly recaptchaSiteKey?: string;
}

const PLACEHOLDER_IDS = new Set([
  '',
  'remixed-project-id',
  'remixed-firestore-database-id',
  'DEFAULT_GHP_PROJECT',
]);

const DEMO_PROJECT_ID_REGEX = /^demo-/i;

export function isDemoFirebaseProjectId(projectId: string): boolean {
  return DEMO_PROJECT_ID_REGEX.test(projectId.trim());
}

function readImportMetaEnv(): Record<string, unknown> {
  return ((import.meta as { env?: Record<string, unknown> }).env ?? {}) as Record<string, unknown>;
}

function readString(source: Record<string, unknown>, name: string): string {
  const val = source[name];
  return typeof val === 'string' ? val.trim() : '';
}

function readFlag(source: Record<string, unknown>, name: string): boolean {
  return String(source[name] ?? '').trim().toLowerCase() === 'true';
}

function resolveNodeEnv(): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.NODE_ENV?.trim().toLowerCase() ?? '';
}

function resolveEnvironment(env: Record<string, unknown>): FirebaseEnvironmentName {
  const envRaw = readString(env, 'VITE_FIREBASE_ENV').toLowerCase();
  if (envRaw === 'production') {
    return 'production';
  }
  if (envRaw === 'development') {
    return 'development';
  }
  if (envRaw !== '') {
    throw new Error(
      `Invalid VITE_FIREBASE_ENV value "${envRaw}". Expected "development" or "production".`,
    );
  }

  // Never silently fall back to development in a production build or runtime.
  const mode = readString(env, 'MODE').toLowerCase();
  const isProdFlag = env.PROD === true || mode === 'production' || resolveNodeEnv() === 'production';
  if (isProdFlag) {
    return 'production';
  }

  return 'development';
}

function assertValidProductionConfig(config: {
  readonly projectId: string;
  readonly firestoreDatabaseId: string;
  readonly apiKey: string;
  readonly appId: string;
  readonly authDomain: string;
  readonly useEmulators: boolean;
}): void {
  const missing: string[] = [];
  if (!config.projectId || PLACEHOLDER_IDS.has(config.projectId)) missing.push('projectId');
  if (!config.firestoreDatabaseId || PLACEHOLDER_IDS.has(config.firestoreDatabaseId)) {
    missing.push('firestoreDatabaseId');
  }
  if (!config.apiKey) missing.push('apiKey');
  if (!config.appId) missing.push('appId');
  if (!config.authDomain) missing.push('authDomain');

  if (missing.length > 0) {
    throw new Error(
      `Invalid production Firebase configuration: missing or placeholder field(s): ${missing.join(', ')}.`,
    );
  }
  if (isDemoFirebaseProjectId(config.projectId)) {
    throw new Error(
      `Invalid production Firebase configuration: demo project ID "${config.projectId}" is prohibited in production.`,
    );
  }
  if (config.useEmulators) {
    throw new Error(
      'Invalid production Firebase configuration: Firebase emulators cannot be enabled in production.',
    );
  }
}

export function resolveFirebaseRuntimeConfig(
  appletConfig: RawFirebaseAppletConfig,
  env: Record<string, unknown> = {},
): FirebaseRuntimeConfig {
  const projectId = appletConfig.projectId?.trim() || '';
  const firestoreDatabaseId = appletConfig.firestoreDatabaseId?.trim() || '';
  const appId = appletConfig.appId?.trim() || '';
  const apiKey = appletConfig.apiKey?.trim() || '';
  const authDomain = appletConfig.authDomain?.trim() || '';
  const useEmulators = readFlag(env, 'VITE_FIREBASE_USE_EMULATORS');

  const environment = resolveEnvironment(env);

  if (environment === 'production') {
    assertValidProductionConfig({
      projectId,
      firestoreDatabaseId,
      apiKey,
      appId,
      authDomain,
      useEmulators,
    });
  }

  const isConfigured =
    !PLACEHOLDER_IDS.has(projectId) &&
    !PLACEHOLDER_IDS.has(firestoreDatabaseId) &&
    Boolean(apiKey) &&
    Boolean(appId);

  return {
    environment,
    isConfigured,
    projectId,
    appId,
    apiKey,
    authDomain,
    firestoreDatabaseId,
    storageBucket: appletConfig.storageBucket?.trim() || '',
    messagingSenderId: appletConfig.messagingSenderId?.trim() || '',
    measurementId:
      readString(env, 'VITE_FIREBASE_MEASUREMENT_ID') ||
      appletConfig.measurementId?.trim() ||
      '',
    vapidKey: readString(env, 'VITE_FIREBASE_VAPID_KEY'),
    recaptchaSiteKey:
      readString(env, 'VITE_FIREBASE_RECAPTCHA_SITE_KEY') ||
      appletConfig.recaptchaSiteKey?.trim() ||
      '',
    enableAnalytics: readFlag(env, 'VITE_FIREBASE_ENABLE_ANALYTICS'),
    enableAppCheck: readFlag(env, 'VITE_FIREBASE_ENABLE_APP_CHECK'),
    enableRemoteConfig: readFlag(env, 'VITE_FIREBASE_ENABLE_REMOTE_CONFIG'),
    enablePerformance: readFlag(env, 'VITE_FIREBASE_ENABLE_PERFORMANCE'),
    useEmulators,
  };
}

export function getFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  return resolveFirebaseRuntimeConfig(rawAppletConfig, readImportMetaEnv());
}
