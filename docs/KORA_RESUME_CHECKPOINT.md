# Kora resume checkpoint

Current branch `feature/kora-r3-r7-functional-completion` carries validated implementation commits from `2c79c1a` through `cd0a995`. The [implementation report](recovery/R3_R7_FUNCTIONAL_COMPLETION_REPORT.md) lists the scope and remaining work. Resume with R3.3-01 personal settings. Inspect the authenticated account page and user fields, then add a validated self-only profile update and a persistence regression. Continue with the remaining R3 requirements and the five-milestone acceptance journey. Use the tracked validation database and confirm its URL before migration or write tests.

Current authorised branch is `feature/kora-r3-r7-functional-completion` from master `4d933fc`. Source checkpoint `97fd0e8` implements R3 workspace name and timezone editing in the existing settings page and identity service. See the [current implementation report](recovery/R3_R7_FUNCTIONAL_COMPLETION_REPORT.md) for the exact next task and test evidence. The material below is the previous R1/R2 checkpoint and retains its outstanding release gates.

Current branch `feature/recovery-r1-r2-completion` is based on `7faa1ac`. Run `git log --oneline 7faa1ac..HEAD` for the checkpoint IDs and `git status --short` before continuing.

The current requirements and evidence are in the [matrix](KORA_MASTER_REQUIREMENTS_MATRIX.csv) and [R1/R2 report](recovery/R1_R2_RELEASE_READINESS_REPORT.md). The local work addresses Website Chat setup discovery, social calendar hydration, readiness timeouts, cross-tenant workflow outcome reporting, and a read-only deployment smoke and identity token inventory.

Next local task is R1.4b. Extend existing two-organisation fixtures to route-level cases with restricted staff and client portal accounts, then cover enabled worker and webhook handlers. Continue R2 primary-action tests by the same route inventory used in Chromium. The seven open R1 rows and the owner-run staging and production steps are listed in the report.

R1 and R2 release gates remain open. R3 awaits explicit owner acceptance.
