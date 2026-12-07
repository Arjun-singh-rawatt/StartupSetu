import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { getRoleTheme } from '../config/roleTheme.js';

export function NextActionCard({ nextAction, onNavigate, role }) {
  if (!nextAction) return null;
  const theme = getRoleTheme(role);
  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 shadow-[0_5px_20px_rgba(15,23,42,.045)] sm:flex-row sm:items-center sm:p-5 ${theme.surface}`}
      data-testid="next-action-card"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ${theme.icon}`}>
          <Sparkles aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className={`mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] ${theme.icon}`}>
            Next action for you
          </div>
          <h2 className="text-[17px] font-bold leading-tight text-slate-950 sm:text-lg">{nextAction.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{nextAction.detail}</p>
        </div>
      </div>
      {nextAction.targetTab && onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate(nextAction.targetTab)}
          data-testid="next-action-btn"
          className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold outline-none transition focus-visible:ring-4 ${theme.action}`}
        >
          Go now
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
