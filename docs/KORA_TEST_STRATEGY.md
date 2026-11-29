# Kora test strategy

## Evidence boundary

The previous R1 record reports 144 Vitest passes, 12 targeted Chromium passes plus two final reruns, TypeScript, production build and 39 applied migrations with no drift on isolated PostgreSQL. These results refer to that recovery source and configuration. The current programme change is documentation-only. It does not rerun or upgrade the status of application tests.

## Required evidence by layer

| Layer | Minimum check |
| --- | --- |
| Static | Typecheck, lint and production build for code changes. Separate migration consistency and generated client checks |
| Unit | Input, permissions, token lifecycle, pricing and analytics calculations; include failure paths |
| Integration | Isolated PostgreSQL and Redis, two organisations and two clients where applicable, real service mutations, scoped queries, retry and replay |
| Providers | Mock HTTP and signed events in tests; use authorised staging/sandbox separately and record the exact operation. No charge, publication or email in production verification |
| Browser | Authorised and denied roles, primary action, persistence after reload, loading/empty/error states, disabled action reasons and responsive layout. Test keyboard flows and three appearance themes |
| Deploy | Fresh build where needed, app and worker startup, readiness, migration order, memory/disk budgets and rollback rehearsal on a separate environment |

R2.4 starts with the navigation registry and records each supported primary action using real persisted test data. Include a regression for Website Chat discovery and verify Knowledge Base, Assets, Service Requests and Helpdesk without duplicating the already tested controls. R9 runs the combined 19-step journey specified in the programme and reconciles the historic matrix plus new requirements. A skipped test is neither a pass nor product failure unless separate evidence establishes the underlying result.

For each checkpoint record the tested commit, command, environment class, fixture, assertion, outcome and remaining checks. See [R1 test evidence](recovery/R1_SECURITY_TEST_RESULTS.md) and [release gates](KORA_RELEASE_GATES.md).
