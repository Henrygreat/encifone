# Roadmap & MVP Scope — EncifOne

R1 and R2 local recovery evidence and outstanding release prerequisites are recorded in the [R1/R2 release readiness report](recovery/R1_R2_RELEASE_READINESS_REPORT.md). R3 awaits both release decisions.

## Recovery and development programme

**Kora — Your Intelligent Business Companion.** The programme develops a unified workspace with shared business context, verified workflows and permission-aware automation. The historical scopes and phase numbering below remain available for traceability. Recovery milestone numbers are separate from development phase numbers.

**Current gate: R1.** R1 source is present in verified Git master `1a32b50`. The critical invitation path and selected account, tenant, API and file controls passed locally. Live provider, ingress, storage, rollout and owner acceptance evidence remains open. R2 is blocked. See [release gates](KORA_RELEASE_GATES.md) and [recovery progress](recovery/RECOVERY_PROGRESS.md).

| Recovery milestone | Programme scope | Release sequencing |
| --- | --- | --- |
| R1 Security and account protection | Existing dedicated mandate; contain invitation risk, verify identity, tenant and abuse controls, storage and operations | Source included; release open |
| R2 Application stability | 2.1 repair enabled routes and interactions, 2.2 reliability, 2.3 deployment stability, 2.4 route and primary-action acceptance | After deployed and approved R1 |
| R3 Foundation | 3.1 identity, 3.2 organisations, 3.3 preferences, 3.4 integration registry | After approved R2 |
| R4 CRM, sales and clients | 4.1 CRM, 4.2 pipelines, 4.3 proposals and contracts, 4.4 onboarding, 4.5 portal, 4.6 client success | After approved R3 |
| R5 Operations | 5.1 projects, 5.2 tasks, 5.3 helpdesk, 5.4 service requests, 5.5 catalogue, 5.6 knowledge, 5.7 assets, 5.8 capacity, 5.9 operational workflows | After approved R4 |
| R6 Finance | 6.1 estimates, 6.2 invoices, 6.3 payments, 6.4 expenses, 6.5 subscriptions and retainers, 6.6 finance reporting | After approved R5 |
| R7 Communications | 7.1 Inbox, 7.2 mail, 7.3 SMS and WhatsApp, 7.4 chat, 7.5 calendar and booking, 7.6 business integrations | After approved R6 |
| R8 Growth | 8.1 audiences, 8.2 email marketing, 8.3 social, 8.4 capture and landing pages, 8.5 Content Studio, 8.6 reputation, 8.7 loyalty/referrals, 8.8 automation, 8.9 analytics | After approved R7 |
| R9 Acceptance | Combined business journey, security, accessibility, performance, provider evidence and reconciliation of the original 235 audit requirements | After approved R8. Explicit release acceptance before Phase 7 |

Advanced development starts after approved R9.

| Phase | Programme scope | Branch |
| --- | --- | --- |
| 7 Kora AI Intelligence | Gateway, business memory, assistant, voice, documents, proactive insights and authorised action framework | `feature/phase-7-ai-intelligence` |
| 8 Agents and Digital Workforce | Agent management, executive, sales, marketing, finance, support, project, receptionist, research, compliance and orchestration | `feature/phase-8-ai-agents` |
| 9 Advanced Automation | Visual composer, triggers, actions, durable execution and template marketplace | `feature/phase-9-automation` |
| 10 Business Intelligence | Executive dashboard, custom reports, predictive analytics and evidence-based recommendations | `feature/phase-10-business-intelligence` |
| 11 Mobile Companion | Mobile and possible native foundation, voice, document capture and device security | `feature/phase-11-mobile` |
| 12 Commercialisation | Billing, platform administration, onboarding, cost controls, agency and commercial readiness | `feature/phase-12-commercialisation` |
| 13 Enterprise and Ecosystem | Enterprise identity, governance, developer APIs, marketplace and deployment options | `feature/phase-13-enterprise` |

Use a separate local feature branch for each approved milestone. Preserve tenant and client isolation, existing themes and Docker build topology. Each feature needs a working UI and service, persisted state, permissions, failure handling and relevant functional evidence. Releases and merges require owner action.

