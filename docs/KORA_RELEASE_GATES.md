# Kora release gates

The [R1/R2 release readiness report](recovery/R1_R2_RELEASE_READINESS_REPORT.md) supersedes the intake decision for independent local R2 work. Production release and progression to R3 still require the recorded security evidence and owner decisions.

## Decision at intake

**R1 remains open. R2 is blocked.** Local, tracking and server-side Git master matched at `1a32b50` at intake. The R1 commits are ancestors of master. Deployment provenance and owner approval were not supplied. A Git merge is evidence of source inclusion. Record the deployed revision, production checks and explicit owner decision independently.

| R1 release evidence | State at intake | Acceptance still required |
| --- | --- | --- |
| SEC-01 invitation protection | Verified locally | Confirm deployed revision, safe retirement of the old acceptance path, and positive staging invite delivery for existing and new identities |
| Authentication and abuse controls | Verified locally with Redis tests and outage fixture | Verify trusted ingress header replacement, direct-origin protection and HTTP 429/503 behavior through Coolify |
| Tenant scope and object protection | Scoped local tests passed | Finish role/route/worker negative tests and prove production-equivalent private storage behavior |
| OAuth, identity email and S3 | Mocked or signing-only verification | Authorised live callbacks and linking/unlinking, invite/recovery delivery, conditional upload, size/fingerprint checks and download |
| Historical credentials and operations | Open | Review count-only legacy token inventory, approve cleanup and key rotation procedure, verify alerting and rollback containment |
| Migration and production release | 39 migrations validated locally | Confirm migration completion, matching app/worker revision and production health |
| Owner R1 approval | Missing | Record approval explicitly after all mandatory R1 gates pass |

## Sequential decision rules

| Gate | Required evidence | Next branch after approval |
| --- | --- | --- |
| R1 security | All R1 mandatory findings closed or documented with an owner-approved disposition consistent with the R1 criteria; deployed revision and explicit approval | `feature/recovery-r2-stability` |
| R2 stability | Every enabled route and primary action assessed; chat discovery regression and other reproducible breakages verified; resource, build, readiness and recovery evidence | `feature/recovery-r3-foundation` |
| R3 foundation | Identity, preferences, membership and integration lifecycle acceptance; signed-in isolation and service consent separation | `feature/recovery-r4-crm` |
| R4 CRM | Persisted cross-module journeys including CRM, sales, onboarding and client portal; cross-client guards | `feature/recovery-r5-operations` |
| R5 operations | Work management primary actions and tenant checks; document and workflow execution evidence | `feature/recovery-r6-finance` |
| R6 finance | Exact totals and reconciliation, authorised PDFs/payment links, signed webhook and sandbox acceptance | `feature/recovery-r7-communications` |
| R7 communications | Provider-backed inbound/outbound and reconnect checks, calendar conflict checks and secure widget setup | `feature/recovery-r8-marketing` |
| R8 growth | Consent, suppression and unsubscription verified before sending, explicit provider confirmations, measured analytics and workflow persistence | `feature/recovery-r9-verification` |
| R9 verification | Reconcile all original 235 rows plus programme additions; completed scope accepted with recorded owner decision | `feature/phase-7-ai-intelligence` |
| 7–13 advanced releases | Previous gate approved; verify the current phase's implementation, provider/privacy/authorization controls and relevant latency, cost and operations evidence | Next phase branch in master roadmap |

At every gate include source and fixture identifiers, failed/skipped checks, external access limitations, migration and rollback effects, and a recorded owner decision. A successful build validates only the build. An unavailable external provider remains a distinct gate. Phase 7 additionally requires R1–R9 completion and explicit R9 approval.
