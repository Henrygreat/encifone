# Growth recovery checkpoint

Branch `feature/phase-6-marketing-growth` starts at fetched `master` `401344a`. It preserves the local Docker and stability changes as `097a143`, `ea3e665` and `54c9d48`. The equivalent recovery tree previously passed 133 Vitest tests, eight Chromium workflows and isolated Docker startup. No merge into master is part of this work.

## 6.1 CRM acquisition slice

- Route `/growth` reuses the application shell, centrally configured Growth name, Bento layout, metric cards and existing lead-source chart. Existing navigation registry shows the remaining Growth modules as upcoming.
- The `src/modules/growth/overview.ts` service uses tenant-scoped Prisma aggregation and requires existing `CRM_VIEW`. It reads existing non-deleted leads and clients, accepts 7, 30 and 90 day presets and an exact recorded CRM source, and exposes no contact data. No new database migrations, API endpoints, credentials, environment variables or jobs.
- Reported measures are lead acquisition, UTC daily trends, current status counts, lead conversion rate, new client records and source distribution. A zero lead denominator leaves the conversion rate unavailable. Source-filtered client count is unavailable because CRM client records do not carry that source dimension. Current statuses do not establish passage through a historical funnel.
- Remaining 6.1 scope includes separate MQL and SQL, campaign/channel filters and performance, verified audience and form measures, email engagement, spend, CAC, attributed revenue, ROI, calendar, retention, referrals and AI narratives.
- The base acquisition overview is in `a60fac0` and the daily trend follow-up is `e80a761`. The authenticated recovery suite exposed an intermittent stale sign-in navigation during baseline testing. `9c084e4` makes successful credentials sign-in load a fresh dashboard document using the new session.
- TypeScript, ESLint and 134 Vitest tests passed for the initial slice. ESLint reported two existing warnings. A Kora production build passed for the initial slice. The trend follow-up passed TypeScript, the targeted database test and real Chromium rendering including a CRM-created lead, source filtering and all three themes at desktop, tablet and mobile sample widths.

## 6.2 Dynamic audience slice

Implementation commit `e3a8b62`.

- Route `/growth/audiences` supports creating, listing and previewing tenant-owned dynamic segments. It applies up to four AND/OR rules to existing contact tags, CRM status, language and lead source. The preview paginates contacts and excludes deleted records. No contact record is copied. No communication can be dispatched from the route.
- Migration `20261128201000_growth_audiences` adds `GrowthAudience`, indexed and uniquely named per organisation. Existing records and migration files are unchanged. The existing `CRM_VIEW` capability gates listing and preview, and `CRM_MANAGE` gates the server action. Creation and audit logging run in one transaction. There are no public APIs, provider credentials or environment variables.
- Tests cover AND/OR behaviour, tenant isolation, duplicates and read-only users. All 134 Vitest tests passed, as did TypeScript, targeted lint and the Kora production build. Authenticated Chromium created an audience and verified both Growth pages in all three themes at sampled desktop, tablet and mobile widths. The migration applied to both local databases and Prisma reported no drift on the isolated database. A local dev restart loaded the updated Prisma Client after generation.
- Static lists, audience editing and archive, broader segmentation rules, consent evidence, suppression, preference centres, imports and exports remain open.

Milestones 6.3–6.10 are pending. Resume by completing audience management and designing channel-specific consent and suppression around CRM contacts. Keep marketing dispatch separate from transactional and shared inbox accounts. Activate remaining navigation items only after functional validation. Preserve the single Next.js Docker build and the release safeguards in the recovery runbook.
