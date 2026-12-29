import { ExternalLink } from 'lucide-react';
import {
  isSafeExternalHttpsUrl,
  type GovernmentPolicyDto,
  type OfficialPolicyPortalDto,
} from '../../services/intelligence/intelligenceApiClient.ts';
import { EmptyStateCard } from '../workspace/WorkspacePrimitives.tsx';

export function GovernmentPolicyPanel({
  policies,
  portals,
}: {
  readonly policies: readonly GovernmentPolicyDto[];
  readonly portals: readonly OfficialPolicyPortalDto[];
}) {
  return (
    <div className="space-y-6">
      <div className="neo-card rounded-[8px] p-5 space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Official Government &amp; MSME Scheme Portal Directory
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-3xl">
            Verified primary portals for official statutory notifications, Udyam MSME registration, GST circulars, and scheme guidelines. Eligibility criteria and deadlines are never invented if absent from source announcements.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {portals.map((portal) => (
            <div key={portal.id} className="neo-inset-well rounded-[6px] p-4 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                  {portal.countryCode} &middot; {portal.jurisdiction}
                </p>
                <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {portal.name}
                </h3>
                <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">{portal.scopeSummary}</p>
              </div>
              {isSafeExternalHttpsUrl(portal.officialPortalUrl) && (
                <a
                  href={portal.officialPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                >
                  Open Official Portal <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Published Policy Announcements &amp; Institutional Notices
            </h2>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Structured from live official RSS/API items. Missing gazette dates or eligibility criteria are explicitly flagged as incomplete.
            </p>
          </div>
        </div>

        {policies.length === 0 ? (
          <EmptyStateCard
            title="No Policy Notices in Active Feed"
            description="Official policy notices will appear here when published by connected government and multilateral feeds."
          />
        ) : (
          <div className="space-y-3">
            {policies.map((pol) => (
              <article key={pol.id} className="neo-card rounded-[8px] p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                  <span>
                    {pol.countryCode} &middot; {pol.issuingAuthority} &middot; Status:{' '}
                    {pol.status.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
                    Verified {new Date(pol.lastVerifiedDate).toLocaleDateString('en-IN')}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {pol.officialTitle}
                </h3>

                {pol.summary && (
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                    {pol.summary}
                  </p>
                )}

                {pol.isIncomplete && (
                  <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                    Incomplete source metadata ({pol.incompleteFields.join(', ')}) — consult official gazette link for eligibility rules and effective dates.
                  </p>
                )}

                <div className="pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                    {pol.attribution.attributionText}
                  </span>
                  {isSafeExternalHttpsUrl(pol.officialNotificationUrl) && (
                    <a
                      href={pol.officialNotificationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      Official Release <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
