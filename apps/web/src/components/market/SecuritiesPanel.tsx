import { ShieldAlert } from 'lucide-react';
import { DataTable, EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function SecuritiesPanel({
  status,
  marketSessions,
  trackedIndicesCatalog,
  message,
  requiredAction,
}: {
  readonly status: 'active' | 'blocked_by_external_dependency';
  readonly marketSessions: readonly {
    readonly exchangeCode: string;
    readonly countryCode: string;
    readonly timezone: string;
    readonly sessionStatus: string;
  }[];
  readonly trackedIndicesCatalog: readonly {
    readonly id: string;
    readonly name: string;
    readonly exchangeCode: string;
    readonly countryCode: string;
    readonly tradingCurrency: string;
    readonly status: 'blocked_by_external_dependency';
  }[];
  readonly message: string | null;
  readonly requiredAction: string | null;
}) {
  return (
    <div className="space-y-6">
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Exchange Regular Session Status
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Timezone-aware regular trading hours only (exchange holidays not included).
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {marketSessions.map((session) => (
            <div key={session.exchangeCode} className="neo-inset-well rounded-[6px] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular font-semibold text-sm">{session.exchangeCode}</span>
                <StatusBadge
                  label={session.sessionStatus}
                  tone={session.sessionStatus === 'open' ? 'olive' : 'neutral'}
                />
              </div>
              <p className="text-[11px] font-mono-tabular text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70 truncate">
                {session.timezone}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Indian & Global Securities Indices
            </h2>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              No scraping and no fabricated index values. Real-time NSE/BSE feeds require exchange-authorised vendor licensing.
            </p>
          </div>
          <StatusBadge
            label={status === 'active' ? 'EOD LICENSED' : 'BLOCKED BY LICENCE'}
            tone={status === 'active' ? 'olive' : 'bronze'}
          />
        </div>

        <EmptyStateCard
          icon={<ShieldAlert className="h-5 w-5" />}
          title="Authorised Securities Feed Required"
          description={`${message ?? 'Securities market data requires authorised exchange or commercial vendor licensing.'}${
            requiredAction ? ` Required action: ${requiredAction}` : ''
          }`}
        />

        <DataTable
          columns={[
            { key: 'name', header: 'Index', render: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'ex', header: 'Exchange', render: (r) => <span className="font-mono-tabular">{r.exchangeCode}</span> },
            { key: 'ccy', header: 'Currency', render: (r) => <span className="font-mono-tabular">{r.tradingCurrency}</span> },
            {
              key: 'status',
              header: 'Feed Status',
              render: () => <StatusBadge label="BLOCKED BY LICENCE" tone="bronze" />,
            },
          ]}
          rows={trackedIndicesCatalog}
          rowKey={(r) => r.id}
        />
      </div>
    </div>
  );
}
