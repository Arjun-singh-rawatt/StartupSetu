import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Settings2,
  FileText,
  Folder,
  Home,
  Landmark,
  Layers,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

const FLOW_STEPS = [
  { label: 'Challenge', Icon: Home },
  { label: 'Apply', Icon: FileText },
  { label: 'Eligibility', Icon: ShieldCheck },
  { label: 'AI + Rubric', Icon: Sparkles },
  { label: 'Select', Icon: CheckCircle2 },
  { label: 'Evidence', Icon: Folder },
  { label: 'Validate & Pay', Icon: CreditCard },
  { label: 'Scale', Icon: Layers },
];

const ROLE_STYLES = {
  officer: {
    rail: 'before:bg-blue-600',
    iconBox: 'bg-blue-100 text-blue-700',
    watermark: 'text-blue-700',
    button: 'bg-blue-700 hover:bg-blue-800 focus-visible:ring-blue-500',
    border: 'border-blue-200/90 hover:border-blue-300',
    tint: 'from-blue-50/85 via-white to-white',
  },
  startup: {
    rail: 'before:bg-emerald-500',
    iconBox: 'bg-emerald-100 text-emerald-700',
    watermark: 'text-emerald-700',
    button: 'bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-500',
    border: 'border-emerald-200/90 hover:border-emerald-300',
    tint: 'from-emerald-50/90 via-white to-white',
  },
  evaluator: {
    rail: 'before:bg-orange-500',
    iconBox: 'bg-orange-100 text-orange-700',
    watermark: 'text-orange-700',
    button: 'bg-orange-700 hover:bg-orange-800 focus-visible:ring-orange-500',
    border: 'border-orange-200/90 hover:border-orange-300',
    tint: 'from-orange-50/80 via-white to-white',
  },
  validator: {
    rail: 'before:bg-violet-500',
    iconBox: 'bg-violet-100 text-violet-700',
    watermark: 'text-violet-700',
    button: 'bg-violet-700 hover:bg-violet-800 focus-visible:ring-violet-500',
    border: 'border-violet-200/90 hover:border-violet-300',
    tint: 'from-violet-50/85 via-white to-white',
  },
};

function StartupSetuMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 52 52" className="h-10 w-10 shrink-0 drop-shadow-[0_4px_12px_rgba(59,130,246,0.3)]">
      <path d="M4 43 20 8l7 15 7-11 14 31H4Z" fill="url(#startupsetu-mark-fill)" />
      <path d="m14 43 13-20 7 10 5-7 9 17H14Z" fill="#08172f" opacity=".86" />
      <path d="m7 43 13-29 5 11-10 18H7Z" fill="#8fc4ff" />
      <path d="m25 43 9-29 14 29H25Z" fill="#4d92eb" />
      <defs>
        <linearGradient id="startupsetu-mark-fill" x1="7" y1="8" x2="44" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d9edff" />
          <stop offset="1" stopColor="#4b8de3" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function ParliamentIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 220"
      fill="none"
      className="pointer-events-none absolute -right-5 -top-7 hidden h-[157px] w-[300px] opacity-60 xl:block"
    >
      <defs>
        <linearGradient id="parliament-line" x1="54" y1="28" x2="370" y2="190" gradientUnits="userSpaceOnUse">
          <stop stopColor="#94c5ff" />
          <stop offset="1" stopColor="#3974c6" />
        </linearGradient>
        <radialGradient id="parliament-glow" cx="0" cy="0" r="1" gradientTransform="matrix(0 120 -188 0 252 110)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3272ce" stopOpacity=".24" />
          <stop offset="1" stopColor="#3272ce" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="250" cy="134" rx="188" ry="112" fill="url(#parliament-glow)" />
      <g stroke="url(#parliament-line)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
        <path d="M87 188h270M104 180h236M116 169h212" opacity=".78" />
        <path d="M139 165v-48h192v48M128 117h214l-18-13H145l-17 13Z" />
        <path d="M161 164v-40m24 40v-40m24 40v-40m24 40v-40m24 40v-40m24 40v-40m24 40v-40" opacity=".86" />
        <path d="M192 103c2-29 18-48 43-54 25 6 41 25 43 54h-86Z" />
        <path d="M200 94c3-19 15-32 35-37 20 5 32 18 35 37h-70Z" opacity=".82" />
        <path d="M235 49V28m0 0 11 5-11 5" />
        <path d="M172 103v-9h126v9M178 88h113M188 76h94" opacity=".62" />
        <path d="M148 165h174M151 157h168" opacity=".55" />
      </g>
      <circle cx="235" cy="28" r="2.7" fill="#a5cdff" />
    </svg>
  );
}

