# Kora frontend module remediation

## Source and deployment

Work continued on `feature/kora-r3-r7-functional-completion`. At intake the branch, local `master`, and live `origin/master` all pointed to `7a07553132c939223310f9c96655e7fffcbf0ca0`. The live ref was read with `git ls-remote`. The public production health endpoint returned HTTP 200 with database and Redis checks on 30 November 2026. Its body and headers exposed no revision. The Dockerfile writes `/app/GIT_SHA`, but the running image metadata and Coolify deployment history were unavailable. The authenticated production routes and deployed revision remain unverified.

Local implementation commit `10a2bec` contains the frontend changes, tenant checks, attachment link migration and regression tests. It also corrects a Zod PATCH default that supplied empty arrays when the caller omitted members, assignees or labels. The previous completion request could clear a task’s assignees.

The additive migration `20261130230000_work_attachment_links` applied successfully to the local PostgreSQL fixture. It stores HTTPS document links by tenant and by project or task. A future authorised release needs the migration before serving the updated detail endpoints.

The reported Projects and Tasks symptoms are reproducible from the baseline source. Both routes originated in Phase 3 `1a02f63`. The registry points directly to those App Router pages. The authenticated portal variants serve a different audience. There is no application catch-all or alternate staff implementation in the inspected history. Both pages mapped missing query data to an empty list. Empty tenants, failed API calls and permission denials could therefore look identical. The baseline APIs already supported project and task listing and writes. There were no workspace-specific feature flags or swallowed server component exceptions in these two client pages.

The first local Chromium run exposed a separate schema mismatch. Registration returned Prisma `P2022` even while local health checks passed. Applying the 15 pending checked-in migrations restored registration. This establishes the local fixture failure only. R5 `5f5aa82` already connected the knowledge, asset and service request workspaces. Helpdesk and resource analytics were connected in `19491b9`, and R3 `2c79c1a` connected workforce management.

## Work Management routes

| Module and sidebar route | Frontend | Previous state and cause | Current state and verified actions | Remaining scope | Source reference |
| --- | --- | --- | --- | --- | --- |
| Projects · `/projects` | `WorkPage` and `WorkWorkspace`, with `/projects/[id]` | Phase 3 list-only page had no management controls, error display or empty state. | Dedicated detail page, tenant-scoped associations, project and team management, milestone and task creation, linked HTTPS documents, time entries, archive, filters and views. Progress is derived from completion of non-deleted project tasks. | Direct file uploads, full milestone lifecycle and owner production acceptance. | `1a02f63` and this remediation |
| Tasks · `/tasks` | `WorkPage` and `WorkWorkspace`, with `/tasks/[id]` | Phase 3 list-only page hid empty and failed results from the same fallback. | List and status board, personal and team scope, standalone and project work, assignment, completion, subtasks, checklists, comments, HTTPS attachment links and time entries. Project-linked tasks inherit the associated client. Daily and weekly recurrence creates a successor on completion. | Direct file uploads, calendar-driven recurrence and owner production acceptance. | `1a02f63` and this remediation |
| Service Requests · `/service-requests` | `OperationsWorkspace` | R5 already connected the staff API. | Tenant-backed create, status edit, detail and discussion with persistence. | Full approval, SLA and staff-to-portal journeys. | `cc29fb2`, `5f5aa82` |
| Helpdesk · `/helpdesk` | `OperationsWorkspace` | Staff ticket management existed. The comment API was disconnected from the detail panel. | Ticket creation and status editing, detail discussion with persisted comments. | Assignment, routing and staff-to-portal acceptance beyond the exercised paths. | `19491b9` and this remediation |
| Workflows · `/workflows` | `WorkflowsWorkspace` | Read-only list suppressed load failures and lacked authoring. | Existing API backs task-creation workflow authoring, metadata editing, explicit loading and failure states, and execution history. | Action and condition authoring beyond task creation, execution and worker acceptance. | `1a02f63` and this remediation |
| Service Catalogue · `/service-catalogue` | `ServiceCataloguePage` | Existing CRUD and price history treated API errors as empty data. | Explicit retryable load failure. Catalogue creation and persistence covered in the operations suite. | Full catalogue lifecycle, pricing and restricted member acceptance. | `f3152f3` and this remediation |
| Knowledge Base · `/knowledge-base` | `OperationsWorkspace` | R5 already connected authoring and history. | Article creation, status/content edits and version history. | Publishing visibility and portal acceptance. | `5f5aa82` |
| Assets · `/assets` | `OperationsWorkspace` | R5 already connected CRUD and purchase costs. | Asset creation, maintenance transition and persisted purchase cost. | Full lifecycle and portal acceptance. | `5f5aa82` |
| Team · `/team` | `TeamPage` | R3 already connected workforce APIs. | Department, team, membership assignment and profile/capacity edits exercised before the broad test stopped. | Full role and staff lifecycle acceptance. | `2c79c1a` |
| Resource Planning · `/resource-planning` | `ResourcePlanningPage` | Existing permission-aware live time and timesheet analytics. | Authorised zero-state and task-to-billable-hours readout covered by browser checks. | Forecasting, staffing plans and complete timesheet approval acceptance. | `19491b9` |

