# R1 deployment checklist

Deploy only after owner review. Source is based on `81462ac` and the local recovery branch. Review and merge the recovery commits through the normal branch protection workflow. Exclude local audit artefacts. Keep Phase 7 and R2 on hold.

1. Confirm the deployed revision and plan containment of the old invitation endpoint during the transition. Back up PostgreSQL and validate the restore path. Prepare the matching app and worker release. Do not leave old app replicas accepting invitations while changing traffic.
2. Run the existing Coolify migration service. `20261129110000_staff_invite_protection` adds a nullable digest and expiry. `20261129110100_staff_session_version` adds a default-zero JWT revocation version. Existing memberships and passwords are retained. Pending legacy links become unusable on the secured server and must be reissued using the original invited role.
3. Configure `IDENTITY_RESEND_API_KEY` and verified `IDENTITY_EMAIL_FROM` using existing app secrets. Invitations and recovery can use these without enabling magic-link login. Confirm the canonical `APP_URL=https://kora.encif.com` and consistent `NEXTAUTH_URL`. Disable link tracking for transactional identity mail and keep sensitive request bodies out of proxy logs.
4. Set `TRUSTED_CLIENT_IP_HEADER=x-kora-client-ip` only after the trusted edge strips inbound values and overwrites the header from its validated client connection or an authenticated proxy chain. Block direct public origin reachability. An unset, malformed, or unsupported value falls back to a shared endpoint bucket. Do not set arbitrary forwarding headers. Configure an edge body limit and verify production `Retry-After` behavior.
5. Run legitimate login, email verification, reset password and invitation acceptance in staging with test mailboxes. Verify old sessions are rejected after reset and cross-workspace data does not appear after switching.
6. For documents, require private object storage and S3 CORS that allows the signed `Content-Type` and `If-None-Match` headers from the app origin. The upload also signs the browser-generated `Content-Length`. Verify rejection for a changed length and repeat PUT, metadata and range reads, and authorised attachment download. Allow the old five-minute signed uploads to expire during deployment. A malware scanner requires external provisioning. [Conditional writes in Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html)
7. Verify HSTS at the HTTPS edge, OAuth callback, Stripe webhook and public embed behavior separately. Configure alerts for `[security]` events and audit counts without email addresses, credentials or tokens. Review production invitation history through the owner's incident process if the old revision was live. An exposed code path is not evidence of exploitation.

## Default limits

| Operation | Window and budget |
| --- | --- |
| Staff password sign-in | 50 per source in 5 minutes; 8 per account/source pair in 5 minutes |
| Staff registration | 25 per source in 5 minutes; 5 per account/source pair in 10 minutes |
| Invitation acceptance | 30 per source in 5 minutes; 8 per token in 5 minutes |
| Invitation issue/resend | 20 per actor and organisation in 10 minutes |
| Account recovery | 30 per source in 5 minutes; 5 reset emails per address/source in 10 minutes; 8 verification calls per user in 10 minutes; 8 reset confirmations per token in 5 minutes |
| Portal auth | Existing 20 per source per 5 minutes, now fail closed |
| Enquiry and website chat | Existing form/widget scoped budgets with validated proxy IP when configured |

Limits are fixed in route code. Redis outages return HTTP 503 for these protected API flows; exhausted budgets return HTTP 429 and `Retry-After`. Keep Redis and edge availability visible.

## Rollback

Keep the additive schema and records. Prefer rolling forward if the app can run. A rollback to the audited app **reintroduces the vulnerable acceptance route** and does not honour the new staff session version. Before any such rollback, block legacy staff invitation creation and acceptance at the edge and assess session invalidation through an approved incident procedure. Restore matching images and verify traffic routing. Do not revert migrations or delete data.
