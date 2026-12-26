import type { ReactNode } from 'react';
import {
  FirebaseProvider,
  useFirebase,
  type FirebaseContextValue,
} from '../components/FirebaseProvider.tsx';

export type AuthContextValue = FirebaseContextValue;

/**
 * Typed facade over the single `FirebaseProvider` auth observer so components
 * share one `onAuthStateChanged` subscription and profile cache.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return <FirebaseProvider>{children}</FirebaseProvider>;
}

export function useAuth(): AuthContextValue {
  return useFirebase();
}
