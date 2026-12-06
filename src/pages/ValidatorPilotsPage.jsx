import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiFileRequest, apiRequest } from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

const CHECKLIST = [
  ['evidenceRelevant', 'Evidence is relevant to this milestone'],
  ['datesConsistent', 'Evidence dates are consistent'],
  ['readingsPlausible', 'KPI readings are plausible against baseline and target'],
  ['noIntegrityMismatch', 'No evidence integrity mismatch'],
];

function hashState(check) {
  if (!check) return 'Not checked';
  return check.matches ? 'Match' : 'MISMATCH';
}

function reviewKeyFor(milestone, pilotId) {
  return `${pilotId}:${milestone.id}:${milestone.activeSubmission?.submittedAt || milestone.submission?.submittedAt || ''}`;
}

function formatMeasurement(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return new Date(`${value}T00:00:00.000Z`).toLocaleDateString(undefined, { timeZone: 'UTC' });
  }
  return new Date(value).toLocaleString();
}

export function ValidatorPilotsPage() {
  const { data, loading, error, refetch } = useApi('/api/pilots');
  const [selectedPilotId, setSelectedPilotId] = useState('');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState('');
  const [hashChecks, setHashChecks] = useState({});
  const [reviewForms, setReviewForms] = useState({});
  const [checklists, setChecklists] = useState({});
  const [reasons, setReasons] = useState({});
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const previewRequest = useRef(0);
  const pilots = data?.pilots || [];
  const selectedPilot = pilots.find((pilot) => pilot.id === selectedPilotId)
    || pilots.find((pilot) => (pilot.milestones || []).some((milestone) => milestone.status === 'Submitted'))
    || pilots[0];
  const submittedMilestones = useMemo(
    () => (selectedPilot?.milestones || []).filter((milestone) => milestone.status === 'Submitted'),
    [selectedPilot],
  );
  const selectedMilestone = submittedMilestones.find((milestone) => milestone.id === selectedMilestoneId) || submittedMilestones[0];
  const activeReviewKey = selectedPilot && selectedMilestone ? reviewKeyFor(selectedMilestone, selectedPilot.id) : '';
  const activeReviewKeyRef = useRef(activeReviewKey);
  activeReviewKeyRef.current = activeReviewKey;

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview?.url]);

  useEffect(() => {
    previewRequest.current += 1;
    setPreview(null);
  }, [activeReviewKey]);

  useEffect(() => () => {
    previewRequest.current += 1;
  }, []);

  function checklistFor(milestone) {
    return checklists[reviewKeyFor(milestone, selectedPilot.id)] || {};
  }

  function setChecklistItem(milestoneId, item, value) {
    setChecklists((current) => ({
      ...current,
      [`${selectedPilot.id}:${milestoneId}:${selectedMilestone.activeSubmission?.submittedAt || selectedMilestone.submission?.submittedAt || ''}`]: {
        ...current[`${selectedPilot.id}:${milestoneId}:${selectedMilestone.activeSubmission?.submittedAt || selectedMilestone.submission?.submittedAt || ''}`],
        [item]: value,
      },
    }));
  }

  async function runAction(action) {
    setBusy(true);
    setFeedback('');
    try {
      await action();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyEvidence(evidence) {
    const key = `${activeReviewKey}:${evidence.id}`;
    setHashChecks((current) => ({ ...current, [key]: null }));
    const result = await apiRequest(`/api/evidence/${evidence.id}/verify`, { method: 'POST' });
    setHashChecks((current) => ({ ...current, [key]: result }));
  }

  async function openEvidence(evidence) {
    const requestId = ++previewRequest.current;
    const submissionKey = activeReviewKey;
    setPreview(null);
    const blob = await apiFileRequest(`/api/evidence/${evidence.id}/file`);
    if (requestId !== previewRequest.current || submissionKey !== activeReviewKeyRef.current) return;
    const url = URL.createObjectURL(blob);
    if (/^(application\/pdf|image\/|text\/|application\/csv)/.test(evidence.mime)) {
      setPreview({ url, mime: evidence.mime, name: evidence.originalName, submissionKey });
    } else {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = evidence.originalName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    }
  }

  function readingForm(reading) {
    return reviewForms[reading.id] || {};
  }

  async function saveReviews() {
    const reviews = (selectedMilestone.kpiReadings || []).map((reading) => {
      const form = readingForm(reading);
      const outcome = form.outcome || reading.review?.outcome;
      const note = (form.note ?? reading.review?.note ?? '').trim();
      if (!outcome || !note) throw new Error('Choose an outcome and add a note for every KPI reading.');
      return { readingId: reading.id, outcome, note };
    });
    if (!reviews.length) throw new Error('This milestone has no KPI readings to review.');
    await apiRequest(`/api/pilots/${selectedPilot.id}/milestones/${selectedMilestone.id}/kpi-reviews`, {
      method: 'POST',
      body: { reviews },
    });
    await refetch();
    setFeedback('KPI reviews saved.');
  }

  async function recordOutcome(outcome) {
    const checklist = checklistFor(selectedMilestone);
    const key = reviewKeyFor(selectedMilestone, selectedPilot.id);
    const reasonLines = (reasons[key] || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    await apiRequest(`/api/pilots/${selectedPilot.id}/milestones/${selectedMilestone.id}/validation`, {
      method: 'POST',
      body: { outcome, reasons: reasonLines, checklist, submissionRevision: selectedMilestone.activeSubmission?.submittedAt || selectedMilestone.submission?.submittedAt },
    });
    setFeedback(`Milestone ${outcome.toLowerCase()} recorded.`);
    await refetch();
    setSelectedMilestoneId('');
  }

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading assigned milestones...</div>;
  if (error) return <EmptyState title="Assigned pilots could not be loaded" description={error.message} />;
  if (pilots.length === 0 || submittedMilestones.length === 0) {
    return <EmptyState title="No milestones awaiting review" description="Submitted pilot milestones will appear here for evidence and KPI review." />;
  }

  const milestoneEvidence = selectedMilestone?.evidence || [];
  const evidenceAllMatch = milestoneEvidence.length > 0
    && milestoneEvidence.every((item) => hashChecks[`${activeReviewKey}:${item.id}`]?.matches === true);

  return (
    <div className="space-y-5" data-testid="validator-assigned-pilots">
      <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
        File hashes confirm that stored bytes match the recorded upload. They do not prove the evidence describes physical events truthfully.
      </p>
      {feedback ? <p role="status" className="text-sm text-slate-700">{feedback}</p> : null}
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-5">
        <aside className="space-y-3">
          {pilots.map((pilot) => {
            const milestones = (pilot.milestones || []).filter((milestone) => milestone.status === 'Submitted');
            if (!milestones.length) return null;
            return (
              <section key={pilot.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                <h2 className="px-2 text-sm font-semibold text-slate-900">{pilot.title}</h2>
                {milestones.map((milestone) => (
                  <button
                    type="button"
                    key={milestone.id}
                    onClick={() => { setSelectedPilotId(pilot.id); setSelectedMilestoneId(milestone.id); setFeedback(''); }}
                    data-testid={`review-milestone-${milestone.id}`}
                    aria-current={selectedMilestone?.id === milestone.id ? 'true' : undefined}
                    className={`w-full text-left rounded-lg border p-3 ${selectedMilestone?.id === milestone.id ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 hover:bg-slate-50'}`}
                  >
                    <span className="block text-sm font-medium text-slate-900">{milestone.name}</span>
                    <span className="block text-xs text-slate-500 mt-1">{pilot.startup?.name || 'Startup'} · {milestone.evidence?.length || 0} evidence files</span>
                    <span className="block mt-2"><StatusBadge status={milestone.status} /></span>
                  </button>
                ))}
              </section>
            );
          })}
        </aside>

        {selectedPilot && selectedMilestone ? (
          <main className="space-y-5" data-testid="validator-milestone-review">
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedMilestone.name}</h2>
                  <p className="text-xs text-slate-500 mt-1">{selectedPilot.title} · {selectedPilot.startup?.name}</p>
                  <p className="text-xs text-slate-600 mt-3">{selectedMilestone.submission?.note || 'No submission note provided.'}</p>
                </div>
                <StatusBadge status={selectedMilestone.status} />
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div>
                <h3 className="font-bold text-slate-900">Evidence review</h3>
                <p className="text-xs text-slate-500 mt-1">Inspect file metadata and compare a fresh SHA-256 hash with the stored hash.</p>
              </div>
              {milestoneEvidence.length === 0 ? <p className="text-sm text-red-700">No evidence is attached to this milestone.</p> : milestoneEvidence.map((evidence) => {
                const check = hashChecks[`${activeReviewKey}:${evidence.id}`];
                const badge = check?.matches === true ? 'bg-emerald-50 text-emerald-800' : check?.matches === false ? 'bg-red-50 text-red-800' : 'bg-slate-100 text-slate-700';
                return (
                  <div key={evidence.id} className="border border-slate-200 rounded-lg p-4 space-y-2" data-testid={`evidence-review-${evidence.id}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{evidence.originalName}</p>
                        <p className="text-xs text-slate-500 mt-1">{evidence.mime} · {(evidence.size / 1024).toFixed(1)} KB · Uploaded {new Date(evidence.uploadedAt).toLocaleString()}</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badge}`} data-testid={`hash-badge-${evidence.id}`}>{hashState(check)}</span>
                    </div>
                    <div className="break-all font-mono text-[11px] text-slate-500">Stored SHA-256: {evidence.sha256}</div>
                    {check ? <div className="break-all font-mono text-[11px] text-slate-500">Computed SHA-256: {check.computedHash || 'File unavailable'}</div> : null}
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={() => runAction(() => verifyEvidence(evidence))} data-testid={`verify-evidence-${evidence.id}`} className="px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold disabled:opacity-50">Verify hash</button>
                      <button type="button" disabled={busy} onClick={() => runAction(() => openEvidence(evidence))} className="px-3 py-1.5 rounded-md text-indigo-700 text-xs font-semibold hover:bg-indigo-50 disabled:opacity-50">{/^(application\/pdf|image\/|text\/|application\/csv)/.test(evidence.mime) ? 'Preview / download' : 'Download'}</button>
                    </div>
                  </div>
                );
              })}
              {evidenceAllMatch ? <p className="text-xs text-emerald-700">All attached files match their stored hashes.</p> : null}
            </section>

            {preview?.submissionKey === activeReviewKey ? (
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2" data-testid="evidence-preview">
                <div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900">Preview: {preview.name}</h3><button type="button" onClick={() => setPreview(null)} className="text-xs text-indigo-700">Close preview</button></div>
                {preview.mime.startsWith('image/') ? <img src={preview.url} alt={`Evidence preview: ${preview.name}`} className="max-h-[32rem] max-w-full rounded border" /> : <iframe title={`Evidence preview: ${preview.name}`} src={preview.url} className="w-full h-[32rem] border rounded" />}
              </section>
            ) : null}

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">KPI reading review</h3>
                <p className="text-xs text-slate-500 mt-1">Compare each reported value to its linked evidence, if provided, then record a finding and note.</p>
              </div>
              {(selectedMilestone.kpiReadings || []).length === 0 ? <p className="text-sm text-slate-500">No KPI readings were submitted.</p> : selectedMilestone.kpiReadings.map((reading) => {
                const kpi = selectedPilot.challenge?.kpis?.find((item) => item.id === reading.kpiId);
                const linkedEvidence = milestoneEvidence.find((item) => item.id === reading.evidenceId);
                const form = readingForm(reading);
                return (
                  <div key={reading.id} className="border border-slate-200 rounded-lg p-4 space-y-3" data-testid={`kpi-review-${reading.id}`}>
                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      <div><p className="font-semibold text-slate-900">{kpi?.name || reading.kpiId}</p><p className="text-xs text-slate-500 mt-1">Reported: {reading.value} {kpi?.unit || ''} · {formatMeasurement(reading.measuredAt || reading.recordedAt)}</p></div>
                      <div className="text-xs text-slate-600">Baseline {kpi?.baseline ?? '—'} · Target {kpi?.target ?? '—'} {kpi?.unit || ''} ({kpi?.direction || 'direction not set'})</div>
                    </div>
                    {linkedEvidence ? <p className="text-xs text-indigo-700">Linked evidence: {linkedEvidence.originalName}</p> : <p className="text-xs text-slate-500">No evidence file linked to this reading.</p>}
                    <div className="grid sm:grid-cols-[220px_minmax(0,1fr)] gap-2">
                      <label className="text-xs text-slate-600">Review finding
                        <select value={form.outcome || reading.review?.outcome || ''} onChange={(event) => setReviewForms((current) => ({ ...current, [reading.id]: { ...current[reading.id], outcome: event.target.value } }))} className="block w-full mt-1 rounded-md border border-slate-300 px-2 py-2 text-sm">
                          <option value="">Select finding</option><option>Supported</option><option>Not supported</option><option>Cannot verify</option>
                        </select>
                      </label>
                      <label className="text-xs text-slate-600">Review note
                        <input type="text" value={form.note ?? reading.review?.note ?? ''} onChange={(event) => setReviewForms((current) => ({ ...current, [reading.id]: { ...current[reading.id], note: event.target.value } }))} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
                      </label>
                    </div>
                  </div>
                );
              })}
              <button type="button" disabled={busy || !(selectedMilestone.kpiReadings || []).length} onClick={() => runAction(saveReviews)} data-testid="save-kpi-reviews" className="px-3 py-2 rounded-md bg-slate-100 text-slate-700 text-sm font-semibold disabled:opacity-50">Save KPI reviews</button>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div><h3 className="font-bold text-slate-900">Validation checklist</h3><p className="text-xs text-slate-500 mt-1">Confirm each item from the evidence and reported readings.</p></div>
              <div className="space-y-2">{CHECKLIST.map(([key, label]) => (
                <label key={key} className="flex items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={Boolean(checklistFor(selectedMilestone)[key])} disabled={key === 'noIntegrityMismatch' && !evidenceAllMatch} onChange={(event) => setChecklistItem(selectedMilestone.id, key, event.target.checked)} data-testid={`check-${key}`} className="mt-0.5" />
                  <span>{label}{key === 'noIntegrityMismatch' && !evidenceAllMatch ? ' (verify every file and resolve any mismatch first)' : ''}</span>
                </label>
              ))}</div>
              <label className="block text-xs text-slate-600">Reasons for requesting changes or rejecting <span className="text-slate-400">(required for those outcomes; one reason per line)</span>
                <textarea rows={3} value={reasons[activeReviewKey] || ''} onChange={(event) => setReasons((current) => ({ ...current, [activeReviewKey]: event.target.value }))} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => runAction(() => recordOutcome('Validate'))} data-testid="validate-milestone" className="px-4 py-2 rounded-md bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50">Validate</button>
                <button type="button" disabled={busy} onClick={() => runAction(() => recordOutcome('Request changes'))} data-testid="request-milestone-changes" className="px-4 py-2 rounded-md bg-amber-100 text-amber-900 text-sm font-semibold hover:bg-amber-200 disabled:opacity-50">Request changes</button>
                <button type="button" disabled={busy} onClick={() => runAction(() => recordOutcome('Reject'))} data-testid="reject-milestone" className="px-4 py-2 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50">Reject</button>
              </div>
            </section>
          </main>
        ) : <EmptyState title="Select a submitted milestone" description="Choose an item from the review queue." />}
      </div>
    </div>
  );
}
