# Phase 6 functional gap analysis

Baseline `84b0dd2` includes the original Growth checkpoints and the subsequent application audit. This review compares the Growth pages, Prisma-backed services, navigation registry, worker entry points and integration tests with the original Phase 6 brief. The statuses describe verified implementation scope.

| Milestone | Existing functionality | Open commercial requirements |
| --- | --- | --- |
| 6.1 Overview | CRM acquisition counts and trends by source and date | Qualification funnel, spend and ROI, calendar, campaign and retention metrics |
| 6.2 Audiences | Dynamic CRM segments with AND/OR and tenant rules | Static audiences, suppression, channel consent evidence and preferences, advanced behaviour fields and import |
| 6.3 Campaigns and Email | Draft, plain-text audience preview, review, approval, duplication, cancellation | Templates and visual builder, sender identities, test and scheduled dispatch, queues, A/B, webhooks, unsubscribes and reporting |
| 6.4 Forms | Published iframe enquiry capture, replay prevention, basic CRM mapping, captured UTM parameters | Custom and multi-step fields, install verification, controls for marketing consent, landing page builder and conversion denominators |
| 6.5 Automation | Lead rescoring in existing workflow engine | Marketing journeys, trigger wiring, branching, waits, version history and consent-aware channel actions |
| 6.6 Social | Drafts, approval and manual copy export | Multi-account OAuth and health, platform-post variants, media, first comments, links, delivery queue and retries, provider history and analytics |
| 6.7 Content Studio | Brand voice, editable AI suggestions, human approvals, recorded provider usage | More granular cost attribution, versions and measured posting-time recommendations |
| 6.8 Reviews | Private client feedback, NPS and satisfaction | Requests, structured surveys, escalations, AI response workflow and authorised review platform integration |
| 6.9 Referrals | Revocable links, enquiry attribution, self-referral and replay checks | Verified qualification, programmes, reward approvals, loyalty ledger, milestones, retention and broader fraud controls |
| 6.10 Analytics | Period comparison, form UTM, CRM counts, currency-separated receipts and CSV | Campaign delivery, published social data, spend, attributable revenue, CAC, ROI and retention |

Growth dispatch has no provider-backed execution path. Implement channel consent, unsubscribe and suppression checks and provider event reconciliation before introducing bulk sending. The transactional communication configuration and existing workflow worker can be reused at their established boundaries. Email Marketing, Landing Pages, Marketing Automations and Loyalty remain upcoming in navigation pending their functional workflows.
