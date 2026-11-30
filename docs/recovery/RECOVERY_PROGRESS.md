# Recovery progress

The [frontend module remediation](KORA_FRONTEND_MODULE_REMEDIATION.md) records implementation `10a2bec`, the Work Management route investigation and authenticated Chromium evidence on `feature/kora-r3-r7-functional-completion`. Production revision and remaining module acceptance are open.

The [R3–R7 report](R3_R7_FUNCTIONAL_COMPLETION_REPORT.md) now records additional local implementation in all five milestones. Their acceptance journeys and release gates remain open.

The [R3–R7 implementation checkpoint](R3_R7_FUNCTIONAL_COMPLETION_REPORT.md) records the first R3 profile changes and test results. R1 and R2 production evidence remains open.

Current checkpoint is `feature/recovery-r1-r2-completion` from `7faa1ac`. See the [R1/R2 release readiness report](R1_R2_RELEASE_READINESS_REPORT.md) and [requirements matrix](../KORA_MASTER_REQUIREMENTS_MATRIX.csv) for current evidence. The table below preserves the preceding R1 checkpoints.

Audited baseline `81462ac`. Active branch `feature/recovery-r1-security`. The original audit was reviewed locally and is excluded from the recovery commits. R2 and Phase 7 remain on hold.

| Requirement | Finding and severity | Root cause | Status | Files | Evidence and remaining gate | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| R1.1a | SEC-01, critical | Workspace invitation mutated global credentials | VERIFIED | `src/modules/identity/service.ts`, staff invitation routes | Real DB tests for existing and wrong identities, unchanged credential/profile, role, expiry, revocation, resend and concurrent claim | `64ea93e` |
| R1.1b | SEC-01, critical | Token distributed by inviting administrator | EXTERNAL CONFIGURATION REQUIRED | `src/modules/identity/invite-email.ts`, invitation UI | First-party mailbox proof works through mocked sender. Configure and test a verified live sender | `64ea93e` |
| R1.2a | Staff recovery gap, high | Existing staff path lacked mailbox proof and session revocation | VERIFIED | `src/modules/identity/recovery.ts`, `src/lib/auth.ts` | Mail fixture, actor binding, one successful concurrent reset and old-session version invalidation | `2e7c805` |
| R1.2b | Provider acceptance, high release gate | Live provider and legacy account evidence missing | IMPLEMENTED — UNVERIFIED | NextAuth callback and Account Security | OAuth intent regression and fixture initiation only. Live callback and unlink flows remain staging gates | `2e7c805` |
| R1.3a | SEC-02, high | Missing staff auth thresholds and unsafe generic forwarding header | VERIFIED | `src/lib/rate-limit.ts`, auth handlers | Real Redis tests, mocked outage, structured logs and HTTP throttle check | `64ea93e`, `2e7c805` |
| R1.3b | SEC-02, high deployment gate | Edge forwarding trust remains unverified | EXTERNAL CONFIGURATION REQUIRED | `.env.example`, Compose app environment | Verify proxy overwrites dedicated IP header, denies origin bypass and enforces body limits | `2e7c805` |
| R1.4a | Tenant cache and object checks, high | Workspace transition reused client cache; file confirmation granted too broadly | VERIFIED | Workspace switcher and document services | Full document navigation on switch; existing DB cross-tenant regression suites passed; document signature and scope fixtures | `a0689cc` |
| R1.4b | Broader object isolation, high release gate | Not every route/worker row was independently tested | IN PROGRESS | Existing operations, CRM, finance, growth, inbox, calendar and portal | Extend tenant-and-role matrix across every route and worker path | `a0689cc` |
| R1.5a | SEC-03, medium | Unknown exception messages returned verbatim | VERIFIED | `src/lib/api.ts` | Redacted API fallback tested, typed domain errors retained | `64ea93e` |
| R1.5b | SEC-04, medium | Declared upload MIME insufficient | VERIFIED | Document service, signature validator and storage helpers | Mocked S3 range verification rejects a type mismatch, applies size checks and restricts confirmation | `a0689cc` |
| R1.5c | SEC-04, medium deployment gate | Real storage compatibility and malware scanning need verification | EXTERNAL CONFIGURATION REQUIRED | Signed PUT/download and S3 CORS configuration | Verify conditional PUT and signed headers. Prefix validation is not malware scanning | `a0689cc` |
| R1.5d | SEC-05, medium | Existing legacy identity token fields and shared key derivation | IN PROGRESS | Existing Account model and encryption helper | Current adapter still discards new identity tokens. Approved count-only inventory, cleanup and key-rotation procedure remain | `2e7c805` |
| R1.5e | Browser response hardening, medium | Auth pages lacked framing and referrer controls | VERIFIED | `next.config.ts` | Auth response headers tested; public embed routes retain framing ability. HSTS ownership is at the edge | `a0689cc` |
| R1.6 | Regression and migration validation | New change set needed app and dependency checks | VERIFIED | R1 integration and Chromium specs | See test results for executed and excluded scenarios | `a0689cc` |
| R1.7 | Monitoring and rollout, high deployment gate | Existing audit coverage uneven | IN PROGRESS | Invitation and recovery audit events; structured limiter and credential events | Central alerting, historical production review and security-on-call readiness remain open | `64ea93e`, `2e7c805` |

Eight matrix rows have local verification. Latest validated source checkpoint `ff5a30f` signs the upload length and makes form and JSON sign-in attempts share the same throttle. The local audit baseline remains excluded from commits. No previous exploitation evidence was collected.

The next task is a credential-free audit of legacy token metadata followed by an approved cleanup and rotation plan, then an authorised staging run of invitation delivery, edge throttling, OAuth and object storage. Continue tenant and security-event coverage where the table remains open. See the deployment and test documents for exact gates.

## Master programme intake

R1 source is now included in synchronised master at `1a32b50`. The locally verified rows above retain their evidence. Production deployment provenance, live provider and edge tests and explicit owner acceptance were not established. R2 stays blocked until the [R1 release gate](../KORA_RELEASE_GATES.md) passes. See the [programme resume checkpoint](../KORA_RESUME_CHECKPOINT.md).
