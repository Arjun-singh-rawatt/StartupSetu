import React, { useState } from 'react';
import { Activity, Check, CircleOff, Search, ShieldCheck, Users } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';

const ROLES = ['officer', 'startup', 'evaluator', 'validator'];
const ROLE_LABELS = {
  officer: 'Government Officer',
  startup: 'Startup',
  evaluator: 'Technical Evaluator',
  validator: 'Independent Validator',
  admin: 'Administrator',
};

const SECTIONS = [
  ['admin-dashboard', 'Overview'],
  ['admin-users', 'User Management'],
  ['admin-permissions', 'Roles & Permissions'],
  ['admin-audit', 'Admin Audit Logs'],
  ['admin-settings', 'Platform Settings'],
];

function MetricCard({ title, value, icon: Icon, detail }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-slate-600">{title}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon aria-hidden="true" className="h-[18px] w-[18px]" /></span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{value}</p>
      {detail ? <p className="mt-1 text-[11px] text-slate-500">{detail}</p> : null}
    </article>
  );
}

function LoadingOrError({ loading, error, title }) {
  if (loading) return <p role="status" className="py-6 text-sm text-slate-500">Loading {title.toLowerCase()}…</p>;
  if (error) return <EmptyState title={`${title} could not be loaded`} description={error.message} />;
  return null;
}

