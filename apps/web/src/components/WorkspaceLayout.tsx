import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  CreditCard,
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  GraduationCap,
  Handshake,
  Landmark,
  Languages,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Rocket,
  Scale,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { AccountMenu } from './auth/AccountMenu.tsx';
import { BrandMark } from './BrandMark.tsx';
import { StatusBadge } from './workspace/WorkspacePrimitives.tsx';

interface NavEntry {
  readonly to: string;
  readonly label: string;
  readonly icon: typeof LayoutDashboard;
  readonly group: string;
  readonly adminOnly?: boolean;
}

const WORKSPACE_NAV: readonly NavEntry[] = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, group: 'Core' },
  { to: '/app/co-founder', label: 'AI Co-Founder', icon: Sparkles, group: 'Core' },

  { to: '/app/explore', label: 'Explore', icon: Compass, group: 'Journey' },
  { to: '/app/idea-lab', label: 'Idea Lab', icon: Lightbulb, group: 'Journey' },
  { to: '/app/edp', label: 'EDP Academy', icon: GraduationCap, group: 'Journey' },
  { to: '/app/establish', label: 'Establish', icon: Rocket, group: 'Journey' },
  { to: '/app/grow', label: 'Grow', icon: TrendingUp, group: 'Journey' },

  { to: '/app/accounting', label: 'Accounting', icon: BookOpen, group: 'Operate' },
  { to: '/app/sales', label: 'Sales & Invoices', icon: Receipt, group: 'Operate' },
  { to: '/app/expenses', label: 'Expenses', icon: Wallet, group: 'Operate' },
  { to: '/app/credit', label: 'Credit Intelligence', icon: CreditCard, group: 'Operate' },
  { to: '/app/paperwork', label: 'Paperwork', icon: FileText, group: 'Operate' },
  { to: '/app/compliance', label: 'Compliance', icon: Scale, group: 'Operate' },
  { to: '/app/markets', label: 'Market Data', icon: Globe, group: 'Operate' },
  { to: '/app/intelligence', label: 'Intelligence', icon: Newspaper, group: 'Operate' },
  { to: '/app/monitoring', label: 'Sector Monitoring', icon: Target, group: 'Operate' },
  { to: '/app/industry-directory', label: 'Industry Directory', icon: FolderTree, group: 'Operate' },

  { to: '/app/capital', label: 'Capital', icon: Landmark, group: 'Four Pillars' },
  { to: '/app/network', label: 'Network', icon: Handshake, group: 'Four Pillars' },
  { to: '/app/mentorship', label: 'Mentorship', icon: GraduationCap, group: 'Four Pillars' },

  { to: '/app/team', label: 'Team & Roles', icon: Users, group: 'Company' },
  { to: '/app/company', label: 'Company Settings', icon: Settings, group: 'Company' },
  { to: '/app/notifications', label: 'Notifications', icon: Bell, group: 'Company' },

  { to: '/app/account', label: 'Account', icon: UserCog, group: 'Account' },
  { to: '/admin', label: 'Admin Console', icon: Shield, group: 'Account', adminOnly: true },
];

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Command Centre',
  '/app/onboarding': 'Founder Onboarding',
  '/app/join': 'Accept Invitation',
  '/app/co-founder': 'AI Co-Founder',
  '/app/explore': 'Explore',
  '/app/idea-lab': 'Idea Lab & Validation',
  '/app/edp': 'EDP Academy & Ventures',
  '/app/establish': 'Establish',
  '/app/grow': 'Grow',
  '/app/accounting': 'Accounting',
  '/app/sales': 'Sales & GST Invoices',
  '/app/expenses': 'Expenses & Suppliers',
  '/app/credit': 'Credit Intelligence',
  '/app/paperwork': 'Paperwork Vault',
  '/app/compliance': 'Compliance Intelligence',
  '/app/markets': 'Market Data',
  '/app/intelligence': 'Economic & Policy Intelligence',
  '/app/monitoring': 'Sector Monitoring & Alerts',
  '/app/industry-directory': 'Industry & Business Activity Taxonomy',
  '/app/capital': 'Capital Pillar',
  '/app/network': 'Network Pillar',
  '/app/mentorship': 'Mentorship Pillar',
  '/app/team': 'Team & Roles',
  '/app/company': 'Company Settings',
  '/app/notifications': 'Notifications',
  '/app/account': 'Account & Preferences',
  '/admin': 'Admin Console',
};

