# Phase 3 operations remediation

See the [functional audit](FUNCTIONAL_MODULE_AUDIT.md) and [acceptance matrix](MODULE_ACCEPTANCE_MATRIX.md). The remediation preserves the deployed design system, navigation registry, existing portal routes and production Docker architecture.

| Module | Remediated staff scope | Remaining enterprise scope |
| --- | --- | --- |
| Knowledge Base | Search, status and pagination, detail and editing, category creation and selection, tags, review dates, publish, archive, client visibility controls. The existing service writes content versions. | Rich text and attachments, nested categories, version history and restoration UI, approval, templates, related articles, analytics and feedback, Helpdesk integration, document-aware AI and portal acceptance. |
| Assets | Search, status and pagination, registration and editing, asset reference, type, client ownership, location and purchase, warranty and renewal dates. | Serial numbers, QR and barcode labels, category and allocation management, supplier, costs and depreciation UI, schedules, reminders, attachments, import and export, activity and transfer UI, reporting and integrations. |
| Service Requests | Search, status and pagination, client-linked creation, editing, detail, category, urgency, priority and due date. | Generated references, wizard and custom forms, assignment UI, approval engine, working SLA timers and alerts, related work UI, fulfilment, templates, recurrence, attachments, notifications, feedback and portal acceptance. |
| Helpdesk | Search, status and pagination, ticket creation, editing, details, client link, queue, severity and due date. | Staff comment and assignment UI, SLA automation, reports and full portal acceptance. |
| Resource Planning | Staff time aggregates read with server authorisation. | Capacity planning, allocation and full timesheet workflow. |

The four write services now reject foreign linked records. Historically inconsistent links remain a data audit item. Database constraints and verification of related modules are separate work. The flow uses existing Prisma models, API routes, roles, audit services and 35 migrations.

Client lookup presently exposes up to 100 clients in the management forms. Beyond that, a search-backed picker is required. Basic article content is plain text. Optional date and linked selections retain existing stored values when cleared in the editor.

## Validation and release

- Prisma schema validation and client generation passed. The isolated loopback database reported 35 migrations and no pending migrations. The default development database failed the Growth test because its schema lacks the existing GrowthCampaign table. Leave that database unchanged and use the isolated database for this audit.
- TypeScript passed. ESLint passed with two pre-existing React Hook Form warnings. Vitest passed 135 tests across 24 files, including read-only and cross-organisation write rejection.
- Chromium passed the operations regression and application recovery smoke tests against the built application. The operations spec creates, edits and views records in a fresh tenant after a reload. The recovery spec covers workspace switching, core route rendering and sampled theme and viewport behaviour. Detailed cross-theme validation of each operations screen remains pending.
- The production build completed with TypeScript validation enabled. Docker Compose configuration validation passed. Image rebuild, worker runtime, production tenant data and live provider credentials were outside this run.
- `cc29fb2` delivers Knowledge Base, Assets and Service Requests. `19491b9` delivers Helpdesk management and Resource Planning query correction.

Deploy through the existing Coolify workflow after review. Run the usual migration service and confirm readiness. This change adds no migration, variable or Docker service. Verify an owner and a restricted staff account in staging, then check portal visibility for one published and one internal article. To roll back, redeploy the previous known-good image with its matching worker and keep the database and newly created records.

The remaining roadmap work is open. Prioritise request and Helpdesk comments and assignments, Knowledge Base versions, asset activity, and the Workflows and Team management interfaces. Expand the browser acceptance gate per route and provider before making phase-wide completion claims.
