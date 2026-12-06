import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { apiFileRequest, apiRequest, emitToast } from '../api/client.js';

function formatMeasurementDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return new Date(`${value}T00:00:00.000Z`).toLocaleDateString(undefined, { timeZone: 'UTC' });
  }
  return new Date(value).toLocaleDateString();
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function PilotDetail({ pilot, showStartup, canEdit = false, canManage = false, onChanged }) {
  const [forms, setForms] = useState({});
  const [csvErrors, setCsvErrors] = useState({});
  const [terminationReason, setTerminationReason] = useState('');
  const [pendingKpi, setPendingKpi] = useState({});
  const [decisionOutcome, setDecisionOutcome] = useState('');
  const [decisionJustification, setDecisionJustification] = useState('');
  const [extensionMilestone, setExtensionMilestone] = useState({ name: '', amount: '', dueWeek: '' });
  const milestones = pilot.milestones || [];
  const chartData = (pilot.kpiSummary || []).map((kpi) => ({
    name: kpi.name,
    Target: 100,
    Current: kpi.achievementPct,
    unit: kpi.unit,
  }));
  const payments = milestones.map((milestone) => ({ milestone, payment: milestone.payment })).filter((entry) => entry.payment);
  const recommendedOutcome = pilot.decisionPack?.recommendation?.outcome;
  const effectiveDecisionOutcome = pilot.status === 'Terminated'
    ? 'DoNotScale'
    : decisionOutcome || (['Scale', 'Extend', 'DoNotScale'].includes(recommendedOutcome) ? recommendedOutcome : '');

  function formFor(milestone) {
    return forms[milestone.id] || {};
  }

  function updateForm(milestoneId, patch) {
    setForms((current) => ({ ...current, [milestoneId]: { ...current[milestoneId], ...patch } }));
  }

  async function runAction(action) {
    try {
      await action();
    } catch (err) {
      if (!err?.notified) emitToast('error', err?.message || 'The action could not be completed.');
    }
  }

  async function downloadEvidence(evidence) {
    const blob = await apiFileRequest(`/api/evidence/${evidence.id}/file`);
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = evidence.originalName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(href);
  }

  async function uploadEvidence(milestone) {
    const selected = formFor(milestone).files;
    if (!selected?.length) return;
    const body = new FormData();
    for (const file of selected) body.append('files', file);
    await apiRequest(`/api/pilots/${pilot.id}/milestones/${milestone.id}/evidence`, { method: 'POST', body });
    updateForm(milestone.id, { files: null });
    onChanged?.();
  }

  async function recordKpi(milestone) {
    const form = formFor(milestone);
    setPendingKpi((current) => ({ ...current, [milestone.id]: true }));
    try {
      await apiRequest(`/api/pilots/${pilot.id}/milestones/${milestone.id}/kpi-readings`, {
        method: 'POST',
        body: { kpiId: form.kpiId || pilot.challenge?.kpis?.[0]?.id, value: form.value, measuredAt: form.measuredAt || undefined, note: form.note || '', evidenceId: form.evidenceId || undefined },
      });
      updateForm(milestone.id, { value: '', note: '' });
      onChanged?.();
    } finally {
      setPendingKpi((current) => ({ ...current, [milestone.id]: false }));
    }
  }

  async function importCsv(milestone) {
    const form = formFor(milestone);
    const result = await apiRequest(`/api/pilots/${pilot.id}/milestones/${milestone.id}/kpi-readings/csv`, {
      method: 'POST',
      body: { csvText: form.csvText || '' },
    });
    setCsvErrors((current) => ({ ...current, [milestone.id]: result.errors || [] }));
    if (result.imported) onChanged?.();
  }

  async function submitMilestone(milestone) {
    const form = formFor(milestone);
    await apiRequest(`/api/pilots/${pilot.id}/milestones/${milestone.id}/submit`, {
      method: 'POST',
      body: { note: form.submissionNote || '' },
    });
    onChanged?.();
  }

  async function releasePayment(milestone) {
    await apiRequest(`/api/pilots/${pilot.id}/milestones/${milestone.id}/payment`, { method: 'POST', body: {} });
    onChanged?.();
  }

  async function terminatePilot() {
    await apiRequest(`/api/pilots/${pilot.id}/terminate`, { method: 'POST', body: { reason: terminationReason } });
    setTerminationReason('');
    onChanged?.();
  }

  async function completePilot() {
    await apiRequest(`/api/pilots/${pilot.id}/complete`, { method: 'POST', body: {} });
    onChanged?.();
  }

  async function recordDecision() {
    const outcome = effectiveDecisionOutcome || 'DoNotScale';
    const extensionMilestones = outcome === 'Extend'
      ? [{ ...extensionMilestone, amount: Number(extensionMilestone.amount), dueWeek: Number(extensionMilestone.dueWeek) }]
      : undefined;
    await apiRequest(`/api/pilots/${pilot.id}/decision`, {
      method: 'POST',
      body: { outcome, justification: decisionJustification, extensionMilestones },
    });
    setDecisionJustification('');
    onChanged?.();
  }

  return (
    <div className="space-y-6" data-testid="pilot-detail">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">Pilot · {pilot.id}</p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">{pilot.title}</h2>
            <p className="text-sm text-slate-600 mt-1">
              {pilot.challenge?.sector || 'Challenge'} · {pilot.challenge?.durationWeeks ?? '—'} weeks
              {showStartup && pilot.startup?.name ? ` · ${pilot.startup.name}` : ''}
            </p>
          </div>
          <StatusBadge status={pilot.status} />
        </div>
        {pilot.proposal ? (
          <div className="grid sm:grid-cols-2 gap-3 mt-5 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Selected solution</div>
              <div className="font-semibold text-slate-800 mt-1">{pilot.proposal.solutionTitle}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Approved budget</div>
              <div className="font-semibold text-slate-800 mt-1">{formatCurrency(pilot.proposal.budgetAsk)}</div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="font-bold text-slate-900">Milestone tracking</h3>
          <p className="text-xs text-slate-500 mt-1">Status and payment information recorded for this pilot.</p>
        </div>
        {milestones.length === 0 ? (
          <p className="text-sm text-slate-500">No milestones are recorded for this pilot.</p>
        ) : (
          <ol className="space-y-3" data-testid="pilot-milestones">
            {milestones.map((milestone, index) => (
              <li key={milestone.id} className="border border-slate-200 rounded-lg p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <span className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div>
                      <h4 className="font-semibold text-slate-900">{milestone.name}</h4>
                      <p className="text-xs text-slate-500 mt-1">Due by week {milestone.dueWeek} · {formatCurrency(milestone.amount)}</p>
                    </div>
                  </div>
                  <StatusBadge status={milestone.status} />
                </div>
                {milestone.submission?.submittedAt ? (
                  <p className="text-xs text-slate-600 mt-3">Submitted {new Date(milestone.submission.submittedAt).toLocaleDateString()}</p>
                ) : null}
                {milestone.validation ? (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3" data-testid={`validator-feedback-${milestone.id}`}>
                    <p className="text-xs font-semibold text-amber-900">Validator outcome: {milestone.validation.outcome}</p>
                    {(milestone.validation.reasons || []).length ? (
                      <ul className="mt-2 list-disc pl-5 text-xs text-amber-900 space-y-1">
                        {milestone.validation.reasons.map((reason, reasonIndex) => <li key={`${milestone.id}-reason-${reasonIndex}`}>{reason}</li>)}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
                {milestone.payment ? (
                  <p className="text-xs text-emerald-700 mt-2">Payment released · {formatCurrency(milestone.payment.amount)}</p>
                ) : null}
                {canManage && pilot.status === 'Active' && milestone.status === 'Validated' && !milestone.payment ? (
                  <button type="button" onClick={() => runAction(() => releasePayment(milestone))} data-testid={`release-payment-${milestone.id}`} className="mt-3 px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">Release milestone payment</button>
                ) : null}
                {milestone.evidence?.length ? (
                  <div className="mt-3 space-y-1" data-testid={`milestone-evidence-${milestone.id}`}>
                    {milestone.evidence.map((evidence) => (
                      <div key={evidence.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span>{evidence.originalName} · {(evidence.size / 1024).toFixed(1)} KB</span>
                        <button type="button" className="font-medium text-indigo-700 hover:underline" onClick={() => runAction(() => downloadEvidence(evidence))}>
                          Download evidence
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {milestone.kpiReadings?.length ? (
                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    {milestone.kpiReadings.map((reading) => {
                      const kpi = pilot.challenge?.kpis?.find((item) => item.id === reading.kpiId);
                      return <p key={reading.id}>{kpi?.name || reading.kpiId}: {reading.value} {kpi?.unit || ''} · {formatMeasurementDate(reading.measuredAt || reading.recordedAt)}</p>;
                    })}
                  </div>
                ) : null}
                {milestone.status === 'ChangesRequested' ? (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2" data-testid={`previous-submission-${milestone.id}`}>
                    <h5 className="text-xs font-semibold text-slate-700">Previous submission retained for comparison</h5>
                    {(milestone.previousEvidence || []).map((evidence) => (
                      <div key={evidence.id} className="flex items-center gap-2 text-xs text-slate-600">
                        <span>{evidence.originalName}</span>
                        <button type="button" className="font-medium text-indigo-700 hover:underline" onClick={() => runAction(() => downloadEvidence(evidence))}>Download</button>
                      </div>
                    ))}
                    {(milestone.previousKpiReadings || []).map((reading) => {
                      const kpi = pilot.challenge?.kpis?.find((item) => item.id === reading.kpiId);
                      return <p key={reading.id} className="text-xs text-slate-600">Previous reading: {kpi?.name || reading.kpiId} — {reading.value} {kpi?.unit || ''}</p>;
                    })}
                  </div>
                ) : null}
                {(milestone.history || []).length ? (
                  <details className="mt-3 rounded-lg border border-slate-200 p-3" data-testid={`milestone-history-${milestone.id}`}>
                    <summary className="cursor-pointer text-xs font-semibold text-slate-700">Milestone history ({milestone.history.length} events)</summary>
                    <ol className="mt-3 space-y-2">
                      {[...milestone.history].reverse().map((event, eventIndex) => {
                        const eventReasons = event.reasons || event.previousValidation?.reasons || [];
                        return (
                          <li key={`${event.status}-${event.at}-${eventIndex}`} className="border-l-2 border-slate-200 pl-3 text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">{event.status}</span> · {new Date(event.at).toLocaleString()}
                            {eventReasons.length ? <ul className="list-disc pl-4 mt-1">{eventReasons.map((reason, reasonIndex) => <li key={`${eventIndex}-${reasonIndex}`}>{reason}</li>)}</ul> : null}
                            {event.previousSubmission?.note ? <p className="mt-1">Prior submission note: {event.previousSubmission.note}</p> : null}
                            {event.previousEvidence?.length ? <p className="mt-1">Prior evidence: {event.previousEvidence.map((item) => item.originalName).join(', ')}</p> : null}
                            {event.previousKpiReadings?.length ? <p className="mt-1">Prior KPI readings: {event.previousKpiReadings.map((reading) => `${reading.kpiId} ${reading.value}`).join('; ')}</p> : null}
                          </li>
                        );
                      })}
                    </ol>
                  </details>
                ) : null}
                {canEdit && ['Pending', 'ChangesRequested'].includes(milestone.status) ? (
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-4" data-testid={`milestone-entry-${milestone.id}`}>
                    <div className="space-y-2">
                      <h5 className="text-xs font-semibold text-slate-700">Evidence files</h5>
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.txt" aria-label={`Evidence files for ${milestone.name}`} onChange={(event) => updateForm(milestone.id, { files: [...event.target.files] })} className="text-xs max-w-full" />
                        <button type="button" onClick={() => runAction(() => uploadEvidence(milestone))} className="px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">Upload</button>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 items-end">
                      <label className="text-xs text-slate-600">KPI
                        <select value={formFor(milestone).kpiId || pilot.challenge?.kpis?.[0]?.id || ''} onChange={(event) => updateForm(milestone.id, { kpiId: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-2 py-2 text-sm">
                          {(pilot.challenge?.kpis || []).map((kpi) => <option key={kpi.id} value={kpi.id}>{kpi.name}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-slate-600">Measured value
                        <input type="number" step="any" value={formFor(milestone).value || ''} onChange={(event) => updateForm(milestone.id, { value: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-2 py-2 text-sm" />
                      </label>
                      <label className="text-xs text-slate-600">Measured at
                        <input type="date" value={formFor(milestone).measuredAt || ''} onChange={(event) => updateForm(milestone.id, { measuredAt: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-2 py-2 text-sm" />
                      </label>
                      <label className="text-xs text-slate-600">Linked evidence
                        <select value={formFor(milestone).evidenceId || ''} onChange={(event) => updateForm(milestone.id, { evidenceId: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-2 py-2 text-sm">
                          <option value="">None</option>
                          {(milestone.evidence || []).map((evidence) => <option key={evidence.id} value={evidence.id}>{evidence.originalName}</option>)}
                        </select>
                      </label>
                      <button type="button" onClick={() => runAction(() => recordKpi(milestone))} disabled={!formFor(milestone).value || pendingKpi[milestone.id]} className="px-3 py-2 rounded-md bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50">Save KPI reading</button>
                    </div>
                    <label className="block text-xs text-slate-600">Reading note
                      <input type="text" value={formFor(milestone).note || ''} onChange={(event) => updateForm(milestone.id, { note: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
                    </label>
                    <div className="space-y-2">
                      <label className="block text-xs text-slate-600">Import KPI readings from CSV <span className="text-slate-400">(kpiId,value,measuredAt,note)</span>
                        <textarea rows={3} value={formFor(milestone).csvText || ''} onChange={(event) => updateForm(milestone.id, { csvText: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 font-mono text-xs" placeholder="kpiId,value,measuredAt,note" />
                      </label>
                      <button type="button" onClick={() => runAction(() => importCsv(milestone))} className="px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">Import CSV</button>
                      {(csvErrors[milestone.id] || []).map((item, index) => <p key={`${item.row}-${index}`} className="text-xs text-red-700">Row {item.row}: {item.error}</p>)}
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs text-slate-600">Submission note
                        <textarea rows={2} value={formFor(milestone).submissionNote || ''} onChange={(event) => updateForm(milestone.id, { submissionNote: event.target.value })} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
                      </label>
                      <button type="button" onClick={() => runAction(() => submitMilestone(milestone))} disabled={!milestone.evidence?.length || !milestone.kpiReadings?.length} data-testid={`submit-milestone-${milestone.id}`} className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">Submit milestone for review</button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" data-testid="payment-ledger">
        <div>
          <h3 className="font-bold text-slate-900">Payment ledger</h3>
          <p className="text-xs text-slate-500 mt-1">Recorded milestone releases for this pilot.</p>
        </div>
        {payments.length === 0 ? <p className="text-sm text-slate-500">No milestone payments have been released.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-2 pr-3">Milestone</th><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Released</th><th className="py-2 text-right">Amount</th></tr></thead>
              <tbody>{payments.map(({ milestone, payment }) => (
                <tr key={milestone.id} className="border-b border-slate-100" data-testid={`payment-row-${milestone.id}`}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{milestone.name}</td>
                  <td className="py-2 pr-3 font-mono text-xs text-slate-600">{payment.ref}</td>
                  <td className="py-2 pr-3 text-slate-600">{new Date(payment.at).toLocaleDateString()}</td>
                  <td className="py-2 text-right font-semibold text-slate-800">{formatCurrency(payment.amount)}</td>
                </tr>
              ))}</tbody>
              <tfoot><tr><th colSpan="3" className="pt-3 text-left text-xs text-slate-500">Total released</th><td className="pt-3 text-right font-bold text-slate-900">{formatCurrency(payments.reduce((sum, entry) => sum + (Number(entry.payment.amount) || 0), 0))}</td></tr></tfoot>
            </table>
          </div>
        )}
      </section>

      {pilot.termination ? (
        <section className="bg-red-50 border border-red-200 rounded-xl p-4" data-testid="pilot-termination">
          <h3 className="text-sm font-bold text-red-900">Pilot terminated</h3>
          <p className="text-sm text-red-800 mt-1">{pilot.termination.reason}</p>
          <p className="text-xs text-red-700 mt-1">Recorded {new Date(pilot.termination.at).toLocaleString()}</p>
        </section>
      ) : null}

      {canManage && pilot.decisionPack ? (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4" data-testid="pilot-decision-pack">
          <div>
            <h3 className="font-bold text-slate-900">Decision pack</h3>
            <p className="text-xs text-slate-500 mt-1">Computed from recorded pilot KPIs, milestone validations, evidence checks, and payments.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Recommendation</p><p className="font-bold mt-1" data-testid="decision-recommendation">{pilot.decisionPack.recommendation.outcome}</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Validated milestones</p><p className="font-bold mt-1">{pilot.decisionPack.milestones.validated} / {pilot.decisionPack.milestones.total}</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Evidence integrity</p><p className="font-bold mt-1">{pilot.decisionPack.evidenceIntegrity.status}</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Budget released / approved</p><p className="font-bold mt-1">{pilot.decisionPack.budget.approved === null ? 'Insufficient data' : `${formatCurrency(pilot.decisionPack.budget.released)} / ${formatCurrency(pilot.decisionPack.budget.approved)}`}</p></div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recommendation reasons</h4>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-sm text-slate-700">{pilot.decisionPack.recommendation.reasons.map((reason, index) => <li key={`${index}-${reason}`}>{reason}</li>)}</ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">KPI outcomes</h4>
              {pilot.decisionPack.kpis.length ? <ul className="mt-2 space-y-1 text-sm text-slate-700">{pilot.decisionPack.kpis.map((kpi) => <li key={kpi.id}>{kpi.name}: {kpi.achievementPct === null ? 'Insufficient data' : `${kpi.value} ${kpi.unit || ''} · ${kpi.achievementPct}% of target`}</li>)}</ul> : <p className="text-sm text-slate-500 mt-2">Insufficient data: no challenge KPIs are recorded.</p>}
            </div>
          </div>
          {pilot.decisionPack.risks.length ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-3"><h4 className="text-xs font-semibold text-amber-900">Risks and review notes</h4><ul className="list-disc pl-5 mt-1 space-y-1 text-sm text-amber-900">{pilot.decisionPack.risks.map((risk, index) => <li key={`${index}-${risk}`}>{risk}</li>)}</ul></div> : null}
          {pilot.decision ? <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900" data-testid="recorded-pilot-decision">Recorded outcome: <strong>{pilot.decision.outcome}</strong> · {pilot.decision.justification}</p> : null}
          {canManage && ['Completed', 'Terminated'].includes(pilot.status) && !['Decided'].includes(pilot.status) ? (
            <div className="border-t border-slate-100 pt-4 space-y-3" data-testid="pilot-decision-form">
              <h4 className="font-semibold text-slate-900">Officer decision</h4>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs text-slate-600">Outcome
                  <select value={effectiveDecisionOutcome} onChange={(event) => setDecisionOutcome(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" data-testid="decision-outcome">
                    {pilot.status !== 'Terminated' ? <option value="">Select final outcome</option> : null}
                    {pilot.status !== 'Terminated' ? <option value="Scale">Scale</option> : null}
                    {pilot.status !== 'Terminated' ? <option value="Extend">Extend</option> : null}
                    <option value="DoNotScale">Do not scale</option>
                  </select>
                </label>
              <label className="text-xs text-slate-600">Justification {effectiveDecisionOutcome && effectiveDecisionOutcome !== pilot.decisionPack.recommendation.outcome ? '(required to override recommendation)' : '(required)'}
                  <textarea rows={2} value={decisionJustification} onChange={(event) => setDecisionJustification(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" data-testid="decision-justification" />
                </label>
              </div>
              {effectiveDecisionOutcome === 'Extend' ? (
                <div className="grid sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3" data-testid="extension-milestone-form">
                  <label className="text-xs text-slate-600">New milestone name<input value={extensionMilestone.name} onChange={(event) => setExtensionMilestone((current) => ({ ...current, name: event.target.value }))} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
                  <label className="text-xs text-slate-600">Additional budget (INR)<input type="number" min="0" value={extensionMilestone.amount} onChange={(event) => setExtensionMilestone((current) => ({ ...current, amount: event.target.value }))} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
                  <label className="text-xs text-slate-600">Due week<input type="number" min="1" step="1" value={extensionMilestone.dueWeek} onChange={(event) => setExtensionMilestone((current) => ({ ...current, dueWeek: event.target.value }))} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
                </div>
              ) : null}
              <button type="button" disabled={!effectiveDecisionOutcome || !decisionJustification.trim()} onClick={() => runAction(recordDecision)} data-testid="record-pilot-decision" className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">Record officer decision</button>
            </div>
          ) : null}
        </section>
      ) : null}

      {canManage && pilot.status === 'Active' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4" data-testid="pilot-officer-actions">
          <div>
            <h3 className="font-bold text-slate-900">Officer pilot actions</h3>
            <p className="text-xs text-slate-500 mt-1">Complete the pilot after every milestone is validated, or terminate it with a reason.</p>
          </div>
          <button type="button" disabled={!milestones.length || milestones.some((milestone) => !['Validated', 'PaymentReleased'].includes(milestone.status))} onClick={() => runAction(completePilot)} data-testid="complete-pilot" className="px-4 py-2 rounded-md bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50">Complete pilot</button>
          <div className="border-t border-slate-100 pt-3 space-y-3" data-testid="terminate-pilot-form">
            <h4 className="font-semibold text-slate-900">Terminate pilot</h4>
            <p className="text-xs text-slate-500">Termination records a reason and blocks all further milestone payments.</p>
            <label className="block text-xs text-slate-600">Reason
              <textarea rows={2} value={terminationReason} onChange={(event) => setTerminationReason(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <button type="button" disabled={!terminationReason.trim()} onClick={() => runAction(terminatePilot)} data-testid="terminate-pilot" className="px-4 py-2 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50">Terminate pilot</button>
          </div>
        </section>
      ) : null}

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div>
          <h3 className="font-bold text-slate-900">KPI progress</h3>
          <p className="text-xs text-slate-500 mt-1">Latest readings as a percentage of progress from baseline to target.</p>
        </div>
        {chartData.length === 0 ? (
          <p className="text-sm text-slate-500">No KPIs are defined for this pilot’s challenge.</p>
        ) : (
          <div className="h-72 w-full" data-testid="pilot-kpi-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 28, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-12} textAnchor="end" interval={0} />
                <YAxis domain={[0, 150]} unit="%" tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value, name) => [`${value ?? 'No reading'}${value === null ? '' : '%'}`, name]} />
                <Bar dataKey="Target" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Current" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {(pilot.kpiSummary || []).map((kpi) => (
            <div key={kpi.id} className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="font-medium text-slate-800">{kpi.name}</div>
              <div className="text-xs text-slate-500 mt-1">
                {kpi.latestValue === null ? 'No readings yet' : `Latest: ${kpi.latestValue} ${kpi.unit}`}
                {kpi.achievementPct !== null ? ` · ${kpi.achievementPct}% to target` : ''}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
