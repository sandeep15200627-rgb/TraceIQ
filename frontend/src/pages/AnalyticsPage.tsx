import { useEffect, useState } from "react";
import { api } from "../api";
import type { Dashboard } from "../types";
import Feedback from "../components/Feedback";

export default function AnalyticsPage({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Dashboard>("/analytics/dashboard").then(setData).catch(reason => setError(reason instanceof Error ? reason.message : "Could not load analytics."));
  }, [refreshKey]);
  const top = Math.max(1, ...(data?.mistake_frequency.map(item => item.count) ?? [1]));
  const weekMax = Math.max(1, ...(data?.weekly_activity.map(item => item.sessions) ?? [1]));
  return <div className="page-stack">
    <div className="page-heading"><span className="eyebrow">DEVELOPER ANALYTICS</span><h1>Measure what the history can support.</h1><p>Metrics use recorded sessions and submissions only. No mastery score is inferred.</p></div>
    <Feedback>{error}</Feedback>
    {!data ? <div className="page-loader"><span className="spinner" />Loading analytics…</div> : <>
      <section className="metric-grid analytics-metrics"><article className="metric-card"><div className="metric-icon green">⌕</div><div className="metric-label">Problems attempted</div><div className="metric-value">{data.problems_count}</div><div className="metric-detail">Unique problems in your library</div></article><article className="metric-card"><div className="metric-icon blue">◷</div><div className="metric-label">Sessions recorded</div><div className="metric-value">{data.sessions_count}</div><div className="metric-detail">Multiple sessions per problem are counted separately</div></article><article className="metric-card"><div className="metric-icon purple">✓</div><div className="metric-label">Accepted outcomes</div><div className="metric-value">{data.accepted_count}</div><div className="metric-detail">Of {data.submission_count} user-recorded results</div></article><article className="metric-card"><div className="metric-icon amber">↗</div><div className="metric-label">First-result acceptance</div><div className="metric-value">{data.first_attempt_success_rate == null ? "—" : `${data.first_attempt_success_rate}%`}</div><div className="metric-detail">First submission in each session, accepted / sessions with a result</div></article></section>
      <div className="analytics-grid"><section className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Mistake frequency</h2><p>Saved mistake findings by category</p></div></div>{data.mistake_frequency.length === 0 ? <div className="chart-empty small"><strong>No findings recorded.</strong><span>Only findings from saved analyses appear in this chart.</span></div> : <div className="horizontal-bars">{data.mistake_frequency.map(item => <div className="horizontal-bar-row" key={item.category}><div className="bar-label-row"><span>{item.category}</span><small>{item.count} · {item.sessions} sessions</small></div><div className="horizontal-track"><i style={{ width: `${Math.max(3, item.count / top * 100)}%` }} /></div></div>)}</div>}</section>
        <section className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Weekly practice</h2><p>Sessions started by week · trailing 8 weeks</p></div></div><div className="activity-chart analytics-bars" role="img" aria-label="Weekly practice sessions">{data.weekly_activity.map(item => { const date = new Date(`${item.week_start}T00:00:00`); return <div className="bar-column" key={item.week_start}><span className="bar-count">{item.sessions || ""}</span><div className="bar-track"><div className={`bar-fill ${item.sessions ? "has-value" : ""}`} style={{ height: `${item.sessions ? Math.max(10, item.sessions / weekMax * 100) : 3}%` }} /></div><span className="bar-label">{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date)}</span></div>; })}</div></section></div>
      <section className="panel concept-analytics"><div className="panel-heading"><div><h2>Concept-wise outcomes</h2><p>Sessions with at least one accepted submission. This is not a mastery measure.</p></div></div>{data.concept_performance.length === 0 ? <div className="compact-empty"><span>▧</span><p>Add concept labels to problems to see outcomes here.</p></div> : <div className="mistake-table-wrap"><table className="mistake-table"><thead><tr><th>Concept</th><th>Sessions</th><th>Accepted sessions</th><th>Rate</th></tr></thead><tbody>{data.concept_performance.map(item => <tr key={item.concept}><td><strong>{item.concept}</strong></td><td>{item.sessions}</td><td>{item.accepted_sessions}</td><td><span className="confidence-pill">{item.accepted_session_rate ?? 0}%</span></td></tr>)}</tbody></table></div>}</section>
      <div className="note-box"><span>i</span><p>First-result acceptance is the share of sessions whose earliest recorded submission was Accepted. Concept outcomes count sessions with any accepted submission. These metrics describe saved records only.</p></div>
    </>}
  </div>;
}

