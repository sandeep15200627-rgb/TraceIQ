import type { ReactNode } from "react";
import type { User } from "../types";

export type Section = "overview" | "problems" | "sessions" | "intelligence" | "graph" | "analytics" | "settings";
const items: Array<{ id: Section; label: string; icon: string; group: string }> = [
  { id: "overview", label: "Overview", icon: "◫", group: "WORKSPACE" },
  { id: "problems", label: "Problem library", icon: "⌕", group: "WORKSPACE" },
  { id: "sessions", label: "Practice sessions", icon: "◷", group: "WORKSPACE" },
  { id: "intelligence", label: "Mistake intelligence", icon: "⌁", group: "LEARNING" },
  { id: "graph", label: "Knowledge graph", icon: "⠿", group: "LEARNING" },
  { id: "analytics", label: "Analytics", icon: "▥", group: "LEARNING" },
  { id: "settings", label: "Settings", icon: "⚙", group: "ACCOUNT" },
];

export default function AppShell({ user, section, onSection, onLogout, children }: {
  user: User; section: Section; onSection: (section: Section) => void; onLogout: () => void; children: ReactNode;
}) {
  let lastGroup = "";
  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => onSection("overview")} aria-label="TraceIQ overview"><span className="brand-mark">T</span><span>Trace<span className="brand-light">IQ</span></span></button>
      <div className="workspace-switch"><span className="workspace-avatar">{user.display_name.slice(0, 1).toUpperCase()}</span><span className="workspace-name"><strong>{user.display_name}</strong><small>Personal workspace</small></span><span className="workspace-chevron">⌄</span></div>
      <nav className="main-nav" aria-label="Main navigation">
        {items.map(item => {
          const groupHeading = lastGroup !== item.group;
          lastGroup = item.group;
          return <div key={item.id}>
            {groupHeading && <div className="nav-group-label">{item.group}</div>}
            <button className={`nav-item ${section === item.id ? "selected" : ""}`} onClick={() => onSection(item.id)}>
              <span className="nav-icon">{item.icon}</span><span>{item.label}</span>
              {item.id === "intelligence" && <span className="nav-dot" />}
            </button>
          </div>;
        })}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-tip"><span className="tip-spark">✦</span><strong>Small steps add up.</strong><p>Every saved attempt makes your learning history more useful.</p></div>
        <button className="profile-row" onClick={onLogout} title="Sign out">
          <span className="profile-avatar">{user.display_name.slice(0, 1).toUpperCase()}</span>
          <span className="profile-text"><strong>{user.display_name}</strong><small>Sign out</small></span><span className="logout-icon">↗</span>
        </button>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>TraceIQ</span><span className="crumb-sep">/</span><strong>{items.find(item => item.id === section)?.label}</strong></div><div className="topbar-meta"><span className="system-status"><i />Workspace private</span><span className="topbar-date">{new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span></div></header>
      <div className="page-content">{children}</div>
    </main>
  </div>;
}

