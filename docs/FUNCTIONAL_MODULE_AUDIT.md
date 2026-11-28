# Kora functional module audit

The remediation branch starts at consolidated `master` commit `e5a96a0`, which contains the Phase 6 checkpoints. The owner reported the production symptom on three staff pages. The source reproduces a heading-only render whenever an empty data set, a pending request, or a rejected request reaches the previous list components. The underlying APIs already existed. Production sessions, environment variables, data and logs were outside local verification.

The prior Phase 3 capstone recorded backend delivery and static checks. Its completion language cannot establish acceptance of each staff management surface. Use the [acceptance matrix](MODULE_ACCEPTANCE_MATRIX.md) and [remediation report](PHASE_3_REMEDIATION_REPORT.md) for current evidence. The original roadmap and milestone numbering are preserved.

## Completion gate

For each management route, require authenticated browser coverage on a fresh workspace and on a seeded workspace. Assert useful loading, empty and permission states, a working primary action for authorised users, persisted changes after reload, and surfaced failures. Test backend authorisation and cross-organisation access against the real service. Record migrations, responsive checks, provider test conditions and commit evidence. An active link represents a discoverable capability and cannot stand in for this evidence. Mark complete only where intended operations and these gates have been verified.

The operations Playwright test exercises the empty-state creation button, create, edit, view and refresh on all three priority routes. It fails when the page renders only its header. The existing application recovery suite exercises authentication, workspace switching, shell and core route rendering. It is a smoke test for those routes.

## Additional findings

- Helpdesk had the same list-only staff experience. It now uses the operations management surface, and ticket writes check the organisation of linked records.
- Workflows and Team retain list-only staff experiences. Their API and service directories contain functionality beyond what those screens expose. Team also suppresses useful loading, denial and empty-state feedback.
- Resource Planning previously mixed an unavailable query with genuine zero activity. The page now reads its tenant-scoped workforce aggregates on the server after checking access. A real planning and allocation workflow is still open.
- Service Catalogue has an authoring flow and price history. Projects and Tasks have management UI. Apply the complete lifecycle gate to these surfaces before treating them as signed off.
- Growth navigation represents delivered slices. Email Marketing, Landing Pages, Automations and Loyalty remain upcoming. Keep the existing Phase 6 release gates for consent, bulk dispatch, publishing, attribution and rewards.
- Provider-backed conversations, payments and portal operations need separate authenticated verification with authorised fixtures and sandbox accounts.
