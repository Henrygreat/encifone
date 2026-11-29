# Phase 6.12 implementation report

Branch `feature/phase-6-12-integrations` starts from clean consolidated master at `b78c9e8`. The audit found NextAuth v4 credentials and optional Google, an existing Prisma Account adapter, org-scoped communication settings, a shared AES-GCM secret helper, Redis/BullMQ, and manual social drafts. There was no provider publishing engine or existing persistent social account model to extend.

| Milestone | Status |
| --- | --- |
| 6.12.1 Registry | Existing settings extended with identity and social registry |
| 6.12.2 Identity | Hardened Google, opt-in single-tenant Microsoft with explicit prelink, and opt-in verified-address magic links |
| 6.12.3 Account linking | Password step-up, single-use intent, scoped unlink and audited provider identities |
| 6.12.4 Integration centre | Existing hub and platform-only, deployment-backed configuration view |
| 6.12.5 Meta | Facebook Page OAuth and local account management implemented; Instagram open |
| 6.12.6–6.12.10 | Additional adapters, publishing destinations and queue, refresh, webhooks, analytics and provider health remain open |
| 6.12.11 Verification | See validation below and the setup guides |

Migration `20261129090000_growth_social_accounts` adds `GrowthSocialAccount`. No existing rows are modified. Optional provider configuration is passed only to the app container. Docker targets and worker build architecture retain their current arrangement.

See [identity setup](OAUTH_AUTHENTICATION_GUIDE.md), [integration management](UNIVERSAL_INTEGRATION_CENTRE.md), [provider setup](SOCIAL_MEDIA_PROVIDER_SETUP.md) and [publishing architecture](SOCIAL_PUBLISHING_ARCHITECTURE.md). This checkpoint is partial. Live OAuth, provider consent, return flows and token expiry have not been verified with real applications.

## Validation

- TypeScript, Prisma schema validation and client generation, production build and Docker Compose configuration passed. The isolated loopback database applied migration `20261129090000_growth_social_accounts`, bringing it to 36 migrations. ESLint reported two existing warnings.
- All 138 Vitest tests passed. The new integration scenarios verify one-use state and link intents, mocked Meta discovery and fixed callback use, tenant-bound Page selection, hidden and encrypted stored tokens, and scoped local disconnect.
- Three Chromium scenarios passed with optional providers disabled. They covered existing password sign-in, workspace access and switching, denial of platform settings to an organisation owner, rejection of unauthenticated, cross-origin and wrong-password method changes, integration discovery, and the existing manual social calendar. The wider smoke test exercised Aurora, Professional Dark and Professional Light.
- Live provider flows, positive account-link completion, magic email delivery, publishing, worker startup and Docker image execution remain unverified.

## Checkpoints and release

- `57a2c08` adds identity, workspace setup and Account Security.
- `05e791a` adds integration discovery, platform configuration and Facebook Page connections.

Review the two commits, configure only the desired providers in Coolify, and run the regular migration service before starting the app. Leave external provider flags disabled until their respective sandbox or authorised test-tenant checks pass. Check password sign-in and the existing communication pages first. To roll back, disable the new provider flags and restore the prior app image with its matching worker. Keep the additive table and existing records intact.
