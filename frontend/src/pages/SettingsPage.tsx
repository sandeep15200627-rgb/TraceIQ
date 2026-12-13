import { useEffect, useState } from "react";
import { api } from "../api";
import type { User } from "../types";
import Feedback from "../components/Feedback";

export default function SettingsPage({ user }: { user: User }) {
  const [health, setHealth] = useState<{ status: string; database: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ status: string; database: string }>("/health/ready").then(setHealth)
      .catch(reason => setError(reason instanceof Error ? reason.message : "Service status is unavailable."));
  }, []);
  return <div className="page-stack">
    <div className="page-heading"><span className="eyebrow">WORKSPACE SETTINGS</span><h1>Private by default.</h1><p>Your account and service configuration at a glance.</p></div>
    <Feedback>{error}</Feedback>
    <section className="panel settings-panel"><div className="panel-heading"><div><h2>Account</h2><p>Signed in to your personal TraceIQ workspace</p></div><span className="panel-mark">01</span></div><div className="settings-account"><span className="settings-avatar">{user.display_name.slice(0, 1).toUpperCase()}</span><div><strong>{user.display_name}</strong><span>{user.email}</span></div></div><div className="settings-row"><span>Account created</span><strong>{new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(user.created_at))}</strong></div></section>
    <section className="panel settings-panel"><div className="panel-heading"><div><h2>Connection</h2><p>Backend and PostgreSQL readiness</p></div><span className="panel-mark">02</span></div><div className="settings-row"><span>TraceIQ API</span><strong className={health?.status === "ready" ? "connected-text" : "muted"}>{health?.status === "ready" ? "Connected" : error ? "Unavailable" : "Checking…"}</strong></div><div className="settings-row"><span>PostgreSQL</span><strong className={health?.database === "ok" ? "connected-text" : "muted"}>{health?.database === "ok" ? "Ready" : error ? "Unavailable" : "Checking…"}</strong></div></section>
    <section className="panel settings-panel"><div className="panel-heading"><div><h2>AI analysis and data handling</h2><p>Model reviews are opt-in per attempt</p></div><span className="panel-mark">03</span></div><div className="privacy-copy"><p>Gemini credentials are read by the backend only. The browser never receives the API key.</p><p>When you check “Ask Gemini” in a session, TraceIQ sends that problem's saved statement, approach notes, selected code, and version diff to the configured Gemini API with provider-side storage disabled. If Gemini is not configured or returns an error, the analysis records a deterministic explanation without guessing a mistake.</p><p>Your problem history and submission details remain in your PostgreSQL database. Use the setup guide to configure secrets and backups.</p></div></section>
    <div className="settings-footer">TraceIQ · Understand how you solve. Improve how you think.</div>
  </div>;
}

