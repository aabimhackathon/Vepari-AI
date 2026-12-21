import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  getFirebaseAuth,
  initFirebaseAppCheck,
  initFirebasePerformance,
  signOutFirebase,
  testConnection,
} from '../lib/firebase/index.ts';

interface FirebaseContextValue {
  readonly authReady: boolean;
  readonly user: User | null;
  readonly signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  authReady: false,
  user: null,
  signOut: async () => {},
});

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    initFirebaseAppCheck();
    initFirebasePerformance();
    void testConnection();

    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      },
      () => {
        setUser(null);
        setAuthReady(true);
      },
    );

    return unsubscribe;
  }, []);

  const handleSignOut = async () => {
    await signOutFirebase();
  };

  return (
    <FirebaseContext.Provider value={{ authReady, user, signOut: handleSignOut }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