export function AdminDashboardPage({ activeTab }) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState('');
  const queryString = new URLSearchParams();
  if (query.trim()) queryString.set('q', query.trim());
  if (roleFilter) queryString.set('role', roleFilter);
  if (statusFilter) queryString.set('status', statusFilter);

  const summary = useApi('/api/admin/summary');
  const users = useApi(`/api/admin/users${queryString.size ? `?${queryString.toString()}` : ''}`, { deps: [query, roleFilter, statusFilter] });
  const permissions = useApi('/api/admin/permissions');
  const audit = useApi('/api/admin/audit');
  const settings = useApi('/api/admin/settings');

  async function updateUser(user, change) {
    setFeedback('');
    try {
      const result = await apiRequest(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: 'PATCH', body: change });
      setFeedback(`${result.user.name}'s simulated account was updated.`);
      await Promise.all([users.refetch(), summary.refetch(), audit.refetch()]);
    } catch (error) {
      setFeedback(error.message || 'Account update failed.');
    }
  }

  const section = SECTIONS.find(([id]) => id === activeTab)?.[1] || 'Overview';

  return (
    <div className="space-y-5" data-testid="admin-dashboard-page">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-teal-800">Administration workspace</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">{section}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">Manage the StartupSetu demo environment and simulated role accounts. Admin access does not include procurement lifecycle actions.</p>
        </div>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">Simulated prototype data</span>
      </header>

      {feedback ? <p role="status" className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900">{feedback}</p> : null}

      {activeTab === 'admin-dashboard' ? (
        <section className="space-y-5" data-testid="admin-overview">
          {summary.error ? <EmptyState title="Admin overview could not be loaded" description={summary.error.message} /> : null}
          {summary.loading && !summary.data ? <LoadingOrError loading title="Admin overview" /> : null}
          {summary.data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard title="Registered demo users" value={summary.data.totalUsers} icon={Users} detail="Simulated personas in the local seed" />
                <MetricCard title="Active accounts" value={summary.data.activeUsers} icon={Check} detail={`${summary.data.inactiveUsers} inactive`} />
                <MetricCard title="Inactive accounts" value={summary.data.inactiveUsers} icon={CircleOff} detail="Can be reactivated below" />
                <MetricCard title="Audit entries" value={audit.data?.total ?? '—'} icon={Activity} detail="Most recent 100 shown in Admin Audit Logs" />
              </div>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="h-4 w-4 text-teal-800" /><h2 className="text-sm font-bold text-slate-900">Users by role</h2></div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {ROLES.map((role) => <div key={role} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-xs font-medium text-slate-600">{ROLE_LABELS[role]}</span><strong className="text-sm text-slate-950">{summary.data.usersByRole[role] || 0}</strong></div>)}
                </div>
                <p className="mt-3 text-xs text-slate-500">Pending verification is not tracked by this prototype.</p>
              </section>
            </>
          ) : null}
        </section>
      ) : null}

      {activeTab === 'admin-users' ? (
        <section className="space-y-4" data-testid="admin-users-page">
          <p className="text-xs text-slate-500">Role assignments and account status are persisted in the simulated local registry. Access remains governed by the server-side demo session and fixed role permissions; Admin cannot assign the Administrator role.</p>
          <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[minmax(200px,1fr)_190px_160px]">
            <label className="relative"><span className="sr-only">Search demo accounts</span><Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input data-testid="admin-user-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email or persona" className="min-h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none focus-visible:border-teal-600 focus-visible:ring-4 focus-visible:ring-teal-100" /></label>
            <label className="sr-only" htmlFor="admin-role-filter">Filter users by role</label><select id="admin-role-filter" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm"><option value="">All roles</option>{ROLES.map((role) => <option value={role} key={role}>{ROLE_LABELS[role]}</option>)}</select>
            <label className="sr-only" htmlFor="admin-status-filter">Filter users by status</label><select id="admin-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm"><option value="">All statuses</option><option>Active</option><option>Inactive</option></select>
          </div>
          {users.loading && !users.data ? <LoadingOrError loading title="Demo users" /> : null}
          {users.error ? <EmptyState title="Demo users could not be loaded" description={users.error.message} /> : null}
          {users.data?.users.length ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white" data-testid="admin-user-table">
              <table className="min-w-[760px] w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="p-3">Name / organization</th><th className="p-3">Email</th><th className="p-3">Assigned role</th><th className="p-3">Account status</th></tr></thead>
                <tbody>{users.data.users.map((user) => (
                  <tr key={user.id} className="border-b border-slate-100 last:border-0" data-testid={`admin-user-${user.id}`}>
                    <td className="p-3"><p className="font-semibold text-slate-900">{user.name}</p><p className="mt-0.5 text-xs text-slate-500">{user.organization} · {user.personaId}</p></td>
                    <td className="p-3 text-xs text-slate-600">{user.email}</td>
                    <td className="p-3"><label className="sr-only" htmlFor={`role-${user.id}`}>Role for {user.name}</label><select id={`role-${user.id}`} data-testid={`admin-role-${user.id}`} value={user.role} onChange={(event) => updateUser(user, { role: event.target.value })} className="min-h-8 rounded-md border border-slate-300 bg-white px-2 text-xs">{ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></td>
                    <td className="p-3"><button type="button" data-testid={`admin-toggle-${user.id}`} onClick={() => updateUser(user, { active: user.status !== 'Active' })} className={`min-h-8 rounded-full px-3 text-xs font-semibold ${user.status === 'Active' ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{user.status === 'Active' ? 'Active · Deactivate' : 'Inactive · Activate'}</button><span className="sr-only">{user.simulated ? 'Simulated account' : ''}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : null}
          {!users.loading && !users.error && users.data?.users.length === 0 ? <EmptyState title="No demo users found" description="Try a different search or clear the filters." /> : null}
        </section>
      ) : null}

      {activeTab === 'admin-permissions' ? (
        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white" data-testid="admin-permissions-page">
          <div className="min-w-[760px]">
            <p className="p-4 text-xs text-slate-500">This matrix mirrors server route authorization. Admin permissions are separate from challenge, evaluation, validation, payment, and procurement decisions.</p>
            {permissions.loading && !permissions.data ? <LoadingOrError loading title="Permission matrix" /> : null}
            {permissions.error ? <EmptyState title="Permission matrix could not be loaded" description={permissions.error.message} /> : null}
            {permissions.data ? <table className="w-full text-left text-sm"><thead className="border-y border-slate-200 bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Permission</th>{permissions.data.roles.map((role) => <th key={role} className="p-3">{ROLE_LABELS[role]}</th>)}</tr></thead><tbody>{permissions.data.permissions.map((item) => <tr key={item.permission} className="border-b border-slate-100"><th scope="row" className="p-3 text-xs font-semibold text-slate-700">{item.permission}</th>{permissions.data.roles.map((role) => <td key={role} className="p-3 text-center">{item.roles[role] ? <span className="text-emerald-700">Yes</span> : <span className="text-slate-300" aria-label="No">—</span>}</td>)}</tr>)}</tbody></table> : null}
          </div>
        </section>
      ) : null}

      {activeTab === 'admin-audit' ? (
        <section className="space-y-3" data-testid="admin-audit-page">
          <p className="text-xs text-slate-500">Administrative actions are appended to the existing hash-chained audit log. The latest 100 entries are shown.</p>
          {audit.loading && !audit.data ? <LoadingOrError loading title="Audit history" /> : null}
          {audit.error ? <EmptyState title="Admin audit history could not be loaded" description={audit.error.message} /> : null}
          {audit.data?.entries.length ? <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="min-w-[820px] w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Time</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Details</th></tr></thead><tbody>{audit.data.entries.map((entry) => <tr key={entry.seq} className="border-b border-slate-100"><td className="whitespace-nowrap p-3 text-xs text-slate-600">{new Date(entry.ts).toLocaleString()}</td><td className="p-3 text-xs">{entry.actorRole} · {entry.actorId}</td><td className="p-3 text-xs font-semibold">{entry.action}</td><td className="p-3 text-xs">{entry.entityType} · {entry.entityId}</td><td className="max-w-sm p-3 text-xs text-slate-600">{JSON.stringify(entry.details || {})}</td></tr>)}</tbody></table></div> : null}
          {!audit.loading && !audit.error && audit.data?.entries.length === 0 ? <EmptyState title="No administrative actions yet" description="User account changes will appear here." /> : null}
        </section>
      ) : null}

      {activeTab === 'admin-settings' ? (
        <section className="space-y-3" data-testid="admin-settings-page">
          {settings.loading && !settings.data ? <LoadingOrError loading title="Platform settings" /> : null}
          {settings.error ? <EmptyState title="Platform settings could not be loaded" description={settings.error.message} /> : null}
          {settings.data ? <div className="grid gap-3 sm:grid-cols-2">{[
            ['Runtime mode', settings.data.demoMode ? 'Demo mode' : 'Demo mode disabled'],
            ['AI mode', settings.data.aiMode],
            ['Persistence', settings.data.persistence],
            ['Evidence upload limit', `${Math.round(settings.data.maxEvidenceUploadBytes / (1024 * 1024))} MB`],
            ['Admin demo entry', settings.data.adminAccessConfigured ? 'Configured on server' : 'Not configured'],
          ].map(([label, value]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></article>)}</div> : null}
          <p className="text-xs text-slate-500">Settings are read-only in this prototype. Secrets and environment values are never returned.</p>
        </section>
      ) : null}
    </div>
  );
}
