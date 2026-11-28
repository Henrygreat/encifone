# Growth implementation track

The owner brief calls this track Phase 6. The master roadmap lists Helpdesk and Universal Inbox as indicative Phase 6 and Marketing & Lead Gen as indicative Phase 13. This track brings Growth forward. It does not supersede the Inbox, Helpdesk, workflow or client success acceptance criteria.

The baseline has a tenant-scoped CRM with lead status, source, tags and score, linked sales and client records, finance ledgers, an opt-in AI gateway, workflow execution, a Redis worker, audit logging and an integration centre. Resend shared inboxes, Twilio SMS and website chat are present. WhatsApp is unavailable. The existing public home page is a landing shell. Tenant-managed forms, campaign delivery and attribution remain open. The generic CRM marketing-consent flag does not record channel-specific consent evidence. Campaign design should reuse existing contact CSV import, export, tagging and duplicate-detection services. CRM qualification is a single state and cannot be split into MQL and SQL from historical records.

## Implementation sequence

| Milestone | Work and dependencies |
| --- | --- |
| 6.1 | Read-only CRM acquisition overview first. Add campaign, channel and cost measures as their respective evidence is recorded. |
| 6.2 | Build audiences over existing Contact IDs and implement consent evidence and suppression before any campaign dispatch. |
| 6.3 | Build email authoring, approval, scheduling, dispatch and verified delivery events with a dedicated marketing provider connection. |
| 6.4 | Introduce public lead capture and publishing with scoped identifiers, rate limiting and explicit consent. |
| 6.5 | Extend existing workflow versions, audit and Redis execution for journeys and pre-send consent checks. |
| 6.6 | Build the social workspace and manual export before enabling any authorised provider publishing. |
| 6.7 | Reuse the existing AI gateway for editable Growth drafts and opt-in brand voice with human review. |
| 6.8 | Add honest customer feedback, reporting and escalations tied to CRM records. |
| 6.9 | Add referral attribution, approval and loyalty records with finance controls on rewards. |
| 6.10 | Measure attribution, spend and actual collected revenue with documented cohort and event definitions. |

The [checkpoint](PHASE_6_PROGRESS.md) records validated work in each milestone, and the [completion report](PHASE_6_COMPLETION_REPORT.md) records the remaining scope and deployment checks. Campaign authoring is separate from consent, scheduling and dispatch. Continue with channel-specific consent, suppression and unsubscribe before connecting any marketing sender.
