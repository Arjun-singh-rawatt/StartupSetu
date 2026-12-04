import React, { useState, useEffect } from 'react';
import { ToastProvider } from './components/Toast.jsx';
import { Navbar } from './components/Navbar.jsx';
import { Sidebar, ROLE_MENUS } from './components/Sidebar.jsx';
import { GuidedDemoPanel } from './components/GuidedDemoPanel.jsx';
import { WelcomePage } from './pages/WelcomePage.jsx';
import { RoleDashboardView } from './pages/RoleDashboardStub.jsx';
import { getDemoSession, setDemoSession, clearDemoSession } from './api/client.js';
import { useApi } from './api/useApi.js';

function AppShell() {
  const [session, setSession] = useState(() => getDemoSession());
  const [activeTab, setActiveTab] = useState('');
  const [showDemoGuide, setShowDemoGuide] = useState(false);

  const { data: meData, loading, error } = useApi('/api/demo/me', {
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

  const actor = { ...session.actor, ...(meData?.actor || {}) };
  const menu = ROLE_MENUS[actor.role] || [];
  const safeTab = menu.some((m) => m.id === activeTab) ? activeTab : menu[0]?.id || '';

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
            {loading && !meData ? (
              <div className="text-sm text-slate-500 py-8">Loading workspace...</div>
            ) : (
              <RoleDashboardView
                meData={meData || { actor }}
                activeTab={safeTab}
                onNavigate={setActiveTab}
              />
            )}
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