function PersonaSelect({ id, testId, label, value, onChange, options, placeholder, disabled, renderOption }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-900" htmlFor={id}>{label}</label>
      <select
        id={id}
        data-testid={testId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white/90 px-3 text-xs font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,.05)] outline-none transition focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{renderOption(option)}</option>
        ))}
      </select>
    </div>
  );
}

function RoleCard({
  role,
  testId,
  Icon,
  title,
  description,
  personaControl,
  buttonTestId,
  buttonLabel,
  disabled,
  submitting,
  onEnter,
  watermark: Watermark,
  headerAction,
}) {
  const style = ROLE_STYLES[role];
  return (
    <article
      data-testid={testId}
      className={`group relative flex min-h-[180px] flex-col overflow-hidden rounded-[18px] border bg-gradient-to-br ${style.tint} p-2.5 shadow-[0_6px_18px_rgba(15,23,42,.05)] transition-[transform,box-shadow,border-color] duration-200 before:absolute before:inset-y-0 before:left-0 before:w-1.5 ${style.rail} ${style.border} hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(15,23,42,.1)] motion-reduce:transform-none motion-reduce:transition-none sm:p-2.5`}
    >
      {Watermark ? <Watermark aria-hidden="true" className={`pointer-events-none absolute -right-1 top-3 h-14 w-14 opacity-[0.1] transition-opacity duration-200 group-hover:opacity-[0.14] ${style.watermark}`} strokeWidth={1.7} /> : null}
      <div className="relative z-10 flex flex-1 flex-col">
        <div className="mb-1 flex min-h-10 items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${style.iconBox}`}>
              <Icon aria-hidden="true" className="h-[22px] w-[22px]" strokeWidth={2.2} />
            </div>
            <div className="min-w-0 pt-0.5">
              <h2 className="text-[17px] font-bold leading-tight tracking-[-0.03em] text-slate-950">{title}</h2>
              <p className="mt-0.5 text-[12px] leading-[1.25] text-slate-700">{description}</p>
            </div>
          </div>
          {headerAction ? <div className="relative z-10 shrink-0">{headerAction}</div> : null}
        </div>

        <div className="mt-auto">{personaControl}</div>
        <button
          type="button"
          disabled={disabled || submitting}
          onClick={onEnter}
          data-testid={buttonTestId}
          className={`mt-1 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold text-white shadow-[0_3px_8px_rgba(15,23,42,.11)] outline-none transition-[background-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:shadow-md focus-visible:ring-4 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none ${style.button}`}
        >
          {submitting ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Icon aria-hidden="true" className="h-4 w-4" />}
          <span>{submitting ? 'Connecting…' : buttonLabel}</span>
          {!submitting && <ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" />}
        </button>
      </div>
    </article>
  );
}

export function WelcomePage({ onSessionCreated }) {
  const { data: personas, loading, error, refetch } = useApi('/api/demo/personas');
  const { addToast } = useToast();
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStartup, setSelectedStartup] = useState('');
  const [selectedEvaluator, setSelectedEvaluator] = useState('');
  const [selectedValidator, setSelectedValidator] = useState('');
  const [registerMode, setRegisterMode] = useState(false);
  const [newStartupName, setNewStartupName] = useState('');
  const [newStartupDpiit, setNewStartupDpiit] = useState(true);
  const [newStartupYear, setNewStartupYear] = useState(2024);
  const [newStartupTurnover, setNewStartupTurnover] = useState(25);
  const [submittingRole, setSubmittingRole] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [adminAccessOpen, setAdminAccessOpen] = useState(false);
  const [adminCode, setAdminCode] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  useEffect(() => {
    if (personas?.departments?.length && !selectedDept) setSelectedDept(personas.departments[0].id);
    if (personas?.startups?.length && !selectedStartup) setSelectedStartup(personas.startups[0].id);
    if (personas?.evaluators?.length && !selectedEvaluator) setSelectedEvaluator(personas.evaluators[0].id);
    if (personas?.validators?.length && !selectedValidator) setSelectedValidator(personas.validators[0].id);
  }, [personas, selectedDept, selectedStartup, selectedEvaluator, selectedValidator]);

  async function enterAs(role, personaId, newStartup = null) {
    setSubmittingRole(role);
    try {
      const session = await apiRequest('/api/demo/session', {
        method: 'POST',
        body: { role, personaId, newStartup },
      });
      onSessionCreated(session);
    } catch (error) {
      if (!error?.notified) addToast('error', error?.message || 'Could not create a demo session. Check the API connection and try again.');
    } finally {
      setSubmittingRole(null);
    }
  }

  async function enterAdmin() {
    setAdminSubmitting(true);
    setAdminError('');
    try {
      const session = await apiRequest('/api/demo/admin-session', { method: 'POST', body: { code: adminCode } });
      onSessionCreated(session);
    } catch (requestError) {
      setAdminError(requestError?.message || 'Could not enter the administrator workspace.');
    } finally {
      setAdminSubmitting(false);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      await apiRequest('/api/demo/reset', { method: 'POST' });
      addToast('success', 'Demo data reset to initial seed.');
      setSelectedDept('');
      setSelectedStartup('');
      setRegisterMode(false);
      await refetch();
    } catch (error) {
      if (!error?.notified) addToast('error', error?.message || 'Could not reset demo data. Check the API connection and try again.');
    } finally {
      setResetting(false);
    }
  }

  const departments = personas?.departments || [];
  const startups = personas?.startups || [];
  const evaluators = personas?.evaluators || [];
  const validators = personas?.validators || [];
  const hasPersonaData = departments.length > 0 && startups.length > 0 && evaluators.length > 0 && validators.length > 0;

  return (
    <div className="welcome-page min-h-screen overflow-x-hidden bg-[#f7f9fc] text-slate-900">
      <header className="welcome-hero relative isolate overflow-hidden text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_76%_0%,rgba(48,100,187,.28),transparent_35%),linear-gradient(112deg,#101f3d_0%,#0b1831_53%,#0b1830_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-24 bg-[linear-gradient(175deg,transparent_0_36%,rgba(17,40,79,.48)_37%_67%,transparent_68%),linear-gradient(165deg,transparent_0_45%,rgba(27,58,108,.36)_46%_75%,transparent_76%)]" />
        <ParliamentIllustration />

        <div data-testid="welcome-header-content" className="relative mx-auto max-w-[1000px] px-4 pb-1 pt-1 sm:px-6">
          <div className="relative z-10 flex min-h-[48px] items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <StartupSetuMark />
              <div className="min-w-0">
                <h1 className="text-[29px] font-extrabold leading-none tracking-[-0.045em] text-white sm:text-[30px]">
                  Startup<span className="text-[#65a8ff]">Setu</span>
                </h1>
                <p className="mt-1 max-w-[900px] text-[12px] leading-[1.35] text-blue-100/90 sm:text-[13px]">
                  End-to-end GovTech platform for government procurement with DPIIT-aware eligibility,
                  <span className="hidden sm:inline"> evidence-verified pilots, and cross-department scale.</span>
                  <span className="sm:hidden"> evidence-verified pilots, and cross-department scale.</span>
                </p>
              </div>
            </div>
          </div>

          <nav data-testid="welcome-workflow" className="relative z-10 mt-1 flex flex-wrap gap-1" aria-label="Eight-step procurement workflow">
            {FLOW_STEPS.map(({ label, Icon }, index) => (
              <div
                key={label}
                aria-current={index === 0 ? 'step' : undefined}
                className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold shadow-[0_2px_8px_rgba(0,0,0,.12)] transition-colors sm:px-2.5 ${index === 0 ? 'border-blue-400/70 bg-blue-600/90 text-white' : 'border-white/15 bg-white/[0.045] text-blue-50 hover:bg-white/[0.09]'}`}
              >
                <Icon aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.1} />
                <span>{index + 1}. {label}</span>
              </div>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1000px] px-4 pb-2 pt-2 sm:px-6 sm:pt-2.5">
        <section aria-labelledby="role-selection-title" className="relative mx-auto mb-2 max-w-2xl text-center">
          <h2 id="role-selection-title" className="text-[24px] font-extrabold leading-tight tracking-[-0.04em] text-[#0c1731] sm:text-[27px]">
            Select a Role to Enter Demo
          </h2>
          <p className="mt-1 text-[14px] leading-[1.4] text-[#34496e] sm:text-[15px]">
            Explore the complete StartupSetu workflow through role-based demo personas.
          </p>
          <div aria-hidden="true" className="mx-auto mt-1.5 h-1 w-[72px] rounded-full bg-blue-600 shadow-[0_2px_8px_rgba(37,99,235,.28)]" />
          <button
            type="button"
            data-testid="admin-access-open"
            onClick={() => { setAdminAccessOpen(true); setAdminError(''); }}
            className="absolute right-0 top-0 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 shadow-sm outline-none transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900 focus-visible:ring-4 focus-visible:ring-teal-100 max-[640px]:-top-9"
          >
            <Settings2 aria-hidden="true" className="h-3.5 w-3.5" /> Admin Access
          </button>
        </section>

        {adminAccessOpen ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" data-testid="admin-access-dialog-backdrop">
            <section role="dialog" aria-modal="true" aria-labelledby="admin-access-title" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-teal-800">Separate demo entry</p>
                  <h3 id="admin-access-title" className="mt-1 text-lg font-bold text-slate-950">Administrator access</h3>
                </div>
                <button type="button" onClick={() => setAdminAccessOpen(false)} aria-label="Close Admin access" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:ring-4 focus-visible:ring-teal-100">×</button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">This workspace manages simulated demo accounts. Enter the server-configured admin demo code.</p>
              <label htmlFor="admin-demo-code" className="mt-4 block text-xs font-semibold text-slate-800">Admin demo access code</label>
              <input
                id="admin-demo-code"
                data-testid="admin-demo-code"
                type="password"
                autoComplete="current-password"
                value={adminCode}
                onChange={(event) => setAdminCode(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') enterAdmin(); }}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus-visible:border-teal-600 focus-visible:ring-4 focus-visible:ring-teal-100"
              />
              {adminError ? <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{adminError}</p> : null}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setAdminAccessOpen(false)} className="min-h-9 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                <button type="button" data-testid="admin-demo-enter" onClick={enterAdmin} disabled={!adminCode || adminSubmitting} className="min-h-9 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50">{adminSubmitting ? 'Connecting…' : 'Enter Admin'}</button>
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-slate-400">Simulated prototype access; configure ADMIN_DEMO_CODE on the API server. This is not production authentication.</p>
            </section>
          </div>
        ) : null}

        {error && (
          <div role="alert" className="mx-auto mb-4 flex max-w-[940px] flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Demo personas could not be loaded.</p>
              <p className="mt-0.5 text-rose-800">{error.message || 'Check that the StartupSetu API is running, then retry.'}</p>
            </div>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-3 font-semibold text-rose-800 outline-none transition hover:bg-rose-100 focus-visible:ring-4 focus-visible:ring-rose-200"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" /> Try again
            </button>
          </div>
        )}

        {loading && !personas && (
          <p role="status" className="mx-auto mb-3 max-w-[940px] text-sm font-medium text-slate-600">Loading role personas from StartupSetu…</p>
        )}
        {!loading && personas && !hasPersonaData && (
          <div role="alert" className="mx-auto mb-4 max-w-[940px] rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            One or more role persona lists are empty. Check the demo seed and API response before entering a role.
          </div>
        )}

        <section data-testid="welcome-role-grid" aria-label="Choose a demo persona" className="mx-auto grid max-w-[900px] grid-cols-1 items-stretch gap-2.5 lg:grid-cols-2">
          <RoleCard
            role="officer"
            testId="role-card-officer"
            Icon={Landmark}
            watermark={Landmark}
            title="Government Officer"
            description="Publish challenges, select startups, release payments, and scale successful pilots."
            personaControl={(
              <PersonaSelect
                id="dept-select"
                testId="officer-persona-select"
                label="Department Persona"
                value={selectedDept}
                onChange={setSelectedDept}
                options={departments}
                placeholder="Select a department persona…"
                disabled={loading || departments.length === 0}
                renderOption={(department) => `${department.shortName} — ${department.officerName}`}
              />
            )}
            buttonTestId="enter-officer-btn"
            buttonLabel="Enter as Government Officer"
            disabled={!selectedDept || departments.length === 0}
            submitting={submittingRole === 'officer'}
            onEnter={() => enterAs('officer', selectedDept)}
          />

          <RoleCard
            role="startup"
            testId="role-card-startup"
            Icon={Rocket}
            watermark={Rocket}
            title="Startup"
            description="Apply to challenges, submit milestone evidence, and track KPIs and payments."
            headerAction={(
              <button
                type="button"
                onClick={() => setRegisterMode((value) => !value)}
                data-testid="toggle-register-startup"
                className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 outline-none transition hover:bg-emerald-100/80 focus-visible:ring-4 focus-visible:ring-emerald-200"
              >
                {registerMode ? 'Choose existing' : '+ Register'}
              </button>
            )}
            personaControl={registerMode ? (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <label htmlFor="new-startup-name" className="block text-sm font-semibold text-slate-900">New startup name</label>
                <input
                  id="new-startup-name"
                  type="text"
                  placeholder="Startup name"
                  value={newStartupName}
                  onChange={(event) => setNewStartupName(event.target.value)}
                  data-testid="new-startup-name"
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs font-semibold text-slate-700">
                    <span>Incorporation year</span>
                    <input type="number" value={newStartupYear} onChange={(event) => setNewStartupYear(event.target.value)} className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-emerald-100" />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700">
                    <span>Turnover (lakhs)</span>
                    <input type="number" value={newStartupTurnover} onChange={(event) => setNewStartupTurnover(event.target.value)} className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-emerald-100" />
                  </label>
                </div>
                <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                  <input type="checkbox" checked={newStartupDpiit} onChange={(event) => setNewStartupDpiit(event.target.checked)} className="h-4 w-4 accent-emerald-700" />
                  DPIIT recognised
                </label>
              </div>
            ) : (
              <PersonaSelect
                id="startup-select"
                testId="startup-persona-select"
                label="Startup Persona"
                value={selectedStartup}
                onChange={setSelectedStartup}
                options={startups}
                placeholder="Select a startup persona…"
                disabled={loading || startups.length === 0}
                renderOption={(startup) => `${startup.name} (${startup.dpiitRecognised ? 'DPIIT' : 'Non-DPIIT'})`}
              />
            )}
            buttonTestId="enter-startup-btn"
            buttonLabel={registerMode ? 'Register & Enter as Startup' : 'Enter as Startup'}
            disabled={loading || !personas || (registerMode ? !newStartupName.trim() : !selectedStartup || startups.length === 0)}
            submitting={submittingRole === 'startup'}
            onEnter={() => (
              registerMode
                ? enterAs('startup', null, {
                    name: newStartupName,
                    dpiitRecognised: newStartupDpiit,
                    incorporationYear: newStartupYear,
                    annualTurnover: newStartupTurnover,
                  })
                : enterAs('startup', selectedStartup)
            )}
          />

          <RoleCard
            role="evaluator"
            testId="role-card-evaluator"
            Icon={ClipboardCheck}
            watermark={ClipboardCheck}
            title="Technical Evaluator"
            description="Score eligible proposals using a structured rubric and declare conflicts of interest (COI)."
            personaControl={(
              <PersonaSelect
                id="evaluator-select"
                testId="evaluator-persona-select"
                label="Persona"
                value={selectedEvaluator}
                onChange={setSelectedEvaluator}
                options={evaluators}
                placeholder="Select an evaluator persona…"
                disabled={loading || evaluators.length === 0}
                renderOption={(evaluator) => evaluator.name}
              />
            )}
            buttonTestId="enter-evaluator-btn"
            buttonLabel="Enter as Evaluator"
            disabled={!selectedEvaluator || evaluators.length === 0}
            submitting={submittingRole === 'evaluator'}
            onEnter={() => enterAs('evaluator', selectedEvaluator)}
          />

          <RoleCard
            role="validator"
            testId="role-card-validator"
            Icon={ShieldCheck}
            watermark={ShieldCheck}
            title="Independent Validator"
            description="Verify SHA-256 evidence integrity, review KPIs, and sign off on milestone completion."
            personaControl={(
              <PersonaSelect
                id="validator-select"
                testId="validator-persona-select"
                label="Persona"
                value={selectedValidator}
                onChange={setSelectedValidator}
                options={validators}
                placeholder="Select a validator persona…"
                disabled={loading || validators.length === 0}
                renderOption={(validator) => validator.name}
              />
            )}
            buttonTestId="enter-validator-btn"
            buttonLabel="Enter as Validator"
            disabled={!selectedValidator || validators.length === 0}
            submitting={submittingRole === 'validator'}
            onEnter={() => enterAs('validator', selectedValidator)}
          />
        </section>

        <div className="mx-auto mt-1 flex max-w-[1000px] flex-wrap items-center justify-center gap-x-1 gap-y-1 text-center text-[11px] leading-relaxed text-slate-500">
          <p className="inline-flex items-center gap-1.5">
            <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" />
            Prototype demo access — production would use DigiLocker/GeM SSO.
          </p>
          <p>Switch roles from the workspace header to follow a request across the workflow.</p>
          {personas?.demoMode && (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              data-testid="reset-demo-btn"
              className="inline-flex min-h-7 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-slate-600 outline-none transition hover:bg-slate-200/70 hover:text-slate-900 focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-60"
            >
              {resetting ? <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />}
              {resetting ? 'Resetting…' : 'Reset demo data'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
