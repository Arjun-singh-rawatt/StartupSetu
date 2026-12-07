import React from 'react';
import { useApi } from '../api/useApi.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function MyApplicationsPage() {
  const { data, loading, error } = useApi('/api/proposals');
  const proposals = data?.proposals || [];

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading applications...</div>;
  if (error) return <EmptyState title="Applications could not be loaded" description={error.message} />;
  if (proposals.length === 0) {
    return <EmptyState title="No applications yet" description="Discover open challenges and submit your first proposal." />;
  }

  return (
    <div className="space-y-4" data-testid="my-applications-page">
      {proposals.map((prop) => (
        <div key={prop.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" data-testid={`my-app-${prop.challengeId}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900">{prop.solutionTitle}</h3>
              <p className="text-xs text-slate-500">Challenge: {prop.challengeTitle}</p>
            </div>
            <StatusBadge status={prop.status} />
          </div>

          <div className="space-y-1.5">
            {(prop.eligibility?.rules || []).map((r) => (
              <div
                key={r.ruleId}
                className={`text-xs px-3 py-1.5 rounded-md border ${
                  r.status === 'pass'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : r.status === 'exempt'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <strong className="uppercase">{r.status}</strong> · {r.label}: {r.detail}
                {r.exemptionBasis ? ` (${r.exemptionBasis})` : ''}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
