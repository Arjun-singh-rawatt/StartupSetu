import React from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock3,
  Coins,
  FileText,
  Layers,
  Target,
  Users,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { NextActionCard } from '../components/NextActionCard.jsx';
import { getRoleTheme } from '../config/roleTheme.js';

const ROLE_COPY = {
  officer: {
    title: 'Government workspace',
    description: 'Manage department challenges, review proposals, and track pilot delivery.',
  },
  startup: {
    title: 'Startup workspace',
    description: 'Discover opportunities, manage applications, and move pilot milestones forward.',
  },
  evaluator: {
    title: 'Evaluation workspace',
    description: 'Review eligible proposals and keep your rubric evaluations on track.',
  },
  validator: {
    title: 'Validation workspace',
    description: 'Review submitted evidence, KPI findings, and milestone decisions.',
  },
};

function MetricIcon({ label }) {
  if (/application/i.test(label)) return <FileText aria-hidden="true" className="h-5 w-5" />;
  if (/pilot/i.test(label)) return <Layers aria-hidden="true" className="h-5 w-5" />;
  if (/milestone|validation/i.test(label)) return <CheckCircle2 aria-hidden="true" className="h-5 w-5" />;
  if (/payment/i.test(label)) return <Coins aria-hidden="true" className="h-5 w-5" />;
  if (/applicant|user/i.test(label)) return <Users aria-hidden="true" className="h-5 w-5" />;
  if (/challenge/i.test(label)) return <Target aria-hidden="true" className="h-5 w-5" />;
  if (/evaluation|proposal/i.test(label)) return <ClipboardCheck aria-hidden="true" className="h-5 w-5" />;
  return <BarChart3 aria-hidden="true" className="h-5 w-5" />;
}

function formatActivityDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

const STATUS_STYLES = {
  Submitted: 'bg-blue-50 text-blue-700',
  Pending: 'bg-slate-100 text-slate-600',
  ChangesRequested: 'bg-amber-50 text-amber-800',
  Validated: 'bg-emerald-50 text-emerald-700',
  PaymentReleased: 'bg-emerald-100 text-emerald-800',
  Eligible: 'bg-emerald-50 text-emerald-700',
  UnderEvaluation: 'bg-blue-50 text-blue-700',
  Evaluated: 'bg-violet-50 text-violet-700',
  Shortlisted: 'bg-amber-50 text-amber-800',
};