- [Master requirements matrix](KORA_MASTER_REQUIREMENTS_MATRIX.csv)
- [Programme architecture](KORA_ARCHITECTURE.md)
- [Integration registry](KORA_INTEGRATION_REGISTRY.md)
- [Acceptance and test strategy](KORA_TEST_STRATEGY.md)
- [Deployment guide](KORA_DEPLOYMENT_GUIDE.md)
- [Resume checkpoint](KORA_RESUME_CHECKPOINT.md)

## 1. Guiding rule

Build and validate one thin, end-to-end vertical slice before expanding breadth. No phase implements more than one or two domain modules at production quality; everything else stays out of scope until its phase arrives.

## 2. MVP vertical slice (validates the architecture)

Exactly the 20-step journey from the product brief — this is the acceptance test for the MVP, not a feature list to implement piecemeal:

1. Owner registers → 2. Organisation created → 3. Branding configured → 4. Lead submits enquiry → 5. Lead appears in CRM → 6. Opportunity created → 7. Proposal generated → 8. Client reviews & accepts → 9. Test-mode deposit payment recorded (Stripe test mode) → 10. Client receives portal invitation → 11. Onboarding begins → 12. Project + tasks created → 13. Client submits a service request → 14. Team records time & delivers → 15. Client approves deliverable → 16. Draft invoice generated → 17. Payment reconciled → 18. Dashboard reflects financial activity → 19. AI assistant summarises the client relationship from authorised records → 20. Audit logs record all of the above.

**Modules required for this slice, minimum viable depth only:** `identity`, `crm` (lead/contact/company, no scoring yet), `sales` (one pipeline, proposal with e-sign + Stripe-test deposit), `clients` (Client 360, basic AI memory), `portal` (invitation + minimal module set), `onboarding` (one checklist flow), `projects` (project/task, no Gantt/dependencies yet), `helpdesk` (basic service request, no SLA timers yet), `finance` (invoice + payment + reconciliation, test-mode only), `reporting` (dashboard reflecting real data), `ai-agents`/`ai-gateway` (one-shot Client 360 summarisation via Command Centre, read-only autonomy level 1), `audit`.

**Explicitly deferred past MVP:** multi-pipeline, custom fields/objects, workflow automation builder, universal inbox beyond basic messaging, revenue leakage/scope-creep detection, profitability engine depth, promise tracker, asset/renewal management, marketing module, knowledge base/RAG, migration assistant, platform super admin beyond basic org management, industry template variety (ship with one default template), most of the 11 AI agents (ship Command Centre read-only queries first).

## 3. Phased plan

### Phase 0 — Architecture & planning (this phase)
Deliverables: this document set (`docs/*.md`), `.env.example`, `CLAUDE.md`, `README.md`. **Status: in progress, see `docs/IMPLEMENTATION_STATUS.md`.**

### Phase 1 — Foundations & scaffolding
Scope: repo scaffolding (Next.js + TS strict + Tailwind + shadcn/ui), Prisma schema for `identity`/`platform` entities, Postgres+Redis via Docker Compose, auth (email/password + Google OAuth minimum, MFA stub), org creation + switching, RBAC middleware, base UI shell (sidebar, command palette skeleton, dashboard shell with empty states), health check endpoint, CI pipeline (lint/typecheck/test/build), audit log plumbing.
**Acceptance criteria:**
- A user can register, create an org, invite a second user with a different role, and switch between two orgs with visibly different data scoping.
- An attempt to access another org's data via a direct API call (same authenticated user, wrong org context) is rejected — covered by an automated test.
- `docker compose up` brings up app+DB+Redis+worker locally from a clean clone, migrations run automatically.
- CI pipeline passes on a clean PR: lint, typecheck, unit tests, build.

### Phase 1.1 — GitHub integration, branding, and database standardisation (complete)
Scope: connected the repository to GitHub (`main`/`develop` branching, CI), rebranded ClientOS AI → EncifOne, and standardised the database on **PostgreSQL 18 + pgvector** (`pgvector/pgvector:pg18` locally; a separately-provisioned Coolify-managed instance in production) ahead of the Knowledge Base/RAG phases — extension enabled via migration only, no AI tables yet. Full record in `docs/DECISION_LOG.md` and `docs/IMPLEMENTATION_STATUS.md`.
**Acceptance criteria:**
- GitHub remote connected, `main`/`develop` pushed, `v0.1.0` tagged, no force-push/history loss.
- Existing local database data preserved and validated across the PG16→PG18 migration (row-count + migration-history comparison); old volume/backup retained pending approval to delete.
- Production compose path (`docker-compose.yml` alone) defines no Postgres container and publishes no public port for Postgres/Redis.
- Lint, typecheck, `prisma validate`, dependency audit, automated tests, and both local and Docker production builds all pass against PostgreSQL 18 + pgvector.

