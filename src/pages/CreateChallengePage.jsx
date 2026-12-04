import React, { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

export function CreateChallengePage({ onCreated }) {
  const { addToast } = useToast();
  const [promptText, setPromptText] = useState('');
  const [aiMode, setAiMode] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const [sector, setSector] = useState('Urban Water');
  const [budgetMax, setBudgetMax] = useState(4000000);
  const [durationWeeks, setDurationWeeks] = useState(16);
  const [requiredCerts, setRequiredCerts] = useState('ISO-9001, CERT-IN');
  const [minYearsOperation, setMinYearsOperation] = useState(2);
  const [minTurnover, setMinTurnover] = useState(50);
  const [dpiitWaivesExperience, setDpiitWaivesExperience] = useState(true);
  const [dpiitWaivesTurnover, setDpiitWaivesTurnover] = useState(true);
  const [kpis, setKpis] = useState([
    { id: 'kpi-1', name: 'Service Uptime', unit: '%', baseline: 80, target: 98, direction: 'higher' },
  ]);
  const [milestones, setMilestones] = useState([
    { name: 'Phase 1 Deployment', amount: 2000000, dueWeek: 6 },
    { name: 'Final SLA Handover', amount: 2000000, dueWeek: 16 },
  ]);

  async function handleAiDraft() {
    if (!promptText.trim()) return;
    setGenerating(true);
    try {
      const res = await apiRequest('/api/challenges/ai-draft', {
        method: 'POST',
        body: { promptText, sector },
      });
      const d = res.draft;
      setAiMode(res.mode);
      setTitle(d.title || '');
      setProblem(d.problem || '');
      setSector(d.sector || sector);
      setBudgetMax(d.budgetMax || 4000000);
      setDurationWeeks(d.durationWeeks || 16);
      if (Array.isArray(d.kpis) && d.kpis.length) setKpis(d.kpis);
      if (d.suggestedEligibility) {
        setRequiredCerts((d.suggestedEligibility.requiredCertifications || []).join(', '));
        setMinYearsOperation(d.suggestedEligibility.minYearsOperation ?? 2);
        setMinTurnover(d.suggestedEligibility.minTurnover ?? 50);
        setDpiitWaivesExperience(Boolean(d.suggestedEligibility.dpiitWaivesExperience));
        setDpiitWaivesTurnover(Boolean(d.suggestedEligibility.dpiitWaivesTurnover));
      }
      if (Array.isArray(d.suggestedMilestones) && d.suggestedMilestones.length) {
        setMilestones(d.suggestedMilestones);
      }
      addToast('success', `AI draft generated (${res.mode} mode). Review and edit before publishing.`);
    } catch {
      // handled by toast
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit(publish) {
    if (!title.trim() || !problem.trim()) {
      addToast('error', 'Title and problem statement are required.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/challenges', {
        method: 'POST',
        body: {
          title,
          problem,
          sector,
          budgetMax: Number(budgetMax),
          durationWeeks: Number(durationWeeks),
          kpis,
          milestoneTemplate: milestones,
          eligibility: {
            requiredCertifications: requiredCerts
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            minYearsOperation: Number(minYearsOperation),
            minTurnover: Number(minTurnover),
            exemptionsAllowed: { dpiitWaivesExperience, dpiitWaivesTurnover },
          },
          publish,
        },
      });
      addToast('success', publish ? 'Challenge published.' : 'Challenge saved as draft.');
      if (onCreated) onCreated();
    } catch {
      // handled by toast
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="create-challenge-page">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <h2 className="font-bold text-slate-900">AI Challenge Builder</h2>
          </div>
          {aiMode && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200" data-testid="ai-mode-badge">
              AI Mode: {aiMode}
            </span>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="Describe the civic problem (e.g., Real-time flood alerts for urban stormwater drains)..."
            data-testid="ai-challenge-prompt"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={generating || !promptText.trim()}
            onClick={handleAiDraft}
            data-testid="ai-generate-challenge-btn"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold shrink-0"
          >
            {generating ? 'Generating...' : 'Generate Draft'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-bold text-slate-900">Challenge Details & Eligibility</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="challenge-title-input"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Problem Statement</label>
            <textarea
              rows={3}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              data-testid="challenge-problem-input"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sector</label>
            <input
              type="text"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Budget (₹)</label>
              <input
                type="number"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Weeks)</label>
              <input
                type="number"
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Certifications (comma-separated)</label>
            <input
              type="text"
              value={requiredCerts}
              onChange={(e) => setRequiredCerts(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Years Operation</label>
              <input
                type="number"
                value={minYearsOperation}
                onChange={(e) => setMinYearsOperation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Turnover (₹ Lakhs)</label>
              <input
                type="number"
                value={minTurnover}
                onChange={(e) => setMinTurnover(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="md:col-span-2 flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={dpiitWaivesExperience}
                onChange={(e) => setDpiitWaivesExperience(e.target.checked)}
              />
              DPIIT waives prior experience
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={dpiitWaivesTurnover}
                onChange={(e) => setDpiitWaivesTurnover(e.target.checked)}
              />
              DPIIT waives minimum turnover
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            data-testid="publish-challenge-btn"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <Send className="w-4 h-4" />
            Publish Challenge
          </button>
        </div>
      </div>
    </div>
  );
}
