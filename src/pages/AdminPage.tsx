import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Plus,
  Search,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  LogOut,
  History,
  Link2Off,
  Lock,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { VerificationBadge } from '../components/badges/VerificationBadge';
import { DeadlineBadge } from '../components/badges/DeadlineBadge';
import { AdminOpportunityForm } from '../components/admin/AdminOpportunityForm';
import { useAuth } from '../app/AuthContext';
import { useOpportune } from '../app/OpportuneContext';
import { supabase } from '../lib/supabase';
import {
  archiveSupabaseOpportunity,
  checkSupabaseAdminRole,
  createSupabaseOpportunity,
  deleteSupabaseOpportunity,
  fetchSupabaseAdminAuditLogs,
  fetchSupabaseAdminCatalogue,
  getAdminBackendTargetLabel,
  resolveAdminBackendMode,
  restoreSupabaseOpportunity,
  updateSupabaseOpportunity,
  type AccountRole,
} from '../lib/storage/adminCatalogue';
import { getTodayIstIso } from '../lib/lifecycle/opportunityLifecycle';
import {
  computeAdminReviewSummary,
  evaluateAdminReviewStatus,
} from '../lib/lifecycle/adminReview';
import { inspectOpportunityCompleteness } from '../lib/validation/opportunityValidation';
import { formatDisplayDate } from '../lib/formatters';
import { getSafeHostname } from '../lib/security/url';
import type { AdminAuditLogEntry, Opportunity } from '../types/opportunity';

interface AdminSessionState {
  loading: boolean;
  authenticated: boolean;
  role: string | null;
  actor: string | null;
  adminAuthMode: string;
  requiresPasscode: boolean;
  isProductionAuth: boolean;
}

interface AdminStats {
  total: number;
  active: number;
  expired: number;
  pendingVerification: number;
  verified: number;
  demoCount: number;
  archived: number;
  upcomingDeadlines: number;
  incompleteCount: number;
  linkFlaggedCount: number;
}

type AdminFilterTab =
  | 'all'
  | 'active'
  | 'stale_review'
  | 'pending'
  | 'verified'
  | 'expired'
  | 'incomplete'
  | 'flagged'
  | 'archived';

const INITIAL_SESSION: AdminSessionState = {
  loading: true,
  authenticated: false,
  role: null,
  actor: null,
  adminAuthMode: 'dev-local-session-only',
  requiresPasscode: false,
  isProductionAuth: false,
};

function computeAdminStats(opps: Opportunity[], todayIso: string): AdminStats {
  const nonArchived = opps.filter((o) => !o.isArchived);
  let incompleteCount = 0;
  let linkFlaggedCount = 0;
  let expiredCount = 0;
  let upcomingDeadlines = 0;

  for (const opp of nonArchived) {
    const report = inspectOpportunityCompleteness(opp, todayIso);
    if (report.isIncomplete) incompleteCount++;
    if (report.linkFlags.length > 0) linkFlaggedCount++;
    if (opp.verificationStatus === 'expired' || report.isExpiredByDate) {
      expiredCount++;
    } else if (opp.deadline && opp.deadline >= todayIso) {
      upcomingDeadlines++;
    }
  }

  return {
    total: opps.length,
    active: nonArchived.length - expiredCount,
    expired: expiredCount,
    pendingVerification: nonArchived.filter(
      (o) => o.verificationStatus === 'curated_pending'
    ).length,
    verified: nonArchived.filter(
      (o) => o.verificationStatus === 'official_source_checked' && !o.isDemo
    ).length,
    demoCount: nonArchived.filter((o) => o.isDemo).length,
    archived: opps.filter((o) => o.isArchived).length,
    upcomingDeadlines,
    incompleteCount,
    linkFlaggedCount,
  };
}

