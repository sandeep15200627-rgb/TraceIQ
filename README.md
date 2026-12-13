# TraceIQ

**Understand how you solve. Improve how you think.**

TraceIQ is a private DSA learning workspace. It connects a problem, your initial reasoning, immutable code snapshots, manually recorded submission outcomes, evidence-backed analysis, and targeted revision suggestions.

## What works today

- Email/password accounts with Argon2 password hashes and short-lived bearer tokens.
- Per-user problem library with concepts and editable metadata.
- Multiple practice sessions per problem, with saved approach and notes.
- Append-only code versions and submission events, plus unified diffs.
- Evidence-first deterministic analysis. It will not invent a cause when the recorded outcome lacks diagnostics.
- Optional Gemini review, enabled per request. Code and context are sent only when the user checks the opt-in control.
- Historical matching by actual mistake category and linked concept. A possible recurring pattern needs evidence from at least two sessions.
- Rule-based recommendations linked to their mistake occurrences.
- Analytics and a clickable, filterable graph assembled from PostgreSQL relationships.

Browser capture and automatic platform submission import are intentionally deferred. Record outcomes manually in the session page.

## Architecture

The application is a modular monolith. FastAPI routes validate requests, services coordinate workflows, repositories contain shared ownership lookups, and SQLAlchemy models map to PostgreSQL. Alembic owns schema changes. The frontend is React and TypeScript with a small fetch client; charts and the graph use SVG/CSS rather than a heavyweight visualization dependency.

The relational schema stores users, problems, concepts, sessions, code versions, submissions, analyses, mistake occurrences, recommendations, and recommendation evidence. Code versions and submission events are immutable through the API. Problem records cannot be deleted through the UI/API, preserving their linked practice history. Learning metrics are derived from records and are not persisted as invented scores.

## Run locally on Windows

Requirements: Python 3.11+, Node.js 20+, npm, and Docker Desktop with its Linux engine running (or an existing PostgreSQL 15+ instance).

1. Copy `.env.example` to `.env`. Replace `SECRET_KEY` with a long random value before using real accounts.
2. Start PostgreSQL with `docker compose up -d db`, or set `DATABASE_URL` to your own PostgreSQL connection string.
3. In PowerShell, run:

   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -e '.[dev]'
   .\.venv\Scripts\alembic.exe upgrade head
   .\.venv\Scripts\uvicorn.exe app.main:app --reload
   ```

4. In another PowerShell window, run:

   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

Open `http://localhost:5173`. The API is at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs` in development.

If the database is not ready, the UI reports that in Settings. `/api/v1/health` checks the process; `/api/v1/health/ready` also checks PostgreSQL.

## Configuration and data handling

The backend reads `.env` from its working directory. `GEMINI_API_KEY` is optional. `GEMINI_MODEL` defaults to `gemini-3.8-flash`; both are server-side settings. Gemini analysis uses structured JSON output and disables provider-side interaction storage. The opt-in control explains which problem context, notes, code, and diff will be sent.

The API uses bearer tokens held in browser session storage, so a browser tab session ends when the browser session storage is cleared. Passwords are hashed; API keys never enter frontend code. CORS accepts only origins in `FRONTEND_ORIGINS`. Auth and analysis routes have a basic per-process rate limit; a multi-worker production deployment should also enforce limits at its shared edge.

Back up PostgreSQL with your normal managed-database backup process or `pg_dump`. Do not commit `.env`, credentials, submitted code, or database dumps.

## Metric definitions

- **First-result acceptance:** percentage of practice sessions whose earliest recorded submission event is `accepted`; sessions without a submission are excluded.
- **Concept accepted-session rate:** percentage of sessions for problems linked to that concept that contain at least one accepted submission.
- **Mistake frequency:** count of stored mistake occurrences. Deterministic fallback reviews do not create a finding when evidence is insufficient.
- **Possible recurrence:** the same category and concept found in at least two separate sessions. The label is a prompt to review the evidence, not a confirmed or permanent weakness.

An accepted submission alone does not count as concept mastery.

## Checks

From `backend`, run `.venv\Scripts\python.exe -m pytest` and `.venv\Scripts\python.exe -m ruff check app tests`. The workflow tests use an in-memory SQLite database; the application and migrations target PostgreSQL. From `frontend`, run `npm run build`.

