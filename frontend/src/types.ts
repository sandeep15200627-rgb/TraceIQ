export type User = { id: string; email: string; display_name: string; created_at: string };
export type Problem = {
  id: string; title: string; platform: string; external_id: string | null; url: string | null;
  difficulty: string; description: string | null; concepts: string[]; created_at: string; session_count: number;
};
export type PracticeSession = {
  id: string; problem_id: string; problem_title: string; problem_platform: string; started_at: string;
  ended_at: string | null; status: string; initial_approach: string | null; notes: string | null;
  version_count: number; submission_count: number; latest_submission_status: string | null;
};
export type CodeVersion = {
  id: string; version_number: number; code: string; label: string | null; language: string;
  created_at: string; metadata: Record<string, unknown>;
};
export type Submission = {
  id: string; code_version_id: string; status: string; submitted_at: string; error_details: string | null;
  runtime_ms: number | null; memory_kb: number | null; platform_metadata: Record<string, unknown>;
};
export type Mistake = {
  id: string; category: string; category_slug: string; concept: string | null; problem: string;
  problem_id: string; session_id: string; submission_id: string | null; evidence: string;
  reasoning_gap: string; confidence: number;
};
export type Analysis = {
  id: string; provider: string; model: string | null; result: { summary: string; findings: Array<{
    category: string; concept: string | null; explanation: string; reasoning_gap: string; evidence: string; confidence: number;
  }> }; provider_error: string | null; created_at: string; historical_matches: Array<{
    category: string; concept: string | null; prior_occurrences: number; distinct_sessions: number;
    problems: string[]; possible_recurrence: boolean;
  }>;
};
export type Recommendation = {
  id: string; problem_id: string | null; title: string; rationale: string; status: string; created_at: string;
};
export type Dashboard = {
  problems_count: number; sessions_count: number; accepted_count: number; submission_count: number;
  first_attempt_success_rate: number | null; mistake_frequency: Array<{ category: string; count: number; sessions: number }>;
  concept_performance: Array<{ concept: string; sessions: number; accepted_sessions: number; accepted_session_rate: number | null }>;
  weekly_activity: Array<{ week_start: string; sessions: number }>;
};
export type GraphData = {
  nodes: Array<{ id: string; type: string; label: string }>;
  edges: Array<{ source: string; target: string; relation: string }>;
};

