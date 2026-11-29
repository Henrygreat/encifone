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

## 6.3 Campaign authoring slice

Implementation commit `11652d8`.

- `/growth/campaigns` lists tenant campaigns and supports audience selection, plain-text composition, sample first-name substitution, desktop/mobile previews, draft editing, review, approval, reopening, duplication and cancellation.
- `20261128213000_growth_campaigns` adds `GrowthCampaign` with a composite tenant/audience foreign key. Status and draft changes use optimistic revision checks and transactional audit logs. `CRM_VIEW` gates reads, `CRM_MANAGE` gates authoring, and `ORG_UPDATE_SETTINGS` gates approval. The audience dropdown shows up to 100 alphabetically listed records.
- Prisma generation, schema validation, isolated migration and drift checks, typecheck, targeted lint and all 134 Vitest tests passed. Tests cover cross-tenant lookup and audience assignment, stale revisions, approval permissions, duplication and cancellation. Browser validation remains pending.
- Email Marketing remains upcoming. A visual block builder, templates, sender identities, tests, scheduling, provider dispatch, A/B testing and tracking remain open. Approval records a content decision. Marketing still requires channel-specific consent evidence, suppression and unsubscribe handling before dispatch. Keep marketing delivery separate from existing transactional and shared inbox accounts.

Preserve the single Next.js Docker build and the recovery runbook safeguards.

## 6.4 Lead capture slice

Implementation commit `0fad0bc`.

- `/growth/forms` supports creating enquiry forms with optional company and phone fields, publishing and unpublishing, copying iframe markup, and viewing submission counts. `/capture/[key]` serves published forms by opaque UUID.
- `20261128221000_growth_forms` adds form and submission records. Submission, CRM lead creation with existing scoring, and audit logging run in one transaction. A unique form/request key prevents replay. Public posting uses input limits, a honeypot and fail-closed Redis rate limiting. Configure the reverse proxy to supply the client IP header reliably.
- `CRM_VIEW` gates form listing, `CRM_MANAGE` gates authoring, and `ORG_UPDATE_SETTINGS` gates publishing. Submissions never set a CRM marketing consent flag.
- Schema validation, client generation, isolated migration, no-drift check, typecheck, targeted lint and all 134 Vitest tests passed. Tests cover publish permissions, foreign forms, replay and CRM mapping. Rendering, cross-origin embedding and public browser submission remain pending.
- Landing pages remain upcoming. Conditional steps, arbitrary field mapping, CRM contact conversion, consent, verified installs, notifications and conversion rates remain open.

## 6.5 Workflow engine slice

Implementation commit `234b235`.

- The existing workflow engine supports the `rescore_lead` action. Supply `params.leadId` or an execution payload `leadId` through the existing workflow APIs. The workflow initiator needs active membership, workflow management and CRM management at execution. The action uses the existing deterministic CRM scoring and records its result in workflow history. Existing task and notification actions now reject foreign project or recipient IDs.
- No migration, queue service, external dispatch or dependency was added. Typecheck, targeted lint and 134 Vitest tests passed. Integration tests exercise the engine directly and check authorised execution, foreign leads and initiators. Worker execution with this new action and browser validation remain pending.
- Keep the Growth Automations link upcoming until a journey UI exists. Visual authoring, scheduling, retries per step, version snapshots, branching, provider actions and broader triggers remain open.

## 6.6 Manual social planning slice

Implementation commit `550fe4e`.

- `/growth/social` stores social drafts, displays a month-filtered plan, supports editing and approval/reopening, and downloads approved text for manual publishing. It offers platform labels only. Dates are planning dates and trigger no delivery.
- `20261128225000_growth_social_drafts` adds tenant-scoped `GrowthSocialDraft` records. Existing CRM read/manage capabilities govern reads and writes, organisation settings permission governs approval, and updates are revision-checked and audited.
- Account connections, attachments, scheduler, network-specific previews, publication history, retries, engagement and provider APIs remain open. Browser validation remains pending.

## 6.7 Content Studio slice

Implementation commit `20bf76c`.

