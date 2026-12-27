import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  completeGoogleRedirectResult,
  getFirebaseAuth,
  initFirebaseAppCheck,
  initFirebasePerformance,
  reloadCurrentAuthUser,
  signOutFirebase,
  testConnection,
} from '../lib/firebase/index.ts';
import {
  detectAuthProvider,
  normalizeThemePreference,
  type AuthProviderKind,
} from '../services/auth/authValidation.ts';
import type { AdminRoleCode } from '../services/auth/authService.ts';
import { getCurrentAdminMarker } from '../services/administration/adminService.ts';
import {
  getUserProfile,
  syncAuthenticatedUserProfile,
  updateCurrentUserThemePreference,
  type ThemePreference,
  type UserProfileRecord,
} from '../services/users/userService.ts';
import {
  listMyMemberships,
  type MembershipSummaryRecord,
} from '../services/businesses/membershipService.ts';
import type { VepariRoleCode } from '@vepari/auth-contracts';

const THEME_STORAGE_KEY = 'vepari-theme';
const ACTIVE_BIZ_KEY_PREFIX = 'vepari-active-biz:';

function readStoredActiveBusiness(uid: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`${ACTIVE_BIZ_KEY_PREFIX}${uid}`);
  } catch {
    return null;
  }
}

function writeStoredActiveBusiness(uid: string, businessId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (businessId) {
      window.localStorage.setItem(`${ACTIVE_BIZ_KEY_PREFIX}${uid}`, businessId);
    } else {
      window.localStorage.removeItem(`${ACTIVE_BIZ_KEY_PREFIX}${uid}`);
    }
  } catch {
    // ignore storage quota errors
  }
}

function readStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    return normalizeThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

function resolveDarkMode(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(pref: ThemePreference): boolean {
  const isDark = resolveDarkMode(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Storage may be unavailable in restricted contexts.
    }
  }
  return isDark;
}

