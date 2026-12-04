import React, { useState, useEffect } from 'react';
import { Building2, Rocket, ClipboardCheck, ShieldCheck, RotateCcw, ArrowRight } from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

const FLOW_STEPS = [
  '1. Challenge',
  '2. Apply',
  '3. Eligibility',
  '4. AI + Rubric',
  '5. Select',
  '6. Evidence',
  '7. Validate & Pay',
  '8. Scale',
];

export function WelcomePage({ onSessionCreated }) {
  const { data: personas, loading, refetch } = useApi('/api/demo/personas');
  const { addToast } = useToast();

  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStartup, setSelectedStartup] = useState('');
  const [registerMode, setRegisterMode] = useState(false);
  const [newStartupName, setNewStartupName] = useState('');
  const [newStartupDpiit, setNewStartupDpiit] = useState(true);
  const [newStartupYear, setNewStartupYear] = useState(2024);
  const [newStartupTurnover, setNewStartupTurnover] = useState(25);
  const [submittingRole, setSubmittingRole] = useState(null);

  useEffect(() => {
    if (personas?.departments?.length && !selectedDept) {
      setSelectedDept(personas.departments[0].id);
    }
    if (personas?.startups?.length && !selectedStartup) {
      setSelectedStartup(personas.startups[0].id);
    }
  }, [personas, selectedDept, selectedStartup]);

  async function enterAs(role, personaId, newStartup = null) {
    setSubmittingRole(role);
    try {
      const res = await apiRequest('/api/demo/session', {
        method: 'POST',
        body: { role, personaId, newStartup },
      });
      onSessionCreated(res);
    } catch {
      // toast emitted by apiRequest
    } finally {
      setSubmittingRole(null);
    }
  }

  async function handleResetDemo() {
    try {
      await apiRequest('/api/demo/reset', { method: 'POST' });
      addToast('success', 'Demo data reset to initial seed.');
      setSelectedDept('');
      setSelectedStartup('');
      setRegisterMode(false);
      await refetch();
    } catch {
      // toast emitted by apiRequest
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="bg-slate-900 text-white py-10 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 mb-3">
                SIH 2026 · PS SIH26136
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight">StartupSetu</h1>
              <p className="text-slate-300 mt-1 text-base">
                End-to-end GovTech challenge, DPIIT-aware eligibility, evidence-verified pilot, and cross-department scale platform.
              </p>
            </div>
            {personas?.demoMode && (
              <button
                type="button"
                onClick={handleResetDemo}
                data-testid="reset-demo-btn"
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset demo data
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2" aria-label="8-step procurement flow">
            {FLOW_STEPS.map((step) => (
              <span
                key={step}
                className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-800 text-slate-200 border border-slate-700"
              >
                {step}
              </span>
            ))}
          </div>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Select a Role to Enter Demo</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prototype demo access — production would use DigiLocker/GeM SSO.
            </p>
          </div>
        </div>

        {loading && !personas ? (
          <div className="text-sm text-slate-500 py-12 text-center">Loading demo personas...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Officer */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between" data-testid="role-card-officer">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">Government Officer</h3>
                    <p className="text-xs text-slate-500">Publish challenges, select startups, release payments, scale pilots</p>
                  </div>
                </div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="dept-select">
                  Department Persona
                </label>
                <select
                  id="dept-select"
                  data-testid="officer-persona-select"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {(personas?.departments || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.shortName} — {d.officerName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={!selectedDept || submittingRole === 'officer'}
                onClick={() => enterAs('officer', selectedDept)}
                data-testid="enter-officer-btn"
                className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg transition"
              >
                Enter as Officer <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Startup */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between" data-testid="role-card-startup">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Rocket className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Startup</h3>
                      <p className="text-xs text-slate-500">Apply to challenges, submit milestone evidence & KPIs</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRegisterMode((v) => !v)}
                    data-testid="toggle-register-startup"
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    {registerMode ? 'Pick seeded startup' : '+ Register new startup'}
                  </button>
                </div>

                {!registerMode ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="startup-select">
                      Startup Persona
                    </label>
                    <select
                      id="startup-select"
                      data-testid="startup-persona-select"
                      value={selectedStartup}
                      onChange={(e) => setSelectedStartup(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {(personas?.startups || []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.dpiitRecognised ? 'DPIIT' : 'Non-DPIIT'}, {s.certifications.join(', ') || 'No certs'})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <input
                      type="text"
                      placeholder="Startup name"
                      value={newStartupName}
                      onChange={(e) => setNewStartupName(e.target.value)}
                      data-testid="new-startup-name"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Incorp. year"
                        value={newStartupYear}
                        onChange={(e) => setNewStartupYear(e.target.value)}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
                      />
                      <input
                        type="number"
                        placeholder="Turnover (Lakhs)"
                        value={newStartupTurnover}
                        onChange={(e) => setNewStartupTurnover(e.target.value)}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm bg-white"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={newStartupDpiit}
                        onChange={(e) => setNewStartupDpiit(e.target.checked)}
                      />
                      DPIIT Recognised Startup
                    </label>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={submittingRole === 'startup' || (!registerMode && !selectedStartup) || (registerMode && !newStartupName.trim())}
                onClick={() =>
                  registerMode
                    ? enterAs('startup', null, {
                        name: newStartupName,
                        dpiitRecognised: newStartupDpiit,
                        incorporationYear: newStartupYear,
                        annualTurnover: newStartupTurnover,
                      })
                    : enterAs('startup', selectedStartup)
                }
                data-testid="enter-startup-btn"
                className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg transition"
              >
                {registerMode ? 'Register & Enter as Startup' : 'Enter as Startup'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Evaluator */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between" data-testid="role-card-evaluator">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">Technical Evaluator</h3>
                    <p className="text-xs text-slate-500">Score eligible proposals using structured rubric & COI declaration</p>
                  </div>
                </div>
                <p className="text-sm text-slate-600">
                  Persona: <strong>Dr. Vikram Menon (Technical Panel)</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={submittingRole === 'evaluator'}
                onClick={() => enterAs('evaluator', 'eval-1')}
                data-testid="enter-evaluator-btn"
                className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg transition"
              >
                Enter as Evaluator <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Validator */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between" data-testid="role-card-validator">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">Independent Validator</h3>
                    <p className="text-xs text-slate-500">Verify SHA-256 evidence integrity, review KPIs, sign off milestones</p>
                  </div>
                </div>
                <p className="text-sm text-slate-600">
                  Persona: <strong>Meera Iyer (Independent IV&V Auditor)</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={submittingRole === 'validator'}
                onClick={() => enterAs('validator', 'val-1')}
                data-testid="enter-validator-btn"
                className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-lg transition"
              >
                Enter as Validator <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
