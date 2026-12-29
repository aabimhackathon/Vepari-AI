import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type {
  BusinessIntelligenceProfileDto,
  BusinessSizeDto,
  SectorGroupDto,
} from '../../services/monitoring/monitoringApiClient.ts';
import { updateBusinessIntelligenceProfile } from '../../services/monitoring/monitoringApiClient.ts';

interface Props {
  readonly businessId: string;
  readonly profile: BusinessIntelligenceProfileDto;
  readonly sectors: readonly SectorGroupDto[];
  readonly onSaved: (next: BusinessIntelligenceProfileDto) => void;
}

const SIZE_LABELS: Record<BusinessSizeDto, string> = {
  aspiring_or_idea: 'Aspiring Founder / Idea Stage',
  micro: 'Micro Enterprise (Udyam Micro)',
  small: 'Small Enterprise',
  medium: 'Medium Enterprise',
  large: 'Larger Enterprise / Multi-Unit',
};

const ALL_CATEGORIES = [
  { id: 'economy', label: 'Economy & Macro Indicators' },
  { id: 'government_and_policy', label: 'Government, Schemes & MSME Policy' },
  { id: 'business_and_industry', label: 'Business & Sector Developments' },
  { id: 'financial_and_regulatory', label: 'Tax, Banking & Regulatory' },
  { id: 'global_developments', label: 'Global Trade & Multilateral' },
] as const;

