import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function DiscoverChallengesPage({ onApplied }) {
  const { addToast } = useToast();
  const { data, loading, error } = useApi('/api/challenges');
  const [applyingTo, setApplyingTo] = useState(null);
  const [solutionTitle, setSolutionTitle] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [budgetAsk, setBudgetAsk] = useState('');
  const [timelineWeeks, setTimelineWeeks] = useState('');
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const challenges = data?.challenges || [];

  async function handleApply(e) {
    e.preventDefault();
    if (!applyingTo) return;
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('challengeId', applyingTo.id);
      form.append('solutionTitle', solutionTitle);
      form.append('proposedSolution', proposedSolution);
      form.append('budgetAsk', budgetAsk);
      form.append('timelineWeeks', timelineWeeks);
      for (const f of files) {
        form.append('documents', f);
      }
      const res = await apiRequest('/api/proposals', { method: 'POST', body: form });
      const eligible = res.proposal?.eligibility?.eligible;
      addToast(
        eligible ? 'success' : 'info',
        eligible ? 'Proposal submitted & marked Eligible!' : 'Proposal submitted — flagged Ineligible (see My Applications).'
      );
      setApplyingTo(null);
      setSolutionTitle('');
      setProposedSolution('');
      setBudgetAsk('');
      setTimelineWeeks('');
      setFiles([]);
      if (onApplied) onApplied();
    } catch {
      // toast emitted
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading challenges...</div>;
  if (error) return <EmptyState title="Challenges could not be loaded" description={error.message} />;
  if (challenges.length === 0) return <EmptyState title="No open challenges" description="Check back soon for new ministry challenges." />;

  return (
    <div className="space-y-4" data-testid="discover-challenges-page">
      {challenges.map((ch) => (
        <div key={ch.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" data-testid={`challenge-card-${ch.id}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900">{ch.title}</h3>
                <StatusBadge status={ch.status} />
              </div>
              <p className="text-sm text-slate-600 mt-1">{ch.problem}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setApplyingTo(ch);
                setBudgetAsk(String(Math.round(ch.budgetMax * 0.8)));
                setTimelineWeeks(String(ch.durationWeeks));
              }}
              data-testid={`apply-btn-${ch.id}`}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
            >
              Apply
            </button>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            <span>Max Budget: ₹{Number(ch.budgetMax).toLocaleString('en-IN')}</span>
            <span>· Duration: {ch.durationWeeks} weeks</span>
            <span>· Required Certs: {(ch.eligibility?.requiredCertifications || []).join(', ') || 'None'}</span>
            {ch.eligibility?.exemptionsAllowed?.dpiitWaivesExperience && (
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                DPIIT Exemption Enabled
              </span>
            )}
          </div>

          {applyingTo?.id === ch.id && (
            <form onSubmit={handleApply} className="mt-4 pt-4 border-t border-slate-200 space-y-3 bg-slate-50 p-4 rounded-lg">
              <h4 className="text-sm font-bold text-slate-900">Submit Proposal</h4>
              <input
                type="text"
                required
                placeholder="Solution title"
                value={solutionTitle}
                onChange={(e) => setSolutionTitle(e.target.value)}
                data-testid="proposal-title-input"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              />
              <textarea
                rows={3}
                required
                placeholder="Describe your technical approach..."
                value={proposedSolution}
                onChange={(e) => setProposedSolution(e.target.value)}
                data-testid="proposal-solution-input"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Budget ask (₹)"
                  value={budgetAsk}
                  onChange={(e) => setBudgetAsk(e.target.value)}
                  data-testid="proposal-budget-input"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
                <input
                  type="number"
                  required
                  placeholder="Timeline (weeks)"
                  value={timelineWeeks}
                  onChange={(e) => setTimelineWeeks(e.target.value)}
                  data-testid="proposal-timeline-input"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Supporting Documents (PDF/CSV/TXT/PNG)</label>
                <input
                  type="file"
                  multiple
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                  className="text-xs text-slate-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyingTo(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="submit-proposal-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting...' : 'Submit Proposal'}
                </button>
              </div>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