- `/growth/studio` saves manual and AI-assisted drafts across eight content types. Editors can revise draft text. Organisation settings managers maintain a tenant brand voice and approve or reopen drafts. Approval has no publishing side effect.
- The existing opt-in AI gateway receives only the submitted brief and the tenant’s brand voice. It reports unavailable provider states, uses fail-closed tenant and user generation limits, and records successful token usage. Cost estimates and historical draft versions remain open.
- `20261128231000_growth_content_studio` adds `GrowthContentDraft` and `GrowthBrandVoice`. No new credentials or dependencies. Migration, generation, typecheck, targeted lint and 134 Vitest tests passed. AI tests use a mocked gateway and verify tenant context, approval and missing-provider behavior. Browser validation remains pending.

## 6.8 Portal feedback slice

Implementation commit `067d6d9`.

- `/portal/feedback` accepts feedback from an authenticated client portal session regardless of sentiment. Staff can share that URL from `/growth/reputation`, which shows a tenant-scoped, date-filtered inbox with response count, NPS and satisfaction rate. No responses yields unavailable scores. NPS is promoters (9–10) minus detractors (0–6) as a percentage of responses. Satisfaction is the proportion of ratings of 4 or 5.
- `20261128233000_growth_feedback` adds `GrowthFeedback` with tenant/client integrity and request deduplication. The submission action verifies a portal session, derives client ownership from it, applies Redis rate limits and writes an audit log. Staff reporting requires `CRM_VIEW`.
- Remaining work includes invitations, surveys with configurable questions, escalation, AI response drafts, review platform connections, and browser verification.

## 6.9 Referral link slice

Implementation commit `8dab663`.

- `/growth/referrals` creates and revokes opaque referral URLs for a tenant client and published enquiry form. The existing capture flow records the first qualifying submission per email and form across links. It skips self-referrals matched against the client’s primary contact or portal account addresses. Revoked and foreign codes have no referral effect. Ordinary enquiries can still be captured.
- `20261128235000_growth_referrals` adds `GrowthReferralLink` and `GrowthReferralAttribution`. `20261128235100_growth_referral_cleanup_order` defers the attribution FK check so organisation-owned relations can cascade in a single transaction. Neither migration removes data.
- This is enquiry attribution. The system does not verify control of the submitted email, qualify customer conversions, award points, approve rewards, create credits or pay funds. Programme rules, financial controls, loyalty history and browser verification remain open.

## 6.10 Analytics comparison slice

Implementation commit `7bb44c7`.

- `/growth/analytics` compares adjacent 7-, 30- or 90-day periods for CRM leads, clients, enquiries and referral attribution. It reports recorded receipt totals net of recorded refunds in each currency, visible only with `FINANCE_VIEW`. These totals have no marketing attribution.
- `20261128235900_growth_form_utm` adds optional UTM source, medium and campaign to new form submissions. The dashboard shows up to 20 submitted source values per period without inferring missing traffic. The authenticated, rate-limited `GET /api/v1/growth/analytics/export` exports aggregate period comparisons with no contact data.
- Remaining work includes first/last touch across a complete acquisition journey, attribution to payments or campaigns, spend, CAC, CPL, ROI, customer lifetime value, retention and churn, campaign and automation delivery metrics and browser validation.

Final static validation passed with 134 Vitest tests, TypeScript, the Kora production build and Docker Compose configuration. Prisma applied all 35 migrations on isolated development PostgreSQL and reported no drift. ESLint reported two existing warnings. Browser verification of the new routes remains pending. Resume with channel-specific consent evidence, suppression and unsubscribe before adding a sender or scheduling service.

See the [completion report](PHASE_6_COMPLETION_REPORT.md) for the overall status and release checks.

## 6.11 Functional enhancement checkpoint

Social now has calendar views, drag-to-date rescheduling for unapproved drafts, a planning CSV and access to brand-aware drafting through Content Studio. Form owners can review submission timestamps and recorded UTM values from the forms workspace. The work introduces no migrations, new credentials or provider dispatch. Review the [gap analysis](PHASE_6_FUNCTIONAL_GAP_ANALYSIS.md) and [enhancement report](PHASE_6_11_ENHANCEMENT_REPORT.md) for validation and remaining implementation.
