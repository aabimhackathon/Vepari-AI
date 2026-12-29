import { ShieldAlert } from 'lucide-react';
import type { CryptoAssetDto } from '../../services/market/marketApiClient.ts';
import { DataTable, EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function CryptoPanel({
  status,
  assets,
  message,
  requiredAction,
}: {
  readonly status: 'active' | 'blocked_by_external_dependency';
  readonly assets: readonly CryptoAssetDto[];
  readonly message: string | null;
  readonly requiredAction: string | null;
}) {
  return (
    <div className="neo-card rounded-[8px] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Cryptocurrency Market Assets
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Strictly separated from ISO 4217 fiat currencies. Informational reference only; not trading, custody, or investment advice.
          </p>
        </div>
        <StatusBadge
          label={status === 'active' ? 'ACTIVE FEED' : 'BLOCKED BY LICENCE'}
          tone={status === 'active' ? 'olive' : 'bronze'}
        />
      </div>

      {status !== 'active' ? (
        <EmptyStateCard
          icon={<ShieldAlert className="h-5 w-5" />}
          title="Commercial Crypto Data Licence Required"
          description={`${message ?? 'Commercial crypto market feed is currently disabled.'}${
            requiredAction ? ` Required action: ${requiredAction}` : ''
          }`}
        />
      ) : (
        <DataTable
          columns={[
            {
              key: 'rank',
              header: '#',
              render: (a) => <span className="font-mono-tabular">{a.marketCapRank ?? '—'}</span>,
            },
            {
              key: 'asset',
              header: 'Asset',
              render: (a) => (
                <div>
                  <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">{a.name}</p>
                  <p className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">{a.symbol}</p>
                </div>
              ),
            },
            {
              key: 'price',
              header: 'Price (USD)',
              align: 'right',
              render: (a) => <span className="font-mono-tabular">{a.priceUsdDecimal ?? '—'}</span>,
            },
            {
              key: 'mcap',
              header: 'Market Cap (USD)',
              align: 'right',
              render: (a) => <span className="font-mono-tabular">{a.marketCapUsdDecimal ?? '—'}</span>,
            },
            {
              key: 'chg24h',
              header: '24h %',
              align: 'right',
              render: (a) => (
                <span className="font-mono-tabular">{a.change24hPercent ? `${a.change24hPercent}%` : '—'}</span>
              ),
            },
          ]}
          rows={assets}
          rowKey={(a) => a.assetId}
          emptyTitle="No crypto assets returned"
          emptyDescription="No live crypto quotes are available from the configured provider."
        />
      )}
    </div>
  );
}
