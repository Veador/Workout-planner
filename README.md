# Workout Planner

Initial scaffold for the Workout Planner application.

## Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui baseline setup
- Prisma + PostgreSQL-ready schema
- Auth.js scaffold
- Zustand scaffold store

## Getting started
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create env file:
   ```bash
   cp .env.example .env
   ```
3. Fill `.env` values for your environment. Copying `.env.example` is not enough by itself.
4. Generate Prisma client:
   ```bash
   npm run prisma:generate
   ```
5. Apply Prisma migrations:
   ```bash
   npm run prisma:migrate
   ```
6. Create trainer users manually (current credentials flow has no public registration UI):
   ```bash
   npm run user:create -- --login=<trainer-login> --password=<strong-password>
   ```
7. Run development server:
   ```bash
   npm run dev
   ```

## Environment variables
- Required:
  - `DATABASE_URL` (Prisma runtime connection)
  - `DIRECT_URL` (Prisma direct/migrate connection)
  - `AUTH_SECRET` (Auth.js secret)
- Optional:
  - `AUTH_URL` (set only if host auto-detection is not reliable)
  - `APP_RUNTIME_DEBUG` (temporary server runtime diagnostics; set to `true` only while troubleshooting)
  - `DATABASE_SSL_CA_PATH` / `DATABASE_SSL_CA` (preferred production-safe CA verification inputs)
  - `DATABASE_SSL_ALLOW_SELF_SIGNED` (local-development-only fallback; ignored in production)
- Deployment note:
  - replace all placeholder values with real environment-specific values.
  - do not expose demo/seed credentials in production login UI.
  - Prisma client is generated to `src/generated/prisma` (outside `node_modules`) to avoid deployment trace/runtime asset loss in no-Rust mode.
  - TLS precedence for adapter pool:
    1. explicit CA (`DATABASE_SSL_CA`/`DATABASE_SSL_CA_PATH`)
    2. local dev self-signed fallback (`DATABASE_SSL_ALLOW_SELF_SIGNED=true`)
    3. otherwise standard certificate verification (secure default)

## Temporary runtime diagnostics
- Enable diagnostics by setting:
  - `APP_RUNTIME_DEBUG=true`
- Diagnostic endpoints:
  - `GET /api/health` (basic route/runtime execution check)
  - `GET /api/health/db` (minimal DB connectivity check)
- Startup/process diagnostics (enabled by the same flag):
  - startup marker from `instrumentation.ts`
  - process heartbeat every 15s
  - lifecycle events: `uncaughtException`, `unhandledRejection`, `SIGTERM`, `SIGINT`, `beforeExit`, `exit`
- Quick interpretation:
  - startup + heartbeats continue, but no route logs: process is alive and requests likely do not reach handlers.
  - startup appears, then `SIGTERM`/`exit`: process was externally terminated or recycled.
  - startup appears, then `uncaughtException`/`unhandledRejection` followed by exit: runtime crash path.
- Diagnostics are server-side only and intentionally avoid logging secrets/passwords.
- Remove or disable after troubleshooting by unsetting `APP_RUNTIME_DEBUG`.

## Seeding and user provisioning
- `npm run db:seed` is for local development sample data only.
- Seed requires explicit confirmation flags and a pre-existing trainer login.
- Default seed safety gates:
  - `SEED_ALLOW_RUN=true`
  - `SEED_TRAINER_LOGIN=<existing-trainer-login>`
  - optional destructive reset: `SEED_RESET_TRAINER_DATA=true`
  - non-local DBs are blocked unless `SEED_ALLOW_REMOTE_DATABASE=true`
  - production runtime is blocked unless `SEED_ALLOW_PRODUCTION=true`
- Seed is not a production user-management tool.
- Create/rotate trainer credentials with:
  - `npm run user:create -- --login=<trainer-login> --password=<strong-password>`
  - Add `--update-existing` to rotate password hash for an existing login.
  - The script uses the same scrypt+salt hash format as app authentication.

## Available scripts
- `npm run dev`
- `npm run build` (runs `prisma generate` first for clean deployment builds)
- `npm run start`
- `npm run lint`
- `npm run typecheck`
- `npm run prisma:generate`
- `npm run prisma:migrate`
- `npm run db:seed`
- `npm run user:create -- --login=<trainer-login> --password=<strong-password>`
