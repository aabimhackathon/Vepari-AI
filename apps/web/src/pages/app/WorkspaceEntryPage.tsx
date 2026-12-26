import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SUPPORTED_LANGUAGES } from '@vepari/i18n-heritage';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { deleteAccountWithReauth } from '../../services/auth/authService.ts';
import {
  deleteCurrentUserProfile,
  upsertCurrentUserProfile,
  type ThemePreference,
} from '../../services/users/userService.ts';

export type WorkspaceEntryView = 'home' | 'onboarding' | 'account' | 'admin';

function formatProviderLabel(provider: 'google.com' | 'password' | 'other'): string {
  if (provider === 'google.com') return 'Google Sign-In';
  if (provider === 'password') return 'Email & Password';
  return 'Firebase Auth';
}

function WorkspaceHomeView() {
  const { user, profile, authProvider, emailVerified, adminRole } = useAuth();
  const displayName =
    profile?.displayName ?? user?.displayName ?? user?.email?.split('@')[0] ?? 'Founder';
  const languageEntry = SUPPORTED_LANGUAGES.find(
    (l) => l.code === (profile?.preferredLanguage ?? 'en-IN'),
  );

  return (
    <div className="space-y-6">
      <section className="spatial-monolith rounded-[8px] p-6 sm:p-8 text-[#F2E8D6] border border-[#C8A96B]/25 space-y-4">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#C8A96B]">
          Authenticated Workspace Entry
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#FAF7F2]">
          Welcome, {displayName}
        </h1>
        <p className="text-sm leading-relaxed text-[#F2E8D6]/80 max-w-2xl">
          Your verified VEPARI AI founder account is active. No business profile is connected yet — business creation, team memberships, and operational records arrive in Phase 2.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/app/onboarding"
            className="neo-btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
          >
            Business Setup Details
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/app/account"
            className="inline-flex items-center gap-2 rounded-[4px] border border-[#C8A96B]/40 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:bg-[#C8A96B]/15 transition-colors"
          >
            <UserCog className="h-4 w-4" />
            Manage Account
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="spatial-glass-panel p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
            <h2 className="text-lg font-semibold">No Business Connected Yet</h2>
          </div>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
            This workspace deliberately displays zero placeholder sales, profit, or customer figures until a real business entity and double-entry ledger are linked in Phase 2.
          </p>
          <Link
            to="/app/onboarding"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
          >
            View Phase 2 onboarding boundary
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="spatial-glass-panel p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#5A6B4F] dark:text-[#9CB08E]" />
            <h2 className="text-lg font-semibold">Your Verified Profile Summary</h2>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="neo-inset-well p-3">
              <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Email Status
              </dt>
              <dd className="mt-1 font-semibold">
                {emailVerified ? 'Verified' : 'Unverified'}
              </dd>
            </div>
            <div className="neo-inset-well p-3">
              <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Sign-In Provider
              </dt>
              <dd className="mt-1 font-semibold">{formatProviderLabel(authProvider)}</dd>
            </div>
            <div className="neo-inset-well p-3">
              <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Account Status
              </dt>
              <dd className="mt-1 font-semibold">{profile?.accountStatus ?? 'ACTIVE'}</dd>
            </div>
            <div className="neo-inset-well p-3">
              <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Preferred Language
              </dt>
              <dd className="mt-1 font-semibold">
                {languageEntry ? `${languageEntry.englishName}` : profile?.preferredLanguage ?? 'English (India)'}
              </dd>
            </div>
          </dl>
          {adminRole && (
            <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
              Platform role verified: <strong className="font-semibold">{adminRole}</strong>.{' '}
              <Link to="/admin" className="underline">
                Open Admin Console
              </Link>
              .
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function OnboardingBoundaryView() {
  return (
    <div className="space-y-6">
      <section className="spatial-glass-panel p-6 sm:p-8 space-y-4">
        <p className="neo-eyebrow text-[11px] font-semibold tracking-[0.16em] uppercase">
          Phase 2 Boundary
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Business setup starts in Phase 2
        </h1>
        <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 max-w-2xl">
          Your founder identity and preferences are saved in Firebase Authentication and Cloud Firestore. Business creation, GSTIN/MSME profile details, team invitations, and Business Memory are intentionally scheduled for Phase 2 so no incomplete records are written prematurely.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: '1. Business Profile',
            body: 'Legal entity, trade name, state/GST configuration, and financial year setup.',
          },
          {
            title: '2. Memberships & Roles',
            body: 'Owner, Accountant, and Staff role assignments enforced by Firestore Security Rules.',
          },
          {
            title: '3. Business Memory',
            body: 'Structured context grounded exclusively in verified vouchers, invoices, and notes.',
          },
        ].map((item) => (
          <div key={item.title} className="neo-inset-well p-5 space-y-2">
            <h2 className="text-sm font-semibold">{item.title}</h2>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              {item.body}
            </p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to="/app" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold">
          Back to Workspace Home
        </Link>
        <Link to="/app/account" className="neo-btn-secondary px-5 py-2.5 text-sm font-semibold">
          Update Account Preferences
        </Link>
      </div>
    </div>
  );
}

function AccountSettingsView() {
  const {
    user,
    profile,
    authProvider,
    emailVerified,
    themePreference,
    refreshProfile,
    updateTheme,
    signOut,
  } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferredLanguage ?? 'en-IN');
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(themePreference);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName ?? user?.displayName ?? '');
    setPreferredLanguage(profile?.preferredLanguage ?? 'en-IN');
  }, [profile?.displayName, profile?.preferredLanguage, user?.displayName]);

  useEffect(() => {
    setSelectedTheme(themePreference);
  }, [themePreference]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveMessage(null);
    setSaving(true);

    try {
      const result = await upsertCurrentUserProfile({
        displayName,
        preferredLanguage,
        themePreference: selectedTheme,
      });

      if (!result.ok) {
        setSaveError(result.message);
        return;
      }

      await updateTheme(selectedTheme);
      await refreshProfile();
      setSaveMessage('Account profile and preferences saved.');
    } catch {
      setSaveError('Unable to save profile changes right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    setDeleteError(null);

    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm permanent account removal.');
      return;
    }
    if (authProvider === 'password' && !deletePassword) {
      setDeleteError('Please enter your current password to re-authenticate.');
      return;
    }

    setDeleting(true);
    const result = await deleteAccountWithReauth(
      authProvider === 'password' ? deletePassword : undefined,
      {
        deleteProfileBeforeAuth: async () => {
          await deleteCurrentUserProfile();
        },
      },
    );
    setDeleting(false);

    if (!result.ok) {
      setDeleteError(result.message);
      return;
    }

    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div className="space-y-6">
      <section className="spatial-glass-panel p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <p className="neo-eyebrow text-[11px] font-semibold tracking-[0.16em] uppercase">
            Account &amp; Preferences
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Profile settings</h1>
          <p className="text-sm text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Changes update your `/users` profile record in Cloud Firestore and persist across sessions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="neo-inset-well p-3">
            <span className="text-[#7D622D] dark:text-[#C8A96B] uppercase tracking-wider block">
              Email
            </span>
            <span className="mt-1 block font-medium break-all">{user?.email ?? '—'}</span>
          </div>
          <div className="neo-inset-well p-3">
            <span className="text-[#7D622D] dark:text-[#C8A96B] uppercase tracking-wider block">
              Verification
            </span>
            <span className="mt-1 block font-semibold">
              {emailVerified ? 'Verified' : 'Unverified'} · {formatProviderLabel(authProvider)}
            </span>
          </div>
          <div className="neo-inset-well p-3">
            <span className="text-[#7D622D] dark:text-[#C8A96B] uppercase tracking-wider block">
              Account Status
            </span>
            <span className="mt-1 block font-semibold">{profile?.accountStatus ?? 'ACTIVE'}</span>
          </div>
        </div>

        {saveError && (
          <div
            role="alert"
            className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-center gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {saveMessage && (
          <div
            role="status"
            className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-center gap-2.5"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4 max-w-xl">
          <div className="space-y-1.5">
            <label htmlFor="account-display-name" className="block text-xs font-semibold tracking-wide">
              Display name
            </label>
            <input
              id="account-display-name"
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="account-language" className="block text-xs font-semibold tracking-wide">
              Preferred language (23 supported heritage languages)
            </label>
            <select
              id="account-language"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.englishName} — {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold tracking-wide">Theme preference</legend>
            <div className="grid grid-cols-3 gap-2">
              {(['light', 'dark', 'system'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSelectedTheme(option)}
                  aria-pressed={selectedTheme === option}
                  className={`rounded-[4px] border px-3 py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    selectedTheme === option
                      ? 'border-[#C8A96B] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                      : 'border-[#3B2F2A]/15 dark:border-[#F2E8D6]/15 hover:border-[#C8A96B]/60'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="neo-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : 'Save Preferences'}
            </button>

            {authProvider === 'password' && (
              <Link
                to="/auth/reset-password"
                className="neo-btn-secondary px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
              >
                <KeyRound className="h-4 w-4" />
                Reset Password
              </Link>
            )}
          </div>
        </form>
      </section>

      <section className="spatial-glass-panel border border-[#9E4C3C]/30 p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-semibold text-[#9E4C3C] dark:text-[#E28A79]">
          Delete Account
        </h2>
        <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 max-w-2xl">
          Deleting your account requires recent re-authentication, removes your personal `/users` profile document, and permanently deletes your Firebase Authentication sign-in. Shared business records or statutory ledgers created in future phases are not automatically erased by personal account deletion.
        </p>
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeletePassword('');
            setDeleteConfirmText('');
            setDeleteModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] border border-[#9E4C3C]/50 px-4 py-2 text-sm font-semibold text-[#9E4C3C] dark:text-[#E28A79] hover:bg-[#B45B4A]/10 transition-colors cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          Request Account Deletion
        </button>
      </section>

      {deleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1815]/60 backdrop-blur-[2px]"
        >
          <div className="spatial-glass-overlay w-full max-w-md p-6 space-y-4">
            <h3 id="delete-account-title" className="text-lg font-semibold text-[#9E4C3C] dark:text-[#E28A79]">
              Confirm permanent account deletion
            </h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              {authProvider === 'password'
                ? 'Enter your current password and type DELETE to re-authenticate, remove your personal profile, and delete your login.'
                : 'You will be prompted to confirm your Google account, then your personal profile and login will be permanently deleted.'}
            </p>
            <p className="text-xs leading-relaxed text-[#7D622D] dark:text-[#C8A96B]">
              Note: Any shared business records linked to your account in future phases remain governed by business retention rules.
            </p>

            {deleteError && (
              <div
                role="alert"
                className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-3 py-2 text-xs text-[#9E4C3C] dark:text-[#E28A79]"
              >
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-3">
              {authProvider === 'password' && (
                <div className="space-y-1">
                  <label htmlFor="delete-password" className="block text-xs font-semibold">
                    Current password
                  </label>
                  <input
                    id="delete-password"
                    type="password"
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="neo-inset-well w-full px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9E4C3C]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="delete-confirm" className="block text-xs font-semibold">
                  Type DELETE to confirm
                </label>
                <input
                  id="delete-confirm"
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="neo-inset-well w-full px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9E4C3C]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteModalOpen(false)}
                  className="neo-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#9E4C3C] px-4 py-2 text-xs font-semibold text-[#FAF7F2] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {deleting ? 'Deleting…' : 'Delete Permanently'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminBoundaryView() {
  const { user, adminRole } = useAuth();

  return (
    <div className="space-y-6">
      <section className="spatial-glass-panel p-6 sm:p-8 space-y-4">
        <p className="neo-eyebrow text-[11px] font-semibold tracking-[0.16em] uppercase">
          Administrator Console · Phase 4 Boundary
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Verified platform role confirmed
        </h1>
        <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 max-w-2xl">
          Your console-provisioned `/admins` marker grants access to this route guard. Operational moderation, CMS publishing, and enquiry triage interfaces are scheduled for Phase 4.
        </p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl pt-2 text-sm">
          <div className="neo-inset-well p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              Verified Role
            </dt>
            <dd className="mt-1 font-semibold">{adminRole ?? 'Unknown'}</dd>
          </div>
          <div className="neo-inset-well p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              Admin Account
            </dt>
            <dd className="mt-1 font-medium break-all">{user?.email ?? '—'}</dd>
          </div>
        </dl>
      </section>
      <Link to="/app" className="neo-btn-secondary inline-flex px-5 py-2.5 text-sm font-semibold">
        Return to Workspace Home
      </Link>
    </div>
  );
}

export default function WorkspaceEntryPage({ view }: { readonly view: WorkspaceEntryView }) {
  if (view === 'onboarding') return <OnboardingBoundaryView />;
  if (view === 'account') return <AccountSettingsView />;
  if (view === 'admin') return <AdminBoundaryView />;
  return <WorkspaceHomeView />;
}
