import React, { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function EvaluatorPages({ mode = 'queue', personaId }) {
  const { addToast } = useToast();
  const { data, loading, error, refetch } = useApi('/api/proposals');
  const [scoringId, setScoringId] = useState(null);
  const [scores, setScores] = useState({
    technical: 24,
    innovation: 16,
    feasibility: 16,
    costEffectiveness: 12,
    impact: 12,
  });
  const [comments, setComments] = useState('');
  const [coiChecked, setCoiChecked] = useState(false);

  const allEligible = data?.proposals || [];
  const items =
    mode === 'mine'
      ? allEligible.filter((p) => (p.evaluations || []).some((e) => e.evaluatorId === personaId))
      : allEligible.filter((p) => !(p.evaluations || []).some((e) => e.evaluatorId === personaId));

  async function handleSubmitScore(e, propId) {
    e.preventDefault();
    try {
      await apiRequest(`/api/proposals/${propId}/evaluate`, {
        method: 'POST',
        body: { rubricScores: scores, comments, conflictDeclared: coiChecked },
      });
      addToast('success', 'Evaluation submitted.');
      setScoringId(null);
      setComments('');
      setCoiChecked(false);
      await refetch();
    } catch {
      // toast emitted
    }
  }

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading evaluations...</div>;
  if (error) return <EmptyState title="Evaluations could not be loaded" description={error.message} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title={mode === 'mine' ? 'No evaluations submitted yet' : 'Evaluation queue is clear'}
        description={mode === 'mine' ? 'Score eligible proposals in your queue.' : 'Only eligible proposals appear here.'}
      />
    );
  }

  return (
    <div className="space-y-4" data-testid={mode === 'mine' ? 'my-evaluations-page' : 'evaluation-queue-page'}>
      {items.map((prop) => {
        const myEval = (prop.evaluations || []).find((e) => e.evaluatorId === personaId);
        return (
          <div key={prop.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" data-testid={`eval-card-${prop.startupId}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{prop.startupName}</h3>
                  <StatusBadge status={prop.status} />
                  {prop.aiMatch?.mode && (
                    <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                      AI Advisory: {prop.aiMatch.composite} ({prop.aiMatch.mode})
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-700 mt-1">{prop.solutionTitle}</p>
                <p className="text-xs text-slate-500">Challenge: {prop.challengeTitle}</p>
              </div>
              {mode === 'queue' && (
                <button
                  type="button"
                  onClick={() => setScoringId(scoringId === prop.id ? null : prop.id)}
                  data-testid={`open-score-btn-${prop.startupId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Score Proposal
                </button>
              )}
              {myEval && (
                <div className="text-right">
                  <div className="text-xs text-slate-500">My Score</div>
                  <div className="text-xl font-bold text-slate-900">{myEval.total}/100</div>
                </div>
              )}
            </div>

            {scoringId === prop.id && (
              <form onSubmit={(e) => handleSubmitScore(e, prop.id)} className="pt-4 border-t border-slate-200 space-y-3 bg-slate-50 p-4 rounded-lg">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    ['technical', 'Technical (/30)', 30],
                    ['innovation', 'Innovation (/20)', 20],
                    ['feasibility', 'Feasibility (/20)', 20],
                    ['costEffectiveness', 'Cost (/15)', 15],
                    ['impact', 'Impact (/15)', 15],
                  ].map(([key, label, max]) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                      <input
                        type="number"
                        min={0}
                        max={max}
                        value={scores[key]}
                        onChange={(e) => setScores({ ...scores, [key]: Number(e.target.value) })}
                        data-testid={`rubric-${key}`}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm bg-white"
                      />
                    </div>
                  ))}
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Evaluation comments (required)..."
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  data-testid="eval-comments-input"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={coiChecked}
                    onChange={(e) => setCoiChecked(e.target.checked)}
                    data-testid="eval-coi-checkbox"
                  />
                  I declare no conflict of interest with this startup.
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    data-testid={`submit-eval-btn-${prop.startupId}`}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Submit Evaluation
                  </button>
                </div>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}
