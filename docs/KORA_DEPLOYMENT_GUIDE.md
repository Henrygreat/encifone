# Kora deployment guide

Target application domain is `https://kora.encif.com`. The source release branch is `master`. At intake the remote ref was `1a32b50`. A live deployed revision was not established by this programme update.

1. Record owner approval and the intended app and worker revision. Verify the deployed revision via Coolify deployment history and image metadata. Keep automatic deployment under owner control.
2. Validate PostgreSQL backup and restore readiness, Redis access, canonical `APP_URL` and `NEXTAUTH_URL`, existing authentication secrets and the provider-specific configuration at the gate. Use secret settings rather than committing credentials.
3. Build the existing app, worker and migrate targets without replicating the Next.js build. Check Compose migrations and readiness order. Size build cache and disk from measured capacity. Production pruning is a separate approved operation.
4. Run additive migrations through the existing migrate service before serving new traffic. R1 uses `20261129110000_staff_invite_protection` and `20261129110100_staff_session_version`. Record their production application separately from the isolated checks.
5. Use [R1 deployment checklist](recovery/R1_DEPLOYMENT_CHECKLIST.md) for verified sender, trusted-proxy header, storage constraints, rate-limit and auth checks. Record staged and live verification individually.
6. Record production health, identity/mail/edge/S3 verification, provider acceptance and owner signoff in the release record before progression.

Rollback preserves additive schema and data. Restore a known matching app and worker release and verify readiness. Before rolling back to a pre-R1 image, contain legacy invitation issuance and acceptance at the edge and review session invalidation. [Existing operational runbook](DEPLOYMENT_RUNBOOK.md) · [Rollback runbook](ROLLBACK.md)
