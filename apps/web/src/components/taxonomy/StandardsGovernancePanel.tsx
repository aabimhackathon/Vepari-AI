import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import {
  fetchTaxonomyStandardsAndGovernance,
  type ClassificationStandardDto,
  type CountryTaxonomyExtensionDto,
  type TaxonomyChangelogEntryDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function StandardsGovernancePanel() {
  const [standards, setStandards] = useState<readonly ClassificationStandardDto[]>([]);
  const [extensions, setExtensions] = useState<readonly CountryTaxonomyExtensionDto[]>([]);
  const [changelog, setChangelog] = useState<readonly TaxonomyChangelogEntryDto[]>([]);
  const [datasetVersion, setDatasetVersion] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGovernance = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTaxonomyStandardsAndGovernance();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Unable to load standards governance registry.');
      return;
    }
    setStandards(res.data.standards);
    setExtensions(res.data.countryExtensions);
    setChangelog(res.data.changelog);
    setDatasetVersion(res.data.datasetVersion);
  }, []);

  useEffect(() => {
    void loadGovernance();
  }, [loadGovernance]);

  if (loading) {
    return (
      <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
        Loading global classification standards & licensing governance…
      </div>
    );
  }

  if (error) {
    return <EmptyStateCard title="Standards Governance Unavailable" description={error} />;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/85 dark:bg-[#241C18]/85 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#5A6B4F] dark:text-[#9CB08E] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Authoritative Standards Register & Licensing Compliance
            </h3>
            <p className="text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
              VEPARI strictly honors proprietary copyright and licensing boundaries. Commercial standards (GICS, ICB, UNSPSC) require commercial authorization and zero unverified codes are redistributed or invented.
            </p>
          </div>
        </div>
        <StatusBadge label={`VEPARI Taxonomy v${datasetVersion}`} tone="olive" />
      </div>

      <div className="space-y-3">
        {standards.map((std) => (
          <div
            key={std.id}
            className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {std.shortName}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    {std.version}
                  </span>
                  <StatusBadge
                    label={std.datasetStatus}
                    tone={
                      std.datasetStatus === 'REQUIRES_LICENSE'
                        ? 'terracotta'
                        : std.datasetStatus === 'ACTIVE_WITH_LIMITATIONS'
                          ? 'bronze'
                          : 'neutral'
                    }
                  />
                </div>
                <p className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 mt-0.5">
                  {std.fullName} · {std.issuingInstitution}
                </p>
              </div>

              <a
                href={std.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline shrink-0"
              >
                Official Source <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 pt-1 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Code Structure
                </p>
                <p className="mt-0.5">{std.codeStructure}</p>
                <p className="font-mono-tabular text-[11px] opacity-75">{std.codePatternDescription}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Licensing & Commercial Use
                </p>
                <p className="mt-0.5">{std.licensingConditions}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  Current Operational Limitation
                </p>
                <p className="mt-0.5">{std.limitations}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Country Terminology Extensions + Version Changelog */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-3 text-xs">
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Country & Regional Terminology Extensions ({extensions.length})
          </p>
          <div className="divide-y divide-[#3B2F2A]/10 dark:divide-[#F2E8D6]/10">
            {extensions.map((ext) => (
              <div key={ext.id} className="py-2 space-y-0.5">
                <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {ext.countryName} ({ext.countryCode}) · {ext.localTerminology.join(', ')}
                </p>
                <p className="text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
                  {ext.nationalStandardReference}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-3 text-xs">
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Taxonomy Versioning & Deprecation Changelog
          </p>
          <div className="divide-y divide-[#3B2F2A]/10 dark:divide-[#F2E8D6]/10">
            {changelog.map((entry) => (
              <div key={entry.version} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    v{entry.version}
                  </span>
                  <span className="font-mono-tabular text-[11px] opacity-75">{entry.date}</span>
                </div>
                <p className="text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">{entry.summary}</p>
                {entry.deprecatedCodes.length > 0 && (
                  <p className="font-mono-tabular text-[11px] text-[#9E4C3C] dark:text-[#E28A79]">
                    Deprecated/Retired codes preserved for history: {entry.deprecatedCodes.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
