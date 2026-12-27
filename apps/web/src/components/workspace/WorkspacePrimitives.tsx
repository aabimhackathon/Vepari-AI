import { useEffect, useRef, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';

export type BadgeTone = 'olive' | 'bronze' | 'terracotta' | 'espresso' | 'neutral';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  olive:
    'border-[#5A6B4F]/35 bg-[#5A6B4F]/12 text-[#3F4D36] dark:border-[#9CB08E]/35 dark:bg-[#5A6B4F]/22 dark:text-[#C5D8B7]',
  bronze:
    'border-[#C8A96B]/45 bg-[#C8A96B]/14 text-[#6B5324] dark:border-[#C8A96B]/40 dark:bg-[#C8A96B]/16 dark:text-[#E5CCA0]',
  terracotta:
    'border-[#9E4C3C]/35 bg-[#B45B4A]/12 text-[#8C3F31] dark:border-[#E28A79]/35 dark:bg-[#B45B4A]/20 dark:text-[#F0ADA0]',
  espresso:
    'border-[#3B2F2A]/30 bg-[#3B2F2A] text-[#FAF7F2] dark:border-[#C8A96B]/40 dark:bg-[#C8A96B] dark:text-[#1F1815]',
  neutral:
    'border-[#3B2F2A]/16 bg-[#F2E8D6]/60 text-[#3B2F2A]/85 dark:border-[#F2E8D6]/18 dark:bg-[#2B221E] dark:text-[#F2E8D6]/85',
};

export function inferStatusTone(status: string): BadgeTone {
  const s = status.toUpperCase();
  if (
    ['ACTIVE', 'POSTED', 'PAID', 'SETTLED', 'VALID', 'VERIFIED', 'APPROVED', 'PUBLISHED', 'CONNECTED', 'ACCEPTED', 'OPEN', 'COMPLETED', 'VERIFIED_RECORD'].includes(s)
  ) {
    return 'olive';
  }
  if (
    ['DRAFT', 'PENDING', 'IN_REVIEW', 'PENDING_REVIEW', 'EXPIRING_SOON', 'UNDER_REVIEW', 'CALCULATED_INSIGHT', 'EXPLORING', 'ESTABLISHING', 'SOFT_LOCKED', 'SUBMITTED'].includes(s)
  ) {
    return 'bronze';
  }
  if (
    ['OVERDUE', 'CANCELLED', 'REVOKED', 'EXPIRED', 'REJECTED', 'SUSPENDED', 'HARD_LOCKED', 'PAUSED_CLOSED', 'REVERSED'].includes(s)
  ) {
    return 'terracotta';
  }
  return 'neutral';
}

export function StatusBadge({
  label,
  tone,
}: {
  readonly label: string;
  readonly tone?: BadgeTone;
}) {
  const resolved = tone ?? inferStatusTone(label);
  return (
    <span
      className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[10.5px] font-mono-tabular font-medium uppercase tracking-[0.06em] whitespace-nowrap ${BADGE_CLASSES[resolved]}`}
    >
      {label.replace(/_/g, ' ')}
    </span>
  );
}

export function formatInrFromPaise(paise: number): string {
  const safe = Number.isSafeInteger(paise) ? paise : Math.round(paise);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}₹${rupees.toLocaleString('en-IN')}.${frac}`;
}

/**
 * Exact decimal-string parser converting INR text (e.g. "1,234.50") directly to integer paise
 * without intermediate IEEE-754 floating-point multiplication drift.
 */
export function parseRupeeStringToPaise(input: string): number | null {
  const cleaned = input.replace(/[,₹\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise < 0) return null;
  return paise;
}

export function RupeeInput({
  id,
  value,
  onChange,
  placeholder = '0.00',
  disabled = false,
  className = '',
}: {
  readonly id?: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]"
      >
        ₹
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))}
        placeholder={placeholder}
        className={`neo-inset-well w-full pl-7 pr-3 py-2 text-sm font-mono-tabular text-right text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B] disabled:opacity-60 ${className}`}
      />
    </div>
  );
}