export function BusinessIntelligenceProfileForm({ businessId, profile, sectors, onSaved }: Props) {
  const [countryCode, setCountryCode] = useState(profile.countryCode);
  const [jurisdictionOrState, setJurisdictionOrState] = useState(profile.jurisdictionOrState);
  const [cityOrLocality, setCityOrLocality] = useState(profile.cityOrLocality ?? '');
  const [businessSize, setBusinessSize] = useState<BusinessSizeDto>(profile.businessSize);
  const [primarySector, setPrimarySector] = useState(profile.primarySector);
  const [secondarySectors, setSecondarySectors] = useState<readonly string[]>(
    profile.secondarySectors,
  );
  const [activitiesText, setActivitiesText] = useState(profile.businessActivities.join(', '));
  const [productsText, setProductsText] = useState(profile.productsAndServices.join(', '));
  const [exportImportInvolvement, setExportImportInvolvement] = useState(
    profile.exportImportInvolvement,
  );
  const [currenciesText, setCurrenciesText] = useState(profile.operatingCurrencies.join(', '));
  const [targetMarketsText, setTargetMarketsText] = useState(profile.targetMarkets.join(', '));
  const [interestsText, setInterestsText] = useState(
    profile.regulatoryAndPolicyInterests.join(', '),
  );
  const [monitoredCategories, setMonitoredCategories] = useState<readonly string[]>(
    profile.monitoredCategories,
  );
  const [preferredLanguage, setPreferredLanguage] = useState(profile.preferredLanguage);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function parseCsv(raw: string): string[] {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
  }

  function toggleSecondarySector(id: string) {
    if (id === primarySector) return;
    setSecondarySectors((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev.slice(0, 4), id],
    );
  }

  function toggleCategory(id: string) {
    setMonitoredCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    const res = await updateBusinessIntelligenceProfile(businessId, {
      countryCode,
      jurisdictionOrState,
      cityOrLocality: cityOrLocality.trim() || null,
      businessSize,
      primarySector,
      secondarySectors,
      businessActivities: parseCsv(activitiesText),
      productsAndServices: parseCsv(productsText),
      exportImportInvolvement,
      operatingCurrencies: parseCsv(currenciesText).map((c) => c.toUpperCase()),
      targetMarkets: parseCsv(targetMarketsText).map((c) => c.toUpperCase()),
      regulatoryAndPolicyInterests: parseCsv(interestsText),
      monitoredCategories,
      preferredLanguage,
      timezone,
    });
    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Unable to save Business Intelligence Profile.');
      return;
    }
    onSaved(res.data.profile);
    setFeedback('Business Intelligence Profile updated. Sector matching & alerts will use this profile.');
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="neo-card rounded-[8px] p-6 space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
          Business Intelligence Profile
        </h2>
        <p className="text-xs leading-relaxed text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
          Defines how Phase 04 evaluates relevance across India and global updates. Sectors here use the
          18 initial broad groupings; granular sub-industry taxonomy arrives in Phase 05.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="bip-country" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Primary Country (ISO)
          </label>
          <select
            id="bip-country"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          >
            <option value="IN">IN — India</option>
            <option value="US">US — United States</option>
            <option value="GB">GB — United Kingdom</option>
            <option value="AE">AE — United Arab Emirates</option>
            <option value="SG">SG — Singapore</option>
            <option value="DE">DE — Germany</option>
            <option value="JP">JP — Japan</option>
          </select>
        </div>

        <div>
          <label htmlFor="bip-state" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            State / Jurisdiction
          </label>
          <input
            id="bip-state"
            type="text"
            value={jurisdictionOrState}
            onChange={(e) => setJurisdictionOrState(e.target.value)}
            maxLength={80}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>

        <div>
          <label htmlFor="bip-city" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            City / Region (Optional)
          </label>
          <input
            id="bip-city"
            type="text"
            value={cityOrLocality}
            onChange={(e) => setCityOrLocality(e.target.value)}
            placeholder="e.g., Pune, Surat, Bengaluru"
            maxLength={60}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>

        <div>
          <label htmlFor="bip-size" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Business Size / Stage
          </label>
          <select
            id="bip-size"
            value={businessSize}
            onChange={(e) => setBusinessSize(e.target.value as BusinessSizeDto)}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          >
            {Object.entries(SIZE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bip-sector" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Primary Business Sector
          </label>
          <select
            id="bip-sector"
            value={primarySector}
            onChange={(e) => setPrimarySector(e.target.value)}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          >
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bip-trade" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Export / Import Involvement
          </label>
          <select
            id="bip-trade"
            value={exportImportInvolvement}
            onChange={(e) =>
              setExportImportInvolvement(e.target.value as BusinessIntelligenceProfileDto['exportImportInvolvement'])
            }
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          >
            <option value="none">Domestic Only (No Exports/Imports)</option>
            <option value="exporter">Exporter</option>
            <option value="importer">Importer</option>
            <option value="both">Both Exporter &amp; Importer</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
          Secondary Sectors (Up to 5)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {sectors
            .filter((s) => s.id !== primarySector)
            .map((s) => {
              const selected = secondarySectors.includes(s.id);
              return (
                <label
                  key={s.id}
                  className="neo-inset-well rounded-[4px] px-3 py-2 flex items-center gap-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleSecondarySector(s.id)}
                    className="h-3.5 w-3.5 accent-[#C8A96B]"
                  />
                  <span className="truncate">{s.label}</span>
                </label>
              );
            })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="bip-activities" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Business Activities (comma-separated)
          </label>
          <input
            id="bip-activities"
            type="text"
            value={activitiesText}
            onChange={(e) => setActivitiesText(e.target.value)}
            placeholder="e.g., garment stitching, D2C fulfilment, B2B supply"
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>
        <div>
          <label htmlFor="bip-products" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Key Products / Services (comma-separated)
          </label>
          <input
            id="bip-products"
            type="text"
            value={productsText}
            onChange={(e) => setProductsText(e.target.value)}
            placeholder="e.g., cotton apparel, solar inverters, SaaS billing"
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>
        <div>
          <label htmlFor="bip-markets" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Target Markets (ISO Country Codes)
          </label>
          <input
            id="bip-markets"
            type="text"
            value={targetMarketsText}
            onChange={(e) => setTargetMarketsText(e.target.value)}
            placeholder="IN, US, AE, GB"
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>
        <div>
          <label htmlFor="bip-currencies" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Operating Currencies
          </label>
          <input
            id="bip-currencies"
            type="text"
            value={currenciesText}
            onChange={(e) => setCurrenciesText(e.target.value)}
            placeholder="INR, USD, AED"
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>
        <div>
          <label htmlFor="bip-interests" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
            Policy, Funding &amp; Regulatory Interests
          </label>
          <input
            id="bip-interests"
            type="text"
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            placeholder="MSME, GST, CGTMSE, RoDTEP, PLI"
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="bip-lang" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Language
            </label>
            <select
              id="bip-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi (India)</option>
              <option value="gu-IN">Gujarati (India)</option>
              <option value="mr-IN">Marathi (India)</option>
              <option value="ta-IN">Tamil (India)</option>
              <option value="en-US">English (Global)</option>
            </select>
          </div>
          <div>
            <label htmlFor="bip-tz" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Timezone
            </label>
            <select
              id="bip-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
          Monitored Intelligence Categories
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {ALL_CATEGORIES.map((cat) => (
            <label
              key={cat.id}
              className="neo-inset-well rounded-[4px] px-3 py-2 flex items-center gap-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={monitoredCategories.includes(cat.id)}
                onChange={() => toggleCategory(cat.id)}
                className="h-3.5 w-3.5 accent-[#C8A96B]"
              />
              <span>{cat.label}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="neo-btn-primary inline-flex items-center gap-2 rounded-[4px] px-5 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        Save Intelligence Profile
      </button>
    </form>
  );
}
