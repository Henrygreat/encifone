# Module acceptance matrix

Baseline `e5a96a0`. This matrix records evidence levels, including pending verification. The staff portal and payment environments were not inspected in production. Where detailed test or authorisation evidence is not recorded, the gate is pending. See the capstones for historical checks and provider setup.

| Phase | Module and route | Frontend | Backend and database | Permission and test evidence | Runtime and open work |
| --- | --- | --- | --- | --- | --- |
| 1 | Home `/dashboard` | Dashboard | Tenant aggregate services | Existing auth and tenancy tests | Authenticated smoke, workspace switching |
| 3 extended | My Work `/my-work` | Staff workload | Existing tasks and projects | Pending route-specific review | Full workflow pending |
| 2 | Leads `/leads`, Contacts `/contacts`, Companies `/companies`, Clients `/clients` | CRM lists and record workflows | Existing CRM APIs, models and migrations | Existing CRM integration suites | Contacts smoke and client fixture create, full CRUD pending |
| 3 | Onboarding `/onboarding-templates`, Client Portal `/portal` | Onboarding configuration and separate portal | Portal sessions and onboarding models | Existing portal scope tests | Role and client lifecycle pending |
| 2 | Pipeline and Opportunities `/deals`, Proposals `/proposals`, Contracts `/contracts` | Pipeline and document workflows | Existing CRM and commercial services | Historical sales tests | Pipeline smoke, e-sign and provider lifecycle pending |
| 3 extended | Projects `/projects`, Tasks `/tasks` | Management screens | Operations APIs and models | Foreign-project check | Authenticated smoke, assignments and full CRUD pending |
| 3 extended / 4 | Service Requests `/service-requests` | Search and authoring restored | Service request and comment models and APIs | Server capabilities, foreign client rejection | Operations regression spec, enterprise gaps in report |
| 3 extended | Knowledge Base `/knowledge-base` | Search and authoring restored | Categories, articles and versions | Server capabilities, foreign category rejection | Operations regression spec, enterprise gaps in report |
| 3 extended | Assets `/assets` | Search and authoring restored | Assets, activity and assignment history | Server capabilities, foreign linked record rejection | Operations regression spec, enterprise gaps in report |
| 3 extended | Helpdesk `/helpdesk` | Search, status filter, create, edit and detail | Tickets and comments | Server capabilities and foreign linked record rejection | Operations regression spec, comments, assignment and SLA workflow pending |
| 3 extended | Workflows `/workflows` | Definition list and recent executions | Existing engine, queue and models | Integration checks for foreign workflow and idempotency | Needs editing, triggers and explicit empty/error states |
| 3 extended | Service Catalogue `/service-catalogue` | Authoring and pricing UI | Services and price history APIs | Full route check pending | Catalogue CRUD and relationships acceptance pending |
| 3 extended | Team `/team` | Directory only | Workforce APIs, membership and profile models | Full route check pending | Needs profile and team management controls |
| 3 extended | Resource Planning `/resource-planning` | Server-rendered workforce aggregate cards with explicit access state | Existing workforce analytics service and time data | Analytics capability enforced | Fresh tenant zero values in operations spec, allocation workflow pending |
| 4 / 4.1 | Estimates `/estimates`, Invoices `/invoices`, Payments `/payments`, Expenses `/expenses` | Finance management | Finance services and models | Existing finance suites | Invoice smoke, full lifecycle and live provider pending |
| 4 | Subscriptions `/subscriptions`, Retainers `/retainers`, Profitability `/profitability`, Forecasting `/forecasting` | Recurring operations and reports | Existing billing and report services | Existing finance suites | Billing and reconciliation verification pending |
| 5 / 5.1 | Universal Inbox `/inbox`, Calendar `/calendar`, Communication Centre `/communications`, Website Chat `/communications/manage/website-chat` | Config and staff interfaces | Existing communication, appointment and chat services | Existing communications tests | Authenticated smoke, providers and scheduling pending |
| 6.1 / 6.2 | Growth Overview `/growth`, Audiences `/growth/audiences` | CRM acquisition and segmentation | CRM and audience models | Growth tenant integration tests | Browser covered core trends and segment creation |
| 6.3 / 6.4 | Campaigns `/growth/campaigns`, Lead capture forms `/growth/forms` | Authoring and enquiry capture slices | Growth APIs and optional public form capture | Existing Growth integration suite | Browser, bulk email, consent and landing pages pending |
| 6.6 / 6.7 | Social Media `/growth/social`, Content Studio `/growth/studio` | Planning and content drafts | Existing Growth persistence and AI gateway | AI mocked in existing suite | Live publishing and browser verification pending |
| 6.8–6.10 | Reviews & Reputation `/growth/reputation`, Referral links `/growth/referrals`, Growth Analytics `/growth/analytics` | Feedback, referral capture and reporting slices | Growth forms and reporting services | Existing Growth integration suite | Browser, rewards and finance attribution pending |
| 1 | Organisation Settings `/members` | Membership and invitation UI | Organisation and membership services | Existing identity and tenant tests | Workspace switch smoke, full invitation lifecycle pending |

Navigation entries without a route remain upcoming in that navigation context. Some disabled entries overlap separately exposed functionality, such as the existing client portal, communication settings and general workflow engine. This does not establish that the disabled navigation concept itself meets acceptance.
