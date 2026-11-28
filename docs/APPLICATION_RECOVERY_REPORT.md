# Application recovery report

The authenticated dashboard recovered at `http://localhost:3001/dashboard`. Recovery started from a clean `fix/docker-build-optimisation` checkout at `037023d`, the validated single-build image baseline. Local `master` at `401344a` is the prior branded application baseline. Phase 5 and 5.1, Kora branding, and the Docker optimisation remain in the branch history. The recovery code commit is `713b1cf0fd00fa0e6ff3977d4d7318ecda1d9da3`.

## Confirmed causes

1. **Local schema lag.** The checkout had 26 migrations and the local database had applied 14. PostgreSQL and Redis answered, but finance queries failed during authenticated rendering. The invoice-source migration adds `Invoice.timeEntryId`, the refund migration adds `Payment.refundedMinor`, and the document snapshot migration supplies the organisation settings column. Before recovery, a synthetic registration returned HTTP 400 with the missing settings column too. That fixture could not reach the authenticated dashboard. The original authenticated failure was visible in the existing server and browser logs. The reported digest `618557270` was not found verbatim in those logs.
2. **Independent hydration failures.** The root layout rendered a raw executable script. The theme switcher also rendered a different icon when the browser read a stored theme during initial hydration. The production image exposed another mismatch on Calendar when browser and server time zones differed, producing React error 418 with a text mismatch.
3. **Production build history.** The older Dockerfile routed the worker through the Next.js builder, so Coolify could run two production compilations and TypeScript checks. `037023d` already removes that dependency. Production disk or memory telemetry was unavailable, so the exact cause of the stall after compilation remains unverified.

Redacted excerpts from the dev server and browser logs:

```text
PrismaClientKnownRequestError: Invalid prisma.invoice.findMany() invocation
The column Invoice.timeEntryId does not exist in the current database.
    at Promise.all
    at getFinancialMetrics (src/modules/finance/service.ts:1750:7)
    at DashboardPage (src/app/(app)/dashboard/page.tsx:64:77)

PrismaClientKnownRequestError: Invalid prisma.payment.findMany() invocation
The column Payment.refundedMinor does not exist in the current database.

POST /api/v1/auth/register — 400
The column Organisation.financialDocumentSettings does not exist in the current database.

React: Encountered a script tag while rendering React component.
Calendar in production image: Minified React error #418 (text mismatch).
```

## Recovery and changed files

- Stopped the port 3001 Next.js process, created a validated local custom-format PostgreSQL backup, and moved the generated dev cache and TypeScript incremental state aside under `.next`. Applied the 12 existing pending migrations with `pnpm db:migrate:deploy` to the verified loopback database. Prisma client generation, migration status, and a live schema diff confirmed 26 applied migrations and no drift. No schema or migration files changed. No resets, data deletion, or volume removal occurred.
- `src/app/layout.tsx` moved the legacy theme migration to Next.js’s root `beforeInteractive` script. `src/lib/use-hydrated.ts` and `src/components/app-shell/theme-switcher.tsx` keep the server and initial hydration snapshots consistent.
- `src/app/(app)/calendar/{page,appointments,task-due-dates}.tsx` initialises appointment dates and time-zone text in the browser after hydration. Task due-date query caching is scoped to the active organisation.
- `src/app/(app)/dashboard/page.tsx` and `src/modules/ai/service.ts` check AI status with the existing permissions. Missing or unreadable provider credentials produce a status message. Authentication, authorisation and database exceptions are still surfaced. CRM, sales, finance and task data continue to use their existing tenant-scoped services.
- `src/lib/api.ts` reports a redacted HTTP 503 for the Prisma missing-table and missing-column errors and logs the error code server side.
- `tests/integration/ai-intelligence.test.ts` covers unusable AI credentials and recovery after replacement. `tests/layout/application-recovery.spec.ts` exercises authenticated core routes, organisation switching, theme migration and switching, browser console errors, and Calendar in a time zone different from the server.

Global CSS, Tailwind configuration, Bento grid, sidebar geometry, branding assets, and the Intelligence Core animation were preserved.

## Runtime and release checks

- The local dev server is started with `pnpm dev --port 3001 --hostname localhost`. The authenticated Chromium test passed at that address with a synthetic owner, no relevant console or page errors, and successful navigation across Contacts, Pipeline, Projects, Tasks, Invoices, Inbox, Calendar and both Communication settings routes. Organisation switching and all three appearance themes passed. One earlier cold-start login attempt redirected back to sign-in. A follow-up verified the browser received a session cookie and the completed regression suite authenticated successfully.
- PostgreSQL accepted connections, Redis returned `PONG`, and the database reported a 100-connection limit. There was no evidence of pool exhaustion. Provider credentials were optional for the verified flows. No external provider was contacted for this recovery.
- Prisma generation and validation, TypeScript, ESLint, and 133 Vitest tests passed. ESLint retained two pre-existing React Hook Form warnings.
- The Kora production app, worker and migration images built locally. The isolated Compose migration container exited 0 and both dependent services became healthy. The workspace lockfile and production dependency definitions remained unchanged. The app readiness endpoint returned HTTP 200 on the configured container port. Readiness checks PostgreSQL and Redis connectivity. The migration gate checks schema progression separately.
- All eight Chromium workflows against the final Kora production image passed. They covered authenticated recovery, Kora branding, invoice and portal flows, external website chat, and appointment scheduling.

## Environment, deployment and rollback

The app and worker need `DATABASE_URL`, `REDIS_URL` and a stable `AUTH_SECRET`. Set `APP_URL` to the matching origin. NextAuth uses that URL unless `NEXTAUTH_URL` is explicitly set. For local PowerShell development at the reported address, set `$env:APP_URL='http://localhost:3001'` and, if overriding it, `$env:NEXTAUTH_URL='http://localhost:3001'` before starting the server. The existing local environment file was preserved. The migration container needs only `DATABASE_URL`. AI, Resend, Twilio and Stripe credentials remain optional. WhatsApp is unimplemented on this branch. The existing public branding build inputs still work.

For an owner-approved release, stage the same Compose definition against staging PostgreSQL and Redis. Verify the migration job exits successfully, app and worker health checks pass, and an authenticated dashboard loads before switching traffic. Preserve the deployment cache and verify adequate disk headroom using the [optimisation runbook](DEPLOYMENT_OPTIMISATION.md). Production Coolify settings, resource usage, live provider calls, and production session continuity remain unverified.

Rollback the recovery code and its image as a set, keeping the existing database and stable secrets. This recovery adds no migrations to reverse. Keep a backup and check schema compatibility before rolling back to an older application release. Do not reset the database or delete database volumes. See the [rollback runbook](ROLLBACK.md).
