# Phase 6 release status

**Phase 6 remains open.** The 6.13 checkpoint delivers Facebook Page text publishing, a dynamic audience editor, GitHub identity linking and integration discovery improvements. See the [baseline audit](PHASE_6_INTEGRATION_AUDIT.md) and [recovery checkpoint](PHASE_6_INTEGRATION_PROGRESS.md).

| Provider | Implemented scope | Configuration and approval | Automated evidence | Live status and remaining work |
| --- | --- | --- | --- | --- |
| Password | Auth and memberships | App auth configuration | Chromium and existing integration tests | Local verified |
| Google | Identity registration and linking | Existing Google app credentials and OAuth consent | Existing identity guard coverage | Live unverified |
| Microsoft | Explicit link and tenant-bound sign-in | Entra single tenant and app credentials | Existing identity guard coverage | Live unverified; open registration pending |
| GitHub | Link and sign into existing Kora account | OAuth app and callback | Chromium with mocked consent verifies state, S256 and identity-only scope | Live callback and linking unverified; no repository authorisation |
| Resend | Shared inbox and existing transactional paths | Sender domain, API key, signing secret | Existing provider and inbox tests; scoped Chromium smoke | Live unverified; bulk sending open |
| Twilio | Two-way SMS | Supported SMS number, account credentials and callbacks | Existing communications tests | Sandbox/authorised number verification required |
| Facebook Pages | OAuth selection, approved text delivery, per-destination status | Meta app, publishing scope approval and opt-in flag | Mock responses with real Postgres, concurrent claim and cancellation tests | Live unverified; media, retry and metrics open |
| Instagram, Threads, LinkedIn, X, TikTok, YouTube, Pinterest | Registry and setup references | Provider-specific access, approval or plan may apply | No dispatch adapter to test | Engineering and external authorisation open |
| Google Workspace, Microsoft 365, SMTP/IMAP, Zoho | Registry only | Separate authorisation or secure mail credentials | No adapters | Engineering open |
| Google/Outlook Calendar | Registry only | Separate calendar consent | Staff calendar regression only | No external integration |
| Kora Booking | Existing staff appointments | App and worker | Existing calendar tests | Public booking not implemented |
| Website Chat | Widget installation and conversations | Org widget and allowed origins | Existing integration tests | Production installations not checked in this run |
| WhatsApp and other SMS providers | Discovery only | Official provider credentials and consent rules | No adapters | Engineering and provider acceptance open |
| Stripe Connect | Invoice payment checkout and event processing | Stripe keys and connected accounts | Existing finance tests | Live reconciliation requires sandbox or production validation |
| Anthropic | Tenant-configured AI gateway | Provider key and organisation authorisation | Mocked gateway tests | Live unverified |
| Cloud storage, accounting and developer automation | Unimplemented general adapters | Provider authorisation varies | No adapter coverage | Engineering open |

## Release boundary

TypeScript, Prisma validation and generation, production app build, worker bundle dependency validation and Docker Compose configuration passed. ESLint reported two existing warnings. The isolated PostgreSQL database applied 37 migrations and matches the Prisma schema. The existing social-account unique index uses its actual PostgreSQL name, with no index rebuild.

All 139 Vitest tests passed. Five Chromium scenarios passed against the local build. They exercised password sign-in, workspace switching, core CRM, project, task, finance and communication routes, social fallback, enquiry capture, audience editing and preview, settings search and fixture GitHub initiation. No real social post or email was sent. Live callbacks, provider-side permission approval, Redis worker execution in its container, live provider analytics and production data remained outside the run.

Local implementation checkpoints are `217ac37` for Facebook delivery, `4b2ddd1` for GitHub and integration discovery, and `59c8720` for audiences. Global CSS, branding assets and the Docker build targets were preserved.

Use the existing Coolify migration service for the additive delivery table. Configure optional Facebook publishing and GitHub identity only after reviewing the corresponding guides and verifying authorised accounts in staging. Rollback disables `FACEBOOK_PUBLISHING_ENABLED` and any new identity flags, then restores the matching previous app and worker images. Keep delivery records and the additive migration. Confirm or manually reconcile unknown publication outcomes before resending anything.
