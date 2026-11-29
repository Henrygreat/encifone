# Kora resume checkpoint

Current branch `feature/recovery-r1-r2-completion` is based on `7faa1ac`. Run `git log --oneline 7faa1ac..HEAD` for the checkpoint IDs and `git status --short` before continuing.

The current requirements and evidence are in the [matrix](KORA_MASTER_REQUIREMENTS_MATRIX.csv) and [R1/R2 report](recovery/R1_R2_RELEASE_READINESS_REPORT.md). The local work addresses Website Chat setup discovery, social calendar hydration, readiness timeouts, cross-tenant workflow outcome reporting, and a read-only deployment smoke and identity token inventory.

Next local task is R1.4b. Extend existing two-organisation fixtures to route-level cases with restricted staff and client portal accounts, then cover enabled worker and webhook handlers. Continue R2 primary-action tests by the same route inventory used in Chromium. The seven open R1 rows and the owner-run staging and production steps are listed in the report.

R1 and R2 release gates remain open. R3 awaits explicit owner acceptance.
