import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Link2,
  UserPlus,
  Users,
} from 'lucide-react';
import { VepariRoleCode } from '@vepari/auth-contracts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
  ROLE_MODULE_PERMISSIONS,
} from '../../services/businesses/businessService.ts';
import {
  createBusinessInvite,
  listBusinessInvites,
  listBusinessMembers,
  revokeBusinessInvite,
  revokeBusinessMember,
  updateMemberRoleAndSync,
  type BusinessInviteRecord,
  type BusinessMemberRecord,
} from '../../services/businesses/membershipService.ts';
import {
  ConfirmDialog,
  DataTable,
  EmptyStateCard,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

const INVITABLE_ROLES: readonly VepariRoleCode[] = [
  VepariRoleCode.CO_FOUNDER,
  VepariRoleCode.FINANCE_MGR,
  VepariRoleCode.ACCOUNTANT_CA,
  VepariRoleCode.INVENTORY_OPS,
  VepariRoleCode.SALES_STAFF,
  VepariRoleCode.MENTOR,
  VepariRoleCode.INVESTOR,
  VepariRoleCode.SUPPORT_AGENT,
];

export default function TeamPage() {
  const { activeBusinessId, activeMembership, activeRole, workspaceScopeVersion, user } = useAuth();
  const [members, setMembers] = useState<BusinessMemberRecord[]>([]);
  const [invites, setInvites] = useState<BusinessInviteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<VepariRoleCode>(VepariRoleCode.ACCOUNTANT_CA);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<BusinessMemberRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const isOwner = activeRole === VepariRoleCode.OWNER;
  const canManage = activeRole ? hasBusinessPermission(activeRole, 'TEAM_MANAGE') : false;

  const loadData = useCallback(async () => {
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [mbrs, invs] = await Promise.all([
        listBusinessMembers(activeBusinessId),
        canManage ? listBusinessInvites(activeBusinessId).catch(() => []) : Promise.resolve([]),
      ]);
      setMembers(mbrs);
      setInvites(invs);
    } catch {
      setError('Could not load team members for this company.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, canManage]);

  useEffect(() => {
    setGeneratedShareUrl(null);
    setNotice(null);
    void loadData();
  }, [loadData, workspaceScopeVersion]);

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Team & Roles" title="No active company selected" />
        <EmptyStateCard
          icon={<Users className="h-5 w-5" />}
          title="Select or create a business first"
          description="Team memberships and role-based permissions are strictly isolated per company."
          action={
            <Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">
              Create Business
            </Link>
          }
        />
      </div>
    );
  }

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setCreatingInvite(true);
    setError(null);
    setNotice(null);
    setGeneratedShareUrl(null);
    try {
      const res = await createBusinessInvite({
        businessId: activeBusinessId,
        businessLegalName: activeMembership.legalName,
        entityType: activeMembership.entityType,
        lifecycleStage: activeMembership.lifecycleStage,
        invitedEmail: inviteEmail,
        role: inviteRole,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setGeneratedShareUrl(res.shareUrl);
      setInviteEmail('');
      setNotice('Secure invitation link generated. Share it directly with your invitee (no automatic email server on Spark plan).');
      await loadData();
    } catch {
      setError('Failed to create invitation link.');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedShareUrl) return;
    try {
      await navigator.clipboard.writeText(generatedShareUrl);
      setNotice('Invitation URL copied to clipboard.');
    } catch {
      setNotice('Copy manually from the input field below.');
    }
  };

  const handleRoleChange = async (member: BusinessMemberRecord, nextRole: VepariRoleCode) => {
    setError(null);
    setNotice(null);
    try {
      const res = await updateMemberRoleAndSync({
        businessId: activeBusinessId,
        targetUid: member.uid,
        nextRole,
        legalName: activeMembership.legalName,
        entityType: activeMembership.entityType,
        lifecycleStage: activeMembership.lifecycleStage,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setNotice('Member role updated and reverse-index synchronized.');
      await loadData();
    } catch {
      setError('Unable to update member role.');
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await revokeBusinessMember({
        businessId: activeBusinessId,
        targetUid: revokeTarget.uid,
        legalName: activeMembership.legalName,
        entityType: activeMembership.entityType,
        lifecycleStage: activeMembership.lifecycleStage,
        currentRole: revokeTarget.role,
      });
      if (!res.ok) setError(res.message);
      else {
        setNotice('Member access revoked.');
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke member access right now.');
    } finally {
      setBusy(false);
      setRevokeTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Team & Roles"
        title={`Access Control — ${activeMembership.legalName}`}
        subtitle="Manage company-specific memberships, UID-free hashed invite links, and the 9-role permission matrix aligned with Firestore Security Rules."
      />

      {error && (
        <div role="alert" className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {canManage && (
        <section className="spatial-glass-panel rounded-[8px] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
            <h2 className="text-lg font-semibold">Generate UID-Free Invitation Link</h2>
          </div>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-2xl">
            Invitations store only a SHA-256 hash of a random 192-bit token matched strictly against the invitee&apos;s verified email address. Share the generated URL directly over email or WhatsApp.
          </p>
          <form onSubmit={handleCreateInvite} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6 space-y-1">
              <label htmlFor="invite-email" className="text-xs font-semibold">Invitee email address</label>
              <input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="accountant@company.in"
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            </div>
            <div className="md:col-span-4 space-y-1">
              <label htmlFor="invite-role" className="text-xs font-semibold">Assigned role</label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as VepariRoleCode)}
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              >
                {INVITABLE_ROLES.map((r) => (
                  <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={creatingInvite}
                className="w-full neo-btn-primary px-4 py-2 text-sm font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer"
              >
                {creatingInvite ? 'Creating…' : 'Create Invite'}
              </button>
            </div>
          </form>

          {generatedShareUrl && (
            <div className="neo-inset-well rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center gap-2">
              <Link2 className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0" />
              <input
                type="text"
                readOnly
                value={generatedShareUrl}
                aria-label="Generated invite link"
                className="flex-1 bg-transparent text-xs font-mono-tabular outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Company Members</h2>
        <DataTable
          loading={loading}
          rows={members}
          rowKey={(m) => m.uid}
          columns={[
            {
              key: 'uid',
              header: 'Member UID',
              render: (m) => (
                <span className="font-mono-tabular text-xs">
                  {m.uid} {m.uid === user?.uid ? '(You)' : ''}
                </span>
              ),
            },
            {
              key: 'role',
              header: 'Role',
              render: (m) =>
                isOwner && m.role !== VepariRoleCode.OWNER && m.status === 'ACTIVE' ? (
                  <select
                    value={m.role}
                    onChange={(e) => void handleRoleChange(m, e.target.value as VepariRoleCode)}
                    aria-label={`Role for ${m.uid}`}
                    className="neo-inset-well px-2 py-1 text-xs rounded-[4px]"
                  >
                    {INVITABLE_ROLES.map((r) => (
                      <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                ) : (
                  <StatusBadge label={m.role} tone="bronze" />
                ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (m) => <StatusBadge label={m.status} />,
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (m) =>
                isOwner && m.role !== VepariRoleCode.OWNER && m.status === 'ACTIVE' && m.uid !== user?.uid ? (
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(m)}
                    className="text-xs font-semibold text-[#9E4C3C] dark:text-[#E28A79] hover:underline cursor-pointer"
                  >
                    Revoke
                  </button>
                ) : (
                  <span className="text-xs opacity-50">—</span>
                ),
            },
          ]}
        />
      </section>

      {canManage && invites.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Pending &amp; Past Invitations</h2>
          <DataTable
            rows={invites}
            rowKey={(inv) => inv.tokenHash}
            columns={[
              { key: 'email', header: 'Invited Email', render: (inv) => inv.invitedEmailLower },
              { key: 'role', header: 'Role', render: (inv) => <StatusBadge label={inv.role} tone="bronze" /> },
              { key: 'status', header: 'Status', render: (inv) => <StatusBadge label={inv.status} /> },
              { key: 'expires', header: 'Expires', render: (inv) => <span className="font-mono-tabular text-xs">{inv.expiresAtIso.slice(0, 10)}</span> },
              {
                key: 'action',
                header: 'Action',
                align: 'right',
                render: (inv) =>
                  inv.status === 'PENDING' ? (
                    <button
                      type="button"
                      onClick={() =>
                        void revokeBusinessInvite(activeBusinessId, inv.tokenHash)
                          .then(() => loadData())
                          .catch(() => setError('Could not revoke invitation. Verify your permissions and try again.'))
                      }
                      className="text-xs font-semibold text-[#9E4C3C] dark:text-[#E28A79] hover:underline cursor-pointer"
                    >
                      Revoke
                    </button>
                  ) : (
                    <span className="text-xs opacity-50">—</span>
                  ),
              },
            ]}
          />
        </section>
      )}

      <section className="spatial-glass-panel rounded-[8px] p-6 space-y-3">
        <h2 className="text-base font-semibold">Canonical 9-Role Permission Matrix</h2>
        <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
          Single shared contract (`ROLE_MODULE_PERMISSIONS`) mirrored in `firestore.rules`. Custom per-user overrides are intentionally deferred.
        </p>
        <DataTable
          rows={Object.values(VepariRoleCode).map((role) => ({ role, perms: ROLE_MODULE_PERMISSIONS[role] }))}
          rowKey={(r) => r.role}
          columns={[
            { key: 'role', header: 'Role', render: (r) => <StatusBadge label={r.role} tone="bronze" /> },
            {
              key: 'perms',
              header: 'Granted Module Permissions',
              render: (r) =>
                r.perms.length > 0 ? (
                  <span className="text-xs font-mono-tabular leading-relaxed">
                    {r.perms.join(' · ')}
                  </span>
                ) : (
                  <span className="text-xs opacity-60">Operational read-only / scoped docs</span>
                ),
            },
          ]}
        />
      </section>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke member access?"
        description={`Immediately revokes ${revokeTarget?.uid ?? ''} from ${activeMembership.legalName} and syncs their membership index.`}
        confirmLabel="Revoke Access"
        destructive
        busy={busy}
        onConfirm={() => void handleConfirmRevoke()}
        onClose={() => setRevokeTarget(null)}
      />
    </div>
  );
}
