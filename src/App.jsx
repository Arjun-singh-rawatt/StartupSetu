import React, { lazy, Suspense, useState, useEffect } from 'react';
import { ToastProvider } from './components/Toast.jsx';
import { Navbar } from './components/Navbar.jsx';
import { Sidebar, ROLE_MENUS } from './components/Sidebar.jsx';
import { GuidedDemoPanel } from './components/GuidedDemoPanel.jsx';
import { NextActionCard } from './components/NextActionCard.jsx';
import { EmptyState } from './components/EmptyState.jsx';
import { WelcomePage } from './pages/WelcomePage.jsx';
import { RoleDashboardView } from './pages/RoleDashboardStub.jsx';
import { CreateChallengePage } from './pages/CreateChallengePage.jsx';
import { ApplicantsPage } from './pages/ApplicantsPage.jsx';
import { DiscoverChallengesPage } from './pages/DiscoverChallengesPage.jsx';
import { MyApplicationsPage } from './pages/MyApplicationsPage.jsx';
import { StartupProfilePage } from './pages/StartupProfilePage.jsx';
import { EvaluatorPages } from './pages/EvaluatorPages.jsx';
import { getDemoSession, setDemoSession, clearDemoSession } from './api/client.js';
import { useApi } from './api/useApi.js';

const MyPilotPage = lazy(() => import('./pages/MyPilotPage.jsx').then((module) => ({ default: module.MyPilotPage })));
const OfficerPilotsPage = lazy(() => import('./pages/OfficerPilotsPage.jsx').then((module) => ({ default: module.OfficerPilotsPage })));
const ValidatorPilotsPage = lazy(() => import('./pages/ValidatorPilotsPage.jsx').then((module) => ({ default: module.ValidatorPilotsPage })));
const ScaleCatalogPage = lazy(() => import('./pages/ScaleCatalogPage.jsx').then((module) => ({ default: module.ScaleCatalogPage })));
const AuditPage = lazy(() => import('./pages/AuditPage.jsx').then((module) => ({ default: module.AuditPage })));

function AppShell() {
  const [session, setSession] = useState(() => getDemoSession());
  const [activeTab, setActiveTab] = useState('');
  const [showDemoGuide, setShowDemoGuide] = useState(false);

  const { data: meData, loading, error, refetch: refetchMe } = useApi('/api/demo/me', {
    enabled: Boolean(session?.token),
    deps: [session?.token],
    silent: true,
  });

  useEffect(() => {
    if (error?.status === 401) {
      clearDemoSession();
      setSession(null);
    }
  }, [error]);

  useEffect(() => {
    if (!session?.actor?.role) return;
    const menu = ROLE_MENUS[session.actor.role] || [];
    const validIds = menu.map((m) => m.id);
    if (!validIds.includes(activeTab)) {
      setActiveTab(validIds[0] || '');
    }
  }, [session?.actor?.role, activeTab]);

  function handleSessionCreated(newSession) {
    setDemoSession(newSession);
    setSession(newSession);
    const firstTab = ROLE_MENUS[newSession.actor.role]?.[0]?.id || '';
    setActiveTab(firstTab);
  }

  function handleSwitchRole() {
    clearDemoSession();
    setSession(null);
    setActiveTab('');
    setShowDemoGuide(false);
  }

  if (!session?.token) {
    return <WelcomePage onSessionCreated={handleSessionCreated} />;
  }

  const sameSessionActor = meData?.actor?.role === session.actor.role
    && meData?.actor?.personaId === session.actor.personaId;
  const currentMeData = sameSessionActor ? meData : null;
  const actor = { ...session.actor, ...(currentMeData?.actor || {}) };
  const menu = ROLE_MENUS[actor.role] || [];
  const safeTab = menu.some((m) => m.id === activeTab) ? activeTab : menu[0]?.id || '';

  function renderContent() {
    if (loading && !currentMeData) {
      return <div className="text-sm text-slate-500 py-8">Loading workspace...</div>;
    }
    if (error && !currentMeData) {
      return <EmptyState title="Workspace could not be loaded" description={error.message} />;
    }
    if (actor.role === 'officer') {
      if (safeTab === 'create-challenge') {
        return <CreateChallengePage onCreated={() => { refetchMe(); setActiveTab('applicants'); }} />;
      }
      if (safeTab === 'applicants') {
        return <ApplicantsPage />;
      }
      if (safeTab === 'pilots') {
        return <OfficerPilotsPage />;
      }
      if (safeTab === 'scale-catalog') {
        return <ScaleCatalogPage />;
      }
      if (safeTab === 'audit-trail') {
        return <AuditPage title="Audit Trail" />;
      }
    }
    if (actor.role === 'startup') {
      if (safeTab === 'discover') {
        return <DiscoverChallengesPage onApplied={() => { refetchMe(); setActiveTab('my-applications'); }} />;
      }
      if (safeTab === 'my-applications') {
        return <MyApplicationsPage />;
      }
      if (safeTab === 'profile') {
        return <StartupProfilePage />;
      }
      if (safeTab === 'my-pilot') {
        return <MyPilotPage />;
      }
    }
    if (actor.role === 'evaluator') {
      if (safeTab === 'evaluation-queue') return <EvaluatorPages mode="queue" personaId={actor.personaId} />;
      if (safeTab === 'my-evaluations') return <EvaluatorPages mode="mine" personaId={actor.personaId} />;
    }
    if (actor.role === 'validator' && safeTab === 'assigned-pilots') {
      return <ValidatorPilotsPage />;
    }
    if (actor.role === 'validator' && safeTab === 'audit-log') {
      return <AuditPage title="Audit Log" />;
    }

    return (
      <RoleDashboardView
        meData={currentMeData || { actor }}
        activeTab={safeTab}
        onNavigate={setActiveTab}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        actor={actor}
        onSwitchRole={handleSwitchRole}
        showDemoGuide={showDemoGuide}
        onToggleDemoGuide={() => setShowDemoGuide((v) => !v)}
      />
      <GuidedDemoPanel
        open={showDemoGuide}
        onClose={() => setShowDemoGuide(false)}
        currentRole={actor.role}
      />
      <div className="flex flex-1 min-h-0">
        <Sidebar role={actor.role} activeTab={safeTab} onSelectTab={setActiveTab} />
        <main className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto">
            {['dashboard', 'evaluation-queue', 'assigned-pilots'].includes(safeTab) ? (
              <div className="mb-5"><NextActionCard nextAction={currentMeData?.nextAction} onNavigate={setActiveTab} /></div>
            ) : null}
            <Suspense fallback={<div className="text-sm text-slate-500 py-8">Loading pilot workspace...</div>}>
              {renderContent()}
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  );
}
