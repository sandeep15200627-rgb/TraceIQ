import { useState, type FormEvent } from "react";
import { api, setAccessToken } from "../api";
import type { User } from "../types";
import Feedback from "../components/Feedback";

type AuthResponse = { access_token: string; user: User };

export default function AuthPage({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = mode === "register"
        ? { email, display_name: displayName, password }
        : { email, password };
      const result = await api<AuthResponse>(`/auth/${mode === "register" ? "register" : "login"}`, {
        method: "POST", body: JSON.stringify(payload),
      });
      setAccessToken(result.access_token);
      onAuthenticated(result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <div className="auth-brand"><div className="brand-mark">T</div><span>TraceIQ</span></div>
    <section className="auth-card">
      <span className="eyebrow">DSA LEARNING INTELLIGENCE</span>
      <h1>{mode === "login" ? "Pick up where you left off." : "Start learning from your attempts."}</h1>
      <p className="muted">Your problem-solving history, in one place.</p>
      <div className="auth-switch" role="tablist" aria-label="Account action">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")} type="button">Sign in</button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")} type="button">Create account</button>
      </div>
      <form className="stack-form" onSubmit={submit}>
        {mode === "register" && <label>Your name<input autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} required maxLength={80} /></label>}
        <label>Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={320} /></label>
        <label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1} maxLength={128} /></label>
        <Feedback>{error}</Feedback>
        <button className="button button-primary button-full" disabled={busy}>{busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="auth-footnote">Use a unique password. TraceIQ stores a one way password hash.</p>
    </section>
    <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" />
  </main>;
}