### Phase 1.5 — Production Infrastructure Hardening & Deployment Reliability (implementation complete, pending approval/merge and live verification)
Scope: permanently fix the root causes behind the production deployment issues this project had already hit (Docker build errors, Prisma P1001, Docker-network isolation, Redis env-var inconsistencies, missing runtime env vars, migration checksum mismatches, GitHub Actions failures, incorrect reverse-proxy domain assignment, 502s, missing `NEXTAUTH_URL`, Next.js container-hostname binding) — not workarounds. Split health checks, worker heartbeat monitoring, non-root containers + resource limits + `GIT_SHA` version tracking, a `.gitattributes` fix for a recurring migration-checksum/line-ending bug, centralised env-var classification, five new operational scripts, and CI additions (migration-integrity check, Compose config validation, a multi-network binding reproduction test, and a production-image smoke test). Full record: `docs/DECISION_LOG.md`, `docs/IMPLEMENTATION_STATUS.md`. Operational docs: `docs/DEPLOYMENT_RUNBOOK.md`, `docs/TROUBLESHOOTING.md`, `docs/ROLLBACK.md`.
**Acceptance criteria:**
- Next.js confirmed binding to `0.0.0.0:3000` (via `/proc/net/tcp`), not a single interface — both inside a locally-built container and reproduced/asserted in CI across two attached Docker networks.
- A full register → sign in → session → authenticated-API-call round trip passes locally and in CI, against the actual production Docker images (not the dev server) — confirming the `NEXTAUTH_URL`/`secret` fixes.
- `scripts/check-migration-integrity.sh` demonstrated to both pass on a clean state and fail on a deliberately tampered commit; wired into CI.
- Lint, typecheck, dependency audit, automated tests, Compose config validation, the multi-network test, and the production-image smoke test all pass in CI.
- No previously-applied migration modified; no production data touched; nothing merged to `master`/`develop` or deployed without explicit approval.
- Everything requiring the live Coolify/production environment to confirm (database network-isolation fix, domain-assignment behaviour after removing the app's published port, actual zero-downtime rollback, branch-protection/deploy-trigger configuration) is explicitly listed as pending in `docs/IMPLEMENTATION_STATUS.md`, not claimed as done.

### Phase 2 — Intelligent CRM, Sales Pipeline & Client Acquisition
Decomposed into subphases (reconciled 2026-11-26 — see `docs/DECISION_LOG.md`). Under the master-first workflow adopted 2026-11-26 (`CLAUDE.md` §"Git workflow"), each subphase targets `master` directly once CI passes locally; a short-lived `feature/phase-2.N-*` branch is used only where a subphase is high-risk or multi-day, and is merged back into `master` (not `develop`, which is no longer an active integration target) and deleted promptly once its own acceptance criteria pass and CI is green. Original single-phase scope ("Lead/Contact/Company CRUD + CSV import, one pipeline + Kanban, Proposal builder, e-signature, Stripe test-mode deposit") is preserved — this is that same scope broken down to match the detail level requested at kickoff, plus two deliberate, narrow pull-forwards from Phase 3 (noted below).

**Phase 2A — reconciled 2026-11-26 (see `docs/DECISION_LOG.md`), Milestones A–E complete:** 2.1 + 2.2 below, plus a new Activities/Tasks module (calls/meetings/emails/notes/follow-ups — not previously a named subphase), delivered together as one combined CRM-and-sales-core build alongside a full premium UI/UX transformation (design system v2, Bento dashboard, navigation redesign, React Three Fiber). All five milestones (A–E) are complete and CI-verified — see `docs/IMPLEMENTATION_STATUS.md` and `docs/CRM_USER_GUIDE.md`.

**Phase 2A.1 — complete, merged into `master`:** a further premium UI/UX refinement pass (design system v3, app-shell redesign, 12-col Bento, recoloured 3D scenes) — see `docs/IMPLEMENTATION_STATUS.md`.

**Phase 2B — 2026-11-27, 2.1 (remainder) + 2.3 + 2.4 + 2.5 + 2.8 (deterministic half only) complete:** Client 360 workspace (record + UI), Service Catalogue, Proposals (incl. a public client-facing proposal view), deterministic/explainable lead scoring, an Action Centre, and the CRM segmentation features originally scoped under 2.1 (bulk actions, CSV import/export with formula-injection guarding, duplicate detection/merge, Saved Views). Full detail: `docs/IMPLEMENTATION_STATUS.md` §"Phase 2B".

**Phase 2C — 2026-11-27 (same session), 2.6 + 2.7 (gating logic/UI) + 2.8 (AI-provider half) complete, plus closing every gap Phase 2B had flagged (Companies bulk actions, Saved Views UI on all CRM list pages, sales-velocity analytics) and a real security + accessibility pass:** Contracts/templates/e-signature (mock provider — no real vendor named anywhere in this project), Stripe test-mode payments with configurable lead-to-client conversion gating, an AI gateway (Anthropic adapter, org-scoped opt-in configuration, encrypted BYOK key storage, usage logging) powering lead qualification/deal risk/next-best-action/client summaries with a deterministic fallback when AI isn't configured, a Redis rate limiter, and Docker validation against the real production images (including a hand-replicated multi-network binding test). Full detail, what a background security audit found and fixed, and what's still explicitly open (a real Stripe/Anthropic key, a dedicated reporting page, anything requiring a browser): `docs/IMPLEMENTATION_STATUS.md` §"Phase 2C". **The full `docs/AI_ARCHITECTURE.md` agent framework (autonomy levels, tool registry, RAG, AI Command Centre) remains entirely unbuilt** — 2.8's scope here is deliberately the narrow sales-context pull-forward the phase description below specifies, not that framework.

- **2.1 — Intelligent CRM foundation:** Company/Contact/Lead models, custom fields, tags, search/filter/saved views, CSV import/export, dedup/merge, soft delete, activity audit.
- **2.2 — Sales pipeline & opportunity management:** multi-pipeline, configurable stages, Kanban + table views, forecasting, stage-history audit.
- **2.3 — Client 360 workspace** *(narrow pull-forward from Phase 3 — workspace/record only; portal invitation, onboarding, and client-facing access remain Phase 3 scope, unchanged)*.
- **2.4 — Service catalogue & pricing:** products/services/packages, minor-unit money, historical price snapshots.
- **2.5 — Proposals & quotations:** builder, versioning, secure public links, AI-assisted drafting (no invented prices/terms).
- **2.6 — Contracts & e-signature:** templates, versioning, signing, provider abstraction (no compliance/certification claims).
- **2.7 — Payments & lead-to-client conversion** *(narrow pull-forward from Phase 3 — creates the `Client` record on conversion; portal/onboarding still Phase 3)*: Stripe test-mode, webhook idempotency, configurable conversion gating (contract and/or payment required), Stripe Connect assessed for tenant fund collection.
- **2.8 — AI sales intelligence** *(narrow pull-forward from Phase 9/11 — sales-context only, not the full AI workforce)*: provider-agnostic lead scoring (explainable, no protected characteristics), next-best-action, pgvector-backed tenant-isolated AI client memory (first real use of the extension enabled in Phase 1.1).

**Acceptance criteria (unchanged from the original Phase 2):** steps 4–9 of the vertical slice work end-to-end in a staging environment with a real (test-mode) Stripe payment and a real e-sign completion — now achieved across 2.1–2.7, with 2.8 as an enhancement layer on top.

Competitive research for this phase: `docs/COMPETITIVE_ANALYSIS.md` (CRM/sales-category-specific; supplements, doesn't replace, the broader `docs/COMPETITOR_ANALYSIS.md` from Phase 0).

### Phase 3 — Client Portal + Onboarding

Functional acceptance is tracked per module in the [acceptance matrix](MODULE_ACCEPTANCE_MATRIX.md). The [Phase 3 remediation](PHASE_3_REMEDIATION_REPORT.md) addresses staff management gaps discovered after the original implementation. Remaining operations and integration gates stay open.
Scope: narrowed from the original (Client record creation and basic AI Memory moved into Phase 2.3/2.7 above) to what's left: white-label portal shell with invitation flow, one onboarding checklist template, and deepening AI Client Memory beyond the Phase 2.8 foundation.
**Acceptance criteria:** steps 10–11 work end-to-end; a client user can log into their portal and see only their own org/client-scoped data (verified by isolation test); internal-only fields (cost/notes) are absent from the portal API response, not just hidden in UI.

Execution note (2026-11-27): an owner-requested expanded Phase 3 implementation (broader than this baseline roadmap definition) has been executed on `feature/phase-3-complete-implementation`. See `docs/PHASE_3_EXECUTION_CHECKLIST.md` and `docs/PHASE_3_CAPSTONE_REPORT.md` for delivered module boundaries and validation evidence.

### Phase 4 — Projects + Service Requests + Time + Invoicing
Scope: Project/Task CRUD (one view type — list/board — Gantt deferred), basic service-request submission + resolution, time entry, invoice generation from completed/approved work, payment reconciliation.
**Acceptance criteria:** steps 12–17 work end-to-end; an invoice total reconciles exactly against recorded payments in a test; no floating-point rounding defects in a seeded test matrix of amounts/currencies.

Execution note (2026-11-27). Phase 4 reuses the project, request and time-entry modules delivered during the expanded Phase 3. The owner-approved finance extension covers estimates, invoice lifecycle, manual payment reconciliation, expenses, recurring subscriptions and retainers, operational profitability and forecasting, dashboard MRR, client portal finance and finance audit reporting. The [Phase 4 Capstone Report](PHASE_4_CAPSTONE_REPORT.md) records the implementation, local validation and open release gates. Phase 5 retains the full dashboard and read-only Command Centre acceptance criteria. The deeper client profitability and revenue leakage engine remains Phase 7 scope.

Navigation follow-up (2026-11-28). The feature branch enables all eight finance destinations, including a new Payments ledger backed by existing payment and invoice allocation records. Catalogue prices and tenant-scoped client and project choices are available in estimate and invoice drafts. The dashboard shows live base-currency MRR, collections and receivables. Production activation follows the owner-managed merge and deployment.

### Phase 4.1 — Branded financial documents and customer payments

Scope covers financial PDF templates and issue-time snapshots, per-organisation billing settings, secure invoice links, merchant onboarding, hosted card checkout, refund reconciliation, and invoice email. Local verification and provider-backed release gates are recorded in the [Phase 4.1 implementation notes](PHASE_4_1_FINANCIAL_DOCUMENTS.md).

### Phase 5 — Dashboard + AI Command Centre (read-only) + Audit
Scope: Bento dashboard with real computed KPIs (not mocked), AI Command Centre answering at minimum "summarise this client relationship" and 2–3 other read-only queries via the typed tool registry, full audit trail across the slice.
**Acceptance criteria:** steps 18–20 work end-to-end; every KPI on the dashboard has a documented calculation (linked from the UI) and a working drill-down; the AI summary cites its sources; the audit log contains an entry for every state-changing step in the full 20-step journey when run end-to-end.

**→ End of Phase 5 = MVP complete, vertical slice fully demonstrable.** Re-evaluate priorities with real/pilot customer feedback before Phase 6.

The owner-directed communications extension spans work listed in this Phase 6+ sequence. The extension is partially implemented. The [communications capstone](PHASE_5_CAPSTONE_REPORT.md) records its delivered scope, open milestones and validation. The original Phase 5 acceptance criteria above still apply.

The [Phase 5.1 communications enhancement](PHASE_5_1_CAPSTONE_REPORT.md) adds an Integration Centre and extends website chat management. OAuth mailboxes, official WhatsApp, public booking, multi-provider SMS and full routing remain open under the owner-directed extension.

**Product branding milestone.** The [provisional Kora identity](BRAND_IDENTITY.md) can be enabled for private review. Existing phase numbering and release gates still apply. Growth and future suite surfaces use the shared branding configuration.

### Phase 6+ (indicative order, to be re-prioritised post-MVP feedback)
6. Helpdesk depth (SLAs, routing, canned responses) + Universal Inbox (email channel first)
7. Client Profitability Engine + Revenue Leakage Detector
8. Workflow/Automation Builder (visual, with dry-run)
9. AI Workforce expansion (Sales Agent, Support Agent, Finance Agent at autonomy levels 2–3)
10. Client Success module (health scores, NPS, Promise Tracker)
11. Knowledge Base + RAG
12. Asset & Renewal Management
13. Marketing & Lead Gen
14. Industry template system expansion (beyond the one default template)
15. Public API + Integration ecosystem expansion + Migration Assistant
16. Platform Super Admin depth + subscription/billing self-serve
17. Scope Creep Detection, Automated Client Reviews/ROI Engine, remaining AI agents, MCP server

The owner-directed [Growth implementation track](PHASE_6_MARKETING_GROWTH.md) brings portions of Marketing & Lead Gen forward under the Phase 6 brief. The indicative sequence and its existing release criteria remain recorded above. The [Phase 6 completion report](PHASE_6_COMPLETION_REPORT.md) lists the delivered slices and outstanding release gates.

Phase 6.11 adds a calendar and assisted drafting to the manual social workflow and a report for enquiry submissions. The [functional gap analysis](PHASE_6_FUNCTIONAL_GAP_ANALYSIS.md) tracks the broader marketing requirements still open.

Phase 6.12 adds a deployment-configured identity and integration administration path, password-confirmed account linking, and Facebook Page connections. Additional provider connections, automated publishing and metrics remain open. See the [6.12 implementation report](PHASE_6_12_IMPLEMENTATION_REPORT.md).

Phase 6.13 delivers a Facebook Page text-publishing slice, GitHub identity linking, dynamic audience editing and integration search. The [Phase 6 release status](PHASE_6_FINAL_COMPLETION_REPORT.md) tracks unimplemented adapters and remaining acceptance gates.

## 4. Assumptions & dependencies (to validate before/at Phase 2)

- **E-signature provider**: an established third-party vendor will be integrated rather than building signature-evidence handling from scratch — vendor choice (and its cost) TBD, pending pricing/API review.
- **Payment providers**: Stripe is the primary target for MVP (best test-mode + webhook ergonomics); GoCardless/PayPal/Paystack/Flutterwave are additive, not MVP-blocking.
- **WhatsApp Business Platform** access requires Meta Business verification with unpredictable lead time — not MVP-blocking; deferred to the Universal Inbox phase.
- **Xero/QuickBooks** integrations require their respective developer app review processes — plan for lead time before Phase 6 if prioritised.
- **AI provider accounts**: Anthropic + at least one alternative (OpenAI or Gemini) API access needed from Phase 5 onward for gateway fallback testing.
- **Hosting budget ceiling** for the initial VPS is not yet specified by the business owner — see §5 for a planning estimate pending confirmation.

## 5. Infrastructure cost estimate (planning-level, not a quote)

| Item | Estimate (monthly, USD) | Notes |
|---|---|---|
| VPS (4–8 vCPU/8–16GB, app+DB+Redis+worker) | $40–$120 | Scales up with customer count; single box sufficient through early growth |
| S3-compatible object storage | $5–$25 | Usage-dependent |
| Backups (automated snapshots) | $5–$15 | |
| Domain/DNS/Cloudflare | $0–$20 | Free tier viable initially |
| AI provider usage (Anthropic/OpenAI/Gemini) | Variable, usage-metered | Pass-through cost; must be covered by AI-credit entitlement pricing, not absorbed indefinitely |
| E-signature vendor | $0–$50+/mo tier-dependent | Vendor TBD |
| Error monitoring (Sentry-compatible) | $0–$26 | Free tier viable initially |
| **Estimated early-stage total** | **~$50–$250/mo excluding AI usage** | Confirm against actual business budget before committing to a specific VPS/vendor tier |

## 6. Limitations acknowledged now

- This roadmap assumes a small initial engineering effort (not a large team); phase sequencing would compress with more engineers but the *order* and acceptance criteria should still hold.
- No statutory accounting functionality is planned; Finance module is operational billing + reconciliation + accounting-software sync only (see `docs/PRODUCT_REQUIREMENTS.md` §4).
- Enterprise SSO, full MCP server, and most of the AI workforce are explicitly post-MVP — do not market them as available until their phase completes.
