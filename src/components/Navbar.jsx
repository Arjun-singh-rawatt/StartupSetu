import React from 'react';
import { ArrowLeftRight, Layers } from 'lucide-react';
import { getRoleTheme } from '../config/roleTheme.js';

export function Navbar({ actor, onSwitchRole }) {
  const theme = getRoleTheme(actor?.role);
  const identity = actor?.label || actor?.personaId || 'Demo workspace';
  const initials = identity.trim().charAt(0).toUpperCase() || 'D';
  return (
    <header className="z-10 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 shadow-[0_1px_3px_rgba(15,23,42,.035)] sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0b2545] text-white">
          <Layers aria-hidden="true" className="h-[18px] w-[18px]" />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-bold tracking-tight text-slate-950">StartupSetu</span>
          <span className={`rounded-md px-2 py-1 text-[10px] font-bold tracking-[0.08em] ring-1 ring-inset ${theme.badge}`}>
            {theme.shortLabel}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
        <div className="hidden min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-3 sm:flex" data-testid="active-persona-label">
          <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${theme.surface} ${theme.icon}`}>
            <span className="text-xs font-bold">{initials}</span>
          </span>
          <span className="max-w-[min(32vw,320px)] truncate text-sm font-semibold text-slate-700">{identity}</span>
        </div>

        <button
          type="button"
          onClick={onSwitchRole}
          data-testid="switch-role-btn"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 outline-none transition hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-blue-100 sm:px-3.5"
        >
          <ArrowLeftRight aria-hidden="true" className={`h-4 w-4 ${theme.icon}`} />
          Switch role
        </button>
      </div>
    </header>
  );
}
