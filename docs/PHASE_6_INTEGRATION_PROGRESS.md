# Phase 6.13 integration progress

Branch `feature/phase-6-integration-completion` starts at `acdf395`. See the [baseline audit](PHASE_6_INTEGRATION_AUDIT.md).

## Facebook Page posting

`217ac37` adds text-only publishing to approved Facebook Pages drafts. It exposes immediate queueing, UTC scheduling, multiple destinations, scheduled cancellation, provider-confirmed IDs and per-destination history. `20261129100000_growth_social_delivery` adds the durable destination table and a publishing permission flag on existing accounts. App and worker use the existing Redis queue and database. Read `src/modules/growth/social-delivery.ts`, the Facebook adapter and the worker scheduler.

The test uses the isolated database with mocked outbound provider responses. Concurrent sweeps claim each destination once. Canceled destinations are skipped. A transport failure remains unknown and is never automatically resent. Reconnecting is necessary to request the publishing permissions. Live Meta approval, external confirmation and worker container acceptance are pending.

## Audience and discovery

The existing Growth audiences editor supports up to 12 matching conditions, adding and removing rows, a CRM status selector, saved editing and a tenant-scoped count before save. Existing rule definitions and saved audience IDs are preserved. Each match count is rate-limited and uses the same predicate as the saved preview.

The Integration Centre adds search and an attention filter. Resend and Twilio health labels now require observed activity to show Connected. Facebook shows stored authorisation and local expiry, with provider health polling still open. GitHub sign-in uses the existing explicit link-intent flow and is deployment-gated. GitHub repository access is separate and remains open.

`4b2ddd1` adds GitHub OAuth and discovery filters. `59c8720` adds dynamic audience conditions, preview and editing. These milestones add no database entities. See the [release status](PHASE_6_FINAL_COMPLETION_REPORT.md) for checks.

## Recovery point

The next implementation step is an explicit retry path for definitively rejected Page deliveries with durable attempt history and a real authorized staging test. Keep unknown responses out of automatic retries. In parallel with later provider work, native booking can reuse appointments and needs an atomic booking reservation model. Channel consent and suppression remain prerequisites for marketing dispatch. No Phase 7 work was started.
