import React, { useState } from 'react';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { PilotDetail } from './PilotDetail.jsx';

export function OfficerPilotsPage() {
  const { data, loading, error, refetch } = useApi('/api/pilots');
  const [selectedId, setSelectedId] = useState('');
  const pilots = data?.pilots || [];
  const selected = pilots.find((pilot) => pilot.id === selectedId) || pilots[0];

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading department pilots...</div>;
  if (error) return <EmptyState title="Pilots could not be loaded" description={error.message} />;
  if (pilots.length === 0) {
    return <EmptyState title="No pilots for this department" description="Selected proposals will appear here with milestone and KPI tracking." />;
  }

  return (
    <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-5" data-testid="officer-pilots-page">
      <nav className="bg-white border border-slate-200 rounded-xl p-3 space-y-2" aria-label="Department pilots">
        <h2 className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Department pilots</h2>
        {pilots.map((pilot) => (
          <button
            type="button"
            key={pilot.id}
            onClick={() => setSelectedId(pilot.id)}
            data-testid={`pilot-select-${pilot.id}`}
            aria-current={selected?.id === pilot.id ? 'true' : undefined}
            className={`w-full text-left rounded-lg border p-3 ${selected?.id === pilot.id ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 hover:bg-slate-50'}`}
          >
            <span className="block text-sm font-semibold text-slate-900">{pilot.title}</span>
            <span className="block text-xs text-slate-500 mt-1">{pilot.startup?.name || 'Startup'} · {pilot.milestones?.length || 0} milestones</span>
            <span className="block mt-2"><StatusBadge status={pilot.status} /></span>
          </button>
        ))}
      </nav>
      {selected ? <PilotDetail key={selected.id} pilot={selected} showStartup canManage onChanged={refetch} /> : null}
    </div>
  );
}
