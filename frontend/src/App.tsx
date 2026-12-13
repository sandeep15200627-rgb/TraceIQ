import { useEffect, useState } from "react";
import { api, hasAccessToken, setAccessToken } from "./api";
import type { User } from "./types";
import AppShell, { type Section } from "./components/AppShell";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import ProblemsPage from "./pages/ProblemsPage";
import SessionsPage from "./pages/SessionsPage";
import IntelligencePage from "./pages/IntelligencePage";
import GraphPage from "./pages/GraphPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(hasAccessToken());
  const [section, setSection] = useState<Section>("overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const [focusSessionId, setFocusSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!hasAccessToken()) return;
    api<User>("/auth/me").then(setUser).catch(() => { setAccessToken(null); setUser(null); }).finally(() => setChecking(false));
  }, []);

  function logout() {
    setAccessToken(null); setUser(null); setSection("overview"); setFocusSessionId(null);
  }
  function changed() { setRefreshKey(value => value + 1); }
  function openSession(id: string) { setFocusSessionId(id); setSection("sessions"); }
  function content() {
    switch (section) {
      case "overview": return <DashboardPage refreshKey={refreshKey} go={setSection} />;
      case "problems": return <ProblemsPage refreshKey={refreshKey} onSessionStarted={id => { openSession(id); changed(); }} />;
      case "sessions": return <SessionsPage refreshKey={refreshKey} focusSessionId={focusSessionId} clearFocus={() => setFocusSessionId(null)} onChanged={changed} onOpen={openSession} />;
      case "intelligence": return <IntelligencePage refreshKey={refreshKey} go={setSection} />;
      case "graph": return <GraphPage refreshKey={refreshKey} />;
      case "analytics": return <AnalyticsPage refreshKey={refreshKey} />;
      case "settings": return <SettingsPage user={user!} />;
    }
  }

  if (checking) return <div className="fullscreen-loading"><span className="spinner" />Restoring your workspace…</div>;
  if (!user) return <AuthPage onAuthenticated={value => { setUser(value); setSection("overview"); changed(); }} />;
  return <AppShell user={user} section={section} onSection={value => { setSection(value); if (value !== "sessions") setFocusSessionId(null); }} onLogout={logout}>{content()}</AppShell>;
}

