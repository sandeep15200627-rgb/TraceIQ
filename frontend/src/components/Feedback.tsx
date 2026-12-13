import type { ReactNode } from "react";

export default function Feedback({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  if (!children) return null;
  return <div className={`feedback feedback-${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</div>;
}

