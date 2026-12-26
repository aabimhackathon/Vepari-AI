import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Compass,
  Loader2,
  Rocket,
} from 'lucide-react';
import {
  BusinessLifecycleStage,
  IndianEntityType,
} from '@vepari/statutory-rules';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  computeFiscalYearCode,
  createBusinessAtomically,
} from '../../services/businesses/businessService.ts';
import { WorkspacePageHeader } from '../../components/workspace/WorkspacePrimitives.tsx';

type FounderPath = 'NEW' | 'EXISTING';

function slugifyBusinessId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base || 'biz'}-${suffix}`;
}

export default function OnboardingPage() {
  const { refreshMemberships, setActiveBusinessId } = useAuth();
  const navigate = useNavigate();

  const [path, setPath] = useState<FounderPath>('NEW');
  const [legalName, setLegalName] = useState('');
  const [entityType, setEntityType] = useState<IndianEntityType>(IndianEntityType.SOLE_PROPRIETORSHIP);
  const [lifecycleStage, setLifecycleStage] = useState<BusinessLifecycleStage>(BusinessLifecycleStage.EXPLORING);
  const [fiscalStartMonth, setFiscalStartMonth] = useState(4);
  const [sector, setSector] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectPath = (next: FounderPath) => {
    setPath(next);
    setLifecycleStage(
      next === 'NEW' ? BusinessLifecycleStage.EXPLORING : BusinessLifecycleStage.OPERATING,
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const businessId = slugifyBusinessId(legalName);
      const res = await createBusinessAtomically({
        businessId,
        legalName,
        entityType,
        lifecycleStage,
        fiscalStartMonth,
        ...(sector.trim() ? { sector: sector.trim() } : {}),
        ...(city.trim() ? { city: city.trim() } : {}),
        ...(stateCode.trim() ? { stateCode: stateCode.trim() } : {}),
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      await refreshMemberships(res.businessId);
      setActiveBusinessId(res.businessId);
      if (lifecycleStage === BusinessLifecycleStage.EXPLORING) {
        navigate('/app/explore', { replace: true });
      } else if (lifecycleStage === BusinessLifecycleStage.ESTABLISHING) {
        navigate('/app/establish', { replace: true });
      } else {
        navigate('/app', { replace: true });
      }
    } catch {
      setError('Could not create business record. Ensure your email is verified and connection is active.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewFy = computeFiscalYearCode(new Date(), fiscalStartMonth);

  return (
    <div className="space-y-6 max-w-3xl">
      <WorkspacePageHeader
        eyebrow="Founder Onboarding"
        title="Set up your business workspace"
        subtitle="Creates an isolated multi-tenant business record, OWNER membership, reverse-index entry, fiscal settings, and Business Memory atomically in Cloud Firestore."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => selectPath('NEW')}
          aria-pressed={path === 'NEW'}
          className={`text-left rounded-[8px] p-5 border transition-colors cursor-pointer space-y-2 ${
            path === 'NEW'
              ? 'border-[#C8A96B] bg-[#F2E8D6]/75 dark:bg-[#312520]'
              : 'border-[#3B2F2A]/12 dark:border-[#F2E8D6]/14 hover:border-[#C8A96B]/60'
          }`}
        >
          <Compass className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
          <p className="text-sm font-semibold">New / Aspiring Founder</p>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 leading-relaxed">
            Explore ideas, compare 13 Indian entity types, and prepare setup paperwork before operating.
          </p>
        </button>

        <button
          type="button"
          onClick={() => selectPath('EXISTING')}
          aria-pressed={path === 'EXISTING'}
          className={`text-left rounded-[8px] p-5 border transition-colors cursor-pointer space-y-2 ${
            path === 'EXISTING'
              ? 'border-[#C8A96B] bg-[#F2E8D6]/75 dark:bg-[#312520]'
              : 'border-[#3B2F2A]/12 dark:border-[#F2E8D6]/14 hover:border-[#C8A96B]/60'
          }`}
        >
          <Building2 className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
          <p className="text-sm font-semibold">Existing Business Owner</p>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 leading-relaxed">
            Start directly in Operate with double-entry accounting, GST invoicing, expenses, credit, and team roles.
          </p>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="spatial-glass-panel rounded-[8px] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="onboard-name" className="text-xs font-semibold">
              {path === 'NEW' ? 'Working venture / business name' : 'Legal business name'}
            </label>
            <input
              id="onboard-name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="e.g. Kaveri Agro Foods LLP"
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-entity" className="text-xs font-semibold">Entity type</label>
            <select
              id="onboard-entity"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as IndianEntityType)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              {Object.values(IndianEntityType).map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-stage" className="text-xs font-semibold">Starting lifecycle stage</label>
            <select
              id="onboard-stage"
              value={lifecycleStage}
              onChange={(e) => setLifecycleStage(e.target.value as BusinessLifecycleStage)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              <option value={BusinessLifecycleStage.EXPLORING}>EXPLORING (Idea &amp; Validation)</option>
              <option value={BusinessLifecycleStage.ESTABLISHING}>ESTABLISHING (Registration &amp; Setup)</option>
              <option value={BusinessLifecycleStage.OPERATING}>OPERATING (Live Business)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-sector" className="text-xs font-semibold">Sector (optional)</label>
            <input
              id="onboard-sector"
              type="text"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              placeholder="Manufacturing, Retail, Services…"
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-city" className="text-xs font-semibold">City (optional)</label>
            <input
              id="onboard-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Madurai, Bengaluru, Pune…"
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-state" className="text-xs font-semibold">GST State Code (optional, 2 digits)</label>
            <input
              id="onboard-state"
              type="text"
              maxLength={2}
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value.replace(/\D/g, ''))}
              placeholder="33"
              className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="onboard-fy" className="text-xs font-semibold">
              Fiscal start month (Active FY: <span className="font-mono-tabular">{previewFy}</span>)
            </label>
            <input
              id="onboard-fy"
              type="number"
              min={1}
              max={12}
              value={fiscalStartMonth}
              onChange={(e) => setFiscalStartMonth(Number(e.target.value))}
              className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting || legalName.trim().length < 2}
            className="neo-btn-primary px-6 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            Create Business Workspace
            <ArrowRight className="h-4 w-4" />
          </button>
          <Link to="/app/join" className="neo-btn-secondary px-4 py-2.5 text-sm font-semibold rounded-[4px]">
            Have an Invite Code?
          </Link>
        </div>
      </form>
    </div>
  );
}
