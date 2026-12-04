import React from 'react';
import { X, CheckCircle2, Circle } from 'lucide-react';

const GOLDEN_PATH_STEPS = [
  { id: 1, role: 'officer', label: 'Officer publishes GovTech Challenge (MoHUA)' },
  { id: 2, role: 'startup', label: 'Startups A, B (DPIIT exempt), C (ineligible) apply' },
  { id: 3, role: 'evaluator', label: 'Evaluator scores eligible proposals with COI check' },
  { id: 4, role: 'officer', label: 'Officer shortlists & selects Startup → Pilot auto-created' },
  { id: 5, role: 'startup', label: 'Startup uploads evidence (SHA-256) & KPI readings' },
  { id: 6, role: 'validator', label: 'Validator verifies hashes & KPIs → Validates milestone' },
  { id: 7, role: 'officer', label: 'Officer releases payment & records Scale decision' },
  { id: 8, role: 'officer', label: 'Second department (Jal Shakti) requests adoption' },
];

export function GuidedDemoPanel({ open, onClose, currentRole }) {
  if (!open) return null;
  return (
    <aside
      className="bg-slate-900 text-slate-100 border-b border-slate-800 px-6 py-4"
      data-testid="guided-demo-panel"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-white">Guided Demo — 8-Step Golden Path</h3>
            <p className="text-xs text-slate-400">
              Switch roles anytime from the top bar. Highlighted steps match your active role ({currentRole}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1"
            aria-label="Close guided demo panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {GOLDEN_PATH_STEPS.map((step) => {
            const isCurrentRole = step.role === currentRole;
            return (
              <div
                key={step.id}
                className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs border ${
                  isCurrentRole
                    ? 'bg-indigo-950/80 border-indigo-500 text-indigo-100'
                    : 'bg-slate-800/60 border-slate-700 text-slate-300'
                }`}
              >
                {isCurrentRole ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 mt-0.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                )}
                <span>
                  <strong className="text-white">{step.id}.</strong> {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
