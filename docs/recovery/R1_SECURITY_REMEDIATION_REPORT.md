# R1 security remediation report

R1 is **partial**. The audited invitation takeover path is remediated in this branch and verified against isolated PostgreSQL. Production application state and historical exploitation were outside the run.

- Invitation creation emails the mailbox directly and returns only a membership reference to the administrator. Existing identities must authenticate before acceptance. New accounts can establish a password only on an unclaimed identity. Acceptance requires a hashed, expiring, one-use token and atomically activates the authorised role. Resend rotates the token and revoke clears it. Organisation administrators cannot issue platform super administrator or owner invitations.
- Staff recovery emails only eligible verified password-backed accounts. A signed-in password-backed user can verify their address. Successful reset increments the session version. The JWT and active OAuth-link path check that version. Existing sessions with version zero remain compatible until revoked. Microsoft, Google and GitHub identity policies and provider separation were preserved.
- Redis counters are atomic. Credential and recovery operations fail closed and unexpected API errors return public-safe messages with a diagnostic reference. Workspace changes now reload the document, clearing client-side tenant state. Portal authentication throttles fail closed.
- Document routes now enforce tighter mutation permissions, compare actual size, check bounded type signatures and use conditional direct uploads and attachment downloads. File signatures check structure only. Malware scanning and provider S3 compatibility require separate staging work.
- Auth pages deny framing and omit referrers. Identity bearer links use URL fragments so the token is omitted from the initial HTTP request. Other response headers provide baseline content-type and permissions controls without changing embed behavior.

## Remaining risks

Production edge trust, S3, OAuth and transactional email require staged configuration and acceptance. Existing registration still has an observable success/failure distinction for duplicate email. Protecting that fully requires a separate email-first registration flow. Full credential rotation and historical OAuth token cleanup, a complete per-route tenant/RBAC review, anomaly detection and operational alerting remain open. Production access logs, exploitation and secret presence were not queried. No R2 work was started.
