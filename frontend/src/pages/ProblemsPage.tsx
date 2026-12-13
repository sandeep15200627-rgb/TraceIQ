import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import type { Problem } from "../types";
import Feedback from "../components/Feedback";

type ProblemValues = {
  title: string; platform: string; external_id: string; url: string;
  difficulty: string; description: string; concepts: string;
};
const emptyValues: ProblemValues = { title: "", platform: "Manual", external_id: "", url: "", difficulty: "Unrated", description: "", concepts: "" };
function fromProblem(problem: Problem): ProblemValues {
  return { title: problem.title, platform: problem.platform, external_id: problem.external_id ?? "", url: problem.url ?? "", difficulty: problem.difficulty, description: problem.description ?? "", concepts: problem.concepts.join(", ") };
}

export default function ProblemsPage({ refreshKey, onSessionStarted }: { refreshKey: number; onSessionStarted: (id: string) => void }) {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [values, setValues] = useState<ProblemValues>(emptyValues);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [startProblem, setStartProblem] = useState<Problem | null>(null);
  const [approach, setApproach] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All difficulties");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  async function load() {
    try { setProblems(await api<Problem[]>("/problems")); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load problems."); }
  }
  useEffect(() => { void load(); }, [refreshKey]);

  function beginEdit(problem: Problem) {
    setEditing(problem.id); setValues(fromProblem(problem)); setShowForm(true); setError("");
  }
  function resetForm() { setEditing(null); setValues(emptyValues); setShowForm(false); }
  async function saveProblem(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = {
      ...values,
      external_id: values.external_id || null,
      url: values.url || null,
      description: values.description || null,
      concepts: values.concepts.split(",").map(value => value.trim()).filter(Boolean),
    };
    try {
      await api(editing ? `/problems/${editing}` : "/problems", { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setToast(editing ? "Problem details updated." : "Problem added to your library.");
      resetForm(); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Problem could not be saved."); }
    finally { setBusy(false); }
  }
  async function startSession(event: FormEvent) {
    event.preventDefault(); if (!startProblem) return; setBusy(true); setError("");
    try {
      const session = await api<{ id: string }>("/sessions", { method: "POST", body: JSON.stringify({ problem_id: startProblem.id, initial_approach: approach || null }) });
      onSessionStarted(session.id);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Session could not be started."); }
    finally { setBusy(false); }
  }
  const visible = problems.filter(problem => {
    const matchesSearch = `${problem.title} ${problem.platform} ${problem.concepts.join(" ")}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (filter === "All difficulties" || problem.difficulty === filter);
  });

  return <div className="page-stack">
    <div className="page-heading heading-row"><div><span className="eyebrow">YOUR PROBLEM LIBRARY</span><h1>Problems worth remembering.</h1><p>Add problems manually and connect them to the concepts you practiced.</p></div><button className="button button-primary" onClick={() => { setShowForm(value => !value); setEditing(null); setValues(emptyValues); }}>＋ Add problem</button></div>
    <Feedback>{error}</Feedback><Feedback kind="success">{toast}</Feedback>
    {showForm && <section className="panel form-panel"><div className="panel-heading"><div><h2>{editing ? "Edit problem" : "Add a problem"}</h2><p>All fields stay in your private workspace.</p></div><button className="icon-button" aria-label="Close form" onClick={resetForm}>×</button></div>
      <form className="form-grid" onSubmit={saveProblem}>
        <label className="field-span-2">Problem title<input value={values.title} onChange={e => setValues({ ...values, title: e.target.value })} required maxLength={200} placeholder="e.g. Search in Rotated Sorted Array" /></label>
        <label>Platform<input value={values.platform} onChange={e => setValues({ ...values, platform: e.target.value })} required maxLength={80} placeholder="LeetCode, Codeforces, Manual…" /></label>
        <label>Problem ID<input value={values.external_id} onChange={e => setValues({ ...values, external_id: e.target.value })} maxLength={120} placeholder="Optional platform identifier" /></label>
        <label>Difficulty<select value={values.difficulty} onChange={e => setValues({ ...values, difficulty: e.target.value })}><option>Unrated</option><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
        <label>Problem URL<input type="url" value={values.url} onChange={e => setValues({ ...values, url: e.target.value })} placeholder="https://…" /></label>
        <label className="field-span-2">Concepts<input value={values.concepts} onChange={e => setValues({ ...values, concepts: e.target.value })} placeholder="Binary search, intervals (comma separated)" /></label>
        <label className="field-span-2">Problem statement<textarea rows={3} value={values.description} onChange={e => setValues({ ...values, description: e.target.value })} maxLength={30000} placeholder="Optional context for later analysis" /></label>
        <div className="form-actions field-span-2"><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add to library"}</button><button className="button button-quiet" type="button" onClick={resetForm}>Cancel</button></div>
      </form>
    </section>}
    <section className="panel library-panel">
      <div className="library-tools"><div className="search-field"><span>⌕</span><input aria-label="Search problems" placeholder="Search by title, platform or concept" value={search} onChange={e => setSearch(e.target.value)} /></div><select aria-label="Filter by difficulty" value={filter} onChange={e => setFilter(e.target.value)}><option>All difficulties</option><option>Easy</option><option>Medium</option><option>Hard</option><option>Unrated</option></select><span className="count-pill">{visible.length} {visible.length === 1 ? "problem" : "problems"}</span></div>
      {visible.length === 0 ? <div className="empty-state"><span className="empty-mark">⌕</span><h2>{problems.length ? "No problems match this view." : "Your library is ready."}</h2><p>{problems.length ? "Try another search or difficulty." : "Add your first DSA problem to start building a useful history."}</p>{!problems.length && <button className="button button-outline" onClick={() => setShowForm(true)}>Add a problem</button>}</div> : <div className="problem-grid">{visible.map(problem => <article className="problem-card" key={problem.id}>
        <div className="problem-card-top"><span className={`difficulty difficulty-${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span><button className="icon-button tiny" onClick={() => beginEdit(problem)} aria-label={`Edit ${problem.title}`}>···</button></div>
        <h2>{problem.title}</h2><div className="problem-origin">{problem.platform}{problem.external_id ? <span> · {problem.external_id}</span> : null}</div>
        {problem.concepts.length > 0 ? <div className="tag-row">{problem.concepts.map(concept => <span className="tag" key={concept}>{concept}</span>)}</div> : <p className="muted small-gap">No concepts linked yet.</p>}
        <div className="problem-card-bottom"><span>{problem.session_count} {problem.session_count === 1 ? "session" : "sessions"}</span><div className="card-actions"><button className="button button-small button-quiet" onClick={() => beginEdit(problem)}>Edit</button><button className="button button-small button-primary" onClick={() => { setStartProblem(problem); setApproach(""); }}>Start session <span>→</span></button></div></div>
      </article>)}</div>}
    </section>
    {startProblem && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setStartProblem(null); }}><section className="modal-card"><div className="modal-heading"><div><span className="eyebrow">NEW PRACTICE SESSION</span><h2>{startProblem.title}</h2></div><button className="icon-button" onClick={() => setStartProblem(null)} aria-label="Close">×</button></div><form onSubmit={startSession}><label>What is your first approach?<textarea rows={5} value={approach} onChange={e => setApproach(e.target.value)} maxLength={15000} placeholder="Capture the idea before the code. You can add notes later." /></label><p className="form-hint">This note is stored with the session and can be compared with later outcomes.</p><div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? "Starting…" : "Start session"}</button><button className="button button-quiet" type="button" onClick={() => setStartProblem(null)}>Cancel</button></div></form></section></div>}
  </div>;
}