const NAV_GROUPS = ['Core', 'Journey', 'Operate', 'Four Pillars', 'Company', 'Account'] as const;

export function WorkspaceLayout({ children }: { readonly children: ReactNode }) {
  const {
    adminRole,
    resolvedDark,
    updateTheme,
    memberships,
    activeMembership,
    activeBusinessId,
    setActiveBusinessId,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  const visibleNav = WORKSPACE_NAV.filter((item) => !item.adminOnly || Boolean(adminRole));
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Workspace';
  const activeCompanies = memberships.filter((m) => m.status === 'ACTIVE');

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setSwitcherOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen && !switcherOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (switcherOpen && switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen, switcherOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const renderNavGroups = (onItemClick?: () => void, collapsed = false) => (
    <div className="space-y-4">
      {NAV_GROUPS.map((group) => {
        const items = visibleNav.filter((item) => item.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-0.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#7D622D]/80 dark:text-[#C8A96B]/75">
                {group}
              </p>
            )}
            {items.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={onItemClick}
                  title={collapsed ? label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? 'neo-nav-active text-[#FAF7F2] dark:text-[#1F1815]'
                      : 'text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E]/70'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[#C8A96B] dark:text-[#1F1815]'
                        : 'text-[#7D622D] dark:text-[#C8A96B]'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#1F1815] text-[#3B2F2A] dark:text-[#F2E8D6] flex overflow-x-hidden">
      {/* Desktop collapsible spatial rail */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden md:flex flex-col shrink-0 spatial-glass-rail border-r border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 transition-[width] duration-200 print:hidden ${
          railCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
          <Link
            to="/app"
            className="overflow-hidden whitespace-nowrap flex items-center"
            aria-label="VEPARI AI Workspace"
          >
            {railCollapsed ? (
              <span className="h-9 w-9 inline-flex items-center justify-center rounded-[4px] border border-[#C8A96B]/60 bg-[#FAF7F2] dark:bg-[#2B221E] text-xs font-wordmark font-bold text-[#3B2F2A] dark:text-[#F2E8D6]">
                VA
              </span>
            ) : (
              <BrandMark compact />
            )}
          </Link>
        </div>

        <nav className="flex-1 p-2.5 overflow-y-auto">{renderNavGroups(undefined, railCollapsed)}</nav>

        <div className="p-2.5 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
          <Link
            to="/"
            title={railCollapsed ? 'Public Website' : undefined}
            className="flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E]/70 transition-colors"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {!railCollapsed && <span className="truncate">Public Website</span>}
          </Link>
          <button
            type="button"
            onClick={() => setRailCollapsed((prev) => !prev)}
            aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-full flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E]/70 transition-colors cursor-pointer"
          >
            {railCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <PanelLeftClose className="h-4 w-4 shrink-0" />
            )}
            {!railCollapsed && <span className="truncate">Collapse Rail</span>}
          </button>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-[#1F1815]/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full spatial-glass-overlay p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12">
              <BrandMark compact />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-[4px] text-[#3B2F2A] dark:text-[#F2E8D6] hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 overflow-y-auto">
              {renderNavGroups(() => setMobileOpen(false), false)}
            </nav>
            <div className="pt-3 border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12">
              <Link
                to="/"
                className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#7D622D] dark:text-[#C8A96B]"
              >
                <ExternalLink className="h-4 w-4" />
                Back to Public Website
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 neo-glass-bar px-3 sm:px-6 flex items-center justify-between gap-2 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open workspace navigation"
              className="md:hidden p-2 rounded-[4px] text-[#3B2F2A] dark:text-[#F2E8D6] hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Company Switcher */}
            <div ref={switcherRef} className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                aria-expanded={switcherOpen}
                aria-label="Switch active company"
                className="inline-flex items-center gap-2 rounded-[4px] border border-[#C8A96B]/40 bg-[#F2E8D6]/65 dark:bg-[#2B221E]/85 px-2.5 py-1.5 text-xs font-medium text-[#3B2F2A] dark:text-[#F2E8D6] hover:border-[#7D622D] dark:hover:border-[#C8A96B] max-w-[180px] sm:max-w-[240px] cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5 shrink-0 text-[#7D622D] dark:text-[#C8A96B]" />
                <span className="truncate">
                  {activeMembership?.legalName ?? 'Select / Create Business'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>

              {switcherOpen && (
                <div className="spatial-glass-overlay absolute left-0 mt-2 w-72 rounded-[8px] p-2 z-50 space-y-1">
                  <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#7D622D] dark:text-[#C8A96B]">
                    Your Companies ({activeCompanies.length})
                  </p>
                  {activeCompanies.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                      No active company yet. Create one or accept an invite to start operating.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-0.5">
                      {activeCompanies.map((m) => {
                        const selected = m.businessId === activeBusinessId;
                        return (
                          <button
                            key={m.businessId}
                            type="button"
                            onClick={() => {
                              setActiveBusinessId(m.businessId);
                              setSwitcherOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-[4px] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                                : 'hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B221E]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{m.legalName}</p>
                              <p className="text-[10px] opacity-80 font-mono-tabular">
                                {m.role.replace(/_/g, ' ')} · {m.lifecycleStage}
                              </p>
                            </div>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="pt-1 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        navigate('/app/onboarding');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B221E] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create New Business
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        navigate('/app/join');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-xs font-medium text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85 hover:bg-[#F2E8D6]/75 dark:hover:bg-[#3B221E] cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B]" />
                      Join with Invite Code
                    </button>
                  </div>
                </div>
              )}
            </div>

            <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-1.5 text-sm min-w-0">
              <ChevronRight className="h-3.5 w-3.5 text-[#3B2F2A]/40 dark:text-[#F2E8D6]/40 shrink-0" />
              <span className="font-semibold truncate">{currentTitle}</span>
              {activeMembership && <StatusBadge label={activeMembership.role} tone="bronze" />}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/platform/multilingual"
              aria-label="Supported languages"
              title="Supported languages (23)"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 hover:border-[#C8A96B]/60 text-[#7D622D] dark:text-[#C8A96B] transition-colors"
            >
              <Languages className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => void updateTheme(resolvedDark ? 'light' : 'dark')}
              aria-label={resolvedDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 hover:border-[#C8A96B]/60 text-[#7D622D] dark:text-[#C8A96B] transition-colors cursor-pointer"
            >
              {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label="Notifications"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 hover:border-[#C8A96B]/60 text-[#7D622D] dark:text-[#C8A96B] transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="spatial-glass-overlay absolute right-0 mt-2 w-72 rounded-[8px] p-4 z-50 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                    Notifications
                  </p>
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                    Open the Notifications Center for live computed alerts (overdue dues, expiring paperwork, invites, and bookings).
                  </p>
                  <Link
                    to="/app/notifications"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                  >
                    Open Notifications Center <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            <AccountMenu compact />
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-10">
          {children}
        </main>

        {/* Mobile bottom navigation bar */}
        <nav
          aria-label="Mobile workspace navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 neo-glass-bar border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] print:hidden"
        >
          <div className="grid grid-cols-4 gap-1">
            {[
              { to: '/app', label: 'Home', icon: LayoutDashboard },
              { to: '/app/accounting', label: 'Operate', icon: BookOpen },
              { to: '/app/capital', label: 'Pillars', icon: Landmark },
              { to: '/app/co-founder', label: 'Co-Founder', icon: Sparkles },
            ].map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 rounded-[4px] py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'text-[#3B2F2A] dark:text-[#FAF7F2] bg-[#F2E8D6]/75 dark:bg-[#3B221E]/85'
                      : 'text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                  <span className="truncate max-w-full px-1">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