export interface FirebaseContextValue {
  readonly authReady: boolean;
  readonly firebaseConfigured: boolean;
  readonly user: User | null;
  readonly authProvider: AuthProviderKind;
  readonly emailVerified: boolean;
  readonly profile: UserProfileRecord | null;
  readonly profileLoading: boolean;
  readonly profileError: string | null;
  readonly adminRole: AdminRoleCode | null;
  readonly activeBusinessId: string | null;
  readonly memberships: readonly MembershipSummaryRecord[];
  readonly membershipsLoading: boolean;
  readonly activeMembership: MembershipSummaryRecord | null;
  readonly activeRole: VepariRoleCode | null;
  readonly workspaceScopeVersion: number;
  readonly redirectError: string | null;
  readonly themePreference: ThemePreference;
  readonly resolvedDark: boolean;
  readonly clearRedirectError: () => void;
  readonly refreshProfile: () => Promise<void>;
  readonly refreshAuthUser: () => Promise<User | null>;
  readonly refreshMemberships: (preferredBusinessId?: string | null) => Promise<void>;
  readonly updateTheme: (nextTheme: ThemePreference) => Promise<void>;
  readonly setActiveBusinessId: (businessId: string | null) => void;
  readonly signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  authReady: false,
  firebaseConfigured: false,
  user: null,
  authProvider: 'other',
  emailVerified: false,
  profile: null,
  profileLoading: false,
  profileError: null,
  adminRole: null,
  activeBusinessId: null,
  memberships: [],
  membershipsLoading: false,
  activeMembership: null,
  activeRole: null,
  workspaceScopeVersion: 0,
  redirectError: null,
  themePreference: 'system',
  resolvedDark: false,
  clearRedirectError: () => {},
  refreshProfile: async () => {},
  refreshAuthUser: async () => null,
  refreshMemberships: async () => {},
  updateTheme: async () => {},
  setActiveBusinessId: () => {},
  signOut: async () => {},
});

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseConfigured, setFirebaseConfigured] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRevision, setUserRevision] = useState(0);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleCode | null>(null);
  const [activeBusinessId, setActiveBusinessIdState] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<MembershipSummaryRecord[]>([]);
  const [membershipsLoading, setMembershipsLoading] = useState(false);
  const [workspaceScopeVersion, setWorkspaceScopeVersion] = useState(0);
  const [redirectError, setRedirectError] = useState<string | null>(null);
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => readStoredTheme());
  const [resolvedDark, setResolvedDark] = useState<boolean>(() =>
    resolveDarkMode(readStoredTheme()),
  );

  const lastSyncedKeyRef = useRef<string | null>(null);
  const themeRef = useRef<ThemePreference>(themePreference);
  const profileRef = useRef<UserProfileRecord | null>(profile);
  const userRef = useRef<User | null>(user);

  themeRef.current = themePreference;
  profileRef.current = profile;
  userRef.current = user;

  // Apply theme preference to DOM and listen to system color scheme changes when set to 'system'.
  useEffect(() => {
    setResolvedDark(applyThemeToDocument(themePreference));
    if (themePreference !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      setResolvedDark(applyThemeToDocument('system'));
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [themePreference]);

  const setActiveBusinessId = useCallback((businessId: string | null) => {
    setActiveBusinessIdState((prev) => {
      if (prev !== businessId) {
        setWorkspaceScopeVersion((v) => v + 1);
      }
      return businessId;
    });
    const uid = userRef.current?.uid;
    if (uid) writeStoredActiveBusiness(uid, businessId);
  }, []);

  const refreshMemberships = useCallback(async (preferredBusinessId?: string | null) => {
    const current = userRef.current;
    if (!current || !current.emailVerified) {
      setMemberships([]);
      setActiveBusinessIdState(null);
      return;
    }
    setMembershipsLoading(true);
    try {
      const items = await listMyMemberships(current.uid);
      if (userRef.current?.uid !== current.uid) return;
      setMemberships(items);
      const activeList = items.filter((m) => m.status === 'ACTIVE');
      const stored = preferredBusinessId ?? readStoredActiveBusiness(current.uid);
      const validStored = activeList.find((m) => m.businessId === stored);
      const nextId = validStored?.businessId ?? activeList[0]?.businessId ?? null;
      setActiveBusinessIdState((prev) => {
        if (prev !== nextId) setWorkspaceScopeVersion((v) => v + 1);
        return nextId;
      });
      writeStoredActiveBusiness(current.uid, nextId);
    } catch {
      // Non-fatal; workspace displays honest empty/retry state.
    } finally {
      if (userRef.current?.uid === current.uid) {
        setMembershipsLoading(false);
      }
    }
  }, []);

  const loadAccountState = useCallback(async (currentUser: User, forceSync: boolean) => {
    if (!currentUser.emailVerified) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      setAdminRole(null);
      setMemberships([]);
      setActiveBusinessIdState(null);
      return;
    }

    const syncKey = `${currentUser.uid}:verified`;
    setProfileLoading(true);
    setProfileError(null);

    try {
      const shouldSync = forceSync || lastSyncedKeyRef.current !== syncKey;
      const loadedProfile = shouldSync
        ? await syncAuthenticatedUserProfile(currentUser, themeRef.current)
        : await getUserProfile(currentUser.uid);

      if (userRef.current?.uid !== currentUser.uid) return;

      lastSyncedKeyRef.current = syncKey;
      setProfile(loadedProfile);

      if (loadedProfile?.themePreference) {
        const remoteTheme = normalizeThemePreference(loadedProfile.themePreference);
        setThemePreference(remoteTheme);
      }

      if (loadedProfile?.accountStatus === 'SUSPENDED') {
        setAdminRole(null);
        setMemberships([]);
        setActiveBusinessIdState(null);
      } else {
        try {
          const marker = await getCurrentAdminMarker();
          if (userRef.current?.uid !== currentUser.uid) return;
          setAdminRole(marker?.role ?? null);
        } catch {
          if (userRef.current?.uid !== currentUser.uid) return;
          setAdminRole(null);
        }
        if (userRef.current?.uid !== currentUser.uid) return;
        await refreshMemberships();
      }
    } catch {
      if (userRef.current?.uid !== currentUser.uid) return;
      setProfileError('We could not load your account profile right now. Please retry.');
      setAdminRole(null);
    } finally {
      if (userRef.current?.uid === currentUser.uid) {
        setProfileLoading(false);
      }
    }
  }, [refreshMemberships]);

  useEffect(() => {
    initFirebaseAppCheck();
    initFirebasePerformance();
    void testConnection();

    const auth = getFirebaseAuth();
    if (!auth) {
      setFirebaseConfigured(false);
      setAuthReady(true);
      return;
    }
    setFirebaseConfigured(true);

    let active = true;

    void completeGoogleRedirectResult().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setRedirectError(res.message);
      }
    });

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setUserRevision((r) => r + 1);
        if (!nextUser) {
          lastSyncedKeyRef.current = null;
          setProfile(null);
          setProfileError(null);
          setProfileLoading(false);
          setAdminRole(null);
          setMemberships([]);
          setActiveBusinessIdState(null);
          setWorkspaceScopeVersion((v) => v + 1);
          setAuthReady(true);
          return;
        }
        setAuthReady(true);
        void loadAccountState(nextUser, false);
      },
      () => {
        if (!active) return;
        lastSyncedKeyRef.current = null;
        setUser(null);
        setUserRevision((r) => r + 1);
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
        setAdminRole(null);
        setMemberships([]);
        setActiveBusinessIdState(null);
        setWorkspaceScopeVersion((v) => v + 1);
        setAuthReady(true);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadAccountState]);

  const refreshProfile = useCallback(async () => {
    const current = userRef.current;
    if (!current || !current.emailVerified) return;
    await loadAccountState(current, true);
  }, [loadAccountState]);

  const refreshAuthUser = useCallback(async (): Promise<User | null> => {
    const result = await reloadCurrentAuthUser();
    if (!result.ok) {
      return userRef.current;
    }
    const refreshed = result.data;
    setUser(refreshed);
    setUserRevision((r) => r + 1);
    if (refreshed.emailVerified) {
      await loadAccountState(refreshed, true);
    }
    return refreshed;
  }, [loadAccountState]);

  const updateTheme = useCallback(async (nextTheme: ThemePreference) => {
    const normalized = normalizeThemePreference(nextTheme);
    setThemePreference(normalized);
    setResolvedDark(applyThemeToDocument(normalized));

    const current = userRef.current;
    if (current && current.emailVerified && profileRef.current?.accountStatus !== 'SUSPENDED') {
      try {
        await updateCurrentUserThemePreference(normalized);
        setProfile((prev) => (prev ? { ...prev, themePreference: normalized } : prev));
      } catch {
        // Keep local preference active even if remote sync fails transiently.
      }
    }
  }, []);

  const clearRedirectError = useCallback(() => {
    setRedirectError(null);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutFirebase();
    lastSyncedKeyRef.current = null;
    setProfile(null);
    setProfileError(null);
    setAdminRole(null);
    setMemberships([]);
    setActiveBusinessIdState(null);
    setWorkspaceScopeVersion((v) => v + 1);
  }, []);

  const authProvider = useMemo<AuthProviderKind>(
    () => detectAuthProvider(user?.providerData?.map((p) => p.providerId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, userRevision],
  );

  const emailVerified = useMemo(
    () => Boolean(user?.emailVerified),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, userRevision],
  );

  const activeMembership = useMemo(
    () => memberships.find((m) => m.businessId === activeBusinessId && m.status === 'ACTIVE') ?? null,
    [memberships, activeBusinessId],
  );

  const activeRole = activeMembership?.role ?? null;

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      firebaseConfigured,
      user,
      authProvider,
      emailVerified,
      profile,
      profileLoading,
      profileError,
      adminRole,
      activeBusinessId,
      memberships,
      membershipsLoading,
      activeMembership,
      activeRole,
      workspaceScopeVersion,
      redirectError,
      themePreference,
      resolvedDark,
      clearRedirectError,
      refreshProfile,
      refreshAuthUser,
      refreshMemberships,
      updateTheme,
      setActiveBusinessId,
      signOut: handleSignOut,
    }),
    [
      activeBusinessId,
      activeMembership,
      activeRole,
      adminRole,
      authProvider,
      authReady,
      clearRedirectError,
      emailVerified,
      firebaseConfigured,
      handleSignOut,
      memberships,
      membershipsLoading,
      profile,
      profileError,
      profileLoading,
      redirectError,
      refreshAuthUser,
      refreshMemberships,
      refreshProfile,
      resolvedDark,
      setActiveBusinessId,
      themePreference,
      updateTheme,
      user,
      workspaceScopeVersion,
    ],
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
