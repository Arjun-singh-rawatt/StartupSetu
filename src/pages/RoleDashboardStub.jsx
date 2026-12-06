import React from 'react';
import { EmptyState } from '../components/EmptyState.jsx';

const EMPTY_COPY = {
  officer: 'Your department has no applicants, pilots, or adoption requests requiring attention yet.',
  startup: 'Your applications and pilot milestones will appear here as you use StartupSetu.',
  evaluator: 'Eligible proposals will appear here when they are ready for evaluation.',
  validator: 'Submitted milestones will appear here when startups request validation.',
};

export function RoleDashboardView({ meData, activeTab }) {
  const { actor, summary } = meData || {};
  const cards = summary?.cards || [];
  const isEmpty = cards.length > 0 && cards.every((card) => Number(card.value) === 0);

  return (
    <div className="space-y-6" data-testid={`view-${activeTab}`}>
      <header>
        <h1 className="text-xl font-bold text-slate-900">{activeTab === 'dashboard' ? 'Dashboard' : 'Workspace overview'}</h1>
        <p className="text-sm text-slate-600 mt-1">{actor?.label || `${actor?.role || 'Demo'} workspace`} · Live counts from the server.</p>
      </header>

      {cards.length ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Workspace summary">
          {cards.map((card) => (
            <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">{card.label}</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{card.value}</div>
            </div>
          ))}
        </section>
      ) : null}

      {isEmpty ? (
        <EmptyState title="No pending work yet" description={EMPTY_COPY[actor?.role] || 'Activity will appear here as the workflow progresses.'} />
      ) : null}
    </div>
  );
}
