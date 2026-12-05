import React from 'react';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { PilotDetail } from './PilotDetail.jsx';

export function MyPilotPage() {
  const { data, loading, error, refetch } = useApi('/api/pilots');
  const pilots = data?.pilots || [];

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading your pilot...</div>;
  if (error) return <EmptyState title="Pilot could not be loaded" description={error.message} />;
  if (pilots.length === 0) {
    return <EmptyState title="No active pilot yet" description="A pilot will appear here after an officer selects your proposal." />;
  }

  return (
    <div className="space-y-6" data-testid="my-pilot-page">
      {pilots.length > 1 ? (
        <div className="flex flex-wrap gap-2" aria-label="Your pilots">
          {pilots.map((pilot) => <span key={pilot.id} className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium">{pilot.title}</span>)}
        </div>
      ) : null}
      {pilots.map((pilot) => <PilotDetail key={pilot.id} pilot={pilot} canEdit={pilot.status === 'Active'} onChanged={refetch} />)}
    </div>
  );
}
