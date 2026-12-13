import { useEffect, useState } from "react";
import { api } from "../api";
import type { PracticeSession } from "../types";
import SessionDetail from "./SessionDetail";
import Feedback from "../components/Feedback";

const date = (value: string) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));

export default function SessionsPage({ refreshKey, focusSessionId, clearFocus, onChanged, onOpen }: { refreshKey: number; focusSessionId: string | null; clearFocus: () => void; onChanged: () => void; onOpen: (id: string) => void }) {
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [error, setError] = useState("");
  async function load() {
    try { setSessions(await api<PracticeSession[]>("/sessions")); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load sessions."); }
  }
  useEffect(() => { void load(); }, [refreshKey]);
  if (focusSessionId) return <SessionDetail sessionId={focusSessionId} onBack={clearFocus} refresh={() => { void load(); onChanged(); }} />;
  return <div className="page-stack">
    <div className="page-heading"><span className="eyebrow">PRACTICE HISTORY</span><h1>One session at a time.</h1><p>Your approach, code versions, and recorded outcomes stay connected.</p></div>
    <Feedback>{error}</Feedback>
    <section className="panel session-list-panel"><div className="panel-heading"><div><h2>All sessions</h2><p>Most recent first · multiple sessions per problem are supported</p></div><span className="count-pill">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</span></div>
      {sessions.length === 0 ? <div className="empty-state"><span className="empty-mark">◷</span><h2>No sessions yet.</h2><p>Open your problem library, choose a problem, and capture your first approach.</p></div> : <div className="session-list">{sessions.map(session => <button className="session-row" key={session.id} onClick={() => onOpen(session.id)}>
        <span className="session-row-icon">◷</span><span className="session-row-main"><strong>{session.problem_title}</strong><small>{session.problem_platform} · started {date(session.started_at)}</small></span><span className={`session-status session-${session.status}`}>{session.status}</span><span className="session-row-count">{session.version_count} versions<br />{session.submission_count} submissions</span><span className="session-row-outcome">{session.latest_submission_status ? session.latest_submission_status.replaceAll("_", " ") : "No outcome"}</span><span className="session-row-arrow">→</span>
      </button>)}</div>}
    </section>
  </div>;
}