Project and task APIs enforce view/manage capabilities and tenant scope independently of the UI. Association pickers use active organisation data. Resource Planning uses the analytics capability. The operations pages use their existing per-module capabilities, and the catalogue service uses CRM view/manage. Browser coverage of every permission combination remains open.

## Validation and evidence

- The final focused Chromium run passed all four tests across `work-management.spec.ts` and `operations-management.spec.ts`.
- The initial browser run stopped at fixture registration with HTTP 503. Existing local migrations applied successfully and registration returned 201.
- The broad application recovery test exercised profile settings, team management, Contacts, Pipeline, Projects, Tasks, Invoices, Inbox, Calendar, Communications and Growth. It timed out twice at the Growth audience Value 2 selector before its registry-wide sweep. The audience editor reset after the second rule was changed, leaving that scenario open.
- A separate Chromium sweep passed all 42 distinct enabled sidebar routes. Each route rendered a main heading and visible workspace content such as a control, record list or report. The sweep checks rendering. Module-specific persistence and permission evidence appears with the relevant tests.
- The Projects and Tasks journey passed on PostgreSQL and Redis in Chromium. The test opened both routes from the sidebar, created and edited a project, assigned a member, added a milestone and project task, persisted a document link, and reloaded. It created standalone and project tasks, changed priority and status, completed tasks, switched views and scopes, and reloaded assignments, checklist, comment, time and attachment data. It verified a weekly successor, 50% project progress from two tasks, and one recorded billable hour in Resource Planning. It also checked the project search empty state, archived the project, reloaded, and checked for horizontal overflow at 390 pixels.
- The second organisation was empty. Direct requests for the original project and task and attempts to use foreign project, parent task and attachment IDs returned 404. The restricted sales member could read both workspaces and received 403 for writes.
- The operations suite passed in Chromium. It created and edited requests, tickets, articles and assets, checked their persisted records and history, created and edited a workflow, created a catalogue item, and checked the empty resource totals.
- TypeScript and targeted ESLint passed. The Phase 3 operations and tenant isolation integration suites passed all 15 tests.

## Browser screenshots

- Empty and populated Projects. [Empty project list](evidence/frontend-remediation/projects-empty.png) · [Project detail](evidence/frontend-remediation/project-detail.png) · [Mobile project list](evidence/frontend-remediation/projects-mobile.png)
- Empty and populated Tasks. [Empty task list](evidence/frontend-remediation/tasks-empty.png) · [Task board](evidence/frontend-remediation/tasks-kanban.png) · [Task detail](evidence/frontend-remediation/task-detail.png)
- Staff operations. [Service request](evidence/frontend-remediation/request.png) · [Helpdesk ticket](evidence/frontend-remediation/ticket.png) · [Knowledge article](evidence/frontend-remediation/article.png) · [Asset record](evidence/frontend-remediation/asset.png)
- Operations tools. [Workflows](evidence/frontend-remediation/workflows.png) · [Service catalogue](evidence/frontend-remediation/service-catalogue.png) · [Resource Planning](evidence/frontend-remediation/resource-planning.png)

No branch merge, push or deployment was performed.
