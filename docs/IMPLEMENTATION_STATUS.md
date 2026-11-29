# Implementation Status — EncifOne

See the [R1/R2 release readiness report](recovery/R1_R2_RELEASE_READINESS_REPORT.md) for the latest local security, stability and deployment evidence. Both release gates remain open.

_Last updated: 2026-11-27_

> Rebranded from the working name "ClientOS AI" to **EncifOne** during the GitHub-integration pass (see "GitHub integration & branding" below). No database tables, Docker volumes, migration files, or other internal identifiers were renamed as part of this — see that section for exactly what was and wasn't touched, and why.

## Phase 3 expanded implementation status (owner-requested scope)

- The owner-expanded Phase 3 implementation pass delivered models, APIs and portal features. The subsequent [functional audit](FUNCTIONAL_MODULE_AUDIT.md) identified incomplete staff management surfaces. Use the [acceptance matrix](MODULE_ACCEPTANCE_MATRIX.md) for current validation and the [remediation report](PHASE_3_REMEDIATION_REPORT.md) for outstanding work.
- Delivered modules include: projects, tasks/my-work, workforce/resource planning foundations, service requests, helpdesk, workflows + queue execution, knowledge base, assets, operational analytics, and corresponding portal operational surfaces.
- Validation snapshot for this pass: `pnpm typecheck` pass, `pnpm test` pass (111/111), `pnpm build` pass, `pnpm lint` with only two pre-existing warnings outside the new Phase 3 code paths.
- Detailed artefacts: `docs/PHASE_3_EXECUTION_CHECKLIST.md`, `docs/PHASE_3_CAPSTONE_REPORT.md`, `docs/PHASE_3_TEST_REPORT.md`, `docs/PHASE_3_SECURITY_REVIEW.md`, `docs/PHASE_3_DEPLOYMENT_CHECKLIST.md`.

## GitHub integration & branding

