# Growth recovery checkpoint

Branch `feature/phase-6-marketing-growth` starts at fetched `master` `401344a`. It preserves the local Docker and stability changes as `097a143`, `ea3e665` and `54c9d48`. The equivalent recovery tree previously passed 133 Vitest tests, eight Chromium workflows and isolated Docker startup. No merge into master is part of this work.

## 6.1 CRM acquisition slice

- Route `/growth` reuses the application shell, centrally configured Growth name, Bento layout, metric cards and existing lead-source chart. Existing navigation registry shows the remaining Growth modules as upcoming.
- The `src/modules/growth/overview.ts` service uses tenant-scoped Prisma aggregation and requires existing `CRM_VIEW`. It reads existing non-deleted leads and clients, accepts 7, 30 and 90 day presets and an exact recorded CRM source, and exposes no contact data. No new database migrations, API endpoints, credentials, environment variables or jobs.
- Reported measures are lead acquisition, UTC daily trends, current status counts, lead conversion rate, new client records and source distribution. A zero lead denominator leaves the conversion rate unavailable. Source-filtered client count is unavailable because CRM client records do not carry that source dimension. Current statuses do not establish passage through a historical funnel.
- Remaining 6.1 scope includes separate MQL and SQL, campaign/channel filters and performance, verified audience and form measures, email engagement, spend, CAC, attributed revenue, ROI, calendar, retention, referrals and AI narratives.
- The base acquisition overview is in `a60fac0`. The authenticated recovery suite exposed an intermittent stale sign-in navigation during baseline testing. `9c084e4` makes successful credentials sign-in load a fresh dashboard document using the new session.
- TypeScript, ESLint and 134 Vitest tests passed for the initial slice. ESLint reported two existing warnings. A Kora production build passed for the initial slice. The trend follow-up passed TypeScript, the targeted database test and real Chromium rendering including a CRM-created lead, source filtering and all three themes at desktop, tablet and mobile sample widths.

Milestones 6.2–6.10 are pending. Resume by designing audience and consent storage around CRM contacts, keeping the marketing provider separate from transactional and shared inbox accounts. Do not activate the remaining navigation items before testing their functionality. Preserve the single Next.js Docker build and the release safeguards in the recovery runbook.
