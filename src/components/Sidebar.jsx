import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Users,
  Rocket,
  Layers,
  FileSearch,
  Compass,
  FileText,
  UserCheck,
  ClipboardList,
  CheckSquare,
  ShieldAlert,
  BriefcaseBusiness,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { getRoleTheme } from '../config/roleTheme.js';

export const ROLE_MENUS = {
  officer: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'create-challenge', label: 'Create Challenge', icon: PlusCircle },
    { id: 'applicants', label: 'Applicants', icon: Users },
    { id: 'pilots', label: 'Pilots', icon: Rocket },
    { id: 'scale-catalog', label: 'Scale Catalog', icon: Layers },
    { id: 'audit-trail', label: 'Audit Trail', icon: FileSearch },
  ],
  startup: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'discover', label: 'Discover Challenges', icon: Compass },
    { id: 'my-applications', label: 'My Applications', icon: FileText },
    { id: 'my-pilot', label: 'My Pilot', icon: Rocket },
    { id: 'profile', label: 'Profile', icon: UserCheck },
  ],
  evaluator: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'evaluation-queue', label: 'Evaluation Queue', icon: ClipboardList },
    { id: 'my-evaluations', label: 'My Evaluations', icon: CheckSquare },
  ],
  validator: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assigned-pilots', label: 'Assigned Pilots', icon: ShieldAlert },
    { id: 'audit-log', label: 'Audit Log', icon: FileSearch },
  ],
  admin: [
    { id: 'admin-dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'admin-users', label: 'User Management', icon: Users },
    { id: 'admin-permissions', label: 'Roles & Permissions', icon: ShieldCheck },
    { id: 'admin-audit', label: 'Admin Audit Logs', icon: FileSearch },
    { id: 'admin-settings', label: 'Platform Settings', icon: Settings },
  ],
};

export function Sidebar({ role, activeTab, onSelectTab }) {
  const items = ROLE_MENUS[role] || [];
  const theme = getRoleTheme(role);
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${theme.surface} ${theme.icon}`}>
            <BriefcaseBusiness aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Workspace</p>
            <p className="truncate text-sm font-bold text-slate-900">{theme.label}</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-3" aria-label="Role navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              data-testid={`nav-${item.id}`}
              className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg border-l-[3px] px-3 py-2.5 text-left text-sm font-medium outline-none transition focus-visible:ring-4 focus-visible:ring-blue-100 ${
                active
                  ? `${theme.navActive} shadow-sm`
                  : `border-transparent ${theme.navIdle}`
              }`}
            >
              <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${active ? theme.icon : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <footer className="mt-auto border-t border-slate-100 px-4 py-4">
        <div className="flex items-center gap-2 text-slate-800">
          <Layers aria-hidden="true" className={`h-4 w-4 ${theme.icon}`} />
          <span className="text-sm font-bold tracking-tight">StartupSetu</span>
        </div>
        <p className="mt-1 pl-6 text-[11px] leading-relaxed text-slate-500">GovTech workflow prototype</p>
      </footer>
    </aside>
  );
}