function StatusPill({ status }) {
  if (!status) return null;
  const label = status === 'PaymentReleased' ? 'Paid' : status.replace(/([a-z])([A-Z])/g, '$1 $2');
  return <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${STATUS_STYLES[status] || 'bg-slate-100 text-slate-600'}`}>{label}</span>;
}

function RecentActivity({ items, onNavigate }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,.035)] sm:p-5" aria-labelledby="recent-activity-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-500">Your workspace</p>
          <h2 id="recent-activity-title" className="mt-0.5 text-base font-bold text-slate-950">Recent activity</h2>
        </div>
        <Activity aria-hidden="true" className="h-5 w-5 text-slate-400" />
      </div>
      {items.length ? (
        <ol className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => item.targetTab && onNavigate(item.targetTab)}
                disabled={!item.targetTab}
                className="flex w-full items-start gap-3 py-3 text-left outline-none first:pt-1 last:pb-1 focus-visible:rounded-lg focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-default"
              >
                <span aria-hidden="true" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600">
                  <Clock3 className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                    <span className="text-[13px] font-semibold text-slate-800">{item.title}</span>
                    <time className="text-[10px] font-medium text-slate-400" dateTime={item.at}>{formatActivityDate(item.at)}</time>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">{item.detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title="No recent activity" description="New work in your role will appear here." />
      )}
    </section>
  );
}

function WorkflowOverview({ workflow, onNavigate, theme }) {
  const isProgress = workflow.title === 'Pilot progress';
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,.035)] sm:p-5" aria-labelledby="workflow-overview-title">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-500">Workflow overview</p>
          <h2 id="workflow-overview-title" className="mt-0.5 text-base font-bold text-slate-950">{workflow.title}</h2>
          <p className="mt-1 truncate text-xs text-slate-500">{workflow.subtitle}</p>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${theme.surface} ${theme.icon}`}>
          {isProgress ? <Layers aria-hidden="true" className="h-[18px] w-[18px]" /> : <ClipboardCheck aria-hidden="true" className="h-[18px] w-[18px]" />}
        </span>
      </div>

      {isProgress && workflow.total > 0 ? (
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
            <span>{workflow.completed} of {workflow.total} milestones complete</span>
            <span>{workflow.percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Pilot milestone progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={workflow.percent}>
            <div className={`h-full rounded-full transition-[width] ${theme.progress}`} style={{ width: `${workflow.percent}%` }} />
          </div>
        </div>
      ) : null}

      {workflow.items?.length ? (
        <ol className="space-y-2.5">
          {workflow.items.slice(0, 4).map((item) => {
            const complete = ['Validated', 'PaymentReleased'].includes(item.status);
            return (
              <li key={item.id} className="flex min-w-0 items-start gap-2.5">
                <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${complete ? 'bg-emerald-600 text-white' : `border-2 border-slate-300 ${theme.icon}`}`}>
                  {complete ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold text-slate-800">{item.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-2">
                    {item.detail ? <span className="truncate text-[11px] text-slate-500">{item.detail}</span> : null}
                    <StatusPill status={item.status} />
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title={isProgress ? 'No active pilot' : 'Nothing waiting in the queue'} description={isProgress ? 'Pilot milestones will appear here when a pilot is active.' : 'New items will appear here when they are ready for your review.'} />
      )}

      <button
        type="button"
        onClick={() => onNavigate(workflow.targetTab)}
        className={`mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold outline-none transition focus-visible:ring-4 ${theme.action}`}
      >
        View details <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}

export function RoleDashboardView({ meData, activeTab, nextAction, onNavigate = () => {} }) {
  const { actor, summary } = meData || {};
  const role = actor?.role || 'startup';
  const theme = getRoleTheme(role);
  const copy = ROLE_COPY[role] || ROLE_COPY.startup;
  const cards = summary?.cards || [];
  const greetingName = actor?.label || theme.label;
  const workflow = summary?.workflow || { title: 'Workflow overview', subtitle: '', items: [], targetTab: activeTab };
  const recentActivity = summary?.recentActivity || [];

  return (
    <div className="space-y-4 sm:space-y-5" data-testid={`view-${activeTab}`}>
      <header className="pb-0.5">
        <p className={`text-[10px] font-bold uppercase tracking-[0.14em] ${theme.icon}`}>{theme.label}</p>
        <h1 className="mt-1 text-[23px] font-extrabold leading-tight tracking-[-0.035em] text-slate-950 sm:text-[27px]">Welcome back, {greetingName}</h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">{copy.description}</p>
      </header>

      {activeTab === 'dashboard' && nextAction ? <NextActionCard nextAction={nextAction} onNavigate={onNavigate} role={role} /> : null}

      {cards.length ? (
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Workspace summary">
          {cards.map((card) => (
            <article key={card.label} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_3px_14px_rgba(15,23,42,.03)] sm:p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold leading-snug text-slate-600">{card.label}</div>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${theme.surface} ${theme.icon}`}>
                  <MetricIcon label={card.label} />
                </span>
              </div>
              <div className="mt-1 text-[26px] font-bold leading-none tracking-tight text-slate-950">{card.value}</div>
            </article>
          ))}
        </section>
      ) : null}

      <div className="grid gap-3.5 xl:grid-cols-2">
        <RecentActivity items={recentActivity} onNavigate={onNavigate} />
        <WorkflowOverview workflow={workflow} onNavigate={onNavigate} theme={theme} />
      </div>
    </div>
  );
}
