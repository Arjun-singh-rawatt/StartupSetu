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
} from 'lucide-react';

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
    { id: 'evaluation-queue', label: 'Evaluation Queue', icon: ClipboardList },
    { id: 'my-evaluations', label: 'My Evaluations', icon: CheckSquare },
  ],
  validator: [
    { id: 'assigned-pilots', label: 'Assigned Pilots', icon: ShieldAlert },
    { id: 'audit-log', label: 'Audit Log', icon: FileSearch },
  ],
};

export function Sidebar({ role, activeTab, onSelectTab }) {
  const items = ROLE_MENUS[role] || [];
  return (
    <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shrink-0">
      <nav className="p-3 space-y-1 flex-1" aria-label="Role navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              data-testid={`nav-${item.id}`}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition text-left ${
                active
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
