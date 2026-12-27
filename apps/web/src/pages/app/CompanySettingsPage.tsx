import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  Building2,
  CheckCircle2,
  Loader2,
  Save,
  ShieldAlert,
} from 'lucide-react';
import {
  BusinessLifecycleStage,
  IndianEntityType,
  UdyamKybStatus,
} from '@vepari/statutory-rules';
import { VepariRoleCode } from '@vepari/auth-contracts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  getBusiness,
  getBusinessMemoryProfile,
  hasBusinessPermission,
  updateBusinessMemoryProfile,
  type BusinessRecord,
} from '../../services/businesses/businessService.ts';
import {
  listBusinessMembers,
  transferOwnershipAtomic,
  updateBusinessSettingsAndSync,
  type BusinessMemberRecord,
} from '../../services/businesses/membershipService.ts';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

export default function CompanySettingsPage() {
  const { activeBusinessId, activeRole, workspaceScopeVersion, refreshMemberships, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [members, setMembers] = useState<BusinessMemberRecord[]>([]);

  const [legalName, setLegalName] = useState('');
  const [entityType, setEntityType] = useState<IndianEntityType>(IndianEntityType.SOLE_PROPRIETORSHIP);
  const [lifecycleStage, setLifecycleStage] = useState<BusinessLifecycleStage>(BusinessLifecycleStage.OPERATING);
  const [fiscalStartMonth, setFiscalStartMonth] = useState(4);
  const [udyamStatus, setUdyamStatus] = useState<UdyamKybStatus>(UdyamKybStatus.SELF_DECLARED);
  const [sector, setSector] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetUid, setTransferTargetUid] = useState('');
  const [transferConfirmName, setTransferConfirmName] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const canEdit = activeRole ? hasBusinessPermission(activeRole, 'BUSINESS_UPDATE') : false;
  const isOwner = activeRole === VepariRoleCode.OWNER;

  useEffect(() => {
    let active = true;
    setBusiness(null);
    setMessage(null);
    setError(null);
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void Promise.all([
      getBusiness(activeBusinessId),
      getBusinessMemoryProfile(activeBusinessId),
      listBusinessMembers(activeBusinessId).catch(() => []),
    ])
      .then(([biz, mem, mbrs]) => {
        if (!active) return;
        setBusiness(biz);
        setMembers(mbrs);
        if (biz) {
          setLegalName(biz.legalName);
          setEntityType(biz.entityType);
          setLifecycleStage(biz.lifecycleStage);
          setFiscalStartMonth(biz.fiscalStartMonth);
        }
        if (mem) {
          setUdyamStatus(mem.udyamStatus);
          setSector(mem.sector ?? '');
          setCity(mem.city ?? '');
          setStateCode(mem.stateCode ?? '');
        }
      })
      .catch(() => {
        if (active) setError('Unable to load company settings right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeBusinessId, workspaceScopeVersion]);

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader
          eyebrow="Company Settings"
          title="No active company selected"
          subtitle="Create a business or accept a team invitation to manage company settings."
        />
        <EmptyStateCard
          icon={<Building2 className="h-5 w-5" />}
          title="Select or create a business"
          description="Each company profile keeps isolated statutory metadata, financial years, and team roles."
          action={
            <Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">
              Create Business
            </Link>
          }
        />
      </div>
    );
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeBusinessId || !activeRole || !canEdit) return;
    if (stateCode && !/^[0-9]{2}$/.test(stateCode)) {
      setError('State code must be a 2-digit GST state code (e.g. 33 for Tamil Nadu).');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await updateBusinessSettingsAndSync({
        businessId: activeBusinessId,
        legalName,
        entityType,
        lifecycleStage,
        fiscalStartMonth,
        currentRole: activeRole,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      await updateBusinessMemoryProfile(activeBusinessId, {
        udyamStatus,
        sector: sector.trim(),
        city: city.trim(),
        stateCode: stateCode.trim(),
      });
      await refreshMemberships(activeBusinessId);
      setMessage('Company settings and Business Memory profile updated.');
    } catch {
      setError('Could not update company settings. Please check your role and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!activeBusinessId || !activeRole || !isOwner) return;
    setBusyAction(true);
    setError(null);
    setMessage(null);
    try {
      const res = await updateBusinessSettingsAndSync({
        businessId: activeBusinessId,
        legalName,
        entityType,
        lifecycleStage: BusinessLifecycleStage.PAUSED_CLOSED,
        fiscalStartMonth,
        currentRole: activeRole,
      });
      if (!res.ok) {
        setError(res.message);
      } else {
        setLifecycleStage(BusinessLifecycleStage.PAUSED_CLOSED);
        await refreshMemberships(activeBusinessId);
        setMessage('Company archived as PAUSED_CLOSED. Ledgers remain preserved read-only.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive company right now.');
    } finally {
      setBusyAction(false);
      setArchiveOpen(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (!activeBusinessId || !business || !isOwner) return;
    if (!transferTargetUid) {
      setError('Select an active team member to receive ownership.');
      return;
    }
    if (transferConfirmName.trim() !== business.legalName) {
      setError('Type the exact legal company name to confirm ownership transfer.');
      return;
    }
    setBusyAction(true);
    setError(null);
    try {
      const res = await transferOwnershipAtomic({
        businessId: activeBusinessId,
        newOwnerUid: transferTargetUid,
        legalName: business.legalName,
        entityType: business.entityType,
        lifecycleStage: business.lifecycleStage,
      });
      if (!res.ok) {
        setError(res.message);
      } else {
        await refreshMemberships(activeBusinessId);
        setMessage('Ownership transferred atomically. Your role is now CO_FOUNDER.');
        setTransferOpen(false);
        setTransferConfirmName('');
      }
    } catch {
      setError('Ownership transfer failed. Ensure target member is active.');
    } finally {
      setBusyAction(false);
    }
  };

  const eligibleCandidates = members.filter((m) => m.status === 'ACTIVE' && m.uid !== user?.uid);

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Company Settings"
        title={business?.legalName ?? 'Company Profile'}
        subtitle="Manage statutory entity details, Business Memory context, fiscal year start, archiving, and ownership."
        actions={
          <div className="flex items-center gap-2">
            {business && <StatusBadge label={business.lifecycleStage} />}
            {activeRole && <StatusBadge label={activeRole} tone="bronze" />}
          </div>
        }
      />

      {error && (
        <div role="alert" className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div role="status" className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {loading ? (
        <div className="neo-inset-well p-8 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading company profile…
        </div>
      ) : (
        <>
          <form onSubmit={handleSave} className="spatial-glass-panel rounded-[8px] p-6 space-y-5">
            <h2 className="text-lg font-semibold">Entity &amp; Business Memory Profile</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="biz-legal-name" className="text-xs font-semibold">Legal name</label>
                <input
                  id="biz-legal-name"
                  type="text"
                  disabled={!canEdit}
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-entity-type" className="text-xs font-semibold">Indian entity type</label>
                <select
                  id="biz-entity-type"
                  disabled={!canEdit}
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value as IndianEntityType)}
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                >
                  {Object.values(IndianEntityType).map((t) => (
                    <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-stage" className="text-xs font-semibold">Lifecycle stage</label>
                <select
                  id="biz-stage"
                  disabled={!canEdit}
                  value={lifecycleStage}
                  onChange={(e) => setLifecycleStage(e.target.value as BusinessLifecycleStage)}
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                >
                  {Object.values(BusinessLifecycleStage).map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-fy-month" className="text-xs font-semibold">Fiscal start month (India default: April = 4)</label>
                <input
                  id="biz-fy-month"
                  type="number"
                  min={1}
                  max={12}
                  disabled={!canEdit}
                  value={fiscalStartMonth}
                  onChange={(e) => setFiscalStartMonth(Number(e.target.value))}
                  className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-udyam" className="text-xs font-semibold">Udyam / KYB status</label>
                <select
                  id="biz-udyam"
                  disabled={!canEdit}
                  value={udyamStatus}
                  onChange={(e) => setUdyamStatus(e.target.value as UdyamKybStatus)}
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                >
                  {Object.values(UdyamKybStatus).map((u) => (
                    <option key={u} value={u}>{u.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-sector" className="text-xs font-semibold">Sector / Industry</label>
                <input
                  id="biz-sector"
                  type="text"
                  disabled={!canEdit}
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  placeholder="e.g. Textiles, Food Processing, Retail"
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-city" className="text-xs font-semibold">City</label>
                <input
                  id="biz-city"
                  type="text"
                  disabled={!canEdit}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Coimbatore"
                  className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="biz-state" className="text-xs font-semibold">2-digit GST State Code</label>
                <input
                  id="biz-state"
                  type="text"
                  maxLength={2}
                  disabled={!canEdit}
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 33"
                  className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px] disabled:opacity-60"
                />
              </div>
            </div>
            {canEdit ? (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Company Settings
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                Only OWNER or CO_FOUNDER roles can update company profile settings.
              </p>
            )}
          </form>

          {isOwner && (
            <section className="spatial-glass-panel border border-[#9E4C3C]/30 rounded-[8px] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#9E4C3C] dark:text-[#E28A79]">
                <ShieldAlert className="h-5 w-5" />
                <h2 className="text-lg font-semibold">Governance &amp; Lifecycle Actions</h2>
              </div>
              <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 max-w-2xl leading-relaxed">
                Hard deletion of companies is intentionally disabled in Firestore Security Rules to protect statutory accounting ledgers. You may soft-archive this company or transfer ownership to an active team member.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setArchiveOpen(true)}
                  className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Archive className="h-4 w-4" />
                  Soft-Archive Company
                </button>
                <button
                  type="button"
                  onClick={() => setTransferOpen(true)}
                  className="inline-flex items-center gap-2 rounded-[4px] border border-[#9E4C3C]/50 px-4 py-2 text-xs font-semibold text-[#9E4C3C] dark:text-[#E28A79] hover:bg-[#B45B4A]/10 cursor-pointer"
                >
                  Transfer Ownership
                </button>
              </div>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={archiveOpen}
        title="Soft-archive this company?"
        description="Sets lifecycleStage to PAUSED_CLOSED. All ledgers and records remain intact and read-only for audit preservation."
        confirmLabel="Archive Company"
        destructive
        busy={busyAction}
        onConfirm={() => void handleArchive()}
        onClose={() => setArchiveOpen(false)}
      />

      <ConfirmDialog
        open={transferOpen}
        title="Transfer company ownership"
        description="Atomic transfer: promotes the selected active member to OWNER and updates your role to CO_FOUNDER."
        confirmLabel="Transfer Ownership"
        destructive
        busy={busyAction}
        onConfirm={() => void handleTransferOwnership()}
        onClose={() => setTransferOpen(false)}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="transfer-member" className="text-xs font-semibold">Select recipient member</label>
            <select
              id="transfer-member"
              value={transferTargetUid}
              onChange={(e) => setTransferTargetUid(e.target.value)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              <option value="">Choose active member…</option>
              {eligibleCandidates.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.uid} ({m.role})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="transfer-confirm" className="text-xs font-semibold">
              Type &ldquo;{business?.legalName}&rdquo; to confirm
            </label>
            <input
              id="transfer-confirm"
              type="text"
              value={transferConfirmName}
              onChange={(e) => setTransferConfirmName(e.target.value)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
