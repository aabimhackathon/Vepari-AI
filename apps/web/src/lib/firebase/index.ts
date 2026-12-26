export {
  getFirebaseRuntimeConfig,
  isDemoFirebaseProjectId,
  resolveFirebaseRuntimeConfig,
  type FirebaseRuntimeConfig,
  type RawFirebaseAppletConfig,
} from './config.ts';
export {
  getFirebaseApp,
  getFirebaseAuth,
  getFirebaseFirestore,
  handleFirestoreError,
  testConnection,
} from './client.ts';
export {
  buildFirestoreErrorInfo,
  extractFirebaseErrorCode,
  isFirebaseUnavailableError,
  mapFirebaseAuthError,
  mapFirestoreError,
  OperationType,
  redactPotentialPii,
  type FirestoreErrorInfo,
  type MappedFirebaseError,
} from './firebaseErrors.ts';
export {
  assertOnlineForWrite,
  clampPageSize,
  colRef,
  createDocumentSafe,
  DEFAULT_QUERY_LIMIT,
  deleteDocumentSafe,
  docRef,
  getDocumentOrNull,
  isBrowserOffline,
  listCollectionBounded,
  MAX_QUERY_LIMIT,
  requireFirestore,
  runFirestoreTransaction,
  serverNow,
  setDocumentSafe,
  sha256Hex,
  sha256SyncFallback,
  updateDocumentSafe,
} from './firestore.ts';
export {
  completeGoogleRedirectResult,
  ensureLocalPersistence,
  getFreshIdToken,
  reauthenticateAndDeleteAccount,
  refreshSessionToken,
  registerWithEmail,
  reloadCurrentAuthUser,
  requestPasswordReset,
  sendVerificationForCurrentUser,
  setAuthPersistence,
  signInWithEmail,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutFirebase,
  type FirebaseAuthActionResult,
} from './auth.ts';
export {
  getWebNotificationPermission,
  registerWebPushDevice,
  subscribeForegroundMessages,
  unregisterWebPushDevice,
  type WebPushRegistrationResult,
  type WebPushStatus,
} from './messaging.ts';
export {
  sanitizeAnalyticsParams,
  trackAnalyticsEvent,
  type VepariAnalyticsEventName,
} from './analytics.ts';
export {
  DEFAULT_REMOTE_UI_CONFIG,
  loadRemoteUiConfig,
  type VepariRemoteUiConfig,
} from './remoteConfig.ts';
export { initFirebaseAppCheck } from './appCheck.ts';
export { initFirebasePerformance } from './performance.ts';
