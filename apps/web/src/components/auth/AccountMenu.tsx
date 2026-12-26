import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Moon,
  Shield,
  Sun,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name ?? email ?? 'V').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AccountMenu({ compact = false }: { readonly compact?: boolean }) {
  const { user, profile, emailVerified, adminRole, resolvedDark, updateTheme, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.photoURL, user?.photoURL]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const displayName = profile?.displayName ?? user.displayName ?? user.email?.split('@')[0] ?? 'Account';
  const email = profile?.email ?? user.email ?? '';
  const photoURL = profile?.photoURL ?? user.photoURL;
  const safePhoto = photoURL && photoURL.startsWith('https://') && !avatarFailed ? photoURL : null;
  const initials = getInitials(displayName, email);

  const handleSignOut = async () => {
    setOpen(false);
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="inline-flex items-center gap-2 rounded-full border border-[#C8A96B]/35 bg-[#FAF7F2]/80 dark:bg-[#2B221E]/85 px-1.5 py-1 pr-2.5 text-left text-xs font-medium text-[#3B2F2A] dark:text-[#F2E8D6] hover:border-[#C8A96B]/70 transition-colors cursor-pointer"
      >
        {safePhoto ? (
          <img
            src={safePhoto}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-7 w-7 rounded-full object-cover border border-[#C8A96B]/40 shrink-0"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#3B2F2A] dark:bg-[#C8A96B] text-[11px] font-semibold text-[#FAF7F2] dark:text-[#1F1815] shrink-0"
          >
            {initials}
          </span>
        )}
        {!compact && (
          <span className="max-w-[120px] truncate hidden sm:inline">{displayName}</span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B] shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className="spatial-glass-overlay absolute right-0 mt-2 w-64 p-2 z-50 text-[#3B2F2A] dark:text-[#F2E8D6]"
        >
          <div className="px-3 py-2.5 border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 space-y-1">
            <p className="text-sm font-semibold truncate">{displayName}</p>
            {email && (
              <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70 truncate">{email}</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-semibold tracking-wider uppercase">
              <span
                className={
                  emailVerified
                    ? 'text-[#5A6B4F] dark:text-[#9CB08E]'
                    : 'text-[#9E4C3C] dark:text-[#E28A79]'
                }
              >
                {emailVerified ? 'Verified' : 'Unverified'}
              </span>
              {adminRole && (
                <>
                  <span aria-hidden="true" className="text-[#C8A96B]/60">
                    •
                  </span>
                  <span className="text-[#7D622D] dark:text-[#C8A96B]">{adminRole}</span>
                </>
              )}
            </div>
          </div>

          <div className="py-1.5 space-y-0.5">
            <Link
              role="menuitem"
              to={emailVerified ? '/app' : '/auth/verify-email'}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B2F2A]/60 transition-colors"
            >
              <LayoutDashboard className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
              Workspace
            </Link>
            <Link
              role="menuitem"
              to={emailVerified ? '/app/account' : '/auth/verify-email'}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B2F2A]/60 transition-colors"
            >
              <UserCog className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
              Account &amp; Preferences
            </Link>
            {adminRole && (
              <Link
                role="menuitem"
                to="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B2F2A]/60 transition-colors"
              >
                <Shield className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                Admin Console
              </Link>
            )}
            <Link
              role="menuitem"
              to="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B2F2A]/60 transition-colors"
            >
              <ExternalLink className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
              Public Website
            </Link>
          </div>

          <div className="border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 pt-1.5 space-y-0.5">
            <button
              role="menuitem"
              type="button"
              onClick={() => void updateTheme(resolvedDark ? 'light' : 'dark')}
              className="w-full flex items-center justify-between rounded-[4px] px-3 py-2 text-sm hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B2F2A]/60 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                {resolvedDark ? (
                  <Sun className="h-4 w-4 text-[#C8A96B]" />
                ) : (
                  <Moon className="h-4 w-4 text-[#7D622D]" />
                )}
                {resolvedDark ? 'Light Theme' : 'Dark Theme'}
              </span>
            </button>
            <button
              role="menuitem"
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm text-[#9E4C3C] dark:text-[#E28A79] hover:bg-[#B45B4A]/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
