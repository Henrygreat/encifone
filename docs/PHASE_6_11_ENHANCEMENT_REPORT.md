# Phase 6.11 enhancement report

Branch `feature/phase-6-11-growth-enhancement` starts at consolidated `84b0dd2`. The [functional gap analysis](PHASE_6_FUNCTIONAL_GAP_ANALYSIS.md) records baseline coverage.

## Delivered

- Social now has a date-based month, week and day calendar, platform filtering, counts of the visible plan, draft rescheduling by drag and drop or the edit form, and a composer opened on demand. Approval and manual text download remain available through the existing workflow. The calendar and monthly CSV show at most 100 matching posts. The CSV uses existing spreadsheet formula safeguards. Its response reports truncation in `X-Export-Truncated`.
- Social can request captions and hashtags, rewrites, translations, weekly and monthly plans, and copy improvements. Generation uses the existing Content Studio service, tenant brand voice, provider configuration, rate limits and usage logging. The output opens in Content Studio for human review. A reviewer can copy approved content into a social draft.
- Lead Capture Forms exposes a paginated submission report with received time and recorded UTM source, medium and campaign. The report reads by tenant and form and excludes contact details.

The social calendar reuses revision checking and transactional audit logging. The export adds `GET /api/v1/growth/social/export` with session authorisation, rate limiting and private cache headers. No migrations, dependencies, CSS, theme tokens, Docker build changes or new environment variables are required.

## Remaining scope

Provider accounts, automatic dispatch, engagement, media, live publication history and queues remain open. Draft counts represent planned content. The [integration guide](SOCIAL_MEDIA_INTEGRATION_GUIDE.md) records provider prerequisites. Email Marketing, landing pages, automation journeys, review workflows, loyalty and consolidated attribution remain open as described in the gap analysis.

## Release

- `6923524` adds social calendar, approved export and assisted drafting. `a2e1714` adds enquiry submission reporting.
- TypeScript, production build and 135 Vitest tests passed against the isolated local test database. ESLint passed with two existing warnings.
- Two authenticated Chromium scenarios passed against the local production build. They verified drag rescheduling, approval and CSV output, plus public enquiry capture and staff access to the recorded UTM values.
- The existing mocked AI integration test covers tenant brand guidance and approval. Live AI generation, provider dispatch and engagement, cross-origin embeds, and visual checks across all themes remain unverified.

Review the local commits and use the existing Coolify release workflow. Rollback uses the previous image with its matching worker and the existing database.
