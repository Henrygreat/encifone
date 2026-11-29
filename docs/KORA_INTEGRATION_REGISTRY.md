# Kora integration registry and acceptance

The integration catalogue and concrete adapters are distinct. Relevant source includes `src/config/integration-registry.ts`, `src/app/(app)/communications`, `src/lib/auth.ts`, `src/modules/inbox`, `src/modules/growth` and the existing finance gateways. Status below covers evidenced scope at intake. No live provider operations were executed for this roadmap update.

| Provider or family | Implemented scope | Evidence and setup |
| --- | --- | --- |
| Google, Microsoft Entra, GitHub identity | Existing optional OAuth sign-in; explicit identity linking | Local fixture evidence only for provider flows. Exact callbacks, secrets, scopes and limits in [OAuth provider configuration](OAUTH_PROVIDER_CONFIGURATION.md) and [identity guide](OAUTH_AUTHENTICATION_GUIDE.md) |
| X identity, MFA | Future identity work | Document official protocol, supported user classes and staging challenge/recovery before activation |
| Resend | Inbox send/receive and signed events; separate identity mail configuration | Existing mocked receive/send and webhook tests. Verified sending domain and live acceptance pending. [Email integration guide](EMAIL_INTEGRATION_GUIDE.md) |
| Gmail, Google Workspace, Outlook, Microsoft 365, SMTP and IMAP | Future mailbox adapters | Separate consent, token refresh, sync, health and disconnect tests are required. See [email integration guide](EMAIL_INTEGRATION_GUIDE.md) |
| Twilio SMS | Existing outbound and signed inbound/delivery path | Mock tested. Verify eligible number, configuration, regional access and real test delivery. [Communications enhancement](PHASE_5_1_CAPSTONE_REPORT.md) |
| WhatsApp Business Cloud | Future official adapter | Verify business profile, virtual-number eligibility, consent, templates and signed webhook entries at milestone intake |
| Website chat | Existing widget and scoped messaging | Provider-free. Setup discovery regression still open for R2. [Functional audit](FUNCTIONAL_MODULE_AUDIT.md) |
| Google and Outlook Calendar, Google Meet, Teams meetings | Future service authorisation and sync | No live OAuth path verified. Preserve the existing staff appointment engine. [Calendar and booking guide](CALENDAR_BOOKING_GUIDE.md) |
| Facebook Pages | Optional Page discovery and approved text publishing | Mocked dispatch and claim tests passed. Review Meta approvals, permissions and live worker. [Social setup](SOCIAL_MEDIA_INTEGRATION_GUIDE.md) |
| Instagram, Threads, LinkedIn, X, TikTok, YouTube, Pinterest | Future provider adapters | Do not present these as connected. [Provider prerequisites](SOCIAL_MEDIA_PROVIDER_SETUP.md) |
| Stripe Connect | Existing invoice checkout and reconciliation | Fixture acceptance only in the audited runs. [Finance integration evidence](PHASE_4_1_FINANCIAL_DOCUMENTS.md) |
| Anthropic | Existing gateway adapter | Local simulated gateway coverage; live availability depends on configuration |
| OpenAI, Gemini and compatible alternatives | Future gateway acceptance | Provider selection, metering, fallback, approved credentials and authorised live or sandbox tests required in Phase 7 |
| Drive, OneDrive, Dropbox, SharePoint, Slack, Teams, GitHub service, Jira, Xero, QuickBooks | Future business integrations | Select actual service scope in R7. Confirm app review, account eligibility and paid access before claiming live coverage |

For every provider maintain the official documentation, developer registration, required credential names, route-derived callbacks/webhooks, minimal scopes, approval/pricing constraints, connection test, refresh and disconnect behavior, supported and unsupported capabilities, and exact local/mock/live evidence. Register those details when an adapter and selected permission model exist. Keep application identity separate from service access. A provider catalogue entry does not enable an adapter.
