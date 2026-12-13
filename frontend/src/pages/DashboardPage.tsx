import { useEffect, useState } from "react";
import { api } from "../api";
import type { Dashboard } from "../types";
import type { Section } from "../components/AppShell";
import Feedback from "../components/Feedback";

function Metric({ label, value, detail, icon, tone }: { label: string; value: string; detail: string; icon: string; tone: string }) {
  return <article className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></article>;
}

export default function DashboardPage({ refreshKey, go }: { refreshKey: number; go: (section: Section) => void }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    api<Dashboard>("/analytics/dashboard").then(value => { setData(value); setError(""); })
      .catch(reason => setError(reason instanceof Error ? reason.message : "Could not load your dashboard."))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading && !data) return <div className="page-loader"><span className="spinner" />Loading your learning history…</div>;
  return <div className="page-stack">
    <div className="page-heading heading-row"><div><span className="eyebrow">YOUR LEARNING WORKSPACE</span><h1>Good work starts with noticing.</h1><p>See the trail behind your progress, one attempt at a time.</p></div><button className="button button-primary" onClick={() => go("problems")}><span>＋</span> Add a problem</button></div>
    <Feedback>{error}</Feedback>
    {data && <>
      <section className="metric-grid" aria-label="Learning overview">
        <Metric label="Problems in library" value={String(data.problems_count)} detail="Manually tracked problems" icon="⌕" tone="green" />
        <Metric label="Practice sessions" value={String(data.sessions_count)} detail="Across all listed problems" icon="◷" tone="blue" />
        <Metric label="Accepted submissions" value={String(data.accepted_count)} detail={`From ${data.submission_count} recorded submission${data.submission_count === 1 ? "" : "s"}`} icon="✓" tone="purple" />
        <Metric label="First submission accepted" value={data.first_attempt_success_rate == null ? "—" : `${data.first_attempt_success_rate}%`} detail="Per session; first recorded result only" icon="↗" tone="amber" />
      </section>
      <section className="dashboard-grid">
        <article className="panel activity-panel"><div className="panel-heading"><div><h2>Practice rhythm</h2><p>Sessions started each week · last 8 weeks</p></div><span className="panel-mark">8W</span></div>
          {data.sessions_count === 0 ? <div className="chart-empty"><span className="empty-mark">↗</span><strong>Your first session starts the timeline.</strong><span>Add a problem, then save a session to see your activity here.</span><button className="button button-subtle" onClick={() => go("problems")}>Browse problem library</button></div> : <div className="activity-chart" role="img" aria-label="Weekly practice sessions">
            {data.weekly_activity.map(item => {
              const max = Math.max(1, ...data.weekly_activity.map(row => row.sessions));
              const date = new Date(`${item.week_start}T00:00:00`);
              return <div className="bar-column" key={item.week_start}><span className="bar-count">{item.sessions || ""}</span><div className="bar-track"><div className={`bar-fill ${item.sessions > 0 ? "has-value" : ""}`} style={{ height: `${item.sessions ? Math.max(10, item.sessions / max * 100) : 3}%` }} /></div><span className="bar-label">{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date)}</span></div>;
            })}
          </div>}
        </article>
        <article className="panel insight-panel"><div className="panel-heading"><div><h2>Concept snapshots</h2><p>Recorded sessions with an accepted attempt</p></div><button className="text-button" onClick={() => go("analytics")}>View analytics <span>↗</span></button></div>
          {data.concept_performance.length === 0 ? <div className="compact-empty"><span>▧</span><p>Link concepts to your problems to see session outcomes by concept.</p></div> : <div className="concept-list">{data.concept_performance.slice(0, 5).map(item => <div className="concept-row" key={item.concept}><div className="concept-copy"><strong>{item.concept}</strong><small>{item.accepted_sessions} of {item.sessions} sessions had an accepted submission</small></div><div className="concept-meter"><i style={{ width: `${item.accepted_session_rate ?? 0}%` }} /></div><span className="concept-rate">{item.accepted_session_rate ?? 0}%</span></div>)}</div>}
          <div className="note-box"><span>i</span><p>An accepted submission is evidence about that attempt, not proof of concept mastery.</p></div>
        </article>
      </section>
      <section className="panel next-panel"><div className="next-icon">✦</div><div><span className="eyebrow">MAKE THE NEXT ATTEMPT COUNT</span><h2>Save the thinking that came before the code.</h2><p>Start a practice session with your initial approach, then preserve every code version and result.</p></div><button className="button button-outline" onClick={() => go("sessions")}>Open practice sessions <span>→</span></button></section>
    </>}
  </div>;
}

