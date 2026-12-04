import React from 'react';
import { ArrowLeftRight, Compass, ShieldCheck } from 'lucide-react';

export function Navbar({ actor, onSwitchRole, showDemoGuide, onToggleDemoGuide }) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <span className="font-bold text-slate-900 tracking-tight">StartupSetu</span>
          <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
            {actor?.role}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden sm:inline text-sm text-slate-600 font-medium" data-testid="active-persona-label">
          {actor?.label || actor?.personaId}
        </span>

        <button
          type="button"
          onClick={onToggleDemoGuide}
          data-testid="toggle-guided-demo"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            showDemoGuide
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          Guided Demo
        </button>

        <button
          type="button"
          onClick={onSwitchRole}
          data-testid="switch-role-btn"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Switch role
        </button>
      </div>
    </header>
  );
}
