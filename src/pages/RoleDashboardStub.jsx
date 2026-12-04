import React from 'react';
import { NextActionCard } from '../components/NextActionCard.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function RoleDashboardView({ meData, activeTab, onNavigate }) {
  const { actor, nextAction, summary } = meData || {};
  const isHomeTab =
    activeTab === 'dashboard' ||
    activeTab === 'evaluation-queue' ||
    activeTab === 'assigned-pilots';

  return (
    <div className="space-y-6" data-testid={`view-${activeTab}`}>
      <NextActionCard nextAction={nextAction} onNavigate={onNavigate} />

      {isHomeTab ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Challenges</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary?.challenges ?? 0}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Proposals</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary?.proposals ?? 0}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Pilots</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary?.pilots ?? 0}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Scale Catalog</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary?.catalogEntries ?? 0}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Audit Entries</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary?.auditEntries ?? 0}</div>
          </div>
        </div>
      ) : null}

      <EmptyState
        title={`Active View: ${activeTab}`}
        description={`Signed in as ${actor?.role} (${actor?.personaId}). Full workflow controls for this section are scheduled in Phases 2–4.`}
      />
    </div>
  );
}