export function WorkspacePageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/18">
      <div className="space-y-1.5 min-w-0">
        <p className="neo-eyebrow">{eyebrow}</p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 max-w-3xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export function TabStrip<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
}: {
  readonly tabs: readonly { readonly id: T; readonly label: string }[];
  readonly active: T;
  readonly onChange: (id: T) => void;
  readonly ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5 border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pb-2"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`rounded-[4px] px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isActive
                ? 'neo-nav-active'
                : 'text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E]/60'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyStateCard({
  icon,
  title,
  description,
  action,
}: {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}) {
  return (
    <div className="neo-inset-well rounded-[8px] p-8 sm:p-10 text-center space-y-3">
      {icon && (
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#C8A96B]/40 bg-[#FAF7F2] dark:bg-[#2B221E] text-[#7D622D] dark:text-[#C8A96B]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">{title}</h3>
      <p className="text-sm text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle = 'No records yet',
  emptyDescription = 'Real records will appear here once created.',
}: {
  readonly columns: readonly {
    readonly key: string;
    readonly header: string;
    readonly align?: 'left' | 'right';
    readonly render: (row: T) => ReactNode;
  }[];
  readonly rows: readonly T[];
  readonly rowKey: (row: T, index: number) => string;
  readonly loading?: boolean;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
}) {
  if (loading) {
    return (
      <div className="neo-inset-well rounded-[8px] p-8 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading records…</span>
      </div>
    );
  }
  if (rows.length === 0) {
    return <EmptyStateCard title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className="overflow-x-auto rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 bg-[#FAF7F2]/60 dark:bg-[#241C18]/70">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 bg-[#F2E8D6]/55 dark:bg-[#2E241F]/80">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-3.5 py-2.5 text-[10.5px] font-mono-tabular font-medium uppercase tracking-[0.1em] text-[#7D622D] dark:text-[#C8A96B] whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#3B2F2A]/10 dark:divide-[#C8A96B]/12">
          {rows.map((row, idx) => (
            <tr
              key={rowKey(row, idx)}
              className="hover:bg-[#F2E8D6]/35 dark:hover:bg-[#312520]/60 transition-colors"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-3 align-top ${col.align === 'right' ? 'text-right font-mono-tabular' : ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  readonly busy?: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  readonly children?: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !containerRef.current) return;
      const focusable = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    containerRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus();
    };
  }, [busy, onClose, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1815]/60 backdrop-blur-[2px]"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="spatial-glass-overlay w-full max-w-lg rounded-[8px] p-6 space-y-4 outline-none max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3
              className={`text-lg font-semibold ${
                destructive
                  ? 'text-[#9E4C3C] dark:text-[#E28A79]'
                  : 'text-[#3B2F2A] dark:text-[#FAF7F2]'
              }`}
            >
              {title}
            </h3>
            {description && (
              <p className="text-xs leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-[4px] hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer ${
              destructive ? 'bg-[#9E4C3C] text-[#FAF7F2] hover:opacity-90' : 'neo-btn-primary'
            }`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function BreakdownBars({
  items,
}: {
  readonly items: readonly { readonly label: string; readonly value: number; readonly display: string; readonly tone?: BadgeTone }[];
}) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.max(0, Math.min(100, Math.round((Math.abs(item.value) / max) * 100)));
        const barColor =
          item.tone === 'terracotta'
            ? 'bg-[#B45B4A]'
            : item.tone === 'olive'
              ? 'bg-[#5A6B4F]'
              : 'bg-[#C8A96B]';
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85 truncate">{item.label}</span>
              <span className="font-mono-tabular font-medium shrink-0">{item.display}</span>
            </div>
            <div className="h-2 rounded-full bg-[#3B2F2A]/10 dark:bg-[#F2E8D6]/10 overflow-hidden">
              <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PrintableSheet({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between print:hidden">
        <span className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
          Print-ready sheet (use browser Print &rarr; Save as PDF)
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="neo-btn-secondary px-3.5 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
        >
          Print / Save PDF
        </button>
      </div>
      <div className="rounded-[8px] border border-[#3B2F2A]/15 bg-[#FAF7F2] text-[#3B2F2A] p-6 sm:p-8 print:border-0 print:p-0 space-y-5">
        <div className="border-b border-[#3B2F2A]/15 pb-3 flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold font-wordmark">{title}</h2>
          <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D]">
            VEPARI AI
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
