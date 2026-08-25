# AGENTS.md

## Cursor Cloud specific instructions

### What this project is
BoxR is a single product with two pieces (no monorepo tooling):
- `client/` — an Expo / React Native app (SDK 54, RN 0.81). Runs on iOS and, for local dev, in the browser via `react-native-web`. Entry: `client/index.js` → `client/App.tsx`.
- `server/` — an Express API (run with `tsx` in dev) that persists data with Drizzle ORM over Postgres and orchestrates AI video analysis. Entry: `server/index.ts`.

External services the product is designed for: **Supabase** (Auth + Storage + hosted Postgres), **TwelveLabs** + **OpenAI** (video analysis). None of these have credentials committed, and there is no `.env.example`. The commands below let you run and test everything that does NOT require those third‑party accounts.

### Standard commands
All scripts live in `package.json` (`scripts`). Nothing is duplicated here — read that file. Key ones: `npm run server:dev` (API, port 5000), `npm run expo:dev` / `npx expo start --web` (Metro, port 8081), `npm run db:push` (drizzle-kit push), `npm run lint`, `npm run check:types`, `npm run check:format`, `npm run server:build`.

### Environment variables (`.env`, gitignored)
Both the server (`dotenv`) and Expo read a root `.env`. A working local `.env` is already present in this environment. The server only requires `DATABASE_URL` to boot; `OPENAI_API_KEY`, `TWELVELABS_API_KEY`, `TWELVELABS_INDEX_ID`, and Supabase keys are checked lazily and only needed for the `/api/sessions/:id/analyze` flow. The client needs `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to be set to *something* or `createClient` throws at import — placeholders are enough for the UI to render (real values are needed to actually authenticate).

### Local Postgres (non-obvious — required to run the server)
There is no Docker/Supabase emulator committed. A local PostgreSQL 16 cluster is installed in this environment and used as the dev database (`DATABASE_URL=postgresql://boxr:boxr@localhost:5432/boxr`).
- It is NOT auto-started (no systemd). Start it each boot with: `sudo pg_ctlcluster 16 main start` (check with `sudo pg_lsclusters`).
- `server/db/index.ts` hard-codes `ssl: { rejectUnauthorized: false }`, so the server ONLY connects over SSL. The Ubuntu Postgres default already has `ssl = on` (snakeoil cert), which satisfies this — do not disable it.
- `drizzle-kit push` (`npm run db:push`) connects WITHOUT ssl (see `drizzle.config.ts`), which is fine against the local cluster. Run it once to create the `sessions` and `session_analysis` tables (the schema comes from `server/db/schema.ts`; ignore `supabase-setup.sql`, which references Supabase-only `auth.users`).
- If the `boxr` role/db are missing after a fresh cluster: `sudo -u postgres psql -c "CREATE ROLE boxr LOGIN PASSWORD 'boxr';"` then `sudo -u postgres createdb -O boxr boxr`, then `npm run db:push`.

### Running / testing without third-party accounts
- API + DB core flow works fully offline: send requests with an `x-user-id: <uuid>` header (must be a valid UUID). Example: `POST /api/sessions {"type":"training","duration":300}`, then `GET /api/stats`. This exercises session CRUD + stats aggregation against real Postgres.
- The web UI renders the login screen and is interactive, but real sign-in/upload/analysis requires live Supabase + TwelveLabs + OpenAI credentials.

### Gotchas
- `npm run expo:static:build` is broken as committed (references a missing `scripts/build.js`). Use `npx expo start --web` for web instead.
- Running `npx expo lint` generates an `eslint.config.js` at the repo root the first time; it is not committed — leave it untracked.
- `npm run check:format` currently reports pre-existing Prettier style issues across many files; that is the repo's existing state, not an environment problem.
