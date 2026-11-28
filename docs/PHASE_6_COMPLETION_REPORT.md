# Phase 6 Growth implementation report

**Status: partially implemented.** This work continued the existing local `feature/phase-6-marketing-growth` branch at `ce437ae`. The owner brief brings Marketing & Lead Gen forward from the roadmap’s indicative Phase 13, while its Phase 6 Helpdesk and Inbox requirements remain recorded. The working changes cover a usable slice in every Growth milestone. Delivery, attribution and partner integrations still have material open work.

| Milestone | Delivered | Remaining |
| --- | --- | --- |
| 6.1 Overview | CRM acquisition trends, current lead stages, source and date filters. `a60fac0`, `e80a761`. | Campaign economics, distinct MQL and SQL, complete funnel and audience, retention and engagement evidence. |
| 6.2 Audiences | Saved dynamic AND/OR rules and paginated matching contacts. `e3a8b62`. | Static lists, broader segmentation, opt-in evidence, preferences, suppression and unsubscribe. |
| 6.3 Campaigns | Drafts, live plain-text preview, sample name, audience selection, review, approval, reopen, duplicate and cancel. `11652d8`. | Visual block editor, templates, sender identities, real personalisation, test sends, scheduling, delivery, analytics, A/B and verified provider callbacks. |
| 6.4 Forms | Publishable enquiry forms, iframe markup, optional fields, replay protection, CRM lead capture and counts. `0fad0bc`. | Dynamic builder, steps, conditional rules, contact mapping, consent, website verification, notifications, conversion rates and landing pages. |
| 6.5 Automation | Existing workflow engine can rescore scoped CRM leads after verifying the initiating member’s current permissions. `234b235`. | Visual journeys, triggers, branching, timed steps, workflow snapshots, scoped retry semantics and all messaging actions. |
| 6.6 Social | Stored drafts, month filter, approval, reopen and plain-text export. `550fe4e`. | Media, account connections, scheduling, provider publication and recovery, previews and engagement. |
| 6.7 Content Studio | Manual and AI-assisted drafts across eight formats, brand voice, editing, approval and recorded token usage. `20bf76c`. | Content templates, immutable version history, measured performance analysis and provider cost attribution. |
| 6.8 Reputation | Private portal feedback, NPS, satisfaction and date-filtered inbox. `067d6d9`. | Invitations, configurable surveys, escalations, AI response drafts and external reviews. |
| 6.9 Referrals | Revocable links, form capture, deduplicated enquiry attribution and known self-referral filtering. `8dab663`. | Customer conversion qualification, programme and reward rules, points, anti-fraud verification, approvals and financial integration. |
| 6.10 Reporting | Adjacent date comparisons, form UTM capture, role-gated actual collections and aggregate CSV. `7bb44c7`. | First/last touch across journeys, revenue attribution, CAC, CPL, ROI, lifetime value, cohort retention, channel journeys and delivery events. |

## Files and migrations

- `src/modules/growth/` owns campaign, form, social, content, feedback, referral and analytics services. Growth routes live in `src/app/(app)/growth/`. Existing shared navigation registers the implemented routes.
- Public enquiry entry is `src/app/capture/[key]/page.tsx`. Authenticated portal feedback is in `src/app/portal/(authenticated)/feedback/page.tsx`. The only new JSON/CSV-style API is `GET /api/v1/growth/analytics/export`. Other new mutations use authenticated or explicitly public server actions.
- `src/modules/workflows/{engine,service}.ts` extend the existing engine and queue path. `tests/integration/growth.test.ts` validates the new data operations against isolated PostgreSQL.
- New migrations are `20261128213000_growth_campaigns`, `20261128221000_growth_forms`, `20261128225000_growth_social_drafts`, `20261128231000_growth_content_studio`, `20261128233000_growth_feedback`, `20261128235000_growth_referrals`, `20261128235100_growth_referral_cleanup_order` and `20261128235900_growth_form_utm`. They add tables, indexes, validated references and nullable tracking fields. The cleanup-order migration defers a reference check within transactions. No migration deletes records.

## Validation and release gates

- Prisma schema validation, generation, all 35 applied migrations and zero schema drift were checked on isolated development PostgreSQL. TypeScript, the Kora production build, Docker Compose configuration and 134 Vitest tests passed. ESLint reported zero errors and two existing warnings. The growth integration test verifies tenant isolation, role separation, revision checks, enquiry replay handling, workflow actors, mocked AI, feedback metrics, referral deduplication and permissions on financial reporting.
- Browser testing of the new screens, cross-site iframe behaviour, CSV download, fresh container startup and real worker consumption of the new action remain pending. No localhost connection investigation was performed. The previous checkpoint covers browser verification of the overview and audience screens.
- AI generation was tested with mock responses and unconfigured-provider behavior. No live provider traffic, marketing sends or external publishing occurred. Full email sending still requires separate marketing credentials, permission to send with the selected provider, verified callbacks and tested consent and suppression. No provider is presented as connected by these Growth slices.
- Global CSS, Tailwind, Kora assets, existing dashboard layout, dependencies and Docker build architecture are unchanged.

## Manual deployment and rollback

Use a staging database and Redis. Keep the existing environment variables and a canonical `APP_URL`, and verify the reverse proxy’s trusted client-IP configuration. Before exposing new routes, back up the target database, apply `pnpm db:migrate:deploy` through the existing migration service, verify app and worker health, and exercise the pending browser workflows. Confirm provider features and production consent flows separately. Full Phase 6 is not ready for production release.

Rollback by selecting the previous known-good compatible application and worker images and leaving the additive migrations and stored Growth records in place. Verify database compatibility with those images and retest readiness. Do not reset migrations or delete volumes. The [deployment optimisation guide](DEPLOYMENT_OPTIMISATION.md) gives the existing release and retention procedures.
