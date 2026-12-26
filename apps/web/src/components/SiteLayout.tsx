import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, X } from 'lucide-react';
import {
  FLAT_NAV_INDEX,
  SIDEBAR_NAV_GROUPS,
  VERIFIED_CONTACT_EMAIL,
} from '../data/navigation.ts';
import { BrandMark } from './BrandMark.tsx';
import { SpatialBackdrop } from './spatial/SpatialBackdrop.tsx';
import { AccountMenu } from './auth/AccountMenu.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface SiteLayoutProps {
  readonly children: ReactNode;
}

export function SiteLayout({ children }: SiteLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { authReady, user, emailVerified, resolvedDark, updateTheme } = useAuth();
  const darkMode = resolvedDark;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeDrawerRef = useRef<HTMLButtonElement>(null);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of SIDEBAR_NAV_GROUPS) {
      initial[group.id] = Boolean(group.defaultOpen);
    }
    return initial;
  });

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });

    const matchedGroup = SIDEBAR_NAV_GROUPS.find((group) =>
      group.items.some((item) => item.path === location.pathname),
    );
    if (matchedGroup) {
      setOpenGroups((prev) =>
        prev[matchedGroup.id] ? prev : { ...prev, [matchedGroup.id]: true },
      );
    }
  }, [location.pathname]);

  useEffect(() => {
    if (drawerOpen) {
      closeDrawerRef.current?.focus();
    }
  }, [drawerOpen]);

  useEffect(() => {
    if (searchOpen) {
      setActiveSearchIdx(0);
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setSearchQuery('');
    }
  }, [searchOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FLAT_NAV_INDEX.slice(0, 12);
    return FLAT_NAV_INDEX.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.group.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.path.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const selectedResult = searchResults[activeSearchIdx] ?? searchResults[0];

  useEffect(() => {
    setActiveSearchIdx(0);
  }, [searchQuery]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          searchButtonRef.current?.focus();
        } else if (drawerOpen) {
          setDrawerOpen(false);
          menuButtonRef.current?.focus();
        }
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (searchOpen && searchResults.length > 0) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setActiveSearchIdx((i) => (i + 1) % searchResults.length);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setActiveSearchIdx((i) => (i - 1 + searchResults.length) % searchResults.length);
        } else if (event.key === 'Enter' && selectedResult) {
          event.preventDefault();
          navigate(selectedResult.path);
          setSearchOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, navigate, searchOpen, searchResults.length, selectedResult]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderNavTree = () => (
    <nav aria-label="Primary website navigation" className="py-4 px-3 space-y-3">
      {SIDEBAR_NAV_GROUPS.map((group, groupIdx) => {
        const isOpen = openGroups[group.id] ?? false;
        const groupId = `nav-group-${group.id}`;
        const hasActiveChild = group.items.some((item) => item.path === location.pathname);

        return (
          <div
            key={group.id}
            className={
              groupIdx > 0
                ? 'border-t border-[#3B2F2A]/9 dark:border-[#F2E8D6]/10 pt-3 space-y-1'
                : 'space-y-1'
            }
          >
            {group.id === 'main' ? (
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-[7px] px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? 'neo-nav-active'
                      : 'text-[#3B2F2A] hover:bg-[#FAF7F2]/65 dark:text-[#F2E8D6] dark:hover:bg-[#3B2F2A]/50'
                  }`
                }
              >
                <span>Overview</span>
                <span className="font-mono-tabular text-[10px] opacity-65">00</span>
              </NavLink>
            ) : (
              <>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={groupId}
                  onClick={() => toggleGroup(group.id)}
                  className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                    hasActiveChild
                      ? 'text-[#3B2F2A] dark:text-[#FAF7F2]'
                      : 'text-[#7D622D] hover:text-[#3B2F2A] dark:text-[#C8A96B] dark:hover:text-[#FAF7F2]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[9.5px] opacity-70">
                      {String(groupIdx).padStart(2, '0')}
                    </span>
                    <span className="font-mono-tabular text-[10.5px] font-medium tracking-[0.11em] uppercase">
                      {group.label}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  id={groupId}
                  className="spatial-accordion"
                  data-open={isOpen ? 'true' : 'false'}
                >
                  <div>
                    <ul className="space-y-0.5 pt-1 pb-1">
                      {group.items.map((item) => (
                        <li key={item.path}>
                          <NavLink
                            to={item.path}
                            end={item.path === '/' || item.path === group.basePath}
                            tabIndex={isOpen ? undefined : -1}
                            className={({ isActive }) =>
                              `group flex items-center justify-between rounded-[7px] px-3 py-1.5 text-[12.5px] leading-snug transition-all ${
                                isActive
                                  ? 'neo-nav-active font-semibold'
                                  : 'text-[#3B2F2A]/82 hover:bg-[#FAF7F2]/60 hover:text-[#3B2F2A] dark:text-[#F2E8D6]/80 dark:hover:bg-[#3B2F2A]/45 dark:hover:text-[#FAF7F2]'
                              }`
                            }
                          >
                            <span className="truncate pr-2">{item.label}</span>
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="relative min-h-screen text-[#3B2F2A] dark:text-[#F2E8D6] flex flex-col lg:flex-row">
      {/* Ambient warm architectural background behind all floating glass */}
      <SpatialBackdrop />

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Detached floating frosted-glass desktop spatial rail */}
      <aside
        aria-label="Desktop navigation sidebar"
        className={`hidden lg:flex lg:shrink-0 lg:flex-col lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:my-4 lg:ml-4 rounded-[12px] spatial-glass-rail overflow-hidden z-20 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-[276px]'
        }`}
      >
        <div className="flex items-center justify-between px-3.5 h-[68px] border-b border-[#3B2F2A]/10 dark:border-[#C8A96B]/16 shrink-0 gap-2">
          {!sidebarCollapsed && (
            <Link to="/" className="focus-visible:outline-offset-4 min-w-0">
              <BrandMark compact />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[6px] neo-btn-secondary shrink-0 cursor-pointer ${
              sidebarCollapsed ? 'mx-auto' : ''
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {!sidebarCollapsed ? (
          <>
            <div className="flex-1 overflow-y-auto">{renderNavTree()}</div>
            <div className="border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/16 px-4 py-3.5 text-[11px] leading-snug text-[#7D622D] dark:text-[#C8A96B] shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[9.5px] tracking-[0.12em] uppercase">
                  Public Website
                </span>
                <span className="font-mono-tabular text-[9.5px] opacity-75">69 Routes</span>
              </div>
              <p className="mt-1 text-[11px] text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
                See. Understand. Grow.
              </p>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center py-4 gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search public pages"
              title="Command Search"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] neo-inset-well text-[#7D622D] dark:text-[#C8A96B] hover:border-[#7D622D] dark:hover:border-[#C8A96B] cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </aside>

      {/* Mobile / Tablet glass slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <div
            className="fixed inset-0 bg-[#1F1815]/52 backdrop-blur-[4px]"
            aria-hidden="true"
            onClick={() => {
              setDrawerOpen(false);
              menuButtonRef.current?.focus();
            }}
          />
          <div className="fixed inset-y-3 left-3 flex w-[300px] max-w-[86vw] flex-col rounded-[12px] spatial-glass-overlay overflow-hidden">
            <div className="flex items-center justify-between px-4 h-16 border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/18">
              <Link to="/" onClick={() => setDrawerOpen(false)}>
                <BrandMark compact />
              </Link>
              <button
                ref={closeDrawerRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => {
                  setDrawerOpen(false);
                  menuButtonRef.current?.focus();
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] neo-btn-secondary cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavTree()}</div>
            <div className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 p-3.5 shrink-0">
              {user ? (
                <Link
                  to={emailVerified ? '/app' : '/auth/verify-email'}
                  onClick={() => setDrawerOpen(false)}
                  className="w-full neo-btn-primary px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {emailVerified ? 'Open Workspace' : 'Verify Email'}
                </Link>
              ) : (
                <Link
                  to="/auth/sign-in"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full neo-btn-primary px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Two-column Spatial Command-Search Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-14 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Search public pages"
        >
          <div
            className="fixed inset-0 bg-[#1F1815]/48 backdrop-blur-[6px]"
            aria-hidden="true"
            onClick={() => {
              setSearchOpen(false);
              searchButtonRef.current?.focus();
            }}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-[12px] spatial-glass-overlay overflow-hidden">
            <div className="flex items-center gap-3 border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 px-5 py-4">
              <Search
                className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                role="combobox"
                aria-expanded={searchOpen}
                aria-controls="command-search-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  searchResults.length > 0 ? `command-search-option-${activeSearchIdx}` : undefined
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Navigate platform, lifecycle stages, pillars, or guides…"
                aria-label="Search pages"
                className="w-full bg-transparent text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#7D622D] dark:placeholder:text-[#C8A96B]/85 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  searchButtonRef.current?.focus();
                }}
                aria-label="Close search"
                className="rounded-[5px] neo-inset-well px-2.5 py-1 font-mono-tabular text-[10px] font-medium text-[#7D622D] dark:text-[#C8A96B] cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="grid sm:grid-cols-12 max-h-[380px]">
              <div
                id="command-search-listbox"
                role="listbox"
                aria-label="Matching public pages"
                className="sm:col-span-7 overflow-y-auto divide-y divide-[#3B2F2A]/8 dark:divide-[#F2E8D6]/8 max-h-[380px]"
              >
                {searchResults.length > 0 ? (
                  searchResults.map((entry, idx) => (
                    <button
                      key={entry.path}
                      id={`command-search-option-${idx}`}
                      role="option"
                      aria-selected={idx === activeSearchIdx}
                      type="button"
                      onMouseEnter={() => setActiveSearchIdx(idx)}
                      onClick={() => {
                        navigate(entry.path);
                        setSearchOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors cursor-pointer ${
                        idx === activeSearchIdx
                          ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                          : 'hover:bg-[#F2E8D6]/55 dark:hover:bg-[#3B2F2A]/45'
                      }`}
                    >
                      <div className="min-w-0">
                        <span
                          className={`block font-mono-tabular text-[9.5px] uppercase tracking-[0.1em] ${
                            idx === activeSearchIdx
                              ? 'text-[#C8A96B] dark:text-[#3B2F2A]'
                              : 'text-[#7D622D] dark:text-[#C8A96B]'
                          }`}
                        >
                          {entry.group}
                        </span>
                        <span className="block truncate text-sm font-semibold">
                          {entry.title}
                        </span>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    </button>
                  ))
                ) : (
                  <p className="px-5 py-10 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
                    No pages matched &ldquo;{searchQuery}&rdquo;.
                  </p>
                )}
              </div>

              {/* Right architectural route preview pane */}
              <div className="hidden sm:flex sm:col-span-5 flex-col justify-between p-5 border-l border-[#3B2F2A]/10 dark:border-[#C8A96B]/16 bg-[#F2E8D6]/35 dark:bg-[#19120F]/55">
                {selectedResult ? (
                  <>
                    <div className="space-y-2.5">
                      <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#7D622D] dark:text-[#C8A96B]">
                        Destination Preview
                      </span>
                      <p className="text-lg font-semibold leading-snug text-[#3B2F2A] dark:text-[#FAF7F2]">
                        {selectedResult.title}
                      </p>
                      <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                        {selectedResult.summary}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/16 font-mono-tabular text-[10px] text-[#7D622D] dark:text-[#C8A96B] truncate">
                      {selectedResult.path}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                    Try searching for accounting, mentorship, GST, or funding.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-5 py-2.5 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/16 font-mono-tabular text-[10px] text-[#7D622D] dark:text-[#C8A96B]">
              <span>&uarr;&darr; Navigate · Enter Open</span>
              <span>{searchResults.length} shown</span>
            </div>
          </div>
        </div>
      )}

      {/* Main spatial content stage */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Detached floating translucent top command bar */}
        <div className="sticky top-0 lg:top-4 z-30 px-3 pt-2.5 lg:px-8 lg:pt-0">
          <header className="h-14 rounded-[10px] neo-glass-bar">
            <div className="flex h-full items-center justify-between gap-4 px-3 sm:px-5">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  ref={menuButtonRef}
                  type="button"
                  aria-label="Open navigation menu"
                  aria-expanded={drawerOpen}
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-[6px] neo-btn-secondary shrink-0 cursor-pointer"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link to="/" className="lg:hidden whitespace-nowrap shrink-0">
                  <BrandMark compact />
                </Link>
                <nav
                  aria-label="Quick section links"
                  className="hidden lg:flex items-center gap-6 text-xs font-semibold tracking-[0.015em] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84"
                >
                  <Link to="/platform" className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                    Platform
                  </Link>
                  <Link to="/business-journey" className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                    Journey
                  </Link>
                  <Link to="/business-growth-network" className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                    Growth Network
                  </Link>
                  <Link to="/solutions" className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                    Solutions
                  </Link>
                  <Link to="/resources" className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors whitespace-nowrap shrink-0">
                    Resources
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  ref={searchButtonRef}
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search site pages"
                  className="inline-flex h-10 sm:h-9 items-center gap-2 rounded-[6px] neo-inset-well px-3 text-xs font-medium text-[#3B2F2A] dark:text-[#F2E8D6] hover:border-[#7D622D] dark:hover:border-[#C8A96B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B]" aria-hidden="true" />
                  <span className="hidden sm:inline">Command Search</span>
                  <span className="hidden xl:inline font-mono-tabular text-[10px] text-[#7D622D] dark:text-[#C8A96B] pl-1">
                    ⌘K
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void updateTheme(darkMode ? 'light' : 'dark')}
                  aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-[6px] neo-btn-secondary shrink-0 cursor-pointer"
                >
                  {darkMode ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                {authReady && (
                  user ? (
                    <div className="inline-flex items-center gap-2 shrink-0">
                      <Link
                        to={emailVerified ? '/app' : '/auth/verify-email'}
                        className="hidden sm:inline-flex h-9 items-center rounded-[6px] neo-btn-primary px-3.5 text-xs font-semibold whitespace-nowrap"
                      >
                        {emailVerified ? 'Workspace' : 'Verify Email'}
                      </Link>
                      <AccountMenu compact />
                    </div>
                  ) : (
                    <Link
                      to="/auth/sign-in"
                      className="inline-flex h-10 sm:h-9 items-center rounded-[6px] neo-btn-primary px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Sign In
                    </Link>
                  )
                )}
              </div>
            </div>
          </header>
        </div>

        <main id="main-content" className="flex-1 px-4 py-8 sm:px-7 sm:py-10 lg:px-10 lg:py-12">
          <div className="mx-auto w-full max-w-[1220px]">{children}</div>
        </main>

        {/* Floating architectural footer slab */}
        <div className="px-3 pb-4 lg:px-8 lg:pb-6">
          <footer className="mx-auto max-w-[1220px] rounded-[12px] spatial-glass-panel px-6 py-12 sm:px-10 lg:px-12">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <Link to="/" className="inline-block">
                  <BrandMark />
                </Link>
                <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-sm">
                  An AI-powered Business Operating System and interconnected ecosystem supporting entrepreneurs from exploring an idea through operations and growth.
                </p>
                <div className="text-xs space-y-1 pt-1">
                  <p className="text-[#7D622D] dark:text-[#C8A96B]">
                    Enquiries:{' '}
                    <a
                      href={`mailto:${VERIFIED_CONTACT_EMAIL}`}
                      className="underline underline-offset-4 hover:text-[#3B2F2A] dark:hover:text-[#FAF7F2]"
                    >
                      {VERIFIED_CONTACT_EMAIL}
                    </a>
                  </p>
                  <p className="text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-sm">
                    Registered office address, telephone, corporate registration details, and official social handles remain withheld pending owner verification.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-3">
                <h2 className="font-mono-tabular text-[10.5px] font-medium tracking-[0.1em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Platform
                </h2>
                <ul className="space-y-2 text-xs text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                  <li><Link to="/platform" className="hover:underline underline-offset-4">Overview</Link></li>
                  <li><Link to="/platform/ai-co-founder" className="hover:underline underline-offset-4">AI Co-Founder</Link></li>
                  <li><Link to="/platform/business-memory" className="hover:underline underline-offset-4">Business Memory</Link></li>
                  <li><Link to="/platform/financial-intelligence" className="hover:underline underline-offset-4">Financial Intelligence</Link></li>
                  <li><Link to="/platform/accounting" className="hover:underline underline-offset-4">Accounting</Link></li>
                  <li><Link to="/platform/multilingual" className="hover:underline underline-offset-4">Multilingual</Link></li>
                </ul>
              </div>

              <div className="lg:col-span-3 space-y-3">
                <h2 className="font-mono-tabular text-[10.5px] font-medium tracking-[0.1em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Growth Network
                </h2>
                <ul className="space-y-2 text-xs text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                  <li><Link to="/business-growth-network" className="hover:underline underline-offset-4">Network Overview</Link></li>
                  <li><Link to="/business-growth-network/connect" className="hover:underline underline-offset-4">Connect</Link></li>
                  <li><Link to="/business-growth-network/guidance" className="hover:underline underline-offset-4">Guidance</Link></li>
                  <li><Link to="/business-growth-network/funding" className="hover:underline underline-offset-4">Funding</Link></li>
                  <li><Link to="/business-growth-network/business-services" className="hover:underline underline-offset-4">Business Services</Link></li>
                  <li><Link to="/business-journey" className="hover:underline underline-offset-4">Business Journey</Link></li>
                </ul>
              </div>

              <div className="lg:col-span-2 space-y-3">
                <h2 className="font-mono-tabular text-[10.5px] font-medium tracking-[0.1em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Resources &amp; Trust
                </h2>
                <ul className="space-y-2 text-xs text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                  <li><Link to="/resources" className="hover:underline underline-offset-4">Resources</Link></li>
                  <li><Link to="/updates" className="hover:underline underline-offset-4">Updates</Link></li>
                  <li><Link to="/updates/announcements" className="hover:underline underline-offset-4">Announcements</Link></li>
                  <li><Link to="/about" className="hover:underline underline-offset-4">About</Link></li>
                  <li><Link to="/contact/support" className="hover:underline underline-offset-4">Support &amp; Feedback</Link></li>
                  <li><Link to="/privacy-policy" className="hover:underline underline-offset-4">Privacy Policy</Link></li>
                  <li><Link to="/data-protection" className="hover:underline underline-offset-4">Data Protection</Link></li>
                  <li><Link to="/terms-and-conditions" className="hover:underline underline-offset-4">Terms and Conditions</Link></li>
                  <li><Link to="/cookie-policy" className="hover:underline underline-offset-4">Cookie Policy</Link></li>
                  <li><Link to="/refund-policy" className="hover:underline underline-offset-4">Refund Policy</Link></li>
                  <li><Link to="/security" className="hover:underline underline-offset-4">Security</Link></li>
                  <li><Link to="/accessibility" className="hover:underline underline-offset-4">Accessibility</Link></li>
                </ul>
              </div>
            </div>

            <div className="mt-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-6 text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              <span>&copy; 2026 VEPARI AI. All rights reserved.</span>
              <span className="font-mono-tabular text-[11px] tracking-[0.04em]">
                See. Understand. Grow. · Public Website
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