export function AdminPage() {
  const { user, authMode, isConfigured, loading: authLoading } = useAuth();
  const { backendMode, refreshOpportunities, showToast } = useOpportune();

  const [session, setSession] = useState<AdminSessionState>(INITIAL_SESSION);
  const [supabaseRoleState, setSupabaseRoleState] = useState<{
    loading: boolean;
    role: AccountRole | null;
    error: string | null;
  }>({ loading: false, role: null, error: null });
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [actorInput, setActorInput] = useState('local-dev-curator');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [studentGuardTestResult, setStudentGuardTestResult] = useState<string | null>(
    null
  );

  const [adminOpps, setAdminOpps] = useState<Opportunity[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [loadingCatalogue, setLoadingCatalogue] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorMode, setEditorMode] = useState<
    { open: false } | { open: true; target: Opportunity | null }
  >({ open: false });
  const [saving, setSaving] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const todayIso = getTodayIstIso();

  const adminBackend = resolveAdminBackendMode({
    isSupabaseConfigured: isConfigured,
    authMode,
    userId: user?.id,
    supabaseRole: supabaseRoleState.role,
    hasLocalDevAdminSession: session.authenticated,
    isProduction: Boolean(import.meta.env?.PROD),
  });
  const backendTargetLabel = getAdminBackendTargetLabel(
    adminBackend,
    import.meta.env?.VITE_SUPABASE_URL,
  );

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setSession({ ...INITIAL_SESSION, loading: false });
        return;
      }
      const data = (await res.json()) as Partial<AdminSessionState>;
      setSession({
        loading: false,
        authenticated: Boolean(data.authenticated),
        role: data.role ?? null,
        actor: data.actor ?? null,
        adminAuthMode: data.adminAuthMode ?? 'dev-local-session-only',
        requiresPasscode: Boolean(data.requiresPasscode),
        isProductionAuth: Boolean(data.isProductionAuth),
      });
    } catch {
      setSession({ ...INITIAL_SESSION, loading: false });
    }
  }, []);

  const fetchAdminCatalogue = useCallback(async () => {
    setLoadingCatalogue(true);
    setCatalogueError(null);
    setAuditError(null);
    try {
      if (adminBackend === 'supabase') {
        const [catRes, logsRes] = await Promise.all([
          fetchSupabaseAdminCatalogue(supabase),
          fetchSupabaseAdminAuditLogs(supabase),
        ]);
        if (!catRes.ok) {
          setCatalogueError(
            catRes.error ?? 'Failed to load Supabase admin catalogue.'
          );
          return;
        }
        setAdminOpps(catRes.opportunities);
        setStats(computeAdminStats(catRes.opportunities, todayIso));
        if (!logsRes.ok) {
          setAuditError(
            logsRes.error ?? 'Failed to load Supabase audit logs.'
          );
          setAuditLogs([]);
        } else {
          setAuditLogs(logsRes.logs);
        }
        return;
      }

      if (adminBackend !== 'sqlite') return;

      const res = await fetch('/api/admin/catalogue', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (res.status === 401 || res.status === 403) {
        setSession((prev) => ({ ...prev, authenticated: false }));
        return;
      }
      if (!res.ok) {
        setCatalogueError('Failed to load SQLite admin catalogue.');
        return;
      }
      const data = (await res.json()) as {
        opportunities: Opportunity[];
        stats: AdminStats;
        auditLogs: AdminAuditLogEntry[];
      };
      setAdminOpps(data.opportunities || []);
      setStats(data.stats || null);
      setAuditLogs(data.auditLogs || []);
    } finally {
      setLoadingCatalogue(false);
    }
  }, [adminBackend, todayIso]);

  useEffect(() => {
    if (!isConfigured || authMode !== 'authenticated' || !user?.id) {
      setSupabaseRoleState({ loading: false, role: null, error: null });
      return;
    }
    let cancelled = false;
    setSupabaseRoleState({ loading: true, role: null, error: null });
    void checkSupabaseAdminRole(supabase, user.id).then((res) => {
      if (cancelled) return;
      setSupabaseRoleState({
        loading: false,
        role: res.role,
        error: res.ok ? null : (res.error ?? 'Admin or curator role required.'),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isConfigured, authMode, user?.id]);

  useEffect(() => {
    if (!isConfigured || authMode === 'demo') {
      void checkSession();
    } else {
      setSession((prev) => ({ ...prev, loading: false }));
    }
  }, [checkSession, isConfigured, authMode]);

  useEffect(() => {
    if (
      adminBackend === 'supabase' ||
      (adminBackend === 'sqlite' && session.authenticated)
    ) {
      void fetchAdminCatalogue();
    }
  }, [adminBackend, session.authenticated, fetchAdminCatalogue]);

  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enable_dev_admin',
          actorLabel: actorInput.trim() || 'local-dev-curator',
          passcode: passcodeInput || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        authenticated?: boolean;
        actor?: string;
        adminAuthMode?: string;
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Unable to start admin session.');
        return;
      }
      setPasscodeInput('');
      setSession((prev) => ({
        ...prev,
        authenticated: true,
        role: 'admin',
        actor: data.actor ?? actorInput,
        adminAuthMode: data.adminAuthMode ?? prev.adminAuthMode,
      }));
      showToast('Backend development admin session activated.');
    } catch {
      setAuthError('Backend API unreachable. Start Vite dev server with SQLite API.');
    }
  };

  const handleAdminSignOut = async () => {
    await fetch('/api/admin/session', {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    setSession((prev) => ({
      ...prev,
      authenticated: false,
      role: null,
      actor: null,
    }));
    setAdminOpps([]);
    setAuditLogs([]);
    showToast('Admin session ended.');
  };

  const handleTestUnauthorizedStudentCall = async () => {
    setStudentGuardTestResult(null);
    try {
      const res = await fetch('/api/admin/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-opportune-role': 'student',
        },
        body: JSON.stringify({ title: 'Unauthorized Test' }),
      });
      const data = (await res.json()) as { error?: string };
      setStudentGuardTestResult(
        `Backend responded HTTP ${res.status}: ${data.error ?? 'Rejected'}`
      );
    } catch {
      setStudentGuardTestResult('Network check failed (API unavailable).');
    }
  };

  const handleSaveOpportunity = async (
    payload: Record<string, unknown>,
    isEdit: boolean,
    existingId?: string
  ) => {
    setSaving(true);
    setServerErrors({});
    setServerMessage(null);
    try {
      if (adminBackend === 'supabase') {
        const existingOpp = isEdit && existingId
          ? adminOpps.find((o) => o.id === existingId)
          : undefined;
        const result =
          isEdit && existingId && existingOpp
            ? await updateSupabaseOpportunity(
                supabase,
                existingId,
                payload,
                existingOpp,
              )
            : await createSupabaseOpportunity(supabase, payload);

        if (!result.ok) {
          setServerErrors(result.errors ?? {});
          setServerMessage(result.error ?? 'Failed to save opportunity.');
          return;
        }

        setEditorMode({ open: false });
        await fetchAdminCatalogue();
        await refreshOpportunities();
        showToast(
          isEdit
            ? 'Opportunity updated in Supabase and synced to student catalogue.'
            : 'New opportunity created in Supabase (pending verification unless source checked).'
        );
        return;
      }

      const url = isEdit && existingId
        ? `/api/admin/opportunities/${encodeURIComponent(existingId)}`
        : '/api/admin/opportunities';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok) {
        setServerErrors(data.errors ?? {});
        setServerMessage(data.error ?? 'Failed to save opportunity.');
        return;
      }

      setEditorMode({ open: false });
      await fetchAdminCatalogue();
      await refreshOpportunities();
      showToast(
        isEdit
          ? 'Opportunity updated and synced to student catalogue.'
          : 'New opportunity created (pending verification unless source checked).'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusUpdate = async (
    opp: Opportunity,
    nextStatus: 'curated_pending' | 'expired'
  ) => {
    if (adminBackend === 'supabase') {
      const result = await updateSupabaseOpportunity(
        supabase,
        opp.id,
        { verificationStatus: nextStatus },
        opp,
      );
      if (result.ok) {
        await fetchAdminCatalogue();
        await refreshOpportunities();
        showToast(`Status updated to "${nextStatus}".`);
      } else {
        showToast(result.error ?? 'Status update failed.');
      }
      return;
    }

    const res = await fetch(
      `/api/admin/opportunities/${encodeURIComponent(opp.id)}`,
      {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationStatus: nextStatus,
        }),
      }
    );
    if (res.ok) {
      await fetchAdminCatalogue();
      await refreshOpportunities();
      showToast(`Status updated to "${nextStatus}".`);
    } else {
      const data = (await res.json()) as { error?: string };
      showToast(data.error ?? 'Status update failed.');
    }
  };

  const handleArchiveToggle = async (opp: Opportunity) => {
    if (adminBackend === 'supabase') {
      const result = opp.isArchived
        ? await restoreSupabaseOpportunity(supabase, opp.id)
        : await archiveSupabaseOpportunity(supabase, opp.id);
      if (result.ok) {
        await fetchAdminCatalogue();
        await refreshOpportunities();
        showToast(
          opp.isArchived
            ? 'Opportunity restored to student catalogue.'
            : 'Opportunity archived from student catalogue.'
        );
      } else {
        showToast(result.error ?? 'Archive update failed.');
      }
      return;
    }

    const endpoint = opp.isArchived ? 'restore' : 'archive';
    const res = await fetch(
      `/api/admin/opportunities/${encodeURIComponent(opp.id)}/${endpoint}`,
      {
        method: 'POST',
        credentials: 'same-origin',
      }
    );
    if (res.ok) {
      await fetchAdminCatalogue();
      await refreshOpportunities();
      showToast(
        opp.isArchived
          ? 'Opportunity restored to student catalogue.'
          : 'Opportunity archived from student catalogue.'
      );
    }
  };

  const handleDeleteOpportunity = async (opp: Opportunity) => {
    if (adminBackend === 'supabase') {
      const result = await deleteSupabaseOpportunity(supabase, opp.id);
      if (result.ok) {
        setPendingDeleteId(null);
        await fetchAdminCatalogue();
        await refreshOpportunities();
        showToast(`Deleted "${opp.title}" (student snapshots preserved).`);
      } else {
        showToast(result.error ?? 'Delete failed.');
      }
      return;
    }

    const res = await fetch(
      `/api/admin/opportunities/${encodeURIComponent(opp.id)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    if (res.ok) {
      setPendingDeleteId(null);
      await fetchAdminCatalogue();
      await refreshOpportunities();
      showToast(`Deleted "${opp.title}".`);
    }
  };

  const reviewSummary = useMemo(
    () => computeAdminReviewSummary(adminOpps, todayIso),
    [adminOpps, todayIso],
  );

  const filteredOpps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return adminOpps
      .map((opp) => ({
        opp,
        report: inspectOpportunityCompleteness(opp, todayIso),
        review: evaluateAdminReviewStatus(opp, todayIso),
      }))
      .filter(({ opp, report, review }) => {
        if (activeTab === 'archived') {
          if (!opp.isArchived) return false;
        } else if (opp.isArchived) {
          return false;
        }

        if (activeTab === 'active') {
          if (opp.verificationStatus === 'expired' || report.isExpiredByDate) {
            return false;
          }
        } else if (activeTab === 'stale_review') {
          if (!review.needsReview) return false;
        } else if (activeTab === 'pending') {
          if (opp.verificationStatus !== 'curated_pending') return false;
        } else if (activeTab === 'verified') {
          if (opp.verificationStatus !== 'official_source_checked' || opp.isDemo) {
            return false;
          }
        } else if (activeTab === 'expired') {
          if (opp.verificationStatus !== 'expired' && !report.isExpiredByDate) {
            return false;
          }
        } else if (activeTab === 'incomplete') {
          if (!report.isIncomplete) return false;
        } else if (activeTab === 'flagged') {
          if (report.linkFlags.length === 0) return false;
        }

        if (!q) return true;
        return (
          opp.title.toLowerCase().includes(q) ||
          opp.organization.toLowerCase().includes(q) ||
          opp.category.toLowerCase().includes(q) ||
          opp.id.toLowerCase().includes(q)
        );
      });
  }, [adminOpps, activeTab, searchQuery, todayIso]);

  return (
    <AppShell
      title="Admin Opportunity Management"
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: 'Admin Console' },
      ]}
    >
      <div className="space-y-6">
        {/* Backend Target Indicator & Security Notice */}
        <div
          className={`rounded-2xl border p-4 text-xs leading-relaxed text-op-text ${
            adminBackend === 'supabase'
              ? 'border-op-success/35 bg-op-success/10'
              : adminBackend === 'forbidden'
                ? 'border-op-danger/35 bg-op-danger/10'
                : 'border-op-warning/35 bg-op-warning/10'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  adminBackend === 'supabase'
                    ? 'text-op-success'
                    : adminBackend === 'forbidden'
                      ? 'text-op-danger'
                      : 'text-op-warning'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-op-text">
                  Backend Target: {backendTargetLabel}
                </p>
                <p className="mt-1 text-op-muted">
                  {adminBackend === 'supabase'
                    ? 'Authenticated via Supabase RBAC (public.account_roles + PostgreSQL RLS). Audit logs and snapshot preservation are enforced by database triggers.'
                    : adminBackend === 'sqlite'
                      ? `Local SQLite dev mode (${session.adminAuthMode}). Mutations use HttpOnly admin session cookies on /api/admin/* and never write to Supabase.`
                      : 'Admin mutations are locked until an authorized administrator or curator session is verified.'}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-op-border bg-op-surface px-3 py-1 text-[11px] font-semibold text-op-text">
              {backendTargetLabel}
            </span>
          </div>
        </div>

        {authLoading || supabaseRoleState.loading || (adminBackend === 'sqlite' && session.loading) ? (
          <div className="rounded-2xl border border-op-border bg-op-surface p-8 text-center text-sm text-op-muted">
            Checking administrator authorization...
          </div>
        ) : adminBackend === 'forbidden' ? (
          <div
            role="alert"
            className="rounded-2xl border border-op-danger/35 bg-op-danger/10 p-6 text-sm text-op-text"
          >
            <h2 className="font-bold text-op-danger">
              Access Restricted — Administrator or Curator Role Required
            </h2>
            <p className="mt-2 text-xs text-op-muted">
              {supabaseRoleState.error ??
                'Your signed-in account does not have admin or curator permissions in public.account_roles.'}
            </p>
          </div>
        ) : adminBackend === 'unauthenticated' ? (
          <div className="rounded-2xl border border-op-border bg-op-surface p-6 text-sm text-op-text">
            <h2 className="text-lg font-bold text-op-text">
              Administrator Sign-In Required
            </h2>
            <p className="mt-2 text-xs text-op-muted">
              Sign in with an authorized administrator or curator account to manage
              the Supabase opportunity catalogue.
            </p>
            <Link
              to="/auth"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-op-primary px-4 py-2 text-xs font-semibold text-op-primary-fg hover:opacity-90"
            >
              <span>Go to Sign In</span>
            </Link>
          </div>
        ) : adminBackend === 'sqlite' && backendMode !== 'sqlite-api' ? (
          <div className="rounded-2xl border border-op-danger/35 bg-op-danger/10 p-6 text-sm text-op-danger">
            <strong>Backend API Unavailable:</strong> Admin mutations are
            disabled in static browser-only mode because authorization must be
            enforced on the server. Start the local Vite server (`npm run dev`)
            to manage the SQLite opportunity database.
          </div>
        ) : adminBackend === 'sqlite' && !session.authenticated ? (
          /* Admin Authorization Gate */
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAdminSignIn}
              className="space-y-4 rounded-2xl border border-op-border bg-op-surface p-6 lg:col-span-7"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-op-primary/15 text-op-primary">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-op-text">
                    Administrator Authorization Required
                  </h2>
                  <p className="text-xs text-op-muted">
                    {session.requiresPasscode
                      ? 'Enter the server-configured OPPORTUNE_ADMIN_KEY to unlock catalogue writes.'
                      : 'Localhost dev-session mode: activate a temporary server-side admin cookie (no hardcoded frontend password).'}
                  </p>
                </div>
              </div>

              {authError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-op-danger/40 bg-op-danger/10 p-3 text-xs text-op-danger"
                >
                  {authError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="admin-actor-label"
                  className="block text-xs font-semibold text-op-text"
                >
                  Curator / Admin Identifier (recorded in audit logs)
                </label>
                <input
                  id="admin-actor-label"
                  type="text"
                  value={actorInput}
                  onChange={(e) => setActorInput(e.target.value)}
                  placeholder="e.g. local-dev-curator"
                  className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                />
              </div>

              {session.requiresPasscode ? (
                <div>
                  <label
                    htmlFor="admin-passcode"
                    className="block text-xs font-semibold text-op-text"
                  >
                    Server Admin Key (OPPORTUNE_ADMIN_KEY)
                  </label>
                  <input
                    id="admin-passcode"
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter server admin key"
                    className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                  />
                </div>
              ) : null}

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-5 py-2.5 text-sm font-semibold text-op-primary-fg hover:opacity-90"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Start Backend Admin Session</span>
              </button>
            </form>

            <div className="space-y-4 rounded-2xl border border-op-border bg-op-surface p-6 lg:col-span-5">
              <h3 className="text-sm font-bold text-op-text">
                Verify Backend Authorization Guard
              </h3>
              <p className="text-xs leading-relaxed text-op-muted">
                Ordinary students and unauthenticated requests are blocked on
                the backend before reaching any catalogue write operation.
              </p>
              <button
                type="button"
                onClick={handleTestUnauthorizedStudentCall}
                className="rounded-xl border border-op-border bg-op-elevated px-4 py-2 text-xs font-semibold text-op-text hover:border-op-primary/45"
              >
                Test Student-Role Write Rejection
              </button>
              {studentGuardTestResult ? (
                <div className="rounded-xl border border-op-success/35 bg-op-success/10 p-3 text-xs text-op-success">
                  {studentGuardTestResult}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          /* Authenticated Admin Workspace */
          <>
            <div className="flex flex-col gap-4 rounded-2xl border border-op-border bg-op-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-op-success/30 bg-op-success/10 px-3 py-1 text-xs font-semibold text-op-success">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {adminBackend === 'supabase'
                      ? `Active ${supabaseRoleState.role ?? 'admin'} · ${user?.email ?? user?.id}`
                      : `Active Admin Session · ${session.actor}`}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-op-text">
                  Catalogue Verification &amp; Lifecycle Control
                </h2>
                <p className="mt-1 text-xs text-op-muted">
                  {adminBackend === 'supabase'
                    ? `Connected to ${backendTargetLabel} (public.opportunities & public.admin_audit_logs).`
                    : 'Connected directly to the shared SQLite `opportunities` table used by Discover, Matching, Dashboard, and Tracker.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setServerErrors({});
                    setServerMessage(null);
                    setEditorMode({ open: true, target: null });
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg hover:opacity-90"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Opportunity</span>
                </button>
                {adminBackend === 'sqlite' ? (
                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    className="inline-flex items-center gap-2 rounded-xl border border-op-border bg-op-elevated px-3.5 py-2 text-xs font-medium text-op-text hover:border-op-danger/50 hover:text-op-danger"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out Admin</span>
                  </button>
                ) : null}
              </div>
            </div>

            {catalogueError ? (
              <div
                role="alert"
                className="rounded-2xl border border-op-danger/35 bg-op-danger/10 p-4 text-xs text-op-danger"
              >
                {catalogueError}
              </div>
            ) : null}

            {/* Live Admin Dashboard Metrics */}
            {stats ? (
              <section
                aria-label="Admin catalogue statistics"
                className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
              >
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Total Records</p>
                  <p className="mt-1 text-xl font-bold text-op-text">
                    {stats.total}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Active</p>
                  <p className="mt-1 text-xl font-bold text-op-primary">
                    {stats.active}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Verified</p>
                  <p className="mt-1 text-xl font-bold text-op-success">
                    {stats.verified}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Pending Check</p>
                  <p className="mt-1 text-xl font-bold text-op-secondary">
                    {stats.pendingVerification}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Expired</p>
                  <p className="mt-1 text-xl font-bold text-op-danger">
                    {stats.expired}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Upcoming Deadlines</p>
                  <p className="mt-1 text-xl font-bold text-op-text">
                    {stats.upcomingDeadlines}
                  </p>
                </div>
                <div className="rounded-xl border border-op-border bg-op-surface p-3.5">
                  <p className="text-[11px] text-op-muted">Incomplete / Flags</p>
                  <p className="mt-1 text-xl font-bold text-op-warning">
                    {stats.incompleteCount} / {stats.linkFlaggedCount}
                  </p>
                </div>
              </section>
            ) : null}

            {/* Create / Edit Form */}
            {editorMode.open ? (
              <AdminOpportunityForm
                initial={editorMode.target}
                saving={saving}
                serverErrors={serverErrors}
                serverMessage={serverMessage}
                onCancel={() => setEditorMode({ open: false })}
                onSave={handleSaveOpportunity}
              />
            ) : null}

            {/* Filter & Catalogue Management */}
            <section className="space-y-4 rounded-2xl border border-op-border bg-op-surface p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'All Non-Archived'],
                      ['active', 'Active'],
                      ['stale_review', `Stale / Review (${reviewSummary.needsReviewCount})`],
                      ['pending', 'Pending Verification'],
                      ['verified', 'Verified'],
                      ['expired', 'Expired'],
                      ['incomplete', 'Incomplete'],
                      ['flagged', 'Link Flags'],
                      ['archived', 'Archived'],
                    ] as Array<[AdminFilterTab, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTab(key)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeTab === key
                          ? 'bg-op-primary text-op-primary-fg'
                          : 'border border-op-border bg-op-elevated text-op-muted hover:text-op-text'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full lg:w-72">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-op-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter admin catalogue..."
                    aria-label="Filter admin catalogue"
                    className="h-9 w-full rounded-xl border border-op-border bg-op-elevated pl-9 pr-3 text-xs text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                  />
                </div>
              </div>

              {activeTab === 'stale_review' ? (
                <div
                  aria-label="Freshness and lifecycle review breakdown"
                  className="grid grid-cols-2 gap-2.5 rounded-xl border border-op-border bg-op-elevated/40 p-3 text-xs sm:grid-cols-3 lg:grid-cols-6"
                >
                  <div>
                    <span className="text-op-muted">Fresh (0–30d)</span>
                    <p className="font-bold text-op-success">{reviewSummary.freshCount}</p>
                  </div>
                  <div>
                    <span className="text-op-muted">Aging (31–90d)</span>
                    <p className="font-bold text-op-warning">{reviewSummary.agingCount}</p>
                  </div>
                  <div>
                    <span className="text-op-muted">Stale (&gt;90d)</span>
                    <p className="font-bold text-op-danger">{reviewSummary.staleCount}</p>
                  </div>
                  <div>
                    <span className="text-op-muted">Never Verified</span>
                    <p className="font-bold text-op-danger">{reviewSummary.neverVerifiedCount}</p>
                  </div>
                  <div>
                    <span className="text-op-muted">Past Fixed Deadline</span>
                    <p className="font-bold text-op-warning">{reviewSummary.pastFixedDeadlineCount}</p>
                  </div>
                  <div>
                    <span className="text-op-muted">Unknown Lifecycle</span>
                    <p className="font-bold text-op-muted">{reviewSummary.unknownLifecycleCount}</p>
                  </div>
                </div>
              ) : null}

              {loadingCatalogue ? (
                <p className="py-6 text-center text-sm text-op-muted">
                  Loading catalogue...
                </p>
              ) : filteredOpps.length === 0 ? (
                <p className="py-6 text-center text-sm text-op-muted">
                  No records match the selected admin filter.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredOpps.map(({ opp, report, review }) => {
                    const sourceHost = getSafeHostname(opp.sourceUrl);
                    const applyHost = getSafeHostname(opp.officialUrl);

                    return (
                      <article
                        key={opp.id}
                        className="rounded-xl border border-op-border bg-op-elevated/45 p-4"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <VerificationBadge
                                status={opp.verificationStatus}
                                isDemo={opp.isDemo}
                                compact
                              />
                              <DeadlineBadge
                                deadline={opp.deadline}
                                verificationStatus={opp.verificationStatus}
                                opportunity={opp}
                              />
                              <span className="rounded-md bg-op-surface px-2 py-0.5 text-[11px] font-medium text-op-muted">
                                {opp.category}
                              </span>
                              {opp.isArchived ? (
                                <span className="rounded-md border border-op-warning/40 bg-op-warning/10 px-2 py-0.5 text-[11px] font-semibold text-op-warning">
                                  Archived
                                </span>
                              ) : null}
                            </div>

                            <h3 className="text-base font-bold text-op-text">
                              {opp.title}
                            </h3>
                            <p className="text-xs text-op-muted">
                              {opp.organization} · ID: <code>{opp.id}</code>
                              {opp.lastCheckedAt
                                ? ` · Checked ${formatDisplayDate(opp.lastCheckedAt)}`
                                : ' · No check date'}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-op-muted">
                              <span>
                                Source:{' '}
                                <strong className="text-op-text">
                                  {sourceHost ?? 'Missing source URL'}
                                </strong>
                              </span>
                              <span>
                                Apply URL:{' '}
                                <strong className="text-op-text">
                                  {applyHost ?? 'Missing'}
                                </strong>
                              </span>
                            </div>

                            {review.needsReview ? (
                              <p className="text-[11px] text-op-secondary">
                                Review reasons: {review.reasons.join(' · ')}
                              </p>
                            ) : null}

                            {report.missingFields.length > 0 ? (
                              <p className="flex items-center gap-1.5 text-[11px] text-op-warning">
                                <AlertTriangle
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  Missing: {report.missingFields.join(', ')}
                                </span>
                              </p>
                            ) : null}

                            {report.linkFlags.length > 0 ? (
                              <p className="flex items-center gap-1.5 text-[11px] text-op-danger">
                                <Link2Off
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Flags: {report.linkFlags.join(' · ')}</span>
                              </p>
                            ) : null}
                          </div>

                          {/* Row Action Controls */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setServerErrors({});
                                setServerMessage(null);
                                setEditorMode({ open: true, target: opp });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-op-border bg-op-surface px-2.5 py-1.5 text-xs font-medium text-op-text hover:border-op-primary/50"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>

                            {opp.verificationStatus !== 'official_source_checked' &&
                            !opp.isDemo ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setServerErrors({});
                                  setServerMessage(
                                    'Review source URL & verification date below and confirm source check to mark Verified.'
                                  );
                                  setEditorMode({
                                    open: true,
                                    target: {
                                      ...opp,
                                      verificationStatus:
                                        'official_source_checked',
                                      lastCheckedAt:
                                        opp.lastCheckedAt || todayIso,
                                    },
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-op-success/35 bg-op-success/10 px-2.5 py-1.5 text-xs font-medium text-op-success hover:bg-op-success/20"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Verify Source</span>
                              </button>
                            ) : null}

                            {opp.verificationStatus !== 'curated_pending' &&
                            !opp.isDemo ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickStatusUpdate(opp, 'curated_pending')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-op-border bg-op-surface px-2.5 py-1.5 text-xs font-medium text-op-muted hover:text-op-text"
                              >
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Set Pending</span>
                              </button>
                            ) : null}

                            {opp.verificationStatus !== 'expired' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickStatusUpdate(opp, 'expired')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-op-danger/35 bg-op-danger/10 px-2.5 py-1.5 text-xs font-medium text-op-danger hover:bg-op-danger/20"
                              >
                                <span>Mark Expired</span>
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(opp)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-op-border bg-op-surface px-2.5 py-1.5 text-xs font-medium text-op-muted hover:text-op-text"
                            >
                              {opp.isArchived ? (
                                <>
                                  <RotateCcw
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Restore</span>
                                </>
                              ) : (
                                <>
                                  <Archive
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Archive</span>
                                </>
                              )}
                            </button>

                            {pendingDeleteId === opp.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteOpportunity(opp)}
                                className="inline-flex items-center gap-1 rounded-lg bg-op-danger px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Confirm Delete
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(opp.id)}
                                aria-label={`Delete ${opp.title}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-op-border bg-op-surface px-2 py-1.5 text-xs text-op-muted hover:border-op-danger/50 hover:text-op-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}

                            {!opp.isArchived ? (
                              <Link
                                to={`/opportunity/${opp.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-op-border bg-op-surface px-2.5 py-1.5 text-xs text-op-primary hover:border-op-primary/50"
                              >
                                <span>Student View</span>
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Admin Audit History */}
            <section className="rounded-2xl border border-op-border bg-op-surface p-5">
              <div className="flex items-center gap-2 border-b border-op-border pb-3">
                <History
                  className="h-4 w-4 text-op-primary"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-bold text-op-text">
                  Admin Activity History (
                  {adminBackend === 'supabase' ? 'Supabase Audit Log' : 'SQLite Audit Log'})
                </h3>
              </div>

              {auditError ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-op-danger/35 bg-op-danger/10 p-3 text-xs text-op-danger"
                >
                  {auditError}
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="mt-4 text-xs text-op-muted">
                  No administrative mutations recorded yet. Actions (create,
                  edit, verification status update, deadline update, archive,
                  delete) will appear here with actor identifier and timestamp.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {auditLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-col gap-1 rounded-xl border border-op-border bg-op-elevated/40 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <span className="font-semibold uppercase text-op-primary">
                          {log.action.replace('_', ' ')}
                        </span>{' '}
                        <span className="font-medium text-op-text">
                          {log.opportunityTitle}
                        </span>{' '}
                        <span className="text-op-muted">({log.details})</span>
                      </div>
                      <div className="text-[11px] text-op-muted">
                        By <strong className="text-op-text">{log.actor}</strong>{' '}
                        · {log.createdAt}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
