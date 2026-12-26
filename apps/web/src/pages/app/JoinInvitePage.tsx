import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  acceptInviteAtomic,
  getInvitePreview,
  type BusinessInviteRecord,
} from '../../services/businesses/membershipService.ts';
import { StatusBadge, WorkspacePageHeader } from '../../components/workspace/WorkspacePrimitives.tsx';

export default function JoinInvitePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshMemberships, setActiveBusinessId, user } = useAuth();

  const [code, setCode] = useState(searchParams.get('code') ?? '');
  const [preview, setPreview] = useState<BusinessInviteRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPreview = async (token: string) => {
    setError(null);
    setNotice(null);
    setPreview(null);
    if (!token.trim()) return;
    setLoading(true);
    try {
      const data = await getInvitePreview(token);
      if (!data) {
        setError('Invitation not found, expired, or issued to a different email address.');
      } else {
        setPreview(data);
      }
    } catch {
      setError('Could not verify this invitation code with your current account.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('code');
    if (initial) {
      setCode(initial);
      void loadPreview(initial);
    }
  }, [searchParams]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    void loadPreview(code);
  };

  const handleAccept = async () => {
    setAccepting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await acceptInviteAtomic(code);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      await refreshMemberships(res.businessId);
      setActiveBusinessId(res.businessId);
      setNotice('Joined company successfully. Redirecting to Command Centre…');
      navigate('/app', { replace: true });
    } catch {
      setError('Could not accept this invitation. Ensure you are signed in with the invited email.');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <WorkspacePageHeader
        eyebrow="Team Invitation"
        title="Join a business workspace"
        subtitle={`Enter the invitation code sent to ${user?.email ?? 'your verified email'} to join with your assigned role.`}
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

      <form onSubmit={handleLookup} className="spatial-glass-panel rounded-[8px] p-6 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="invite-code" className="text-xs font-semibold">Invitation code</label>
          <input
            id="invite-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste 48-character hex code from invite link"
            className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !code.trim()}
          className="neo-btn-secondary px-4 py-2 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Verify Invitation
        </button>
      </form>

      {preview && (
        <section className="spatial-glass-panel rounded-[8px] p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Verified Invitation
              </p>
              <h2 className="text-xl font-semibold mt-1">{preview.businessLegalName}</h2>
            </div>
            <StatusBadge label={preview.status} />
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="neo-inset-well p-3 rounded-[4px]">
              <dt className="text-[#7D622D] dark:text-[#C8A96B] uppercase tracking-wider">Assigned Role</dt>
              <dd className="mt-1 font-semibold">{preview.role.replace(/_/g, ' ')}</dd>
            </div>
            <div className="neo-inset-well p-3 rounded-[4px]">
              <dt className="text-[#7D622D] dark:text-[#C8A96B] uppercase tracking-wider">Expires On</dt>
              <dd className="mt-1 font-mono-tabular">{preview.expiresAtIso.slice(0, 10)}</dd>
            </div>
          </dl>
          {preview.status === 'PENDING' && (
            <button
              type="button"
              disabled={accepting}
              onClick={() => void handleAccept()}
              className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {accepting && <Loader2 className="h-4 w-4 animate-spin" />}
              Accept &amp; Join Company
            </button>
          )}
        </section>
      )}
    </div>
  );
}
