import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { Mistake, Recommendation } from "../types";
import Feedback from "../components/Feedback";

export default function IntelligencePage({ refreshKey, go }: { refreshKey: number; go: (section: "problems" | "sessions") => void }) {
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const [history, recs] = await Promise.all([api<Mistake[]>("/mistakes"), api<Recommendation[]>("/recommendations")]);
      setMistakes(history); setRecommendations(recs); setError("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load mistake history."); }
  }
  useEffect(() => { void load(); }, [refreshKey]);
  async function refreshRecs() {
    setBusy(true); setError("");
    try { setRecommendations(await api<Recommendation[]>("/recommendations/refresh", { method: "POST" })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Recommendations could not be refreshed."); }
    finally { setBusy(false); }
  }
  async function updateRecommendation(item: Recommendation, status: string) {
    try {
      await api(`/recommendations/${item.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Recommendation could not be updated."); }
  }
  const patterns = useMemo(() => {
    const map = new Map<string, { category: string; concept: string | null; sessions: Set<string>; problems: Set<string>; count: number }>();
    for (const mistake of mistakes) {
      const key = `${mistake.category_slug}:${mistake.concept ?? ""}`;
      const group = map.get(key) ?? { category: mistake.category, concept: mistake.concept, sessions: new Set<string>(), problems: new Set<string>(), count: 0 };
      group.sessions.add(mistake.session_id); group.problems.add(mistake.problem); group.count += 1; map.set(key, group);
    }
    return [...map.values()].filter(item => item.sessions.size >= 2).sort((a, b) => b.count - a.count);
  }, [mistakes]);
  const open = recommendations.filter(item => item.status === "open");

  return <div className="page-stack">
    <div className="page-heading heading-row"><div><span className="eyebrow">PERSISTENT, EVIDENCE-BASED INTELLIGENCE</span><h1>Notice what repeats.</h1><p>Every finding stays attached to the attempt that supports it.</p></div><button className="button button-primary" onClick={() => void refreshRecs()} disabled={busy}>{busy ? "Reviewing history…" : "↻ Refresh suggestions"}</button></div>
    <Feedback>{error}</Feedback>
    <section className="intelligence-summary"><div><span className="summary-num">{mistakes.length}</span><span>stored mistake finding{mistakes.length === 1 ? "" : "s"}</span></div><div><span className="summary-num">{patterns.length}</span><span>possible recurring pattern{patterns.length === 1 ? "" : "s"}</span></div><div><span className="summary-num">{open.length}</span><span>open practice suggestion{open.length === 1 ? "" : "s"}</span></div><p>Patterns are surfaced only when evidence appears in at least two distinct sessions. They remain possible explanations, not confirmed traits.</p></section>
    <div className="intelligence-grid">
      <section className="panel"><div className="panel-heading"><div><h2>Possible recurring patterns</h2><p>Grouped by category and linked concept</p></div><span className="panel-mark">{patterns.length}</span></div>
        {patterns.length === 0 ? <div className="empty-state compact"><span className="empty-mark">⌁</span><h2>No recurring pattern yet.</h2><p>Save evidence-backed analysis in separate sessions. TraceIQ will compare the recorded findings.</p><button className="button button-subtle" onClick={() => go("sessions")}>Open sessions</button></div> : <div className="pattern-list">{patterns.map(item => <article className="pattern-card" key={`${item.category}-${item.concept}`}><div className="pattern-symbol">⌁</div><div className="pattern-body"><div className="pattern-heading"><strong>{item.concept || item.category}</strong><span className="tag tag-amber">Possible recurrence</span></div><p>{item.category}{item.concept ? ` · ${item.concept}` : ""} appeared in {item.sessions.size} sessions across {item.problems.size} problem{item.problems.size === 1 ? "" : "s"}.</p><small>{item.count} occurrence{item.count === 1 ? "" : "s"} in your saved analyses</small><div className="pattern-problems">{[...item.problems].slice(0, 4).map(problem => <span key={problem}>{problem}</span>)}</div></div></article>)}</div>}
      </section>
      <section className="panel recommendation-panel"><div className="panel-heading"><div><h2>Targeted practice</h2><p>Rule-based suggestions from your own history</p></div><span className="panel-mark">{open.length}</span></div>
        {recommendations.length === 0 ? <div className="empty-state compact"><span className="empty-mark">✦</span><h2>Suggestions need evidence.</h2><p>Refresh after at least one finding recurs across separate sessions.</p><button className="button button-subtle" disabled={busy} onClick={() => void refreshRecs()}>Check recorded history</button></div> : <div className="recommendation-list">{recommendations.map(item => <article className={`recommendation-card ${item.status !== "open" ? "recommendation-closed" : ""}`} key={item.id}><div className="recommendation-head"><span className="recommendation-spark">✦</span><span className={`session-status session-${item.status === "open" ? "active" : "completed"}`}>{item.status}</span></div><h3>{item.title}</h3><p>{item.rationale}</p>{item.problem_id && <button className="text-button" onClick={() => go("problems")}>Explore a related problem <span>→</span></button>}{item.status === "open" && <div className="recommendation-actions"><button className="button button-small button-primary" onClick={() => void updateRecommendation(item, "completed")}>Mark practiced</button><button className="text-button" onClick={() => void updateRecommendation(item, "dismissed")}>Dismiss</button></div>}</article>)}</div>}
      </section>
    </div>
    <section className="panel mistake-history-panel"><div className="panel-heading"><div><h2>Mistake occurrence history</h2><p>Individual findings are preserved independently; evidence and source attempt remain visible.</p></div><span className="count-pill">{mistakes.length} records</span></div>
      {mistakes.length === 0 ? <div className="compact-empty"><span>▤</span><p>When you analyze a session and the evidence supports a specific finding, it will appear here.</p></div> : <div className="mistake-table-wrap"><table className="mistake-table"><thead><tr><th>Finding</th><th>Problem</th><th>Evidence</th><th>Confidence</th></tr></thead><tbody>{mistakes.map(item => <tr key={item.id}><td><strong>{item.category}</strong>{item.concept && <small>{item.concept}</small>}</td><td>{item.problem}</td><td><span className="evidence-quote">{item.evidence}</span><small className="reasoning-gap">Possible gap: {item.reasoning_gap}</small></td><td><span className="confidence-pill">{Math.round(item.confidence * 100)}%</span></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

