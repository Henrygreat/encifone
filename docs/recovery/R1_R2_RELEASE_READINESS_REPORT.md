# R1 and R2 release readiness

The intake baseline was `7faa1ac` on local master, origin/master and the remote master. The recovery branch is `feature/recovery-r1-r2-completion`. The historical audit and earlier R1 reports remain the intake evidence.

## Remediation

- Website Chat setup is discoverable under Available in the Communication Centre. Providers without implemented management routes remain excluded.
- The Social Media calendar formats UTC dates with a consistent locale across the server and browser. The owner navigation sweep uncovered the hydration failure.
- A queued workflow status update now fails when no service request matches its organisation. The two-organisation test checks the failure record and unchanged foreign request.
- PostgreSQL and Redis readiness probes run concurrently with one deadline and return only component status.
- The app's BullMQ client connects on first enqueue. Importing the workflow service during static collection no longer opens a Redis connection.
- Deployment smoke checks default to read-only. Registration and sign-in smoke checks require `VERIFY_STAGING_AUTH=1` on an isolated environment.
- A read-only SQL inventory reports aggregate legacy identity token counts. It reads no token values and changes no records.

## R1 acceptance

Eight of fifteen requirements retain local verification. The following seven rows remain open.

| Requirement | Local evidence | Required acceptance |
| --- | --- | --- |
| R1.1b | Existing mock mailbox and invitation tests | Exercise new and existing identities with a verified staging sender and two controlled inboxes. Record receipt, intended organisation and correct role. |
| R1.2b | GitHub initiation tested with fixture credentials; existing state and intent tests | Authorise configured providers in staging with dedicated accounts. Verify sign-in, explicit linking, unlinking, failed state replay and membership retention. |
| R1.3b | Local sign-in throttle and Redis outage cases | In Coolify staging, confirm the proxy replaces the configured dedicated client IP header, blocks direct origin access and enforces body limits. Verify rate-limit and outage responses with controlled requests. |
| R1.4b | Two-organisation operations, cross-tenant workflow action and selected role fixtures | Extend negative tests to remaining route, role, portal and worker combinations. |
| R1.5c | Existing signed upload and file signature fixtures | Verify signed upload, overwrite rejection, private reads and browser CORS on an isolated S3-compatible bucket. Record the malware scanning dependency and policy. |
| R1.5d | Read-only inventory executed on isolated PostgreSQL and returned zero legacy rows | Run the inventory against the approved production database using a read-only role. If the count is nonzero, agree provider revocation, retention and rotation with the owner before changing records. |
| R1.7 | Existing structured security events | Confirm deployed revision and validate alert routing, incident ownership and rollback procedures through a staging exercise. |

## R2 acceptance

The [requirements matrix](../KORA_MASTER_REQUIREMENTS_MATRIX.csv) records all 43 rows and the remaining check or owning milestone for each. Six rows are verified locally, 34 remain partial and three require Coolify access. Owner route and role/primary-action evidence are tracked separately. Work management browser coverage includes article, asset and service request management in a fresh workspace. The existing browser tests exercise selected finance and portal journeys, calendar booking, website chat, growth audiences, forms and social drafts. Extended business capabilities remain with their owning recovery milestone.

## Local validation

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Passed. ESLint reported two existing React Hook Form warnings. |
| Vitest | 148 passed across 29 files with isolated PostgreSQL fixtures. |
| Chromium | 14 passed and three dedicated dashboard layout cases skipped because their authenticated fixture was unavailable. The recovery test still exercised theme switching and swept every enabled owner destination. |
| Local Next.js | Production build and start passed. Registration, sign-in, organisation switching and selected primary actions ran against the isolated database. |
| Prisma | Schema validation and client generation passed. The isolated database had all 39 migrations applied and showed no schema drift. |
| Docker | Compose validated and app, worker and migration image builds succeeded. The final build used one Next.js build with TypeScript checking and had no Redis connection refusals. Rounded local image sizes were approximately 84 MB, 175 MB and 132 MB respectively. The worker reached healthy against disposable Redis, with the database URL restricted to the local validation database. Full Compose startup ordering and Coolify host resource use remain open. |
| Scripts | Bash syntax and read-only deployment smoke passed locally. Legacy identity query returned zero rows with stored tokens on the test database. |

Source checkpoints are `a3fa176` for the R1 security changes and `fd6f67e` and `bf0264b` for the R2 stability changes.

## Owner deployment and rollback

1. Review the recovery diff and validation evidence. To merge manually after verifying the approved master baseline, run `git switch master` and `git merge --no-ff feature/recovery-r1-r2-completion`.
2. In Coolify staging, select the approved revision and use the existing Compose app, worker and migration targets. Confirm the migration service completes before dependent services start. Record the app and worker image digests and revision. Use the existing R1 variables in the [deployment checklist](R1_DEPLOYMENT_CHECKLIST.md). This checkpoint adds no migration, dependency or application environment variable.
3. Run `pnpm exec prisma migrate status` with the target database injected securely in an approved shell. Run `psql -X -v ON_ERROR_STOP=1 -f scripts/identity-token-inventory.sql` with a read-only connection. Record only counts and migration status.
4. Run `bash scripts/deploy-verify.sh https://kora.encif.com` after the owner deploys. Record liveness, readiness, public routes and unauthenticated rejection. For isolated staging only, `VERIFY_STAGING_AUTH=1 bash scripts/deploy-verify.sh "$STAGING_URL"` also creates a test account.
5. Complete the R1 staging checks above and verify app and worker startup, deployment build stages, image sizes, peak memory and disk use on approved infrastructure. Record explicit R1 and R2 decisions in the gate log.
6. To roll back, select the last known-good image revision that retains the R1 invitation fix. Recheck readiness and invitation protection. If only a vulnerable revision is available, contain staff invitation acceptance before rollback. This checkpoint has no schema change to reverse.

R1 and R2 remain open. R3 requires the outstanding verification and explicit owner acceptance.
