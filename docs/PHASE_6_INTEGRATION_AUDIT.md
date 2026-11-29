# Phase 6 integration audit

Baseline `acdf395` on consolidated master includes the 6.12 identity, settings and Meta Page connection work. Review sources include the Phase 5 and 5.1 capstones, the Phase 6 completion, 6.11 and 6.12 reports, Prisma schema, NextAuth handler, integration registry, inbox gateways and webhooks, appointments and recurring worker. This is a repository and isolated test audit. Production connections and account entitlement were outside the run.

| Provider or capability | Baseline classification | Evidence and actual gap |
| --- | --- | --- |
| Password | Implemented and browser tested | Credentials provider, Prisma user password hashes, existing invitations and memberships |
| Google identity | Configured implementation, live unverified | NextAuth identity callback, email claim check, password-confirmed linking |
| Microsoft identity | Partial, credentials required | Existing Entra single-tenant callback, previously linked users only |
| Magic link | Partial, credentials required | Existing verified-address Resend path; no live mailbox test |
| GitHub, LinkedIn, X, Facebook, Apple identity | Missing at baseline | No respective configured identity provider. Separate from social and file authorisation |
| Facebook Pages | Partial, credentials and Meta approval required | OAuth and persisted Page selection. Baseline has no publication or insights |
| Instagram, Threads | Placeholder | No discovery, tokens, media or publish adapter |
| LinkedIn | Placeholder | Personal versus organisation roles, approved products and permissions need validation |
| X | Placeholder | API write and metrics access may depend on current access tier. No adapter |
| TikTok | Placeholder | Direct Post capabilities and audit depend on account and app. No adapter |
| YouTube, Pinterest | Placeholder | Channel or board discovery, publish and metrics absent |
| Resend | Implemented shared inbox slice, live unverified in this run | Signed Svix events, encrypted mailbox credentials, receive, reply and provider events. Separate transactional paths exist |
| Gmail and Google Workspace, Outlook and Microsoft 365 | Placeholder | No separate mailbox authorisation, token rotation, backfill, incremental sync or send adapter |
| SMTP/IMAP, Zoho Mail | Placeholder | No hostname validation, secure connection transport or sync |
| Twilio SMS | Implemented two-way slice, credentials required | Signature validation and number-scoped management; live number eligibility depends on provider and region |
| WhatsApp Cloud, Vonage, Telnyx, Termii, Africa’s Talking | Placeholder | No provider adapter, matching consent workflows or live verification |
| Kora Website Chat | Implemented | Session and origin checks, multiple widgets, polling and installation tracking |
| Kora Calendar and Booking Pages | Partial | Staff appointments and reminders exist. Public booking pages and their atomic reservations are missing |
| Google Calendar, Outlook Calendar, Microsoft 365 Calendar | Placeholder | External authorisation, event changes and sync reconciliation missing |
| Stripe Connect | Implemented invoice collection slice, credentials required | Existing checkout and verified payment webhook. Check live processor configuration separately |
| Anthropic | Implemented through existing AI gateway, credentials required | Tenant opt-in, encrypted credentials and mocked tests. Provider availability depends on configuration |
| Drive, OneDrive, Dropbox | Missing | No file discovery, import or source tracking |
| GitHub service, Slack, Teams, n8n, accounting | Missing | No account-specific service adapters for requested scope |
| General webhooks | Partial | Signed inbound events exist for implemented providers. A general subscription and delivery framework is missing |

Growth routes expose acquisition trends, audience segmentation, campaign authoring, public enquiry capture, manual social drafts, Content Studio, private feedback, referral links and period reports. Partial capabilities include CRM-backed lead rescoring and UTM capture. Email sending, landing pages, journey authoring, review outreach, loyalty rewards and campaign-to-revenue attribution remain open. Navigation is not release evidence.
