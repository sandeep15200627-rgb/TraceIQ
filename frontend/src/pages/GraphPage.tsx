import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { GraphData } from "../types";
import Feedback from "../components/Feedback";

const typeOrder = ["user", "problem", "concept", "session", "version", "submission", "mistake", "recommendation"];
const typeColors: Record<string, string> = {
  user: "#d2a969", problem: "#92cda8", concept: "#83aeea", session: "#c29aee",
  version: "#83c9d3", submission: "#ee9b86", mistake: "#edc879", recommendation: "#ed9bca",
};

export default function GraphPage({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<GraphData | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api<GraphData>("/graph").then(value => { setData(value); setError(""); })
      .catch(reason => setError(reason instanceof Error ? reason.message : "Could not load the graph."));
  }, [refreshKey]);

  const visibleNodes = useMemo(() => {
    if (!data) return [];
    let nodes = data.nodes;
    if (filter !== "all") {
      const focused = new Set(nodes.filter(node => node.type === filter).map(node => node.id));
      for (const edge of data.edges) {
        if (focused.has(edge.source)) focused.add(edge.target);
        if (focused.has(edge.target)) focused.add(edge.source);
      }
      nodes = nodes.filter(node => focused.has(node.id));
    }
    if (query.trim()) nodes = nodes.filter(node => node.label.toLowerCase().includes(query.trim().toLowerCase()));
    return nodes;
  }, [data, filter, query]);
  const layout = useMemo(() => {
    const positions = new Map<string, { x: number; y: number }>();
    if (!visibleNodes.length) return positions;
    const groups = new Map<string, typeof visibleNodes>();
    for (const node of visibleNodes) groups.set(node.type, [...(groups.get(node.type) ?? []), node]);
    const cx = 550, cy = 340;
    for (const [type, nodes] of groups) {
      const index = typeOrder.indexOf(type);
      const angle = index / typeOrder.length * Math.PI * 2 - Math.PI / 2;
      const radius = type === "user" ? 0 : 110 + (index % 2) * 30;
      nodes.forEach((node, i) => {
        const fan = (i - (nodes.length - 1) / 2) * (nodes.length > 12 ? 23 : 31);
        positions.set(node.id, { x: cx + Math.cos(angle) * radius + fan * Math.cos(angle + Math.PI / 2), y: cy + Math.sin(angle) * radius + fan * Math.sin(angle + Math.PI / 2) });
      });
    }
    return positions;
  }, [visibleNodes]);
  const visibleIds = new Set(visibleNodes.map(node => node.id));
  const visibleEdges = (data?.edges ?? []).filter(edge => visibleIds.has(edge.source) && visibleIds.has(edge.target));
  const selectedNode = data?.nodes.find(node => node.id === selected);
  const typeCount = (type: string) => data?.nodes.filter(node => node.type === type).length ?? 0;

  return <div className="page-stack">
    <div className="page-heading"><span className="eyebrow">POSTGRESQL-BACKED RELATIONSHIPS</span><h1>Explore how the attempts connect.</h1><p>Choose a node to inspect its relationship. Filter by type or search by label.</p></div>
    <Feedback>{error}</Feedback>
    {!data ? <div className="page-loader"><span className="spinner" />Building your learning graph…</div> : <>
      <section className="graph-toolbar panel"><div className="graph-controls"><label>Explore type<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All node types</option>{typeOrder.filter(type => typeCount(type) > 0).map(type => <option value={type} key={type}>{type[0].toUpperCase() + type.slice(1)} · {typeCount(type)}</option>)}</select></label><label className="graph-search">Find a node<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Type a label…" /></label><span className="count-pill">{visibleNodes.length} nodes · {visibleEdges.length} links</span></div><div className="graph-legend">{typeOrder.filter(type => typeCount(type) > 0).map(type => <span key={type}><i style={{ background: typeColors[type] }} />{type}</span>)}</div></section>
      {data.nodes.length === 0 ? <section className="panel empty-state"><span className="empty-mark">⠿</span><h2>Your graph will grow with your history.</h2><p>Add a problem and practice session to see their links here.</p></section> : <div className="graph-layout"><section className="panel graph-panel"><div className="graph-canvas-wrap"><svg className="graph-canvas" viewBox="0 0 1100 680" role="img" aria-label="Interactive knowledge graph">
        <defs><pattern id="graph-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#28322d" /></pattern></defs><rect width="1100" height="680" fill="url(#graph-dots)" />
        {visibleEdges.map((edge, index) => { const from = layout.get(edge.source), to = layout.get(edge.target); if (!from || !to) return null; const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2; return <g key={`${edge.source}-${edge.target}-${index}`}><line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="graph-edge"/><text x={mx} y={my - 4} className="graph-edge-label">{edge.relation}</text></g>; })}
        {visibleNodes.map(node => { const point = layout.get(node.id); if (!point) return null; const selectedClass = selected === node.id ? "graph-node-selected" : ""; const color = typeColors[node.type] ?? "#9da8a0"; return <g key={node.id} className={`graph-node ${selectedClass}`} transform={`translate(${point.x}, ${point.y})`} role="button" tabIndex={0} aria-label={`${node.type}: ${node.label}`} onClick={() => setSelected(node.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") setSelected(node.id); }}><circle r={node.type === "user" ? 25 : 18} fill={`${color}24`} stroke={color} /><circle r="4" fill={color} /><text y="34" textAnchor="middle">{node.label.length > 25 ? `${node.label.slice(0, 24)}…` : node.label}</text></g>; })}
      </svg>{visibleNodes.length === 0 && <div className="graph-overlay-empty">No nodes match this filter.</div>}</div><div className="graph-footer"><span>Relationships reflect saved records. The graph is assembled from PostgreSQL foreign keys and analysis links.</span><button className="text-button" onClick={() => { setFilter("all"); setQuery(""); setSelected(null); }}>Reset view</button></div></section>
        {selectedNode && <aside className="panel node-inspector"><div className="panel-heading"><div><span className="eyebrow">SELECTED NODE</span><h2>{selectedNode.type}</h2></div><button className="icon-button" aria-label="Close node details" onClick={() => setSelected(null)}>×</button></div><div className="node-color-mark" style={{ background: typeColors[selectedNode.type] }} /><strong className="node-title">{selectedNode.label}</strong><code className="node-id">{selectedNode.id}</code><div className="node-relations"><h3>Connected records</h3>{visibleEdges.filter(edge => edge.source === selectedNode.id || edge.target === selectedNode.id).map((edge, index) => { const otherId = edge.source === selectedNode.id ? edge.target : edge.source; const other = data.nodes.find(node => node.id === otherId); return other ? <button className="relation-row" key={index} onClick={() => setSelected(other.id)}><span>{edge.source === selectedNode.id ? edge.relation : `← ${edge.relation}`}</span><strong>{other.label}</strong><small>{other.type}</small></button> : null; })}{visibleEdges.every(edge => edge.source !== selectedNode.id && edge.target !== selectedNode.id) && <p className="muted">No visible links under this filter.</p>}</div></aside>}
      </div>}
    </>}
  </div>;
}

