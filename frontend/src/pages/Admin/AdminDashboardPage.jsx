import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  FileText,
  Filter,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AdminService from '../../services/adminService';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AdminEtlPanel from '../../components/admin/AdminEtlPanel';
import AdminMlPanel from '../../components/admin/AdminMlPanel';
import AdminMonitoringPanel from '../../components/admin/AdminMonitoringPanel';

function StatusBadge({ status }) {
  const styles = {
    active: 'badge-high',
    suspended: 'badge-medium',
    deactivated: 'badge-limited',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${styles[status] || 'badge-olive'}`}>
      {status}
    </span>
  );
}

function OutcomeBadge({ outcome }) {
  const map = {
    success: 'badge-high',
    failure: 'badge-medium',
    denied: 'badge-limited',
    ignored: 'badge-olive',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${map[outcome] || 'badge-olive'}`}>
      {outcome}
    </span>
  );
}

export default function AdminDashboardPage({ setCurrentTab }) {
  const { user, isAuthenticated, isAdmin, openAuthModal } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState('users'); // 'users' | 'audit'

  // Stats state
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  // Users table state
  const [usersData, setUsersData] = useState({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 });
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userVerifiedFilter, setUserVerifiedFilter] = useState('');
  const [userPage, setUserPage] = useState(1);

  // Audit table state
  const [auditData, setAuditData] = useState({ items: [], total: 0, page: 1, page_size: 15, total_pages: 1 });
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState('');
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  // Action feedback
  const [actionBanner, setActionBanner] = useState(null); // { type: 'success' | 'error', text: string }

  // User detail modal
  const [detailUser, setDetailUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Confirmation dialogs for status & role changes
  const [statusModal, setStatusModal] = useState(null); // { targetUser, nextStatus }
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [roleModal, setRoleModal] = useState(null); // { targetUser, selectedRoles: string[] }
  const [roleReason, setRoleReason] = useState('');
  const [roleError, setRoleError] = useState('');
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const data = await AdminService.getStats();
      setStats(data);
    } catch (err) {
      setStatsError(err.message || 'Unable to load platform statistics.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      const data = await AdminService.listUsers({
        search: userSearch.trim() || undefined,
        status: userStatusFilter || undefined,
        role: userRoleFilter || undefined,
        email_verified: userVerifiedFilter === '' ? undefined : userVerifiedFilter === 'true',
        page: userPage,
        page_size: 10,
      });
      setUsersData(data);
    } catch (err) {
      setUsersError(err.message || 'Unable to load user directory.');
    } finally {
      setUsersLoading(false);
    }
  }, [userSearch, userStatusFilter, userRoleFilter, userVerifiedFilter, userPage]);

  const loadAuditEvents = useCallback(async () => {
    setAuditLoading(true);
    setAuditError('');
    try {
      const data = await AdminService.listAuditEvents({
        action: auditActionFilter.trim() || undefined,
        outcome: auditOutcomeFilter || undefined,
        actor_email: auditActorFilter.trim() || undefined,
        page: auditPage,
        page_size: 15,
      });
      setAuditData(data);
    } catch (err) {
      setAuditError(err.message || 'Unable to load audit trail.');
    } finally {
      setAuditLoading(false);
    }
  }, [auditActionFilter, auditOutcomeFilter, auditActorFilter, auditPage]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    loadStats();
  }, [isAuthenticated, isAdmin, loadStats]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    loadUsers();
  }, [isAuthenticated, isAdmin, loadUsers]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin || activeSubTab !== 'audit') return;
    loadAuditEvents();
  }, [isAuthenticated, isAdmin, activeSubTab, loadAuditEvents]);

  // Strict UI boundary guard (backend independently enforces 401/403)
  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-card rounded-3xl border border-soft-olive p-8 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-callout-amber-bg border border-callout-amber-border text-callout-amber-text mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold font-serif text-deep-olive">
            {isAuthenticated ? 'Administrator Access Required' : 'Authentication Required'}
          </h1>
          <p className="text-xs sm:text-sm text-muted-grey max-w-md mx-auto leading-relaxed">
            {isAuthenticated
              ? 'Your current account role does not include administrative permissions. All Admin Console operations and APIs are strictly restricted to authorized administrators.'
              : 'Please sign in with an administrator account to access user management, role governance, and security audit logs.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="px-4 py-2 rounded-xl bg-sidebar-olive text-white text-xs font-semibold hover:bg-olive-800 transition"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentTab?.('home')}
              className="px-4 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs font-semibold text-charcoal hover:bg-pale-olive transition"
            >
              Return to Executive Pulse
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openUserDetail = async (targetUser) => {
    setDetailLoading(true);
    setDetailUser({ ...targetUser, recent_audit_events: [] });
    try {
      const detail = await AdminService.getUserDetail(targetUser.id);
      setDetailUser(detail);
    } catch (err) {
      setActionBanner({ type: 'error', text: err.message || 'Failed to load user details.' });
      setDetailUser(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openStatusDialog = (targetUser, initialStatus) => {
    setStatusModal({ targetUser, nextStatus: initialStatus || targetUser.status });
    setStatusReason('');
    setStatusError('');
  };

  const confirmStatusChange = async () => {
    if (!statusModal) return;
    setStatusSubmitting(true);
    setStatusError('');
    try {
      const updated = await AdminService.updateUserStatus(statusModal.targetUser.id, {
        status: statusModal.nextStatus,
        reason: statusReason.trim(),
      });
      setStatusModal(null);
      setActionBanner({
        type: 'success',
        text: `Updated status for ${updated.email} to '${updated.status}'.`,
      });
      await Promise.all([loadStats(), loadUsers()]);
      if (activeSubTab === 'audit') loadAuditEvents();
    } catch (err) {
      setStatusError(err.message || 'Failed to update account status.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  const openRoleDialog = (targetUser) => {
    setRoleModal({
      targetUser,
      selectedRoles: [...(targetUser.roles || ['registered_user'])],
    });
    setRoleReason('');
    setRoleError('');
  };

  const toggleRoleSelection = (roleName) => {
    setRoleModal((prev) => {
      if (!prev) return prev;
      const exists = prev.selectedRoles.includes(roleName);
      const next = exists
        ? prev.selectedRoles.filter((r) => r !== roleName)
        : [...prev.selectedRoles, roleName];
      return { ...prev, selectedRoles: next };
    });
  };

  const confirmRoleChange = async () => {
    if (!roleModal) return;
    if (roleModal.selectedRoles.length === 0) {
      setRoleError('At least one role must be assigned.');
      return;
    }
    setRoleSubmitting(true);
    setRoleError('');
    try {
      const updated = await AdminService.updateUserRoles(roleModal.targetUser.id, {
        roles: roleModal.selectedRoles,
        reason: roleReason.trim(),
      });
      setRoleModal(null);
      setActionBanner({
        type: 'success',
        text: `Updated roles for ${updated.email} to [${updated.roles.join(', ')}].`,
      });
      await Promise.all([loadStats(), loadUsers()]);
      if (activeSubTab === 'audit') loadAuditEvents();
    } catch (err) {
      setRoleError(err.message || 'Failed to update user roles.');
    } finally {
      setRoleSubmitting(false);
    }
  };

  const refreshAll = () => {
    loadStats();
    loadUsers();
    if (activeSubTab === 'audit') loadAuditEvents();
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Shield className="w-3.5 h-3.5" />
            <span>ADMINISTRATION: ACCESS GOVERNANCE & AUDIT CONSOLE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Admin Console & Security Operations
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Live PostgreSQL telemetry, account status controls, role-based access management, and immutable security audit events.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-card border border-soft-olive text-[11px] font-mono text-charcoal">
            <Database className="w-3.5 h-3.5 text-olive-700" />
            <span>PostgreSQL: {stats?.database_status || 'checking...'}</span>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-sidebar-olive hover:bg-olive-800 text-white text-xs font-semibold transition shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Action feedback banner */}
      {actionBanner && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${
            actionBanner.type === 'success'
              ? 'bg-pale-olive border-olive-400 text-deep-olive'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
          }`}
        >
          <div className="flex items-center space-x-2">
            {actionBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-olive-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">{actionBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Real PostgreSQL Statistics Grid ── */}
      {statsError ? (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300 flex items-center justify-between">
          <span>{statsError}</span>
          <button type="button" onClick={loadStats} className="font-mono underline font-semibold">
            Retry
          </button>
        </div>
      ) : statsLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl skeleton border border-soft-olive" />
          ))}
        </div>
      ) : (
        stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="card-premium p-4 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-muted-grey">
                <span>Total Users</span>
                <Users className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="text-2xl font-bold font-serif text-deep-olive">{stats.total_users}</div>
              <div className="text-[11px] font-mono text-muted-grey">
                {stats.active_users} active • {stats.suspended_users} suspended
              </div>
            </div>

            <div className="card-premium p-4 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-muted-grey">
                <span>Verified Accounts</span>
                <ShieldCheck className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="text-2xl font-bold font-serif text-deep-olive">{stats.verified_users}</div>
              <div className="text-[11px] font-mono text-muted-grey">
                {stats.unverified_users} pending verification
              </div>
            </div>

            <div className="card-premium p-4 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-muted-grey">
                <span>Active Sessions</span>
                <Activity className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="text-2xl font-bold font-serif text-deep-olive">{stats.active_sessions_count}</div>
              <div className="text-[11px] font-mono text-muted-grey">
                {stats.admin_count} admin(s) • {stats.recent_registrations_7d} new (7d)
              </div>
            </div>

            <div className="card-premium p-4 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-muted-grey">
                <span>Audit Events (24h)</span>
                <FileText className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="text-2xl font-bold font-serif text-deep-olive">{stats.audit_events_24h}</div>
              <div className="text-[11px] font-mono text-muted-grey">
                {stats.failed_logins_24h} failed sign-in(s)
              </div>
            </div>
          </div>
        )
      )}

      {/* ── Admin Section Tabs ── */}
      <div className="flex items-center space-x-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition flex items-center space-x-2 ${
            activeSubTab === 'users'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          <UserCog className="w-3.5 h-3.5" />
          <span>Users & Role Management</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('audit')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition flex items-center space-x-2 ${
            activeSubTab === 'audit'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Security Audit Trail</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('etl')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition flex items-center space-x-2 ${
            activeSubTab === 'etl'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>ETL & Data Quality Review</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('ml')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition flex items-center space-x-2 ${
            activeSubTab === 'ml'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>ML Governance & Training</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('monitoring')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition flex items-center space-x-2 ${
            activeSubTab === 'monitoring'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>System & Security Monitoring</span>
        </button>
      </div>

      {/* ── USERS & ROLES TAB ── */}
      {activeSubTab === 'users' && (
        <div className="bg-card rounded-3xl border border-soft-olive shadow-xs overflow-hidden">
          {/* Search & Filters */}
          <div className="p-4 border-b border-soft-olive bg-warm-white flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
                placeholder="Search by name or email..."
                aria-label="Search users"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal placeholder-muted-grey outline-none focus:border-olive-600"
              />
            </div>

            <select
              value={userStatusFilter}
              onChange={(e) => {
                setUserStatusFilter(e.target.value);
                setUserPage(1);
              }}
              aria-label="Filter by account status"
              className="px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="deactivated">Deactivated</option>
            </select>

            <select
              value={userRoleFilter}
              onChange={(e) => {
                setUserRoleFilter(e.target.value);
                setUserPage(1);
              }}
              aria-label="Filter by role"
              className="px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none"
            >
              <option value="">All Roles</option>
              <option value="registered_user">Registered User</option>
              <option value="admin">Admin</option>
            </select>

            <select
              value={userVerifiedFilter}
              onChange={(e) => {
                setUserVerifiedFilter(e.target.value);
                setUserPage(1);
              }}
              aria-label="Filter by verification status"
              className="px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none"
            >
              <option value="">All Verification</option>
              <option value="true">Verified</option>
              <option value="false">Unverified</option>
            </select>
          </div>

          {/* Users Table */}
          {usersError ? (
            <div className="p-8 text-center space-y-2 text-xs text-red-700 dark:text-red-300">
              <p>{usersError}</p>
              <button type="button" onClick={loadUsers} className="underline font-mono font-semibold">
                Retry
              </button>
            </div>
          ) : usersLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-xl skeleton" />
              ))}
            </div>
          ) : usersData.items.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-muted-grey mx-auto opacity-60" />
              <div className="text-sm font-serif font-bold text-deep-olive">No matching user accounts</div>
              <p className="text-xs text-muted-grey">Try adjusting your search query or filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-soft-olive bg-pale-olive/50 text-[10px] font-mono uppercase tracking-wider text-olive-800">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Roles</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-olive text-xs">
                  {usersData.items.map((u) => {
                    const isSelf = u.id === user?.id;
                    return (
                      <tr key={u.id} className="hover-row transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-charcoal flex items-center gap-1.5">
                            <span>{u.full_name}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-pale-olive border border-soft-olive text-[9px] font-mono text-olive-800">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-muted-grey">{u.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {u.roles.map((r) => (
                              <span
                                key={r}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                                  r === 'admin'
                                    ? 'bg-olive-700 text-white border-olive-800'
                                    : 'bg-pale-olive text-olive-800 border-soft-olive'
                                }`}
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={u.status} />
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {u.email_verified ? (
                            <span className="inline-flex items-center space-x-1 text-olive-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verified</span>
                            </span>
                          ) : (
                            <span className="text-muted-grey">Unverified</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-muted-grey whitespace-nowrap">
                          {new Date(u.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openUserDetail(u)}
                              className="px-2.5 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[11px] font-medium text-charcoal transition"
                              title="Inspect user details"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => openRoleDialog(u)}
                              className="px-2.5 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[11px] font-medium text-deep-olive transition"
                            >
                              Roles
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() =>
                                openStatusDialog(u, u.status === 'active' ? 'suspended' : 'active')
                              }
                              title={
                                isSelf
                                  ? 'Administrators cannot suspend their own account'
                                  : 'Change account status'
                              }
                              className="px-2.5 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[11px] font-medium text-charcoal transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-soft-olive bg-warm-white flex items-center justify-between text-xs font-mono text-muted-grey">
            <span>
              Page {usersData.page} of {usersData.total_pages} ({usersData.total} user{usersData.total === 1 ? '' : 's'})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={userPage <= 1}
                onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-soft-olive bg-card hover:bg-pale-olive disabled:opacity-40"
                aria-label="Previous users page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={userPage >= usersData.total_pages}
                onClick={() => setUserPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-soft-olive bg-card hover:bg-pale-olive disabled:opacity-40"
                aria-label="Next users page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── AUDIT LOGS TAB ── */}
      {activeSubTab === 'audit' && (
        <div className="bg-card rounded-3xl border border-soft-olive shadow-xs overflow-hidden">
          <div className="p-4 border-b border-soft-olive bg-warm-white flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={auditActionFilter}
              onChange={(e) => {
                setAuditActionFilter(e.target.value);
                setAuditPage(1);
              }}
              placeholder="Filter action (e.g. auth.login, admin.)"
              aria-label="Filter audit events by action"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none focus:border-olive-600"
            />
            <input
              type="text"
              value={auditActorFilter}
              onChange={(e) => {
                setAuditActorFilter(e.target.value);
                setAuditPage(1);
              }}
              placeholder="Filter actor email..."
              aria-label="Filter audit events by actor email"
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none focus:border-olive-600"
            />
            <select
              value={auditOutcomeFilter}
              onChange={(e) => {
                setAuditOutcomeFilter(e.target.value);
                setAuditPage(1);
              }}
              aria-label="Filter audit events by outcome"
              className="px-3 py-2 rounded-xl border border-soft-olive bg-card text-xs text-charcoal outline-none"
            >
              <option value="">All Outcomes</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
              <option value="denied">Denied</option>
              <option value="ignored">Ignored</option>
            </select>
          </div>

          {auditError ? (
            <div className="p-8 text-center text-xs text-red-700 dark:text-red-300 space-y-2">
              <p>{auditError}</p>
              <button type="button" onClick={loadAuditEvents} className="underline font-mono font-semibold">
                Retry
              </button>
            </div>
          ) : auditLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 rounded-xl skeleton" />
              ))}
            </div>
          ) : auditData.items.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-muted-grey mx-auto opacity-60" />
              <div className="text-sm font-serif font-bold text-deep-olive">No audit events recorded</div>
              <p className="text-xs text-muted-grey">Adjust filters or check back after user activity.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-soft-olive bg-pale-olive/50 text-[10px] font-mono uppercase tracking-wider text-olive-800">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Outcome</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-olive text-xs">
                  {auditData.items.map((ev) => (
                    <tr key={ev.id} className="hover-row transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-muted-grey whitespace-nowrap">
                        {new Date(ev.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] font-semibold text-charcoal">
                        {ev.action}
                      </td>
                      <td className="py-2.5 px-4">
                        <OutcomeBadge outcome={ev.outcome} />
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-charcoal">
                        {ev.actor_email || 'anonymous'}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-muted-grey">
                        {ev.target_type}
                        {ev.target_id ? `: ${ev.target_id.slice(0, 24)}` : ''}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[10px] text-muted-grey max-w-xs truncate">
                        {ev.metadata_json ? JSON.stringify(ev.metadata_json) : `cid:${ev.correlation_id.slice(0, 8)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-4 py-3 border-t border-soft-olive bg-warm-white flex items-center justify-between text-xs font-mono text-muted-grey">
            <span>
              Page {auditData.page} of {auditData.total_pages} ({auditData.total} event{auditData.total === 1 ? '' : 's'})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-soft-olive bg-card hover:bg-pale-olive disabled:opacity-40"
                aria-label="Previous audit page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={auditPage >= auditData.total_pages}
                onClick={() => setAuditPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-soft-olive bg-card hover:bg-pale-olive disabled:opacity-40"
                aria-label="Next audit page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ETL & DATA QUALITY REVIEW TAB ── */}
      {activeSubTab === 'etl' && (
        <AdminEtlPanel onActionBanner={setActionBanner} />
      )}

      {/* ── ML GOVERNANCE & TRAINING TAB ── */}
      {activeSubTab === 'ml' && (
        <AdminMlPanel onActionBanner={setActionBanner} />
      )}

      {/* ── SYSTEM & SECURITY MONITORING TAB ── */}
      {activeSubTab === 'monitoring' && (
        <AdminMonitoringPanel />
      )}

      {/* ── USER DETAIL MODAL ── */}
      {detailUser && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailUser(null)}
        >
          <div
            className="bg-card border border-soft-olive rounded-3xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-soft-olive bg-pale-olive/60 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
                  ACCOUNT RECORD
                </div>
                <h3 className="text-lg font-bold font-serif text-deep-olive">{detailUser.full_name}</h3>
                <div className="text-xs font-mono text-muted-grey">{detailUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                aria-label="Close user detail"
                className="p-1.5 rounded-lg text-muted-grey hover:text-charcoal hover:bg-light-olive"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar space-y-4 text-xs">
              {detailLoading ? (
                <div className="h-32 rounded-2xl skeleton" />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 font-mono">
                    <div className="p-3 rounded-xl bg-warm-white border border-soft-olive">
                      <div className="text-[10px] text-muted-grey">STATUS</div>
                      <div className="mt-1">
                        <StatusBadge status={detailUser.status} />
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-warm-white border border-soft-olive">
                      <div className="text-[10px] text-muted-grey">ACTIVE SESSIONS</div>
                      <div className="mt-1 font-bold text-deep-olive">{detailUser.active_sessions_count}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-warm-white border border-soft-olive">
                      <div className="text-[10px] text-muted-grey">FAILED LOGINS</div>
                      <div className="mt-1 font-bold text-deep-olive">{detailUser.failed_login_attempts}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-warm-white border border-soft-olive">
                      <div className="text-[10px] text-muted-grey">LAST LOGIN</div>
                      <div className="mt-1 text-charcoal">
                        {detailUser.last_login_at
                          ? new Date(detailUser.last_login_at).toLocaleString()
                          : 'Never'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-mono font-bold uppercase text-olive-800">
                      Recent Audit Activity
                    </div>
                    {detailUser.recent_audit_events?.length ? (
                      <div className="space-y-1.5">
                        {detailUser.recent_audit_events.map((ev) => (
                          <div
                            key={ev.id}
                            className="p-2.5 rounded-xl bg-warm-white border border-soft-olive flex items-center justify-between gap-2 font-mono text-[11px]"
                          >
                            <span className="font-semibold text-charcoal">{ev.action}</span>
                            <div className="flex items-center gap-2">
                              <OutcomeBadge outcome={ev.outcome} />
                              <span className="text-muted-grey text-[10px]">
                                {new Date(ev.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-grey">No audit events recorded for this user yet.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── STATUS CHANGE CONFIRMATION DIALOG ── */}
      <ConfirmDialog
        isOpen={Boolean(statusModal)}
        title="Confirm Account Status Change"
        description={
          statusModal
            ? `Update account status for ${statusModal.targetUser.email} (currently '${statusModal.targetUser.status}').`
            : ''
        }
        impactNote="Suspending or deactivating an account immediately revokes all active sessions for that user and blocks future sign-ins. This action is permanently recorded in the security audit trail."
        confirmLabel="Apply Status Change"
        variant={statusModal?.nextStatus === 'active' ? 'olive' : 'danger'}
        loading={statusSubmitting}
        requireReason
        reason={statusReason}
        onReasonChange={setStatusReason}
        error={statusError}
        onConfirm={confirmStatusChange}
        onCancel={() => setStatusModal(null)}
      >
        {statusModal && (
          <div className="space-y-1.5">
            <label
              htmlFor="admin-next-status"
              className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-olive-800"
            >
              Target Status
            </label>
            <select
              id="admin-next-status"
              value={statusModal.nextStatus}
              onChange={(e) => setStatusModal({ ...statusModal, nextStatus: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal outline-none"
            >
              <option value="active">active — Full permitted access</option>
              <option value="suspended">suspended — Temporary block & session revocation</option>
              <option value="deactivated">deactivated — Account disabled</option>
            </select>
          </div>
        )}
      </ConfirmDialog>

      {/* ── ROLE CHANGE CONFIRMATION DIALOG ── */}
      <ConfirmDialog
        isOpen={Boolean(roleModal)}
        title="Confirm Role Assignment"
        description={
          roleModal ? `Manage RBAC roles for ${roleModal.targetUser.email}.` : ''
        }
        impactNote="Changing a user's roles immediately revokes their active sessions so updated permissions take effect on next sign-in. The last active verified administrator cannot be removed."
        confirmLabel="Save Roles"
        variant="olive"
        loading={roleSubmitting}
        requireReason
        reason={roleReason}
        onReasonChange={setRoleReason}
        error={roleError}
        onConfirm={confirmRoleChange}
        onCancel={() => setRoleModal(null)}
      >
        {roleModal && (
          <div className="space-y-2">
            {['registered_user', 'admin'].map((rname) => {
              const checked = roleModal.selectedRoles.includes(rname);
              return (
                <label
                  key={rname}
                  className="flex items-start space-x-2.5 p-3 rounded-xl border border-soft-olive bg-warm-white cursor-pointer hover:bg-pale-olive/50 transition"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRoleSelection(rname)}
                    className="mt-0.5 accent-olive-700"
                  />
                  <div>
                    <div className="text-xs font-mono font-bold text-deep-olive">{rname}</div>
                    <div className="text-[11px] text-muted-grey">
                      {rname === 'admin'
                        ? 'Full Admin Console access: user/role/status management and audit logs.'
                        : 'Standard verified user access to analytical modules and personal account.'}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