- **Repository:** https://github.com/Henrygreat/encifone — connected as `origin`. The remote was empty when connected (no pre-existing commits/branches), so the full local history was pushed directly; nothing was force-pushed or overwritten.
- **Branching (as of this 2026-11-25 pass — superseded 2026-11-26, see "Master-first Git workflow consolidation" below):** `main` (stable/production-ready, tagged releases) and `develop` (ongoing integration) both existed and tracked their remotes at this point; `feature/*` and `hotfix/*` were the conventions for new work. `CLAUDE.md` §"Git workflow" now describes the current master-first model, not this one.
- **Tag `v0.1.0`** marks the Phase 1 foundation commit on `main` — its acceptance criteria (below) were verified before tagging.
- **Rebrand:** "ClientOS AI" → **EncifOne**, centralised in `src/config/branding.ts` and propagated to page metadata, auth pages, the sidebar header, worker logs, and all documentation.
- **Deliberately left unchanged** (to avoid data loss / unnecessary churn): the Docker Compose project name (`clientos-ai` — renaming it would create new Docker volumes and orphan the existing Postgres data directory), the Postgres role/database name (`clientos`) already initialised in that volume, the active-org cookie key (`clientos_active_org` — an internal, never user-visible identifier), and every Prisma model name and the existing migration folder/file. None of these are customer-facing branding.
- **CI additions for this pass:** `prisma validate` (schema-only, no DB needed) and a `pnpm audit --audit-level high` job, both gating the `build` job. Neither requires production credentials or touches a production database — see the comment at the top of `.github/workflows/ci.yml`.
- **Dependency security:** a high-severity transitive advisory (`effect`, pulled in via `prisma`/`@prisma/config`) was fixed with a pinned override in `pnpm-workspace.yaml` (`overrides: effect: ^3.22.1`). One moderate advisory remains (`minimatch` via `shadcn`'s CLI tooling, dev-only, not part of the runtime bundle) — accepted as non-blocking; revisit if `shadcn` ships a fix.

## Current phase: Phase 1 — Foundations & scaffolding (complete)

### Completed and verified

**Scaffolding & infra**
- Next.js 16 (App Router, TypeScript strict) + Tailwind v4 + shadcn/ui (Radix UI base) + Lucide icons.
- PostgreSQL via Prisma 7 (pg driver adapter — see `prisma.config.ts` / `src/lib/prisma.ts`), Redis via ioredis, BullMQ worker process.
- Docker Compose: production-safe base (`docker-compose.yml`: `redis`, `migrate`, `app`, `worker` — no Postgres container) + local override (`docker-compose.local.yml`: adds `postgres` on `pgvector/pgvector:pg18`) — **verified**: `pnpm docker:local up -d --build` brings up all five services from a clean build, migrations run automatically via the `migrate` one-shot service, `/api/health` reports both Postgres and Redis reachable. See "Phase 1.1" below for the PostgreSQL 18 + pgvector standardisation.
- Multi-stage `Dockerfile` producing a standalone Next.js runtime image and a separate worker image.
- GitHub Actions CI (`.github/workflows/ci.yml`): dependency install, lint, typecheck, Prisma schema validation, dependency security audit, test (with Postgres/Redis service containers + migration), build. No job uses production credentials or a production database.
- Environment validation at boot (`src/lib/env.ts`, zod-based, fails fast on missing/malformed config).

**Identity & multi-tenancy**
- Auth: email/password (NextAuth v4 Credentials provider, bcrypt-hashed passwords) + optional Google OAuth (enabled when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set). MFA is schema-stubbed only (`User.mfaEnabled`) — no TOTP enrolment/challenge flow yet.
- Organisation creation at registration; a user can create additional organisations they own.
- 14 baseline `MembershipRole`s modelled; role-based capability checks in `src/core/permissions.ts` (Phase 1 capability set: view/manage members, update org settings).
- Multi-org membership + org switching: `requireActiveMembership()` always re-verifies the active-org cookie against the database before trusting it — never trusts a client-supplied organisation id (see `docs/SECURITY.md` §3).
- Member invitation flow: creates a pending (`INVITED`) membership with a token; **no email delivery is wired up yet** — the invite link is returned directly in the API response for the inviting admin to share manually. `/accept-invite` activates the membership and sets the invited user's password.
- Append-only `AuditLog` — written on organisation creation, membership creation/invite/accept.

**App shell UI**
- Marketing landing stub, `/login`, `/register`, `/accept-invite` pages.
- Authenticated app shell: collapsible sidebar (full planned IA from `docs/PRODUCT_REQUIREMENTS.md` §6, with unimplemented items rendered as disabled "Planned" rows — never dead links/buttons), org switcher (with create-new-org dialog), user menu, light/dark theme toggle, a working ⌘K/Ctrl+K command palette (navigation to the real pages + sign out only).
- `/dashboard`: real org data (name, active member count, currency, creation date) plus explicitly-labelled "not available yet" widgets for KPIs that depend on later phases.
- `/members` ("Organisation Settings"): real member list + invite dialog, backed by the API.

**Tests**
- `tests/unit/permissions.test.ts` — role→capability matrix.
- `tests/integration/tenant-isolation.test.ts` — against a real Postgres database: cross-org switch rejection, `listMembers` never leaking another org's rows, invite permission enforcement (`ForbiddenError` for an under-privileged role), and the full invite → accept-invite → active-membership path. 9/9 tests passing.
- Manually exercised the full Phase 1 acceptance journey end-to-end via the running app (register → create a second org → switch between them with visibly different member lists → invite a second user with a different role → that user can view but not invite → cross-tenant org-switch attempt rejected with 403).

### Phase 1 acceptance criteria — status

All four criteria from `docs/MASTER_ROADMAP.md` Phase 1 are met:
1. ✅ Register, create an org, invite a second user with a different role, switch between two orgs with visibly different data scoping.
2. ✅ Cross-tenant API access is rejected (automated test + manual verification).
3. ✅ `docker compose up` brings up app+DB+Redis+worker from a clean build; migrations run automatically.
4. ✅ Lint, typecheck, test, and build all pass clean.

## Phase 1.1 — Database standardisation: PostgreSQL 18 + pgvector (complete)

Full decision record: `docs/DECISION_LOG.md`. This supersedes all prior PostgreSQL 16/17 configuration.

### Compatibility assessment
- **Prisma 7.10.1** has no known blocking incompatibility with PostgreSQL 18 for a schema-first workflow (confirmed empirically — see Validation below). One caveat: Prisma's schema-engine `prisma db pull` (introspection) has a reported panic against some PG18 `NOT NULL` constraint metadata, fixed in Prisma ORM 8. This project never runs `db pull` (schema-first, not introspection-first), so it isn't hit in normal use — noted as a constraint on future tooling choices, not a blocker.
- **pgvector 0.8.7** ships pre-built in the `pgvector/pgvector:pg18` image — confirmed available via `pg_available_extensions` and successfully enabled via `CREATE EXTENSION IF NOT EXISTS vector;` (migration `20261125124136_enable_pgvector`).
- **No dependency version bumps were required** in `package.json`/`prisma.config.ts` — only the Docker image tag and the compose volume mount path changed.
- Prisma's own current guidance (as of this pass) is to manage Postgres extensions via a plain SQL migration rather than the now-deprecated `postgresqlExtensions` preview feature — that's the approach used here.

### Safe database migration (local)
1. **Backup:** `pg_dump -Fc` and a plain-SQL dump of the existing PG16 database, taken while it was still running on its original (`postgres:16-alpine`) container/volume. Stored at `backups/clientos_pg16_backup_20261125.{dump,sql}` (gitignored — never committed). Integrity verified via `pg_restore --list` (44 TOC entries, all 8 expected tables present).
2. **New volume:** `docker-compose.local.yml` defines a brand-new `postgres_data_pg18` volume, mounted at `/var/lib/postgresql` (PG18's new volume layout — see `docs/DEPLOYMENT.md` §3) — **never** the old PG16 volume or its old `.../data` mount path.
3. **Restore:** the PG16 dump was restored into the fresh, empty PG18 container via `pg_restore`. Row counts (`User`, `Organisation`, `Membership`, `AuditLog`) and the `_prisma_migrations` history table were compared before and after — identical in both cases (the project currently has 0 real users/orgs/memberships and 24 `AuditLog` rows from earlier testing; the procedure is the same regardless of data volume).
4. **New migration applied on top:** `20261125124136_enable_pgvector` was created and applied *after* the restore, so it appends cleanly to the existing (preserved) migration history rather than conflicting with it.
5. **Old database retained:** the original container was stopped (not removed); its volume (`clientos-ai_postgres_data`) and both backup files still exist on disk, untouched. **Not deleted — awaiting explicit approval**, per instruction.

### Docker / Coolify configuration
- `docker-compose.yml` (base) now defines **no Postgres service at all** — production uses a separately-provisioned Coolify-managed PostgreSQL 18 + pgvector instance via `DATABASE_URL`, so there's no duplicate/competing production Postgres container. Redis in the base file publishes no host port (reachable only from other containers on the compose network).
- `docker-compose.local.yml` (new file) adds the local `postgres` (`pgvector/pgvector:pg18`) service and republishes the existing local ports (`5433` Postgres, `6380` Redis) for host-side tooling (psql, Prisma Studio, redis-cli) — unchanged from before.
- `app`/`worker`/`migrate` read `DATABASE_URL`/`REDIS_URL` from the environment with no hardcoded database host in the base file; the local override supplies the local connection string. Verified via `docker compose -f docker-compose.yml config` (no `postgres` service, no Redis port published) and the merged local config (`-f docker-compose.yml -f docker-compose.local.yml config`) resolving correctly to the local Postgres/Redis.
- `pnpm docker:local` script added as shorthand for `docker compose -f docker-compose.yml -f docker-compose.local.yml`.
- `.github/workflows/ci.yml`'s ephemeral test-database service container also moved to `pgvector/pgvector:pg18`, with an explicit step asserting the extension is enabled — CI never touches a persistent volume or production database either way.

### Validation — all passed, against the restored PostgreSQL 18 + pgvector database
- ✅ Database connectivity (`/api/health` → `{"database":"ok","redis":"ok"}`)
- ✅ `prisma validate` (schema valid)
- ✅ Database migrations (`20261125105100_init` + new `20261125124136_enable_pgvector`, both applied; history preserved from the PG16 restore)
- ✅ pgvector extension availability (`pg_extension` shows `vector 0.8.7` enabled)
- ✅ Authentication (register + credentials sign-in against the new database)
- ✅ Organisation management (create org, create a second org, org switcher)
- ✅ Tenant isolation (cross-tenant org-switch attempt rejected with 403)
- ✅ Background worker connectivity (`[worker] EncifOne worker ready, listening on queue 'system'`, connected to the same Redis/Postgres)
- ✅ Automated tests (9/9 passing — unit + real-database integration)
- ✅ Linting (clean)
- ✅ Type checking (clean)
- ✅ Production Docker build (`pnpm docker:local up -d --build` — app/worker/migrate images build and run against PG18) and standalone `pnpm build` (clean)

### Not started (everything outside Phase 1 scope)

No CRM, sales, proposals, projects, finance, helpdesk, AI, or any other domain module exists yet — see `docs/MASTER_ROADMAP.md` Phase 2 onward. The dashboard, sidebar, and command palette intentionally show these as "Planned," not implemented.

## Pre-Phase-2 audit & production deployment hardening (complete)

Full record: `docs/DECISION_LOG.md` (2026-11-26 entry). Performed before any Phase 2 feature code, per the mandatory pre-development audit.

- **Git/branch reconciliation:** production branch is now `master` (not `main` — see Decision Log); `develop` fast-forwarded to include `master`'s one-ahead commit before starting.
- **Production deployment status:** a first Coolify deployment has been attempted and is accessible. It surfaced real issues, all now fixed and guarded against in `docs/DEPLOYMENT.md` §4: Coolify `env_file` fragility (removed — compose now uses only explicit `${VAR}` interpolation), a latent bug where the background worker would crash without `AUTH_SECRET`/`APP_URL` set (it imports the same env-validation module as the app), the Next.js standalone server binding to its container's own IP instead of `0.0.0.0` (fixed via `ENV HOSTNAME=0.0.0.0`), and explicit guidance on Coolify's database-network-isolation and reverse-proxy-domain-assignment behaviour.
- **Verified again post-hardening:** full local stack rebuild, `app` container `HEALTHCHECK` passes (confirmed bind address `0.0.0.0:3000` via `/proc/net/tcp`), worker starts cleanly, `/api/health` ok, lint/typecheck/tests (9/9) all pass.
- **Phase 1 feature completeness reconfirmed** before starting Phase 2: all four Phase 1 acceptance criteria above still hold; nothing was found to have regressed.

## Phase 1.5 — Production Infrastructure Hardening & Deployment Reliability (implementation complete; merged into `master` 2026-11-26; live-environment items pending)

Full record: `docs/DECISION_LOG.md` (2026-11-26 entries). Originally built on `feature/phase-1.5-infra-hardening`, based on `develop` (kept separate from `feature/phase-2.1-crm`'s in-progress CRM work, per instruction at the time). **Since merged into `master`** via the master-first consolidation (see the section below) — approved 2026-11-26. No Coolify deployment has been triggered yet and no production data has been touched; that remains blocked on live Coolify configuration the user must complete — see that section for exactly what's done vs. pending.

### Root causes confirmed and fixed
1. Next.js standalone binding to the container's own hostname instead of `0.0.0.0` — the fix existed on `develop` since Phase 1.1 but had never reached `master`/production (only unrelated direct "env" commits had). Re-confirmed via `/proc/net/tcp` inside a running container, before/after.
2. NextAuth v4 was never given an explicit `secret` (`src/lib/auth.ts`) — it was silently falling back to an unset `NEXTAUTH_SECRET`. Fixed.
3. `NEXTAUTH_URL` was never set — fixed via a code-level default from `APP_URL` (`src/lib/env.ts`), not a duplicated env var.
4. `PORT` was implicit — now explicit everywhere.

### What was built/changed (all verified locally, see below — not just written)
- Split health checks: `/api/health/live`, `/api/health/ready` (bounded 3s timeouts), `/api/health` kept as a backward-compatible alias.
- Worker heartbeat file + graceful `SIGTERM`/`SIGINT` handling (`src/workers/index.ts`).
- `Dockerfile`: explicit `PORT`, improved `HEALTHCHECK`s (app → `/api/health/ready`; worker → heartbeat freshness), non-root `node` user in both runtime stages, `GIT_SHA` build-arg baked into `/app/GIT_SHA` for version tracking.
- `docker-compose.yml`: `NODE_ENV`/`HOSTNAME`/`PORT` explicit at the compose level too; `deploy.resources.limits` per service; **`app`'s published host port removed** (moved to `docker-compose.local.yml` only) — see Decision Log for the evidence behind this change and what's still unverified about it.
- `.env.example` fully rewritten with a build-time/runtime/optional/dev-only/secret classification.
- `.gitattributes` (new) — forces LF on `prisma/migrations/**/*.sql` to stop `core.autocrlf` from silently breaking migration checksums (this had already happened twice — see Decision Log).
- `scripts/validate-env.sh`, `deploy-preflight.sh`, `deploy-verify.sh`, `diagnose-deployment.sh`, `check-migration-integrity.sh` — all non-destructive, none print secret values, all actually executed and their output verified during this work.
- `.github/workflows/ci.yml`: added `migration-integrity`, Compose config validation, `docker-multi-network-test` (reproduces the exact production incident), `docker-smoke-test` (runs the real production images end-to-end, including a full auth round trip).
- New docs: `docs/DEPLOYMENT_RUNBOOK.md`, `docs/TROUBLESHOOTING.md`, `docs/ROLLBACK.md`. Updated: `docs/DEPLOYMENT.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/ARCHITECTURE.md`, `docs/DECISION_LOG.md`, `CLAUDE.md` (rule 13, already added in an earlier pass this session).

### Validated (against the rebuilt local stack, after every change — not only at the end)
- ✅ `app` and `worker` containers both report Docker-`healthy` (confirmed the worker heartbeat mechanism actually works, not just that it doesn't crash).
- ✅ Bind address confirmed `0.0.0.0:3000` via `/proc/net/tcp` inside the container.
- ✅ All three health endpoints respond correctly (`/live`, `/ready`, legacy `/api/health`).
- ✅ Full auth round trip: register → sign in → session reflects the user → authenticated API call succeeds — with the explicit `secret` fix in place (this is what the `UnauthenticatedError`/`NEXTAUTH_URL` warning symptoms map to).
- ✅ Unauthenticated access to a protected page/API returns a clean redirect/401, never a 500.
- ✅ `scripts/check-migration-integrity.sh` tested against both a clean state (passes) and a deliberately tampered commit (correctly fails) — not just run once and assumed correct.
- ✅ `scripts/deploy-preflight.sh`, `deploy-verify.sh`, `diagnose-deployment.sh` all executed against the live local stack and their output reviewed, including a caught-and-fixed bug in the diagnostic script itself (a leftover buggy debug line) and in `validate-env.sh`'s HOSTNAME check (bash's own ambient `$HOSTNAME` leaking through when run on a bare host shell — fixed by adding `HOSTNAME=0.0.0.0`/`PORT=3000` to the local `.env`).
- ✅ Lint, typecheck, automated tests (9/9), local build, and full Docker stack build all pass.
- ✅ `GIT_SHA` build-arg confirmed to bake correctly (explicit value and the "unknown" default both tested).
- ✅ Resource limits confirmed applied (`docker inspect` shows the configured CPU/memory quotas on the running container).

### Explicitly NOT done, by instruction
- Not merged into `master` or `develop`. No Coolify deployment triggered. No production database touched, reset, or had data modified. No migration file deleted. No `master`/`develop` branch force-pushed or deleted. No `main` branch deleted (still exists, unused). No staging environment actually provisioned (designed only — `docs/DEPLOYMENT_RUNBOOK.md` §5). GitHub branch protection and Coolify's deploy-trigger scope were **not** configured directly (`gh` CLI unavailable in this environment) — exact manual steps documented instead.

### Pending — requires access to the live Coolify/production environment to verify
These cannot be confirmed from this working environment; `docs/DEPLOYMENT.md` §4.2 and `docs/DEPLOYMENT_RUNBOOK.md` §1 list them as explicit checklist items:
- Whether removing `app`'s published host port affects Coolify's ability to (re)assign its domain in the UI.
- Whether the "Connect to Predefined Network" + Internal URL guidance actually resolves the live database-connectivity issue (it matches Coolify's documented behaviour, but hasn't been tested against this project's actual Coolify instance).
- Whether Coolify's zero-downtime blue-green redeploy/rollback is actually demonstrated end-to-end (the documented *conditions* for it are now met — health check + no port mapping — but the behaviour itself hasn't been observed live; `docs/ROLLBACK.md` §7 is explicit that this isn't claimed yet).
- GitHub branch protection rules and Coolify's deploy-trigger scope (both require manual platform configuration).
- Whether `GIT_SHA` is actually wired into Coolify's build environment from the commit it deploys.

## Master-first Git workflow consolidation (2026-11-26, approved and merged into `master`)

Full record: `docs/DECISION_LOG.md`. Built on `integration/master-consolidation` (created from `master`), then merged into `master` (`--no-ff`, no force-push) once approved. **No default-branch change, no branches deleted, no Coolify deployment triggered, no production data touched** — those remain blocked on manual GitHub/Coolify configuration only the user can perform (see below).

### What this consolidated
- `develop`, `feature/phase-1.5-infra-hardening`, and `feature/phase-2.1-crm` merged into `integration/master-consolidation` (three merge commits; one conflict, in `docs/DECISION_LOG.md`, resolved by keeping all three entries). `main` confirmed to carry no unique commits beyond what `master` already has.
- Backup tags created before any merging: `backup/main-20261126`, `backup/master-20261126`, `backup/develop-20261126`, `backup/feature-phase-1.5-infra-hardening-20261126`, `backup/feature-phase-2.1-crm-20261126`. A further tag, `backup/master-pre-consolidation-20261126`, was created for `master`'s own tip immediately before merging `integration/master-consolidation` into it.

### Real CI bugs found and fixed (not pre-existing-knowledge — each root-caused from the actual GitHub Actions run via the public check-runs annotations API, then reproduced locally before fixing)
1. **`lint-and-typecheck` failure**: `src/app/layout.tsx` used Next's ambient `LayoutProps<"/">` type, generated only into the gitignored `.next/types/` directory by `next dev`/`next build` — CI's typecheck job never builds first, so a clean checkout genuinely lacks it (passed locally only because a prior `next dev` run had left it on disk). Fixed by typing the prop explicitly with `ReactNode` instead of depending on a generated file. Verified by removing `.next/types` locally and re-running `pnpm typecheck`/`pnpm build` clean.
2. **`migration-integrity` false positive**: confirmed to be exactly the already-diagnosed corrupted-file state — `origin/master`/`origin/develop` never received either prior checksum-incident fix. Resolved by the `checksums.json` manifest redesign (sourced from a live database's `_prisma_migrations` table, not from comparing against another branch).
3. **`docker-multi-network-test` failure**: initially suspected flaky, but reproduced locally and found to be a real logic bug — the port-binding check read `/proc/net/tcp`'s slot-index column instead of its local-address column, so it only ever passed by coincidence (when the app's LISTEN socket happened to be the first row) and could fail — as it did here — even when genuinely bound to `0.0.0.0:3000`, simply because a leftover connection from the job's own preceding health-check curls shifted row order. This is the exact regression check for the 502 Bad Gateway incident and was silently non-functional; fixed to parse the real address field, verified against real container output for both the old (fails) and new (passes) logic.

### Migration integrity — verified to actually protect, not just rubber-stamp
Per explicit instruction, manually tested (not just read) that `scripts/check-migration-integrity.sh` rejects tampering with an already-applied migration: (a) appending a byte to `20261125105100_init/migration.sql` → correctly fails; (b) deleting that migration's directory outright → **a real gap was found here**: the script only ever walked directories present on disk, so deleting an already-applied migration passed silently. Fixed by adding a pass that walks every name recorded in `checksums.json` and fails if its file no longer exists. Re-verified all three properties (tamper → fails, delete → fails, clean/restored → passes) after the fix.

### Git workflow simplified to master-first (`CLAUDE.md` §"Git workflow" rewritten)
`master` is now the single long-lived branch for both development and production. `main`/`develop` are kept, unused, as historical references — no new work targets them. `.github/workflows/ci.yml`'s push trigger is `[master]` only (the temporary `integration/master-consolidation` entry added mid-session purely to get a real CI signal without a `gh`-authenticated PR has been removed now that it's served its purpose).

### CI-gated production deployment added (not yet exercised against a live Coolify instance)
A `deploy` job in `.github/workflows/ci.yml`: runs only on a direct push to `master`, gated by `needs:` on every required job (lint/typecheck, migration-integrity, security, test, build, both Docker jobs), calls Coolify's deploy webhook via `curl` using two GitHub Actions secrets (`COOLIFY_WEBHOOK_URL`, `COOLIFY_WEBHOOK_TOKEN` — never printed, including the response body), and carries a `concurrency: { group: production-deploy, cancel-in-progress: false }` block so overlapping pushes queue their deployments instead of racing. Documented in `docs/DEPLOYMENT_RUNBOOK.md` §1.1–§1.2/§2: the exact secrets to add, and the exact Coolify-side change required (disable Coolify's own native "deploy on push" for this resource, since leaving it on alongside the webhook would cause two independent deployments per push). The webhook request shape (`GET` + `Authorization: Bearer`) matches Coolify's documented API but has **not been verified against this project's live Coolify instance** — flagged as pending the same way every other live-environment item in this file is.

### Status update (2026-11-26, approved)
**Merged into `master`** (merge commit, `--no-ff`, no force-push; backup tag `backup/master-pre-consolidation-20261126` on master's pre-merge tip). Still explicitly NOT done: the GitHub default branch has not been changed (requires repo-admin permissions this session doesn't have — manual steps provided to the user), no branch has been deleted, no Coolify deployment has been triggered (real or test — blocked on live Coolify credentials this session doesn't have), no production database has been touched, and no CI check was ever bypassed, disabled, or weakened — every failure found was root-caused and fixed in the check itself.

## Phase 2A — CRM & Sales Core + Premium UI/UX (reconciled 2026-11-26, Milestone A complete)

Full record: `docs/DECISION_LOG.md`. See `docs/MASTER_ROADMAP.md` "Phase 2A" for the reconciliation of Phase 2.1 + 2.2 + a new Activities module into one combined build, across 5 milestones (A–E).

### Milestone A — Audit and design foundation (complete)
- **Audit:** confirmed Phase 2.1's CRM schema (`Company`/`Contact`/`Lead`/`CustomFieldDefinition`/`CustomFieldValue`) existed with zero service layer, API, or UI — matching what was reported, verified against the actual repository rather than assumed.
- **Schema:** new migration `20261126182829_sales_pipeline_and_activities` — `Pipeline`/`PipelineStage`/`Opportunity`/`OpportunityStageHistory`/`Activity` + 5 enums. Purely additive; checksum recorded in `prisma/migrations/checksums.json`. See `docs/DATABASE_SCHEMA.md` §3–4 for the full model rationale.
- **Design system v2:** new palette + per-module accent tokens in `src/app/globals.css`; two tokens deepened one shade from their named swatch for WCAG AA contrast (checked by calculation — see `docs/DESIGN_SYSTEM.md` §2). Documented in full in `docs/DESIGN_SYSTEM.md`.
- **Navigation redesigned:** `src/components/app-shell/nav-config.ts`/`sidebar.tsx` — 6 groups (Overview/CRM/Sales/Work management/Intelligence/Administration), every planned item preserved with a Lucide icon; `/contacts`, `/companies`, `/leads`, `/deals` routes wired ahead of their UI (Milestone B/C).
- **Reusable Bento primitives:** `src/components/bento/bento-grid.tsx` (`BentoGrid`/`BentoCard`/`BentoEmptyState`) — structural layer, no dashboard data wiring yet (Milestone D).
- **React Three Fiber architecture:** `src/components/three/` — `useWebGLSupport`/`usePrefersReducedMotion` (`useSyncExternalStore`), `SceneErrorBoundary`, `SceneCanvas` (DPR-capped, fallback-first). Dependency compatibility (`@react-three/fiber@9.8.2`, `three@0.187.0`, `@react-three/drei@10.7.9` against React 19.3.0/Next 16.4.6) verified against the npm registry directly before installing, not assumed. No creative scene content yet (Milestone D). `@dnd-kit/core@6.3.1`/`sortable@10.0.0`/`utilities@3.2.2` also installed for Milestone C's Kanban board.
- **New shadcn primitives:** `tabs`, `popover`, `checkbox`, `switch`, `progress`, `alert`, `scroll-area`, `calendar`.
- **Validated:** lint, typecheck, `prisma validate`, migration-integrity, local production build all pass clean.

### Milestone B — CRM foundation (complete: Contacts, Companies, and Leads)
- **Capabilities:** `Capability.CRM_VIEW`/`CRM_MANAGE`/`CRM_DELETE` added to `src/core/permissions.ts`, wired into `ROLE_CAPABILITIES` for all 14 roles (sales-facing roles get view+manage, `SALES_MANAGER`/`ORGANISATION_ADMIN`/owner/platform-admin additionally get delete; client/contractor roles get none). Unit tests added.
- **Service layer** (`src/modules/crm/service.ts`, `schemas.ts`, `constants.ts`): `listContacts`/`getContact`/`createContact`/`updateContact`/`archiveContact` and the equivalent for `Company` — every function takes the already-verified `ActiveMembership` first, checks `roleHasCapability`, scopes every query by `organisationId`, verifies a cross-tenant `companyId`/`ownerId`/`parentCompanyId` is rejected (not just ignored) before linking it to a record, and writes an audit log entry. Archive is a soft delete (`status: ARCHIVED` + `deletedAt`) — no hard delete exists yet (CRM_DELETE is reserved for that, not yet built).
- **API routes:** `app/api/v1/{contacts,companies}/route.ts` (list with search/status/owner/company/tag filters + pagination, create) and `[id]/route.ts` (get, update, archive-via-DELETE). New `parseQuery` helper and a shared `NotFoundError` (→ 404) added to `src/lib/api.ts`.
- **UI:** `/contacts` and `/companies` — searchable (debounced), filterable, paginated data tables with skeleton loading and an empty state (never fabricated rows), a quick-create dialog (React Hook Form + Zod, re-using the server schemas' shape), status badges, avatar initials, and company-contact/opportunity counts.
- **Tests:** `tests/integration/crm-tenant-isolation.test.ts` — cross-org list/get rejection via a direct API-equivalent call (not just UI-level), cross-org `companyId`/`ownerId` linking rejection, permission denial for a role with no CRM capability, archive-is-soft-delete, audit log written on update. 17/17 tests passing (9 original + 8 new).
- **Verified live, not just typechecked:** ran the dev server and exercised the actual HTTP flow — register → sign in → create company → create a contact linked to it → search finds it → a second organisation's contact list returns empty (cannot see the first org's data) → both `/contacts` and `/companies` pages render 200 for an authenticated user.
- **Deliberately deferred within Milestone B/C** (not silently dropped — flagged so scope stays honest): contact/company detail pages with a full profile + activity timeline, tags UI, CSV import/export, duplicate detection/merge, bulk operations, communication-history integration. These are real, substantial features queued as the next slices, not abandoned.

- **Leads:** `listLeads`/`getLead`/`createLead`/`updateLead`/`archiveLead`/`convertLead` (`src/modules/crm/service.ts`), `app/api/v1/leads/route.ts` + `[id]/route.ts` + `[id]/convert/route.ts`, `/leads` UI page (list/search/filter/pagination/quick-create, a "Convert" action per row). `convertLead` runs in one `prisma.$transaction`: links to an existing Company/Contact if an id is given (verified same-tenant) or creates one from the lead's free-text `companyName`/`firstName`/`lastName`/`email`/`phone` if none exists yet, then marks the lead `CONVERTED` with `convertedAt` set — never leaves a partial conversion behind. Reassigning a lead's owner writes a `LeadOwnershipHistory` row (the model already existed in schema, unused until now). `Lead.score` is displayed as-is where present (a plain number, never fabricated) — real AI scoring is Phase 2.8.
- **Tests:** `tests/integration/lead-conversion.test.ts` — tenant isolation (list/get, cross-org company/contact linking rejected), conversion creates real records and is rejected on a second attempt, converting with an explicit id links instead of duplicating, owner reassignment writes history. 22/22 tests passing total.
- **Verified live:** full register → sign in → create lead → list → convert → company+contact created and linked → company's contact count reflects it → `/leads` renders 200.

Milestone B is complete.

### Milestone C — Sales pipeline + Activities (complete)
- **`src/modules/sales/`** (new, parallel to `crm/`): `listPipelines`/`createPipeline`/`ensureDefaultPipeline` (bootstraps a sensible default pipeline + 6 stages — including isWon/isLost-flagged Won/Lost columns — the first time an org touches sales; idempotent) and `listOpportunities`/`getOpportunity`/`createOpportunity`/`updateOpportunity`/`archiveOpportunity`/`moveOpportunity`. Deliberately reuses `Capability.CRM_VIEW`/`CRM_MANAGE` rather than adding `SALES_*` capabilities — documented as a deliberate choice in the module's header comment, not an oversight.
- **`moveOpportunity`** is the Kanban drag-drop persistence endpoint. Its contract was corrected before any UI was built on it: it takes `orderedIds` (the destination column's full order after the move) and reindexes every card in it, not just the dragged one — the original `{stageId, position}` contract only ever set the dragged card's position, which would have left sibling cards with colliding/undefined positions after repeated drags. Caught and fixed via a dedicated test asserting the sibling's position too.
- Sets `status`/`wonAt`/`lostAt`/`wonReason`/`lostReason` from the target stage's `isWon`/`isLost` flags, clearing them on a move back to a normal stage (a dragged-back card reopens the deal), and writes `OpportunityStageHistory` only when the stage actually changed.
- **Routes:** `app/api/v1/pipelines/route.ts` (`?ensureDefault=true`), `app/api/v1/opportunities/route.ts` + `[id]/route.ts` + `[id]/move/route.ts`.
- **UI:** `/deals` — a real `@dnd-kit` Kanban board, columns per pipeline stage, draggable cards (name, minor-unit-formatted value via `Intl.NumberFormat` — never float arithmetic on the stored integer, per CLAUDE.md rule 3 — owner avatar, probability badge), optimistic cross-column drag with rollback-and-toast on a failed persist, a `DragOverlay` for the dragged card, keyboard-sortable for accessibility. Local board state resyncs from the server query via React's documented render-time pattern (compare-and-update during render) rather than `useEffect`+`setState`, avoiding an extra commit — caught by `eslint-plugin-react-hooks`'s `set-state-in-effect` rule twice this session (Milestone A's WebGL hooks, now here) and fixed at the root both times, not suppressed.
- **Tests:** `tests/integration/sales-pipeline.test.ts` — pipeline bootstrap is idempotent, tenant isolation on list/get and on creating against another org's pipeline/stage, stage move sets WON/LOST fields only entering a flagged stage and writes history, reopening clears those fields, a same-stage reorder writes no history row but does reindex the sibling's position. 28/28 tests passing.
- **Verified live** (dev server, not just typechecked): pipeline bootstrap → create two deals in one stage → call the exact move endpoint the UI's `onDragEnd` calls → destination/source columns both correct → `/deals` renders 200. Drag-and-drop itself (pointer events) can't be exercised without a browser in this environment — flagged, not glossed over.
- **Deal creation:** `/deals`'s "New deal" is a real dialog (React Hook Form + Zod), not a placeholder — collects a whole-currency-units value and converts it to a minor-unit integer once at the UI boundary (verified live: 1500.50 → exactly 150050, never a float).
- **Activities** (`src/modules/activities/`, new module, parallel to `crm/`/`sales/`): one polymorphic model (`entityType`/`entityId` — `COMPANY`/`CONTACT`/`LEAD`/`OPPORTUNITY`) per `prisma/schema.prisma`'s Phase 2A design. `createActivity` resolves and tenant-checks the polymorphic entity against the right table based on `entityType` (never trusts `entityId` as a valid same-tenant reference just because it's a plausible id) and derives status automatically: a logged `CALL`/`MEETING`/`EMAIL`/`NOTE` with no `dueAt` is created `COMPLETED`; a `TASK` is created `OPEN`. `completeActivity` is a thin wrapper over `updateActivity`. Reuses `CRM_VIEW`/`CRM_MANAGE`, same reasoning as the sales module.
- **Routes:** `app/api/v1/activities/route.ts` + `[id]/route.ts` + `[id]/complete/route.ts`.
- **Reusable timeline component:** `src/components/activities/activity-timeline.tsx` — log-activity form (type selector, subject, conditional due-date for tasks), a vertical timeline with per-type icons, due/status badges, and a "Mark complete" action. Not mounted on any page yet — contact/company/opportunity detail pages are still deferred (documented in Milestone B) — verified instead via direct API calls against the live dev server (log a note → auto-completed; create a task → open; complete it → completed; list reflects both).
- **Tests:** `tests/integration/activities.test.ts` — creation semantics (note auto-completes, task stays open with its due date), cross-org entity-attachment rejected, cross-org activity list/get rejected, non-existent entity id rejected, complete sets `completedAt`. 34/34 tests passing total.

Milestone C is complete.

### Milestone D — Real-data dashboard (complete); 3D hero/orb and auth-page visuals not yet started
- **`src/modules/dashboard/service.ts`** (new): `getDashboardSummary(acting)` — every figure a real, tenant-scoped aggregate query (contact/company/active-lead/open-opportunity counts, pipeline value and a probability-weighted forecast computed from each open opportunity's own probability override or its stage's default, lead conversion rate, recent activity, upcoming follow-ups, overdue task count, leads grouped by source) — never a hardcoded or fabricated number (CLAUDE.md rule 4).
- **`/dashboard`** rewired: the existing org-info cards (member count, currency, created date) preserved; a new Bento section (`BentoGrid`/`BentoCard` from Milestone A) added below with 8 KPI cards, a Recharts lead-source bar chart (`src/components/dashboard/lead-source-chart.tsx`), recent-activity and upcoming-follow-ups panels, an overdue-tasks indicator, and an explicitly-labelled "AI insights — not yet configured" panel (no fabricated AI output). The stale "Sales pipeline value — Phase 2... not available yet" placeholder was removed now that it's real; MRR/health-scores/AI-briefing placeholders remain, since those phases haven't shipped.
- **`src/lib/money.ts`** (new): `formatMoneyMinor` extracted as a shared helper once a second call site (the dashboard) needed the same minor-unit-to-display formatting `/deals` already had inline.
- **Verified live, not just typechecked:** dashboard renders 200 with zero data (every widget shows its honest empty state) and again after populating a contact/lead/opportunity/overdue task — the HTML was inspected directly and shows the real computed figures (e.g. a 500000-minor-unit opportunity renders as "£5,000.00"; one overdue task renders as "1").
- **Note on process, not product:** mid-build, an external auto-commit (not any of my own `git commit` calls — see `docs/DECISION_LOG.md`) pushed an in-progress snapshot of this work to `master` before a Recharts typing fix was in place; CI's `lint-and-typecheck` job correctly caught it and blocked `build`/`deploy` from running on that commit, exactly as the CI-gated deploy design is meant to. Fixed forward in the very next commit.
- **React Three Fiber creative content**, built on the Milestone A architecture:
  - **Landing-page hero** (`src/components/three/scenes/hero-network-scene.tsx` + `hero-scene.tsx`, wired into `src/app/page.tsx`): five module-coloured nodes orbiting a wireframe "AI core," connecting lines, ambient particles (`@react-three/drei`'s `Sparkles`), slow auto-rotation plus pointer-parallax. Positioned `absolute -z-10` behind the hero text with a radial scrim over it, so the CTA/headline stay fully readable — confirmed by inspecting the rendered page, not just the CSS. The static fallback (an SVG with the same node/line layout, zero motion) is what the server actually renders on first paint, since `useWebGLSupport`'s server snapshot is `null` — confirmed directly: the server-rendered HTML for `/` contains the fallback SVG's markup (`radialGradient`/`hero-fallback-core`) alongside the "Get started" CTA.
  - **Dashboard AI-orb** (`src/components/three/scenes/ai-orb-scene.tsx` + `ai-orb.tsx`): a small (16×16) distorted, pulsing icosahedron (`@react-three/drei`'s `MeshDistortMaterial`) next to the AI insights panel's existing "not yet configured" text — purely decorative, never implying a real insight is behind it. Static fallback is a CSS radial-gradient circle.
  - **New dependency:** `@types/three@0.187.0` (dev) — `three` itself ships no bundled type declarations in this version, caught by `tsc` immediately when the first scene file was added.
  - **Verified:** lint/typecheck/build clean; the fallback-renders-correctly claim is grounded in the actual SSR output (confirmed via curl against the dev server) rather than just reading the conditional, since `prefers-reduced-motion`/no-WebGL and the SSR case both resolve through the identical `webglSupported !== true` branch in `SceneCanvas`. Pointer-driven interaction itself (the parallax, actual drag of a mouse) can't be exercised without a real browser in this environment — flagged, not glossed over, same documented limitation as the Kanban board's drag-and-drop.
- **Not yet started within Milestone D:** auth-page visual polish (lower priority per the kickoff brief — only reached if time remains).

### Milestone E — Final QA pass and documentation sweep (complete)
- **Clean-state validation re-run:** lint, typecheck, full test suite (34/34), production build, migration-integrity — all from a fresh `.next` — pass clean. Tenant isolation and role-based access are exercised by the existing integration suites (`tests/integration/{tenant-isolation,crm-tenant-isolation,lead-conversion,sales-pipeline,activities}.test.ts`, `tests/unit/permissions.test.ts`), confirmed passing as part of this run rather than re-derived.
- **Light/dark mode:** verified structurally, not visually (no browser in this environment) — every colour token in `src/app/globals.css`'s `:root` has a `.dark` counterpart (41 light tokens; the one exception, `--radius`, is a shape token correctly shared across themes, not a gap).
- **Responsiveness:** partially verified, not fully — honestly, not glossed over. The shared `Table` primitive (`src/components/ui/table.tsx`) already wraps itself in `overflow-x-auto`, so the Contacts/Companies/Leads tables can't break the page layout on a narrow viewport even though those three pages themselves use no responsive (`sm:`/`lg:`) classes of their own. The dashboard's `BentoGrid` is responsive (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). The app shell's sidebar already collapses below `md:` (pre-existing Phase 1 behaviour, unchanged this session) with no mobile nav replacement — a known, pre-existing gap, not introduced here. Actual narrow-viewport visual polish (dialog sizing, header wrapping) has not been seen rendered — there is no browser available to confirm it.
- **WebGL-disabled fallback:** already verified concretely in the Milestone D 3D slice (direct inspection of server-rendered HTML for both `/` and `/dashboard` showing the real fallback markup) — not re-done here.
- **`docs/CRM_USER_GUIDE.md`** (new): task-oriented guide covering contacts, companies, lead capture/conversion, the deals Kanban board, activities (noting it's not mounted on any page yet), and the dashboard — with an explicit "what's deliberately not here yet" section so nothing reads as an oversight.
- **Documentation consistency sweep:** spot-checked `docs/DATABASE_SCHEMA.md`'s CRM/Sales sections against the actual `prisma/schema.prisma` (model count and implemented/not-yet-built annotations both still accurate); updated `README.md`'s stale "Phase 2 is on hold pending explicit approval" line and added the new guide to its docs table; updated `docs/MASTER_ROADMAP.md`'s Phase 2A line to reflect Milestones A–D complete.

### Not yet started
Auth-page visual polish (optional, lower priority — the kickoff brief's own sequencing never required it before Milestone E).

## Phase 2A.1 — Premium "Intelligent Workspace" UI/UX transformation (complete, merged into `master`)

Built on `feature/phase-2a1-ui-transformation`, merged into `master` by the repository owner directly (commit `f17b17f`, CI-green on all 7 required jobs) — not pushed by this session. Scope: refine Phase 2A's UI into the premium design system described in that phase's kickoff brief, without adding new domain functionality.

- Fixed a real production bug: `--font-sans: var(--font-sans)` self-referenced in `globals.css` instead of `var(--font-geist-sans)`, silently falling back to the browser's serif default. Caught by inspecting actual compiled CSS output, not just source.
- Design system v3: Midnight/Deep Navy palette, Emerald primary (with a dark foreground for AA contrast, calculated not assumed), module accent tokens, `.glass-panel`/`.gradient-border`/`.shadow-elevated` utilities, a `.theme-client-portal` variant (its own AA-corrected primary colour) — this is what Milestone 5a's public proposal page now uses.
- App shell redesign: icon-rail-collapsible sidebar, mobile `Sheet` drawer nav, breadcrumbs, an honestly-empty notification centre popover.
- `BentoGrid`/`BentoCard` widened to a true 12-column grid (`colSpan` 3/4/6/8/12) with an optional `glass` variant.
- Dashboard rebuilt as a 12-col Bento layout: personalised hero, one AI-orb canvas, 8 KPI cards, a new pipeline-by-stage chart, lead-source chart, recent activity, combined priority actions (later replaced by the real Action Centre — see Phase 2B below), quick actions, an honestly-labelled "AI insights — not configured" panel.
- React Three Fiber scenes recoloured to the v3 palette; the dashboard orb became a small pulsing "energy core" (icosahedron + two pointer-reactive orbital rings + `Sparkles`).
- `ModulePreviewCard` (new, reusable) replaces duplicated markup across the sidebar's "planned module" rows.
- Full local Docker validation (deps/app/worker builds, smoke test with a real auth round trip, multi-network binding test) — this work was never pushed to `master` from this session, so CI only ran on it after the owner's own merge.

## Phase 2B — CRM/Sales completion (this session, 2026-11-27; all commits local to `master`, not yet pushed — see "Git state" below)

Covers roadmap items 2.1 (remainder), 2.3, 2.4, 2.5, and the deterministic half of 2.8 — see `docs/MASTER_ROADMAP.md` §"Phase 2" for exact subphase numbering. **2.6 (contracts/e-signature) and the real Stripe-gated side of 2.7 (payments) are explicitly NOT built** — see "Deliberately deferred / explicitly not done" below. Eight commits, each independently typechecked/linted/tested/built and smoke-tested against the local dev server + real Postgres before the next one started; none pushed to `origin/master` — this project's git workflow (`CLAUDE.md` §"Git workflow", and the explicit instruction this slice of work was done under) has the repository owner run `git push origin master` manually.

### Milestone 4a — Client 360 foundation, Service Catalogue, Proposals (schema + service + API)
- New migration `20261126235912_client_lifecycle_catalogue_proposals_views` — purely additive (`Client`, `ClientLifecycleHistory`, `ServiceItem` + `ServiceItemPriceHistory`, `Proposal` + `ProposalVersion` + `ProposalLine`, `SavedView`). Checksum recorded.
- **2.3 Client 360 (workspace/record only — portal access is still Phase 3, unchanged):** `src/modules/clients/`. A `Client` record is created automatically when an `Opportunity` enters an `isWon` pipeline stage (`ensureClientFromWonOpportunity`, called from `moveOpportunity`) — **this is a deliberate pragmatic substitute for 2.7's real conversion gate**, since no payment/contract-gated conversion flow exists yet. Idempotent (an opportunity can only ever originate one `Client`, enforced by a unique constraint) and documented in code/commit messages as an adaptation, not a silent scope change.
- **2.4 Service Catalogue:** `src/modules/catalogue/`. Every price change inserts into `ServiceItemPriceHistory` rather than overwriting the current price — a proposal line copied at an earlier price can never silently drift.
- **2.5 Proposals:** `src/modules/proposals/`. Versioned (a new version is how a sent proposal is "edited" — the previous version's lines are never mutated), a secure opaque public-link token (never the record's own id), and the public/unauthenticated `getProposalByPublicToken`/`respondToPublicProposal` functions. **Real bug found and fixed**: the public-view function returned a stale pre-update object after flipping `SENT`→`VIEWED`, so a client's first open would never show the status change — fixed to return the post-update state, re-verified live.
- `tests/integration/clients-and-proposals.test.ts` — tenant isolation, idempotent Client creation, price-history snapshotting, the public-link viewed/responded/tampered-token paths.

### Milestone 4b — Deterministic lead scoring, Action Centre (the non-AI-provider-dependent half of 2.8)
- `src/modules/intelligence/lead-scoring.ts`: `calculateLeadScore` — explainable, rule-based (email/phone/company present, high-value source, priority, estimated value, recency, next-follow-up set), capped at 100, returns the contributing factors alongside the score. No protected characteristic is ever a factor (asserted by test). This is the "default to transparent statistical methods" fallback `docs/AI_ARCHITECTURE.md` itself prescribes when no AI provider is configured — confirmed no AI gateway/provider exists in this codebase before building this, rather than assuming it.
- Wired into `createLead`/`updateLead` (`src/modules/crm/service.ts`) — every lead's `score` field is now real and live-computed, not a placeholder.
- `src/modules/intelligence/action-centre.ts`: `getActionCentreItems` — overdue follow-ups, leads awaiting contact, stalled opportunities (no activity + past a staleness cutoff), deals closing soon, unassigned tasks — every item a real tenant-scoped query result, no fabricated urgency. A dead-link bug (linking to a non-existent per-activity detail page) was caught before shipping and fixed to link to the relevant list page instead.
- `tests/unit/lead-scoring.test.ts`.

### Milestone 4c — Advanced CRM segmentation (2.1 remainder: dedup/merge, CSV import/export, bulk actions, saved views)
- `src/lib/csv.ts` — a minimal hand-written RFC4180 parser/writer (no new dependency) whose writer guards every exported cell against CSV formula injection (OWASP's leading-apostrophe mitigation for `=`/`+`/`-`/`@`/tab/CR-prefixed values) — the one explicit security item from the brief's §6 that was addressed concretely rather than deferred.
- Contacts: bulk archive/reassign-owner/add-tag (every bulk op re-scopes to `organisationId` server-side — an id for another tenant silently has no effect, never acted on), email-based duplicate detection (read-only), and a safe merge (re-points activities/leads/opportunities/clients/proposals from the loser to the survivor inside one transaction, unions tags/emails, archives — never hard-deletes — the loser).
- CSV import validates every row independently (bad rows skipped and reported with a row number + reason, never silently dropped or fabricated); export is formula-injection-safe.
- Leads: the same bulk archive/reassign pattern, writing `LeadOwnershipHistory` on reassignment like the existing single-lead path.
- `SavedView` service/API (`src/modules/views/`) — the model existed unused since the 4a migration. Org-wide ("shared") views require `CRM_MANAGE`; private views are visible only to their owner; `isDefault` is exclusive per (org, entityType, ownerId).
- **Real bug found by the new tests, not shipped**: `bulkAddContactTag` reported `affectedCount` as the full requested id list instead of the subset actually updated (contacts that already had the tag were still counted) — fixed, re-verified.
- `tests/integration/crm-segmentation.test.ts`.

### Milestone 4d — Client 360 workspace UI, Clients list UI
- `/clients` (search, lifecycle-stage filter, quick-create) and `/clients/[id]` — the Client 360 workspace itself: Bento overview (company/contact/owner/tags/notes/originating deal), lifecycle-history timeline, related deals, related activity, and an in-page lifecycle-stage transition control. **This is the first per-record detail page in the product** — Contacts/Companies/Leads/Opportunities are still list-only (see "Known limitations" below).
- `nav-config.ts`: "Clients" now has a real `href`; the redundant separate "Client 360" placeholder nav item was removed (it was never a distinct destination).

### Milestone 5a — Service Catalogue UI, Proposals UI, public (client-facing) proposal page
- `/service-catalogue`: list, quick-create, a "Change price" dialog that always goes through the price-history endpoint, a "History" dialog showing every past price snapshot.
- `/proposals`: list with a computed total (summed from the latest version's lines), multi-line quick-create (`useFieldArray`), inline status change, "Copy public link."
- `/proposal/[token]` (outside the `(app)` route group — no sidebar, no session): the unauthenticated client-facing proposal view, wrapped in the `.theme-client-portal` palette from Phase 2A.1. Security is the opaque token itself, not a session check. This is a narrow, genuinely-finished slice of what would eventually be the full Phase 3 client portal — not a preview of it.
- Numeric form fields (price, quantity) follow the plain-string + regex pattern already established in `deals/page.tsx`'s `valueMajor` field, not `z.coerce.number()` — avoids a resolver input/output type mismatch with react-hook-form (hit and fixed during this slice).

### Milestone 5b — Wired the real Action Centre into the dashboard
Replaced the dashboard's old "Priority actions" card (overdue tasks + upcoming follow-ups only, computed independently inside `dashboard/service.ts`) with "Needs your attention," backed by Milestone 4b's `getActionCentreItems` — the richer, already-tested signal set. This had been built with no UI consumer since 4b; closed here.

### Milestone 5c — Wired CSV import/export, bulk actions, dedupe/merge into the Contacts page
Row selection + bulk action bar (archive/reassign/tag), an "Import CSV" dialog (paste or file, shows real per-row error messages), "Export CSV" (plain anchor to the download endpoint — no client JS needed), "Find duplicates" (lists email-matched groups, merges a group into its first contact). Same gap pattern as 5b — the Milestone 4c backend had no UI consumer until this slice.

### Milestone 5d — Bulk actions and a real score breakdown on the Leads page
Row selection + bulk action bar (reusing the Milestone 4c lead endpoints). The lead score is now clickable, opening the real factor breakdown from `GET /api/v1/leads/[id]/score`. Replaced a comment left over from before Milestone 4b shipped real scoring ("Schema foundation only — real AI scoring is Phase 2.8") that had become inaccurate.

### Verification discipline applied to every milestone above
`pnpm typecheck` / `pnpm lint` / `pnpm test` (53/53 passing — 34 pre-existing + 19 new this session) / `pnpm build` all run and passing after each milestone, plus `scripts/check-migration-integrity.sh` (only Milestone 4a actually changed the schema; every later milestone re-ran it anyway as discipline). Every new API flow was additionally exercised live against the running dev server + a real local Postgres database with a real registered user and session cookie — not just unit-tested — including the fully unauthenticated public-proposal accept/decline path. Each milestone was committed to local `master` individually with a commit message naming what was built, what was verified, and any bug found/fixed in that slice.

### Deliberately deferred / explicitly not done (not silently dropped)
- **2.6 — Contracts & e-signature:** not started. No `Contract` model, no signing provider abstraction.
- **Campaign management, workflow automation, multi-channel communication history, the full client-facing portal:** out of Phase 2 scope per `docs/MASTER_ROADMAP.md` (Phase 13, Phase 8, Phase 6, Phase 3 respectively) — not implemented, per the explicit instruction not to prematurely build later-phase modules.
- **No browser is available in this working environment.** Every UI claim in this document is grounded in: a successful `pnpm build`, server-rendered HTML inspected directly via `curl` (confirmed real headings/content render, confirmed no actual error-boundary output despite the word "error" appearing harmlessly in Next's bundled error-boundary script), and real HTTP round trips against the backend each page calls — extended in Phase 2C below to include the actual production Docker images, not just the dev server. Actual pointer/keyboard interaction, responsive layout at specific breakpoints, and visual/colour-contrast review have not been seen rendered.

### Git state as of the end of Phase 2B
Eight commits ahead of `origin/master` on local `master` (`62fd57a` through `165d964`) at the time this section was written — superseded by Phase 2C below, none of it pushed yet either.

## Phase 2C — Contracts/e-signature, Stripe-gated conversion, AI gateway, security & accessibility hardening, Docker validation (2026-11-27, continuing the same session; all commits local to `master`, not pushed)

Closes every item the Phase 2B section above listed as deferred or not yet done — **Companies now has the same bulk-action treatment as Contacts/Leads, Saved Views has a UI consumer on all three CRM list pages, sales-velocity/stage-duration analytics are built, and a real security + accessibility pass was done** (see below for exactly what each covers and doesn't). Twelve further commits (`25d1e96` through `18d267a`), each independently typechecked/linted/tested/built and smoke-tested, several against the actual production Docker images.

### Milestones 6a–6b — closing the Phase 2B gap list
- **6a — Sales velocity analytics**: `src/modules/sales/analytics.ts`'s `getSalesVelocityMetrics` reconstructs each opportunity's full stage timeline from `OpportunityStageHistory` (the timeline's first segment is anchored on the first history row's `fromStageId` plus the opportunity's own `createdAt`, since `createOpportunity` itself writes no history row for the initial placement) and computes, per pipeline stage, the average time every deal that passed through it spent there. Separately computes average days-to-won/days-to-lost, and a stalled-deal count/average-days-stalled using the exact constant (`STALLED_DAYS`, now exported) the Action Centre already uses, so "stalled" means the same thing in both places. Surfaced on the dashboard as a new "Sales velocity & stage duration" Bento card (per-stage bar list + cycle-length summary + stalled count), with an honest empty state for an org with no stage history yet.
- **6b — Saved Views UI on Companies and Leads**: the exact "Views" dropdown + "Save current view" dialog pattern Contacts got in Milestone 5f, now on all three CRM list pages SavedView's `entityType` enum supports (Opportunities/deals is Kanban-only, not a filterable list, so a saved "view" doesn't map onto it the same way — the one entity type intentionally left without one).
- **Companies bulk archive/reassign**: `bulkArchiveCompanies`/`bulkReassignCompanyOwner` + the same row-selection/bulk-action-bar UI Contacts/Leads already had.

### Phase 2.6 — Contracts, templates, and e-signature (backend + UI)
New migration `20261127064752_contracts_esignature_payments_webhooks` (bundled with 2.7's schema — see below; purely additive, checksum recorded).
- `ContractTemplate`/`Contract`/`ContractVersion` (versioned exactly like `Proposal` — a new version is how a sent contract is "edited," never mutating a prior one) and `SignatureRequest`.
- **No real e-signature vendor is named anywhere in this project** (`.env.example`'s `ESIGNATURE_API_KEY` is explicitly "vendor TBD") — `src/modules/contracts/esignature-provider.ts` defines an `ESignatureProvider` interface with exactly one implementation, `MockESignatureProvider`, which makes no network call at all. The actual signing experience is this app's own public contract page (`/contract/[token]`, mirroring the already-shipped public Proposal flow: unauthenticated, secured by an opaque token, never a session). HMAC-SHA256 signature verification (keyed on the already-required `AUTH_SECRET` — no new secret) and idempotent webhook processing (`POST /api/v1/webhooks/esignature-mock`, deduped via a new shared `IncomingWebhookEvent` table) exist to exercise what a real vendor's webhook delivery would need to pass through — honestly presented as internal/mock, never claimed as a working vendor integration.
- Full REST surface (`contract-templates`, `contracts`, the public view/sign/decline routes) and a matching UI: `/contracts` (list, create from a template or direct content, send-for-signature, copy public link) and `/contract/[token]` (the public signing page, `.theme-client-portal` palette, typed-name signature).
- `tests/integration/contracts-esignature.test.ts`: tenant isolation, the full SENT→VIEWED→SIGNED lifecycle, decline, a tampered/missing webhook signature rejected, a valid webhook processed exactly once.

### Phase 2.7 — Stripe-gated conversion (backend + UI)
Same migration as above — `Payment`, `IncomingWebhookEvent`, and two new `Organisation` flags (`conversionRequiresContract`/`conversionRequiresPayment`, both default `false`).
- Added the `stripe` SDK — explicitly named in `docs/ARCHITECTURE.md`'s stack, unlike the e-signature vendor. `src/modules/payments/stripe-provider.ts` wraps it (test-mode `createPaymentIntent` with a caller-supplied idempotency key passed as a Stripe request option — a retried request can never create two intents — and `verifyStripeWebhookSignature` via Stripe's own SDK verification); both throw a typed "not configured" error when `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` are absent (the default here), mirroring `src/lib/auth.ts`'s conditional Google OAuth registration rather than crashing at import time.
- `src/modules/sales/conversion.ts`'s `attemptGatedConversion` is the single decision point — deliberately its own module (it depends on the clients/contracts/payments service modules; none of them depend back on it, avoiding a circular import). For the default case (both gates off) it still runs inside `moveOpportunity`'s own transaction, so the pre-existing "Won stage entered → Client exists, atomically" guarantee is **unchanged** for every org that hasn't opted into gating — verified by a dedicated regression test, not just asserted.
- `/members` ("Organisation Settings") gained a "Lead-to-client conversion rules" card (two switches) and an "AI configuration" card (see 2.8).
- `tests/integration/payments-gating.test.ts`: mocks `stripe-provider.ts` entirely (no real network call) — idempotency, webhook signature rejection + exactly-once processing + failure-reason capture, the payment gate and the contract gate each deferring Client creation until satisfied, and the critical regression check that ungated orgs are unaffected.
- **Smoke-tested against a REAL (deliberately invalid) Anthropic key in the 2.8 section below, and against the real Stripe-shaped webhook flow via the mocked test suite** — no live Stripe test-mode credentials exist in this environment, so the actual Stripe sandbox itself has not been exercised; see "Known limitations."

### Phase 2.8 — AI gateway, org-scoped configuration, lead/deal/client intelligence (backend + UI)
A deliberately narrow, sales-context pull-forward (`docs/MASTER_ROADMAP.md` 2.8) from the full agent framework `docs/AI_ARCHITECTURE.md` describes. **That framework — autonomy levels, a tool registry, RAG/knowledge-base retrieval, the AI Command Centre, scheduled/triggered agents — remains entirely unbuilt.** What exists:
- `src/lib/crypto.ts`: AES-256-GCM encrypt/decrypt for secrets at rest, keyed from `AUTH_SECRET` (no new secret). A tampered ciphertext fails to decrypt rather than returning garbage.
- `src/lib/ai-gateway/`: the single call-out point every AI feature uses. One real adapter (`AnthropicAdapter`, using `@anthropic-ai/sdk` — both named in `docs/ARCHITECTURE.md`/`.env.example`'s `AI_DEFAULT_PROVIDER`); `resolveAIConfig` **never sends an org's data to a provider unless that org has explicitly enabled AI** with a provider chosen — never inferred from a platform-level key merely existing (`docs/AI_ARCHITECTURE.md` §10). Every call, success or failure, is logged to a new `AIUsageLog` table; a provider failure is caught and logged, never thrown.
- `src/modules/ai/intelligence.ts`: `getLeadQualification`, `getDealRiskAssessment` (a real rule-based risk level — no activity logged, or an expected close date that's passed/imminent — not just an AI-only answer), `getNextBestActions` (LEAD/OPPORTUNITY/CLIENT), `getClientSummary`. Every one returns its deterministic, explainable result unconditionally, plus an `ai` field that's `null` when AI isn't configured/enabled or the call failed — never a fabricated narrative in its place.
- UI: an "AI configuration" card on `/members` (provider select — only Anthropic is actually selectable, others show "coming soon" rather than silently doing nothing; a write-only API-key field, never shown again once saved; an enable switch; an all-time usage summary), the Leads score-breakdown dialog now shows an AI qualification note when available, and the Client 360 page has a new "Relationship summary" card.
- `tests/unit/crypto.test.ts`, `tests/integration/ai-intelligence.test.ts`: encryption round-trip + tamper detection; config never leaks the key and isolates across tenants; the gateway's three paths (disabled → null/no log, enabled+success → result+log, enabled+failure → null+failure log) via a mocked adapter; every intelligence function's deterministic baseline.
- **Smoke-tested against the real, live Anthropic API** (not just mocks) with a deliberately invalid key: the request genuinely reaches `api.anthropic.com`, gets a real `401 invalid x-api-key`, and that exact error is caught, logged to `AIUsageLog`, and surfaces as `ai: null` while the deterministic result is still returned — confirming the integration is correctly wired end-to-end, even though no real (valid) provider key has ever been used against it in this environment.

### Security audit (brief §6's requirement) — a background pass over every Phase 2B/2C module
Findings, and what was done about each:
- **No rate limiting anywhere in the codebase** (`docs/SECURITY.md` commits to a "Redis token bucket" that had never actually been built) — the most actionable finding, newly relevant because this session added unauthenticated public sign/decline endpoints and metered-cost AI endpoints. Fixed: `src/lib/rate-limit.ts`, a Redis fixed-window counter (fails **open**, not closed, if Redis itself is unreachable — never 500s a healthy endpoint over a non-critical dependency hiccup), wired into the public contract sign/decline/proposal-respond endpoints (by IP, 20/5 min) and every AI-powered endpoint (by `organisationId`, 30/5 min). `tests/integration/rate-limit.test.ts` exercises it against the real Redis instance; smoke-tested live (31st call in 5 minutes returns `429` with the correct `Retry-After` header; an unrelated endpoint is unaffected).
- **Webhook routes echoed the full `Contract`/`Payment` row back** in the HTTP response — unreachable without a valid signature already, but needlessly verbose for a provider-only-caller endpoint. Fixed: both now return a minimal `{received: true}`.
- **Defense-in-depth gap**: `ensureClientFromWonOpportunity` fetched the opportunity by id alone (no `organisationId` filter), trusting the caller's org/opportunity pairing rather than independently re-verifying it — not currently exploitable (every caller already passes a verified pair), but inconsistent with every other function built this session. Fixed: now re-verifies `organisationId` on both the existing-Client check and the opportunity fetch.
- **No issues found** in: IDOR (every query across the new modules scopes by `organisationId`; the two webhook lookups by `providerPaymentId`/`providerRequestId` are safe — globally-unique, server-generated, signature-gated), authorization (every service function calls the correct capability check), secret handling (API keys/webhook secrets never logged or returned), input validation (every route uses `parseJsonBody`/`parseQuery` + zod; every foreign-key-shaped input is re-verified same-org before linking), CSV formula injection (no field bypasses the existing guard).
- **Not done**: a live penetration test, a dependency supply-chain deep-dive beyond `pnpm audit`, and anything requiring a browser (session-fixation/CSRF-via-UI, clickjacking) — see "Known limitations."

### Accessibility pass (brief §5's requirement) — a manual review of every page built this session, no browser available
Two real, confirmed WCAG gaps found and fixed:
- The saved-view "Delete" action (Contacts/Companies/Leads) was a `<button>` nested inside a Radix `DropdownMenuItem` — unreachable by arrow-key navigation (only the outer menuitem is focusable in a Radix dropdown), so a keyboard-only user had no way to delete a view at all. Fixed: split into two independent, both keyboard-reachable `DropdownMenuItem`s.
- Six row-selection checkboxes (select-all + per-row, across Contacts/Companies/Leads) and one icon-only "remove line" button (Proposals) had no accessible label at all. Fixed: `aria-label` added to all seven.
- **Verified, not newly broken**: every `DialogContent` across every page built this session has a matching `DialogTitle` (checked by a direct count across all nine pages — 1:1 everywhere), so Radix's modal-accessibility requirement is met.
- **Not done**: colour-contrast re-verification (no new raw colours were introduced — every new component reuses the existing, already-calculated design tokens, so this is lower-risk but not re-checked), a full keyboard-navigation walkthrough, screen-reader testing, and accessible-chart markup for the pre-existing Recharts widgets (unchanged this session, not newly regressed, but not newly fixed either) — all genuinely require a browser, which isn't available here.

### Production readiness / Docker validation (brief's explicit requirement) — against the real images, not just the dev server
Docker Desktop (WSL2 backend) was available in this environment, so this was actually run, not just described:
- `docker build --target app/worker/migrate` — all three images built clean from the current code (`--no-cache`).
- Brought up the full stack via `pnpm docker:local up -d migrate app worker` against the already-running `clientos-ai-postgres-1`/`clientos-ai-redis-1` containers: `migrate` exits `0` ("No pending migrations to apply" — confirms the Phase 2.6/2.7/2.8 migrations were already applied via the dev workflow, and the production migration path agrees); `app` and `worker` both report Docker-`healthy`.
- Full auth round trip against the real `app` image (register → sign in → session → authenticated API call), then exercised an actual Phase 2.6 flow end-to-end against it: create a contract template → create a contract from it → send for signature → the fully unauthenticated public sign endpoint → `SIGNED`.
- Worker heartbeat freshness check (`/tmp/health/worker-heartbeat` mtime), matching CI's `docker-smoke-test` job exactly.
- **The exact `docker-multi-network-test` CI job replicated by hand**: built the app image, created two isolated Docker networks, started the container on network A, attached network B, confirmed `/api/health/live` reachable via *both* networks, and confirmed (by reading `/proc/net/tcp`'s real `local_address` column inside the container, not the row-index bug CI's own check once had) that the app is bound to `0.0.0.0:3000` — the exact production incident this test exists to catch does not reproduce.
- Both `docker-compose.yml` (production-safe base — confirmed no `postgres` service, no published ports on `app`/`redis`) and the merged local override validate with `docker compose config`.
- **Not done**: the CI-specific `docker-smoke-test` job's exact `--network host` + GitHub Actions ephemeral-service-container variant (Docker Desktop for Windows/WSL2 doesn't support `--network host` the same way a Linux CI runner does, and the compose-based run above already exercises the same substance — migrate→app→worker, real auth round trip, worker heartbeat — more realistically, matching how Coolify actually runs this stack). GitHub Actions CI itself was not triggered (no push to `origin/master` happened).

### Git state as of the end of Phase 2C
Twenty commits ahead of `origin/master` on local `master` (`62fd57a` through `18d267a`), none pushed — per this session's explicit instruction, the repository owner pushes manually (`git push origin master`). `.agents/`, `.windsurf/`, and `skills-lock.json` remain untracked local tooling artifacts, excluded from every commit.

## Known limitations

- **No email delivery.** Invite links must be shared manually. This blocks any real multi-user onboarding until an email provider (Resend/Postmark) is wired up — planned alongside Phase 2's proposal/contract flows.
- **MFA is a schema stub only** — no enrolment or challenge UI.
- **Prisma 7 config** moved the datasource URL out of `schema.prisma` into `prisma.config.ts` / the `PrismaPg` adapter (a breaking change from earlier Prisma majors) — if upgrading Prisma further, re-check `https://pris.ly/d/prisma7-client-config` for further changes.
- **`cacheComponents` (Next 16's PPR successor) is disabled** in `next.config.ts` — this app is session/tenant-scoped on nearly every route, which doesn't fit a prerendering-first model. Revisit only if a genuinely static, cacheable surface (e.g. the future marketing site) needs it.
- Local dev Postgres/Redis ports are remapped (5433/6380) in `docker-compose.local.yml` to avoid colliding with other local stacks — adjust `POSTGRES_HOST_PORT`/`REDIS_HOST_PORT` if that still collides for you.
- The old PostgreSQL 16 volume (`clientos-ai_postgres_data`) and its backup files (`backups/`) are still on disk, retained pending explicit approval to delete — see "Phase 1.1" above.
- Tenant-isolation automated tests exercise the service layer (the actual enforcement point behind every route) rather than full HTTP requests against a running server; the HTTP-level behaviour was additionally verified manually via curl against the running app, matching `docs/TESTING.md`'s intent even though the automated suite doesn't yet drive it through Playwright/supertest-style HTTP calls.
- No seed script yet — every environment starts with an empty database.

## Recommended next step

Phase 2A, 2A.1, 2B, and 2C (see above) now cover 2.1–2.5 in full, 2.6 and 2.8 as scoped (mock e-signature provider; a narrow sales-context AI gateway, not the full agent framework), and 2.7's gating logic/UI (the real Stripe sandbox itself hasn't been exercised — no live test-mode credentials exist in this environment). The remaining, genuinely open items, in roughly the order they'd naturally be tackled:
1. **External configuration, not code**: a real Stripe test-mode key pair (to actually exercise the Stripe sandbox, not just the mocked test suite) and a real Anthropic API key (the integration is confirmed correctly wired end-to-end against the live API with an invalid key — a valid one is the only thing missing). Neither blocks anything else in Phase 2; both are the repository owner's decision, not an engineering task.
2. **A dedicated analytics/reporting page** (brief §5.9) — the dashboard covers point-in-time KPIs plus the new sales-velocity card, but no date-range/comparison-period/drill-down/export reporting exists yet.
3. **Browser-dependent verification**: actual pointer/keyboard interaction, responsive layout at specific breakpoints, visual/colour-contrast review, and accessible-chart markup for the Recharts widgets — every one of these genuinely needs a browser, unavailable in this working environment throughout Phase 2A through 2C.
4. 2.6's real e-signature vendor selection (templates/lifecycle/audit trail/webhook security are all built against the mock provider; swapping in a real one is a new `ESignatureProvider` implementation, not a redesign) and 2.6's contract-template UI beyond the create-from-template flow (no dedicated template management page yet).
5. The full `docs/AI_ARCHITECTURE.md` agent framework (autonomy levels, tool registry, RAG/knowledge base, AI Command Centre, scheduled agents) remains entirely unbuilt — a deliberate scope boundary for Phase 2.8, not an oversight; revisit only alongside Phase 9/11 per the roadmap.
6. Campaign management, workflow automation, multi-channel communications, and the full client-facing portal remain out of Phase 2 scope (Phase 13/8/6/3 respectively) — not started, by design.

Separately, live Coolify/GitHub configuration (default branch, deploy webhook secrets, production verification) remains blocked on the user per the "Master-first Git workflow consolidation" section above — independent of Phase 2 work, doesn't block it from continuing. Twenty Phase 2B/2C commits are sitting locally on `master`, not yet pushed — see "Git state" at the end of the Phase 2C section.

## Aurora UI transformation — Milestone A (reconciliation) + B/C (2026-11-27, continuing the same session)

A separate "master development brief" requested an "EncifOne Aurora UI" global design system, a full dashboard/CRM visual transformation, and its own "Phase 3/4/5" — reconciled against this document's actual phase numbering before any implementation, per that brief's own instruction to treat `docs/MASTER_ROADMAP.md` as the scope/numbering source of truth.

### Reconciliation (Milestone A)
- The brief's **"Phase 3" (advanced sales/pipeline/forecasting)** and **"Phase 4" (proposals/contracts/signatures/payments)** are, almost line-for-line, already-shipped roadmap items **2.2, 2.5, 2.6, 2.7, 2.8** (Phase 2A/2B/2C above) — multi-pipeline Kanban + forecasting, proposal builder + versioning + public links, contract templates + mock e-signature, Stripe-gated conversion, AI sales intelligence. Nothing here was rebuilt from scratch; this pass closed cosmetic/consistency gaps only (see below), not functional ones.
- The brief's **"Phase 5" (automated onboarding + client portal)** maps directly onto this roadmap's real, genuinely **not-yet-started Phase 3 (Client Portal + Onboarding)** above — a new, security-sensitive, client-facing auth surface (portal invitation/login, client-scoped data isolation, an onboarding checklist engine). **Not started this session** — flagged back to the owner rather than started unprompted, given its size and the new tenant-isolation surface it opens (see "Next" below).
- No duplicate functionality was introduced; no working architecture was replaced.

### Milestone B — Aurora UI design-system foundation (complete)
- `src/app/globals.css`: three complete, selectable themes — **Aurora** (new; atmospheric dark, animated gradient "aurora" backdrop, glass cards), **Professional Dark**, **Professional Light** (the prior v3 dark/light palettes, renamed and preserved exactly) — via `next-themes`' `attribute="class"` with all three as literal theme-class names (not the light/dark-only `enableSystem` binary, which doesn't fit three custom names). A new `aurora` Tailwind custom-variant scopes glass/gradient-border styling to the Aurora theme only.
- `ThemeSwitcher` (replaces the old binary `ThemeToggle`) — a dropdown offering all three, hydration-safe via `next-themes`' own `theme === undefined` pre-mount signal (no extra `useEffect`+`setState`, consistent with this project's established zero-effect pattern for browser-only state).
- A fixed-position `.aurora-atmosphere` radial-gradient layer (opacity 0 outside the Aurora theme; respects `prefers-reduced-motion`) added to `AppShell`, sitting behind all page content.
- **Real bug found and fixed in passing**: `.theme-client-portal.dark` was a compound selector requiring both classes on the same element, but the theme class lives on `<html>` while `.theme-client-portal` is applied to a nested wrapper further down the tree (the public Proposal/Contract pages) — it had never matched since it was written. Rewritten as the descendant-combinator rule it was always meant to be.
- R3F AI orb hardened: a new `usePageVisible()` hook (`useSyncExternalStore`, no effect-driven state) now drives the `<Canvas>`'s `frameloop` prop, pausing rendering when the tab is hidden; `ai-orb-scene.tsx` rewritten with a particle sphere + neural-connection-line visual and a data-driven `active` prop, so the orb's colour/intensity reflect the organisation's real AI-configured state (from `isAIConfigured`/`getAIConfig`) rather than a cosmetic default.

### Milestone C — component library + dashboard/CRM consistency pass (complete for this slice)
New reusable components (`src/components/ui/`): `PageHeader`, `MetricCard`, `Sparkline`, `StatusBadge`, `GlassCard`, `AttentionCard`, `AIInsightCard`, `SavedViewSelector`/`SaveViewDialog` (+ a paired `useSavedViews<F>()` hook in `src/lib/`), and a new `DashboardHero` (`src/components/dashboard/`) combining the greeting and the AI Intelligence Core into one bounded (220–300px) section per the brief's hero-sizing requirement, instead of two separate cards.
- **`/dashboard` rewired** onto these: `MetricCard` replaced the old inline `Kpi()` helper for all 8 KPIs; `DashboardHero` replaced the old two-card hero; `AIInsightCard` replaced the dashboard's **stale, now-incorrect** "AI insights — not yet configured" copy — a real bug, since the AI gateway (2.8) had already shipped in an earlier pass but the dashboard never checked `isAIConfigured()`/`getAIConfig()` to reflect it; the "Needs your attention" list now renders via `AttentionCard`.
- **`PageHeader` applied** to all 9 of this project's list/admin pages (Contacts, Companies, Leads, Clients, Deals/Pipeline, Proposals, Contracts, Service Catalogue, Organisation Settings) — de-duplicating identical hand-written title/description/actions markup into one component.
- **`StatusBadge` applied** to the 6 pages with a status column (Contacts, Companies, Leads, Proposals, Contracts, Service Catalogue), replacing each page's own `STATUS_BADGE_VARIANT` lookup + bare `<Badge>{formatEnumLabel(...)}</Badge>` pair with one call — each page still owns its own variant map (the status→colour mapping is genuinely per-entity), only the rendering is shared now.
- **`SavedViewSelector`/`useSavedViews<F>()` extracted** from Contacts/Companies/Leads, which had each hand-rolled an *identical* saved-view dropdown (query/apply/delete) and "Save current view" dialog, differing only by `entityType` string and queryKey — now one implementation; each page keeps its own thin `applySavedView()` (genuinely page-specific: maps a view's filters back onto that page's own state setters).
- **Command palette (`src/components/app-shell/command-palette.tsx`) extended**: previously only 3 hardcoded destinations (Home, Organisation Settings, Sign out) despite `nav-config.ts` already listing every real shipped page. Now derives its "Navigate" group directly from `NAV_GROUPS`' href-having items (deduped by href), so it can't drift out of sync with the sidebar/mobile nav as new modules ship — matching this file's own stated design goal for `SidebarNav`.
- **Sidebar/navigation (brief §7) reassessed, found already substantially complete** from earlier passes: compact/expanded rail, org switcher, module-colour-coded icons + active-route highlight, a "+N more (planned)" collapse for not-yet-built items (already satisfying "avoid displaying excessive planned features"), `title` tooltips in collapsed mode, a Sheet-based mobile drawer sharing the same `SidebarNav` as desktop. The command-palette gap above was the one genuine shortfall found; now closed.
- **Recharts formatter audit (brief's explicit regression callout)**: both dashboard charts (`lead-source-chart.tsx`, `pipeline-stage-chart.tsx`) already conform to the installed Recharts 3.11.1 `Formatter<TValue, TName>` signature (`(value, name, item, index, payload) => [ReactNode, TName] | ReactNode`) — confirmed against the actual shipped type declarations, not assumed. No recurrence of the earlier TypeScript formatter failure found.
- **Verification discipline**: every slice above was independently `pnpm typecheck`/`pnpm lint`/`pnpm build`/`pnpm test`-clean (85/85 passing throughout) and live-smoke-tested against the running dev server (curl against a real authenticated session cookie — confirmed 200s, no error-overlay markup, and for the AI-insights fix specifically, confirmed the rendered HTML now reflects the real "not configured" org state truthfully rather than a hardcoded string) before being committed individually to local `master`. Commits this slice: `29571b7`, `b229a4e`, `e22b8eb`, `69a60c1`, `7f55b75` — none pushed, per standing instruction.

### Not yet done from the Aurora brief (explicitly open, not silently dropped)
- Remaining component-library items (`GradientCard`, `SectionHeader`, a generic `ActivityFeed`/`DataTable`/`EmptyState`/`LoadingSkeleton`/`ChartCard`/`PipelineCard`, formalising `KanbanBoard`/`FilterBar`) — the ones actually exercised by a real duplication (PageHeader, MetricCard, StatusBadge, SavedViewSelector, GlassCard, AttentionCard, AIInsightCard) were built first; the rest would currently be speculative (no second call site yet) and were deferred rather than built against CLAUDE.md's "don't introduce abstractions beyond what the task requires."
- Detail-page redesign for Contacts/Companies/Leads/Opportunities (still list-only — only `/clients/[id]` has a detail/"unified view" page, per Phase 2B's Milestone 4d) and the Kanban board's drag-and-drop accessibility are unchanged this slice.
- Dashboard's one remaining hardcoded `color: "#060B14"` (a deliberate contrast pairing, not a token gap, per the earlier session's audit) not yet migrated to `var(--module-on-accent)`.
- Breakpoint-specific visual verification (375/768/1024/1280/1440/1920px) — still blocked on the same "no browser in this environment" limitation noted throughout Phase 2A–2C; every claim above is grounded in server-rendered HTML + a clean build, not an actual rendered screenshot.
- **The brief's "Phase 5" (roadmap's real Phase 3 — Client Portal + Onboarding) has not been started.** This is the one genuinely large net-new module left: portal invitation/auth, client-scoped data isolation (a new tenant-isolation surface distinct from the existing org-membership model), document storage with expiring signed URLs, and an onboarding-template engine. Flagged to the owner as a scope/sequencing decision rather than started unprompted mid-session, given its size and security surface.


## Phase 4 operational finance (2026-11-27)

Implemented and validated locally on `feature/phase-4-complete-implementation` in `42268707704f5b56ebc77c20800e8b02a2081e60`. The existing project, request and time-entry modules now feed approved-work invoice drafts. The finance workflows cover estimate conversion, invoice issuance and PDF, manual payment allocation and credit notes, expenses, scheduled subscription and retainer billing, portal finance, base-currency reporting, forecasts and dashboard MRR.

All 116 Vitest tests passed. Two authenticated Chromium workflows passed against the standalone Docker app, covering staff draft-to-payment and client portal estimate-to-invoice access. The app readiness check returned HTTP 200, and the healthy worker registered and completed a scheduled recurring billing job. Prisma applied all 16 migrations to a fresh local database and reported no schema drift. The [Phase 4 Capstone Report](PHASE_4_CAPSTONE_REPORT.md) records security coverage, warnings, migration order, operational limits and release gates.

### Finance navigation and readiness audit (2026-11-28)

The feature branch, local `master` and live GitHub `master` were at `8bcbcc9` at audit start. All eight finance navigation entries lacked destinations in the shared sidebar and command palette configuration. Seven implemented pages were unreachable through the sidebar, and Payments lacked a page.

The feature branch now links all eight pages. Payments reads the organisation ledger and invoice allocations with finance access. The CRM payment-list endpoint continues listing Stripe deposits under CRM permissions and excludes manual finance records. Estimate and invoice forms use tenant-scoped client, project and service catalogue choices. The dashboard reports MRR, recorded collections and outstanding receivables from database records in the organisation’s base currency.

Schema validation, client generation, migration status and drift checks, typecheck, lint, all 116 Vitest tests and the production build passed. Three authenticated Chromium workflows verified navigation to every finance page, catalogue pricing, a non-zero database-backed MRR, the staff invoice and payment ledger workflow, and client portal acceptance and PDF isolation. No new environment variables or migrations were added in this follow-up. See the [deployment instructions](PHASE_4_CAPSTONE_REPORT.md#navigation-follow-up-and-deployment) for the manual release sequence.

### Phase 4.1 branded documents and integrated payments (2026-11-28)

The Phase 4.1 branch adds four reusable financial PDF templates, per-organisation billing and branding, issue-time snapshots, signed public invoice links, Stripe Connect checkout and refund reconciliation, and Resend invoice email. Existing dashboard, navigation layout, themes and global styles are preserved.

Local validation covered 125 Vitest tests, four Chromium workflows, five additive migrations with no Prisma drift, typecheck, lint, and a production standalone build. Stripe test-mode merchant onboarding, real hosted checkout and refund delivery, and Resend delivery to a test mailbox remain staging release gates. See [Phase 4.1 implementation and release notes](PHASE_4_1_FINANCIAL_DOCUMENTS.md).

## Phase 5 and 5.1 communications extension

The Phase 5 branch delivered Universal Inbox, shared Resend mailboxes, Twilio SMS, website chat, staff appointments, in-app appointment reminders and human-reviewed AI suggestions. The Phase 5.1 branch adds the Communication Centre and multi-widget website chat management. Local validation passed 129 Vitest tests, six Chromium workflows, type checking, production build and migration drift checks. The [Phase 5.1 capstone and recovery checkpoint](PHASE_5_1_CAPSTONE_REPORT.md) tracks remaining implementation and release gates. The roadmap's original Phase 5 acceptance criteria still apply.

## Configurable product branding

The local `feature/kora-branding` branch extends the existing branding configuration to support the provisional Kora identity. EncifOne remains the default and no database migration is needed. See the [brand specification](BRAND_IDENTITY.md) and [rebranding report](KORA_REBRANDING_REPORT.md) for coverage and private preview instructions.

## Growth track

The Phase 6 Growth track has delivered a CRM-backed acquisition overview, dynamic audiences, campaign authoring, enquiry forms, a lead-scoring workflow action, social planning, content drafting, private portal feedback, enquiry referral attribution and period reporting. Phase 6 remains open. Channel consent, marketing dispatch, journeys, external publishing, landing pages, rewards and full attribution are still pending. See the [Growth checkpoint](PHASE_6_PROGRESS.md) and [completion report](PHASE_6_COMPLETION_REPORT.md).

The [Phase 6.11 report](PHASE_6_11_ENHANCEMENT_REPORT.md) records the calendar and submission report enhancements and their release status.

The [Phase 6.12 implementation report](PHASE_6_12_IMPLEMENTATION_REPORT.md) records the identity, settings and Facebook Page connection checkpoint. Provider publishing and analytics remain pending.

The [Phase 6.13 progress checkpoint](PHASE_6_INTEGRATION_PROGRESS.md) records the Facebook Page delivery worker, GitHub identity, audience editing and integration discovery. Phase 6 remains open.

## Recovery programme intake

Local master, the remote-tracking ref and remote master matched at `1a32b50`. R1 has eight locally verified requirement rows in the existing recovery record. The critical invitation fix is present in master. No production deployment revision or owner approval was established at intake. Live provider, ingress and object storage checks, wider tenant and worker coverage, credential inventory and monitoring acceptance remain open. R2 and Phase 7 are gated.

The original audit counts remain historical. The [master requirements matrix](KORA_MASTER_REQUIREMENTS_MATRIX.csv) carries both the historical classification and the programme status. See the [release gates](KORA_RELEASE_GATES.md) and [resume checkpoint](KORA_RESUME_CHECKPOINT.md).

The matrix contains 869 programme rows and 235 historical references. Within R1, 8 of 15 rows have local verification (53.3%). This measures verified evidence at the requirement level. It conveys neither a production release result nor a completion estimate for later phases. Unreviewed future programme rows retain their planning status until milestone intake reconciles them with existing source and historical evidence. Historical references are excluded from programme progress totals to avoid double counting.
