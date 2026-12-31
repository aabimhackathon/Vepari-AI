import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseRuntimeConfig } from './config.ts';
import { handleFirestoreError as handleErrorWithAuth, OperationType } from './firebaseErrors.ts';

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let emulatorsConnected = false;
let connectionTestStarted = false;

export function getFirebaseApp(): FirebaseApp | null {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured) {
    return null;
  }
  if (cachedApp) {
    return cachedApp;
  }
  cachedApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          storageBucket: cfg.storageBucket,
          messagingSenderId: cfg.messagingSenderId,
          appId: cfg.appId,
          ...(cfg.measurementId ? { measurementId: cfg.measurementId } : {}),
        });
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
    connectEmulatorsIfEnabled(cachedAuth, null);
  }
  return cachedAuth;
}

export function getFirebaseFirestore(): Firestore | null {
  const app = getFirebaseApp();
  const cfg = getFirebaseRuntimeConfig();
  if (!app || !cfg.firestoreDatabaseId) return null;
  if (!cachedDb) {
    // Explicit named database ID required (never rely on '(default)').
    // In browser environments behind proxies/iframes (including preview hosts),
    // WebChannel streaming responses can buffer indefinitely until Firestore's
    // 10-second offline timeout fires. Forcing long-polling avoids stalled streams.
    if (typeof window !== 'undefined') {
      try {
        cachedDb = initializeFirestore(
          app,
          { experimentalForceLongPolling: true },
          cfg.firestoreDatabaseId,
        );
      } catch {
        cachedDb = getFirestore(app, cfg.firestoreDatabaseId);
      }
    } else {
      cachedDb = getFirestore(app, cfg.firestoreDatabaseId);
    }
    connectEmulatorsIfEnabled(null, cachedDb);
  }
  return cachedDb;
}

function connectEmulatorsIfEnabled(authInst: Auth | null, dbInst: Firestore | null): void {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.useEmulators || cfg.environment === 'production' || emulatorsConnected) {
    return;
  }
  if (authInst) {
    connectAuthEmulator(authInst, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  if (dbInst) {
    connectFirestoreEmulator(dbInst, '127.0.0.1', 8080);
  }
  if (authInst && dbInst) {
    emulatorsConnected = true;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  return handleErrorWithAuth(error, operationType, path, cachedAuth);
}

export async function testConnection(): Promise<boolean> {
  if (connectionTestStarted) {
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  connectionTestStarted = true;
  const db = getFirebaseFirestore();
  if (!db) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}
