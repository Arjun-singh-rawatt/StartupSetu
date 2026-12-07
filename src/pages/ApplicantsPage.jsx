import React, { useState, useEffect } from 'react';
import { Award, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function ApplicantsPage() {
  const { addToast } = useToast();
  const { data: chData, loading: challengesLoading, error: challengesError } = useApi('/api/challenges');
  const [selectedChallenge, setSelectedChallenge] = useState('');
  const [tab, setTab] = useState('eligible');
  const [justifications, setJustifications] = useState({});

  const challenges = chData?.challenges || [];
  useEffect(() => {
    if (challenges.length && !selectedChallenge) {
      setSelectedChallenge(challenges[0].id);
    }
  }, [challenges, selectedChallenge]);

  const { data: propData, loading, error: proposalsError, refetch } = useApi(
    selectedChallenge ? `/api/proposals?challengeId=${selectedChallenge}` : null,
    { enabled: Boolean(selectedChallenge), deps: [selectedChallenge] }
  );

  const proposals = propData?.proposals || [];
  const eligible = [...proposals]
    .filter((p) => p.eligibility?.eligible)
    .sort((a, b) => (b.aiMatch?.composite ?? 0) - (a.aiMatch?.composite ?? 0));
  const ineligible = proposals.filter((p) => !p.eligibility?.eligible);
  const shortlisted = eligible.filter((p) => p.shortlisted || p.status === 'Shortlisted' || p.status === 'Selected');

  const topId = eligible[0]?.id;

  async function handleShortlist(id) {
    try {
      await apiRequest(`/api/proposals/${id}/shortlist`, { method: 'POST' });
      addToast('success', 'Proposal shortlisted.');
      await refetch();
    } catch {
      // toast emitted
    }
  }

  async function handleSelect(prop) {
    const isOverride = topId && prop.id !== topId;
    const justification = justifications[prop.id] || '';
    try {
      await apiRequest(`/api/proposals/${prop.id}/select`, {
        method: 'POST',
        body: { justification },
      });
      addToast(
        'success',
        isOverride
          ? 'Proposal selected (override audited) & pilot auto-created.'
          : 'Top proposal selected & pilot auto-created.'
      );
      await refetch();
    } catch {
      // toast emitted
    }
  }

  const list = tab === 'eligible' ? eligible : tab === 'ineligible' ? ineligible : shortlisted;

  if (challengesLoading) return <div className="text-sm text-slate-500 py-8">Loading department challenges...</div>;
  if (challengesError) return <EmptyState title="Challenges could not be loaded" description={challengesError.message} />;
  if (challenges.length === 0) return <EmptyState title="No department challenges yet" description="Publish a challenge before reviewing applicants." />;

  return (
    <div className="space-y-5" data-testid="applicants-page">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-600" htmlFor="applicants-ch-select">
            Challenge:
          </label>
          <select
            id="applicants-ch-select"
            value={selectedChallenge}
            onChange={(e) => setSelectedChallenge(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            {challenges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('eligible')}
            data-testid="tab-eligible"
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === 'eligible' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
          >
            Eligible ({eligible.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ineligible')}
            data-testid="tab-ineligible"
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === 'ineligible' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
          >
            Ineligible ({ineligible.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('shortlist')}
            data-testid="tab-shortlist"
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === 'shortlist' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
          >
            Shortlist ({shortlisted.length})
          </button>
        </div>
      </div>

      {proposalsError ? (
        <div>
          <EmptyState title="Applicants could not be loaded" description={proposalsError.message} />
          <button type="button" onClick={() => refetch()} className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Retry applicants</button>
        </div>
      ) : loading ? (
        <div className="text-sm text-slate-500 py-8">Loading applicants...</div>
      ) : list.length === 0 ? (
        <EmptyState title="No proposals in this tab" description="Proposals will appear here once startups apply." />
      ) : (
        <div className="space-y-4">
          {list.map((prop, idx) => {
            const exemptRules = (prop.eligibility?.rules || []).filter((r) => r.status === 'exempt');
            const failedRules = (prop.eligibility?.rules || []).filter((r) => r.status === 'fail');
            const isOverride = tab !== 'ineligible' && topId && prop.id !== topId;
            const evalAvg =
              prop.evaluations?.length > 0
                ? (prop.evaluations.reduce((s, e) => s + e.total, 0) / prop.evaluations.length).toFixed(1)
                : null;

            return (
              <div
                key={prop.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                data-testid={`proposal-card-${prop.startupId}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {tab === 'eligible' && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                          #{idx + 1}
                        </span>
                      )}
                      <h3 className="font-bold text-slate-900">{prop.startupName}</h3>
                      <StatusBadge status={prop.status} />
                      {prop.aiMatch?.mode && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200" data-testid="ai-mode-badge">
                          AI: {prop.aiMatch.mode}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-700 mt-1">{prop.solutionTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ask: ₹{Number(prop.budgetAsk).toLocaleString('en-IN')} · {prop.timelineWeeks} weeks
                    </p>
                  </div>

                  {prop.aiMatch && (
                    <div className="flex gap-4 text-right">
                      <div>
                        <div className="text-xs text-slate-500">AI Composite</div>
                        <div className="text-xl font-extrabold text-indigo-700" data-testid={`ai-score-${prop.startupId}`}>
                          {prop.aiMatch.composite}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Evaluator Avg</div>
                        <div className="text-xl font-extrabold text-slate-900" data-testid={`eval-score-${prop.startupId}`}>
                          {evalAvg ?? '—'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {exemptRules.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                    <strong>DPIIT Exemption Applied:</strong>{' '}
                    {exemptRules.map((r) => `${r.label} (${r.exemptionBasis})`).join(' · ')}
                  </div>
                )}

                {failedRules.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-900 space-y-1">
                    <div className="font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> Ineligibility Reasons:
                    </div>
                    {failedRules.map((r) => (
                      <div key={r.ruleId}>• {r.label}: {r.detail}</div>
                    ))}
                  </div>
                )}

                {prop.aiMatch && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 rounded-lg p-3 text-xs text-slate-700">
                    <div><strong>Capability ({prop.aiMatch.subScores.capability}):</strong> {prop.aiMatch.rationale.capability}</div>
                    <div><strong>Relevance ({prop.aiMatch.subScores.relevance}):</strong> {prop.aiMatch.rationale.relevance}</div>
                    <div><strong>Innovation ({prop.aiMatch.subScores.innovation}):</strong> {prop.aiMatch.rationale.innovation}</div>
                    <div><strong>Suitability ({prop.aiMatch.subScores.suitability}):</strong> {prop.aiMatch.rationale.suitability}</div>
                  </div>
                )}

                {prop.eligibility?.eligible && prop.status !== 'Selected' && prop.status !== 'NotSelected' && (
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    {isOverride ? (
                      <input
                        type="text"
                        placeholder="Override justification required (not top AI rank)..."
                        value={justifications[prop.id] || ''}
                        onChange={(e) => setJustifications((prev) => ({ ...prev, [prop.id]: e.target.value }))}
                        data-testid={`override-justification-${prop.startupId}`}
                        className="flex-1 min-w-[240px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    ) : (
                      <span className="text-xs text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Top-ranked candidate
                      </span>
                    )}
                    <div className="flex gap-2">
                      {!prop.shortlisted && prop.evaluations?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleShortlist(prop.id)}
                          data-testid={`shortlist-btn-${prop.startupId}`}
                          className="px-3 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold"
                        >
                          Shortlist
                        </button>
                      )}
                      {prop.evaluations?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelect(prop)}
                          data-testid={`select-btn-${prop.startupId}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Select & Create Pilot
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
