import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../api";
import type { Analysis, CodeVersion, PracticeSession, Submission } from "../types";
import Feedback from "../components/Feedback";

const statusLabels: Record<string, string> = {
  pending: "Pending", accepted: "Accepted", wrong_answer: "Wrong answer", runtime_error: "Runtime error",
  compilation_error: "Compilation error", time_limit_exceeded: "Time limit exceeded", other: "Other",
};
const timeLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function SessionDetail({ sessionId, refresh, onBack }: { sessionId: string; refresh: () => void; onBack: () => void }) {
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [versions, setVersions] = useState<CodeVersion[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [language, setLanguage] = useState("python");
  const [selectedVersion, setSelectedVersion] = useState("");
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [diff, setDiff] = useState("");
  const [status, setStatus] = useState("wrong_answer");
  const [errorDetails, setErrorDetails] = useState("");
  const [runtime, setRuntime] = useState("");
  const [memory, setMemory] = useState("");
  const [approach, setApproach] = useState("");
  const [notes, setNotes] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [sessionData, versionData, submissionData] = await Promise.all([
        api<PracticeSession>(`/sessions/${sessionId}`),
        api<CodeVersion[]>(`/sessions/${sessionId}/versions`),
        api<Submission[]>(`/sessions/${sessionId}/submissions`),
      ]);
      setSession(sessionData); setVersions(versionData); setSubmissions(submissionData);
      setApproach(sessionData.initial_approach ?? ""); setNotes(sessionData.notes ?? "");
      setSelectedVersion(current => versionData.some(item => item.id === current) ? current : versionData.at(-1)?.id ?? "");
      setBefore(current => versionData.some(item => item.id === current) ? current : versionData[0]?.id ?? "");
      setAfter(current => versionData.some(item => item.id === current) ? current : versionData.at(-1)?.id ?? "");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load this session."); }
  }
  useEffect(() => { void load(); }, [sessionId]);

  async function saveNotes(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api(`/sessions/${sessionId}`, { method: "PATCH", body: JSON.stringify({ initial_approach: approach || null, notes: notes || null }) }); await load(); refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Notes could not be saved."); }
    finally { setBusy(false); }
  }
  async function saveVersion(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const version = await api<CodeVersion>(`/sessions/${sessionId}/versions`, { method: "POST", body: JSON.stringify({ code, label: label || null, language }) });
      setCode(""); setLabel(""); setSelectedVersion(version.id); setAfter(version.id); setDiff(""); await load(); refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Code version could not be saved."); }
    finally { setBusy(false); }
  }
  async function saveSubmission(event: FormEvent) {
    event.preventDefault(); if (!selectedVersion) return; setBusy(true); setError("");
    try {
      await api(`/sessions/${sessionId}/submissions`, { method: "POST", body: JSON.stringify({
        code_version_id: selectedVersion, status, error_details: errorDetails || null,
        runtime_ms: runtime ? Number(runtime) : null, memory_kb: memory ? Number(memory) : null,
      }) });
      setErrorDetails(""); setRuntime(""); setMemory(""); setAnalysis(null); await load(); refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Submission could not be saved."); }
    finally { setBusy(false); }
  }
  async function compare() {
    if (!before || !after) return;
    setBusy(true); setError("");
    try {
      const result = await api<{ unified_diff: string }>(`/sessions/${sessionId}/versions/diff?before=${encodeURIComponent(before)}&after=${encodeURIComponent(after)}`);
      setDiff(result.unified_diff || "The two versions are identical.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not compare versions."); }
    finally { setBusy(false); }
  }
  async function analyze() {
    setBusy(true); setError("");
    try { setAnalysis(await api<Analysis>(`/sessions/${sessionId}/analyze`, { method: "POST", body: JSON.stringify({ use_ai: useAi }) })); refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Analysis could not be created."); }
    finally { setBusy(false); }
  }
  async function closeSession() {
    setBusy(true); setError("");
    try { await api(`/sessions/${sessionId}`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) }); await load(); refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Session could not be completed."); }
    finally { setBusy(false); }
  }

  const selectedCode = useMemo(() => versions.find(item => item.id === selectedVersion)?.code ?? "", [versions, selectedVersion]);
  if (!session) return <div className="page-loader"><span className="spinner" />Loading session…</div>;
  return <div className="page-stack">
    <div className="detail-back"><button className="text-button" onClick={onBack}>← All sessions</button></div>
    <div className="page-heading heading-row"><div><span className="eyebrow">PRACTICE SESSION · {session.status.toUpperCase()}</span><h1>{session.problem_title}</h1><p>Started {timeLabel(session.started_at)} · {session.problem_platform}</p></div>{session.status === "active" && <button className="button button-outline" disabled={busy} onClick={() => void closeSession()}>Complete session</button>}</div>
    <Feedback>{error}</Feedback>
    <div className="session-grid">
      <section className="panel session-main-panel">
        <div className="panel-heading"><div><h2>Thinking notes</h2><p>Keep your initial reasoning and later observations together.</p></div><span className="panel-mark">01</span></div>
        <form className="stack-form" onSubmit={saveNotes}><label>Initial approach<textarea rows={4} value={approach} onChange={e => setApproach(e.target.value)} maxLength={15000} placeholder="What is your plan before you write code?" /></label><label>Session notes<textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} maxLength={15000} placeholder="What changed as you worked?" /></label><button className="button button-subtle align-self-start" disabled={busy}>Save notes</button></form>
      </section>
      <section className="panel session-side-panel"><div className="panel-heading"><div><h2>Attempt record</h2><p>Events in this session</p></div><span className="panel-mark">{String(submissions.length).padStart(2, "0")}</span></div><div className="session-stat-row"><span>Code versions</span><strong>{versions.length}</strong></div><div className="session-stat-row"><span>Submission events</span><strong>{submissions.length}</strong></div><div className="session-stat-row"><span>Latest outcome</span><strong className="status-text">{session.latest_submission_status ? statusLabels[session.latest_submission_status] : "Not recorded"}</strong></div><div className="session-start-note"><span>✦</span><p>Outcomes are user recorded; TraceIQ does not query platform internals.</p></div></section>
    </div>
    <section className="panel session-workspace"><div className="panel-heading"><div><span className="eyebrow">CODE EVOLUTION</span><h2>Save a new version</h2><p>Each save creates an immutable snapshot. Earlier versions stay available.</p></div><span className="panel-mark">{String(versions.length).padStart(2, "0")}</span></div>
      {session.status === "active" ? <form className="code-form" onSubmit={saveVersion}><div className="inline-fields"><label>Version label<input value={label} onChange={e => setLabel(e.target.value)} maxLength={120} placeholder="e.g. handle empty input" /></label><label>Language<input value={language} onChange={e => setLanguage(e.target.value)} maxLength={50} /></label></div><label>Code snapshot<textarea className="code-editor" spellCheck={false} value={code} onChange={e => setCode(e.target.value)} required maxLength={100000} placeholder={'def solve(...):\n    # Save a snapshot when your approach changes'} /></label><div className="form-actions"><button className="button button-primary" disabled={busy || !code.trim()}>Save version {versions.length + 1}</button><span className="form-hint">{code.length.toLocaleString()} / 100,000 characters</span></div></form> : <p className="form-hint">This session is complete. Its code history remains available below.</p>}
      {versions.length > 0 && <div className="version-area"><div className="subsection-heading"><div><h3>Saved versions</h3><span>{versions.length} immutable snapshots</span></div></div><div className="version-strip">{versions.map(item => <button className={`version-chip ${selectedVersion === item.id ? "chosen" : ""}`} key={item.id} onClick={() => setSelectedVersion(item.id)}><span>v{item.version_number}</span><small>{item.label || timeLabel(item.created_at)}</small></button>)}</div><div className="version-inspector"><div className="inspector-heading"><div><strong>{versions.find(item => item.id === selectedVersion)?.label || `Version ${versions.find(item => item.id === selectedVersion)?.version_number}`}</strong><span>{versions.find(item => item.id === selectedVersion)?.language} · {versions.find(item => item.id === selectedVersion) ? timeLabel(versions.find(item => item.id === selectedVersion)!.created_at) : ""}</span></div></div><pre className="code-preview"><code>{selectedCode}</code></pre></div>
        {versions.length > 1 && <div className="diff-tool"><div className="diff-controls"><label>From<select value={before} onChange={e => setBefore(e.target.value)}>{versions.map(item => <option key={item.id} value={item.id}>Version {item.version_number}{item.label ? ` · ${item.label}` : ""}</option>)}</select></label><span>→</span><label>To<select value={after} onChange={e => setAfter(e.target.value)}>{versions.map(item => <option key={item.id} value={item.id}>Version {item.version_number}{item.label ? ` · ${item.label}` : ""}</option>)}</select></label><button className="button button-subtle" disabled={busy || before === after} onClick={() => void compare()}>Compare versions</button></div>{diff && <pre className="diff-output">{diff}</pre>}</div>}
      </div>}
    </section>
    <div className="session-grid">
      <section className="panel"><div className="panel-heading"><div><h2>Record a submission</h2><p>Save the result reported by the platform.</p></div><span className="panel-mark">02</span></div>
        {versions.length === 0 ? <div className="compact-empty"><span>⌁</span><p>Save a code version before recording its outcome.</p></div> : <form className="stack-form" onSubmit={saveSubmission}><label>Code version<select value={selectedVersion} onChange={e => setSelectedVersion(e.target.value)}>{versions.map(item => <option key={item.id} value={item.id}>Version {item.version_number}{item.label ? ` · ${item.label}` : ""}</option>)}</select></label><label>Outcome<select value={status} onChange={e => setStatus(e.target.value)}>{Object.entries(statusLabels).map(([key, labelValue]) => <option key={key} value={key}>{labelValue}</option>)}</select></label><label>Platform error details<textarea rows={3} value={errorDetails} onChange={e => setErrorDetails(e.target.value)} maxLength={10000} placeholder="Optional: copy the actual message. Leave blank if unavailable." /></label><div className="inline-fields"><label>Runtime (ms)<input type="number" min="0" value={runtime} onChange={e => setRuntime(e.target.value)} placeholder="Optional" /></label><label>Memory (KB)<input type="number" min="0" value={memory} onChange={e => setMemory(e.target.value)} placeholder="Optional" /></label></div><button className="button button-primary align-self-start" disabled={busy}>Save submission event</button></form>}
      </section>
      <section className="panel"><div className="panel-heading"><div><h2>Submission timeline</h2><p>Each outcome stays linked to its code snapshot.</p></div><span className="panel-mark">{String(submissions.length).padStart(2, "0")}</span></div>{submissions.length === 0 ? <div className="compact-empty"><span>◷</span><p>Submission events will appear here as you record them.</p></div> : <div className="timeline">{submissions.map(item => <div className="timeline-item" key={item.id}><span className={`timeline-dot status-${item.status}`} /><div><div className="timeline-title"><strong>{statusLabels[item.status] || item.status}</strong><span>Version {versions.find(v => v.id === item.code_version_id)?.version_number ?? "?"}</span></div><small>{timeLabel(item.submitted_at)}</small>{item.error_details && <p className="timeline-error">{item.error_details}</p>}{(item.runtime_ms != null || item.memory_kb != null) && <p className="timeline-metrics">{item.runtime_ms != null ? `${item.runtime_ms} ms` : ""}{item.runtime_ms != null && item.memory_kb != null ? " · " : ""}{item.memory_kb != null ? `${item.memory_kb} KB` : ""}</p>}</div></div>)}</div>}</section>
    </div>
    <section className="panel analysis-panel"><div className="panel-heading"><div><span className="eyebrow">EVIDENCE FIRST</span><h2>Review this attempt</h2><p>Analysis is saved as a separate historical record.</p></div><span className="panel-mark">03</span></div><div className="analysis-action"><label className="check-row"><input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} /><span><strong>Ask Gemini for a review</strong><small>Sends the selected attempt's problem context, notes, code and diff to the configured Gemini API. Off by default.</small></span></label><button className="button button-primary" disabled={busy || submissions.length === 0} onClick={() => void analyze()}>{busy ? "Reviewing…" : "Analyze latest submission"}</button></div>{submissions.length === 0 && <p className="form-hint">Record at least one submission before requesting analysis.</p>}
      {analysis && <div className="analysis-result"><div className="analysis-result-top"><span className={`provider-pill provider-${analysis.provider}`}>{analysis.provider === "gemini" ? `Gemini · ${analysis.model}` : "Deterministic review"}</span><span>{timeLabel(analysis.created_at)}</span></div><p className="analysis-summary">{analysis.result.summary}</p>{analysis.provider_error && <Feedback kind="info">Gemini did not return a usable review ({analysis.provider_error}); this record contains the deterministic fallback.</Feedback>}{analysis.result.findings.map((finding, index) => <article className="finding-card" key={`${finding.category}-${index}`}><div className="finding-title"><span className="tag">{finding.category.replaceAll("_", " ")}</span>{finding.concept && <span className="tag tag-blue">{finding.concept}</span>}<span className="confidence-label">Evidence confidence · {Math.round(finding.confidence * 100)}%</span></div><p>{finding.explanation}</p><blockquote>{finding.evidence}</blockquote><small>Possible reasoning gap: {finding.reasoning_gap}</small></article>)}{analysis.historical_matches.map((match, index) => <div className="history-match" key={`${match.category}-${index}`}><span>↗</span><p><strong>Historical match:</strong> {match.category.replaceAll("_", " ")}{match.concept ? ` · ${match.concept}` : ""} appeared in {match.prior_occurrences} prior finding(s) across {match.distinct_sessions} session(s). This is a possible pattern, not a confirmed weakness.</p></div>)}</div>}
    </section>
  </div>;
}

