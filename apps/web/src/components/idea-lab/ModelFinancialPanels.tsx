import { useState, type FormEvent } from 'react';
import {
  evaluateIdeaFinancials,
  formatMinorUnits,
  saveIdeaBusinessModel,
  type BusinessModelDto,
  type BusinessModelTypeDto,
  type FinancialFeasibilityDto,
  type IdeaLabCatalogDto,
  type RevenueStreamDto,
} from '../../services/ideaLab/ideaLabApiClient.ts';
import { DataTable, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function BusinessModelBuilderPanel({
  ideaId,
  catalog,
  initialModel,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly catalog: IdeaLabCatalogDto;
  readonly initialModel: BusinessModelDto | null;
  readonly onUpdated: () => Promise<void>;
}) {
  const [primaryModel, setPrimaryModel] = useState<BusinessModelTypeDto>(initialModel?.primaryModel ?? 'b2b');
  const [valueProp, setValueProp] = useState(initialModel?.valueProposition ?? '');
  const [segments, setSegments] = useState(initialModel?.customerSegments.join(', ') ?? '');
  const [channels, setChannels] = useState(initialModel?.distributionChannels.join(', ') ?? '');
  const [relationships, setRelationships] = useState(initialModel?.customerRelationships.join(', ') ?? '');
  const [costDrivers, setCostDrivers] = useState(initialModel?.keyCostDrivers.join(', ') ?? '');
  const [streamLabel, setStreamLabel] = useState(initialModel?.revenueStreams[0]?.label ?? 'Core Product / Retainer');
  const [streamPrice, setStreamPrice] = useState(
    initialModel?.revenueStreams[0] ? String(initialModel.revenueStreams[0].unitPriceMinor / 100) : '2500',
  );
  const [streamVarCost, setStreamVarCost] = useState(
    initialModel?.revenueStreams[0] ? String(initialModel.revenueStreams[0].unitVariableCostMinor / 100) : '1200',
  );
  const [streamUnits, setStreamUnits] = useState(
    initialModel?.revenueStreams[0] ? String(initialModel.revenueStreams[0].monthlyBaseUnits) : '40',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const stream: RevenueStreamDto = {
      id: 'stream_1',
      label: streamLabel,
      modelType: primaryModel,
      unitLabel: 'unit / order',
      unitPriceMinor: Math.max(0, Math.round(Number(streamPrice || 0) * 100)),
      unitVariableCostMinor: Math.max(0, Math.round(Number(streamVarCost || 0) * 100)),
      monthlyBaseUnits: Math.max(1, Math.floor(Number(streamUnits || 1))),
    };
    const res = await saveIdeaBusinessModel({
      ideaId,
      primaryModel,
      supportedModels: [primaryModel],
      valueProposition: valueProp,
      customerSegments: segments.split(',').map((s) => s.trim()).filter(Boolean),
      distributionChannels: channels.split(',').map((s) => s.trim()).filter(Boolean),
      customerRelationships: relationships.split(',').map((s) => s.trim()).filter(Boolean),
      revenueStreams: [stream],
      keyCostDrivers: costDrivers.split(',').map((s) => s.trim()).filter(Boolean),
      evidenceCategory: 'explicit_assumption',
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not save business model canvas.');
      return;
    }
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      <form onSubmit={(e) => void handleSave(e)} className="neo-surface-card rounded-[8px] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Business Model Builder (18 Models & Revenue Streams)</h3>
          <StatusBadge label={primaryModel} tone="bronze" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="font-medium">Primary Operating Model</span>
            <select value={primaryModel} onChange={(e) => setPrimaryModel(e.target.value as BusinessModelTypeDto)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
              {catalog.businessModels.map((m) => (
                <option key={m.id} value={m.id}>{m.label} — {m.description}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Value Proposition</span>
            <input required value={valueProp} onChange={(e) => setValueProp(e.target.value)} placeholder="Clear value delivered vs existing buyer alternatives" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={segments} onChange={(e) => setSegments(e.target.value)} placeholder="Customer segments (comma-separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={channels} onChange={(e) => setChannels(e.target.value)} placeholder="Distribution channels (direct, distributors, B2B)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={relationships} onChange={(e) => setRelationships(e.target.value)} placeholder="Customer acquisition & retention relationships" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={costDrivers} onChange={(e) => setCostDrivers(e.target.value)} placeholder="Primary cost drivers (raw material, freight, staff)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>
        <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 space-y-2">
          <p className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">Primary Revenue Stream Economics</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required value={streamLabel} onChange={(e) => setStreamLabel(e.target.value)} placeholder="Stream label" className="neo-inset-well px-3 py-2 rounded-[4px]" />
            <input required type="number" min={0} step="0.01" value={streamPrice} onChange={(e) => setStreamPrice(e.target.value)} placeholder="Unit price" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
            <input required type="number" min={0} step="0.01" value={streamVarCost} onChange={(e) => setStreamVarCost(e.target.value)} placeholder="Variable cost / unit" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
            <input required type="number" min={1} value={streamUnits} onChange={(e) => setStreamUnits(e.target.value)} placeholder="Base monthly units" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
          </div>
        </div>
        <button type="submit" disabled={saving} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          {saving ? 'Saving Model…' : 'Save Business Model'}
        </button>
      </form>
    </div>
  );
}

export function FinancialFeasibilityPanel({
  ideaId,
  defaultCurrencyCode,
  catalog,
  businessModel,
  initialFinancials,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly defaultCurrencyCode: string;
  readonly catalog: IdeaLabCatalogDto;
  readonly businessModel: BusinessModelDto | null;
  readonly initialFinancials: FinancialFeasibilityDto | null;
  readonly onUpdated: () => Promise<void>;
}) {
  const [currencyCode, setCurrencyCode] = useState(initialFinancials?.currencyCode ?? defaultCurrencyCode);
  const [equipCost, setEquipCost] = useState('150000');
  const [setupCost, setSetupCost] = useState('50000');
  const [invCost, setInvCost] = useState('75000');
  const [rentCost, setRentCost] = useState('18000');
  const [staffCost, setStaffCost] = useState('35000');
  const [otherOpex, setOtherOpex] = useState('12000');
  const [wcMonths, setWcMonths] = useState('3');
  const [unitPrice, setUnitPrice] = useState(
    businessModel?.revenueStreams[0] ? String(businessModel.revenueStreams[0].unitPriceMinor / 100) : '2500',
  );
  const [unitVarCost, setUnitVarCost] = useState(
    businessModel?.revenueStreams[0] ? String(businessModel.revenueStreams[0].unitVariableCostMinor / 100) : '1200',
  );
  const [monthlyUnits, setMonthlyUnits] = useState(
    businessModel?.revenueStreams[0] ? String(businessModel.revenueStreams[0].monthlyBaseUnits) : '80',
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const minorUnit = catalog.featuredCurrencies.find((c) => c.code === currencyCode)?.minorUnit ?? 2;
  const scale = 10 ** minorUnit;

  async function handleEvaluate(e: FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError(null);
    const res = await evaluateIdeaFinancials({
      ideaId,
      currencyCode,
      workingCapitalMonths: Number(wcMonths || 3),
      initialInvestments: [
        { category: 'equipment_machinery', label: 'Equipment & Machinery', amountMinor: Math.round(Number(equipCost || 0) * scale), evidenceCategory: 'explicit_assumption' },
        { category: 'setup_renovation', label: 'Setup, Deposits & Registration', amountMinor: Math.round(Number(setupCost || 0) * scale), evidenceCategory: 'explicit_assumption' },
        { category: 'initial_inventory', label: 'Initial Inventory & Materials', amountMinor: Math.round(Number(invCost || 0) * scale), evidenceCategory: 'explicit_assumption' },
      ],
      operatingCosts: [
        { category: 'rent_space', label: 'Premises / Rent & Utilities', monthlyFixedMinor: Math.round(Number(rentCost || 0) * scale), evidenceCategory: 'explicit_assumption' },
        { category: 'staff_salaries', label: 'Team Salaries & Support', monthlyFixedMinor: Math.round(Number(staffCost || 0) * scale), evidenceCategory: 'explicit_assumption' },
        { category: 'marketing_acquisition', label: 'Marketing, Software & Contingency', monthlyFixedMinor: Math.round(Number(otherOpex || 0) * scale), evidenceCategory: 'explicit_assumption' },
      ],
      revenueStreams: [
        {
          id: 'primary_stream',
          label: businessModel?.revenueStreams[0]?.label ?? 'Primary Offering',
          modelType: businessModel?.primaryModel ?? 'b2b',
          unitLabel: 'unit',
          unitPriceMinor: Math.round(Number(unitPrice || 0) * scale),
          unitVariableCostMinor: Math.round(Number(unitVarCost || 0) * scale),
          monthlyBaseUnits: Math.max(1, Math.floor(Number(monthlyUnits || 1))),
        },
      ],
    });
    setRunning(false);
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not run financial feasibility calculation.');
      return;
    }
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[8px] border border-[#C8A96B]/30 bg-[#F2E8D6]/40 dark:bg-[#2B221E]/60 px-4 py-3 text-xs leading-relaxed">
        Early-stage Phase 06 planning estimator only — strictly separated from Phase 14 Double-Entry General Ledger and statutory accounting. Outputs illustrate scenario sensitivity, never guaranteed profits.
      </div>

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}

      <form onSubmit={(e) => void handleEvaluate(e)} className="neo-surface-card rounded-[8px] p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="block space-y-1">
            <span className="font-medium">Planning Currency (ISO 4217)</span>
            <select value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular">
              {catalog.featuredCurrencies.map((c) => (
                <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Equipment / Machinery</span>
            <input type="number" min={0} value={equipCost} onChange={(e) => setEquipCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Setup & Registration Est.</span>
            <input type="number" min={0} value={setupCost} onChange={(e) => setSetupCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Initial Inventory</span>
            <input type="number" min={0} value={invCost} onChange={(e) => setInvCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="block space-y-1">
            <span className="font-medium">Monthly Rent & Utilities</span>
            <input type="number" min={0} value={rentCost} onChange={(e) => setRentCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Monthly Salaries</span>
            <input type="number" min={0} value={staffCost} onChange={(e) => setStaffCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Other Monthly Fixed OpEx</span>
            <input type="number" min={0} value={otherOpex} onChange={(e) => setOtherOpex(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Working Capital Buffer (Mos.)</span>
            <input type="number" min={0} max={24} value={wcMonths} onChange={(e) => setWcMonths(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="font-medium">Unit Selling Price ({currencyCode})</span>
            <input type="number" min={0} step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Unit Variable Cost ({currencyCode})</span>
            <input type="number" min={0} step="0.01" value={unitVarCost} onChange={(e) => setUnitVarCost(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Base Monthly Units</span>
            <input type="number" min={1} value={monthlyUnits} onChange={(e) => setMonthlyUnits(e.target.value)} className="neo-inset-well w-full px-3 py-2 rounded-[4px] font-mono-tabular" />
          </label>
        </div>

        <button type="submit" disabled={running} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          {running ? 'Calculating Scenarios…' : 'Compute 3-Scenario Feasibility'}
        </button>
      </form>

      {initialFinancials && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 neo-surface-card rounded-[8px] p-5 font-mono-tabular">
            <div>
              <p className="text-xs opacity-70">Initial Capex</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialFinancials.totalInitialInvestmentMinor, initialFinancials.currencyCode, initialFinancials.currencyMinorUnit)}</p>
            </div>
            <div>
              <p className="text-xs opacity-70">Working Capital Buffer</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialFinancials.recommendedWorkingCapitalMinor, initialFinancials.currencyCode, initialFinancials.currencyMinorUnit)}</p>
            </div>
            <div>
              <p className="text-xs opacity-70">Total Capital Required</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialFinancials.totalCapitalRequirementMinor, initialFinancials.currencyCode, initialFinancials.currencyMinorUnit)}</p>
            </div>
          </div>

          <DataTable
            rows={initialFinancials.scenarios}
            rowKey={(s) => s.scenario}
            columns={[
              { key: 'scen', header: 'Scenario', render: (s) => <StatusBadge label={s.scenario} /> },
              { key: 'rev', header: 'Monthly Rev', align: 'right', render: (s) => formatMinorUnits(s.monthlyRevenueMinor, initialFinancials.currencyCode, initialFinancials.currencyMinorUnit) },
              { key: 'gm', header: 'Gross Margin', align: 'right', render: (s) => `${s.grossMarginPct}%` },
              { key: 'op', header: 'Monthly Operating Profit', align: 'right', render: (s) => formatMinorUnits(s.monthlyOperatingProfitMinor, initialFinancials.currencyCode, initialFinancials.currencyMinorUnit) },
              { key: 'be', header: 'Break-Even Units', align: 'right', render: (s) => (s.breakEvenMonthlyUnits !== null ? `${s.breakEvenMonthlyUnits}/mo` : 'Unprofitable') },
              { key: 'pb', header: 'Est. Payback', align: 'right', render: (s) => (s.paybackMonths !== null ? `${s.paybackMonths} mo` : 'N/A') },
            ]}
          />
        </div>
      )}
    </div>
  );
}
