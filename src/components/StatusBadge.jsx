import React from 'react';

const STATUS_STYLES = {
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  PilotStage: 'bg-blue-50 text-blue-700 border-blue-200',
  Closed: 'bg-slate-200 text-slate-700 border-slate-300',
  Eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Ineligible: 'bg-red-50 text-red-700 border-red-200',
  UnderEvaluation: 'bg-amber-50 text-amber-700 border-amber-200',
  Evaluated: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Shortlisted: 'bg-purple-50 text-purple-700 border-purple-200',
  Selected: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  NotSelected: 'bg-slate-100 text-slate-600 border-slate-200',
  Active: 'bg-blue-50 text-blue-700 border-blue-200',
  Submitted: 'bg-amber-50 text-amber-700 border-amber-200',
  ChangesRequested: 'bg-orange-50 text-orange-700 border-orange-200',
  Validated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PaymentReleased: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Terminated: 'bg-red-50 text-red-700 border-red-200',
  Decided: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Pending: 'bg-slate-100 text-slate-600 border-slate-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}
      data-testid={`status-badge-${status}`}
    >
      {status}
    </span>
  );
}
