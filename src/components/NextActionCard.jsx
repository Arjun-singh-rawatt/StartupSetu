import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

export function NextActionCard({ nextAction, onNavigate }) {
  if (!nextAction) return null;
  return (
    <div
      className="bg-gradient-to-r from-indigo-600 to-blue-700 text-white rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      data-testid="next-action-card"
    >
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-100 mb-1">
          <Sparkles className="w-3.5 h-3.5" />
          Next action for you
        </div>
        <h2 className="text-lg font-bold">{nextAction.title}</h2>
        <p className="text-sm text-indigo-100 mt-0.5">{nextAction.detail}</p>
      </div>
      {nextAction.targetTab && onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate(nextAction.targetTab)}
          data-testid="next-action-btn"
          className="inline-flex items-center gap-2 bg-white text-indigo-700 hover:bg-indigo-50 font-semibold text-sm px-4 py-2.5 rounded-lg shrink-0 transition"
        >
          Go now
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
