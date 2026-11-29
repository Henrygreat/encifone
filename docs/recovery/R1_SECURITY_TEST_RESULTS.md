# R1 test results

Checks used an isolated loopback development database and local Redis. Email and storage assertions used mock adapters. No live payment, publication or email was issued.

- Prisma client generation, schema validation and migration deployment passed. Both additive migrations applied. Prisma reported no drift after 39 migrations.
- Vitest passed 144 tests across 27 files. Relevant coverage includes original unauthenticated staff credential takeover shape, unrelated session, role escalation, timeout, resend, revocation, replay and concurrent invite claim; mailbox verification, reset and session version; rate-limit failures, request-IP trust and safe errors; document MIME and scoped access; existing CRM, growth, finance, portal and webhook service fixtures.
- TypeScript, ESLint, production build and Docker Compose validation ran. ESLint retained two pre-existing React Hook Form warnings.
- `pnpm audit --prod` reported no known vulnerabilities for the resolved production dependency tree in this run.
- Twelve targeted Chromium cases passed against the production build. They covered the authentication limit and Retry-After, origin rejection, authentication headers, workspace switching, core and portal operations, finance and manual social flows, and mocked GitHub initiation. The pre-existing failed Website Chat discovery check from baseline was outside this targeted run.
- A local signing-only probe verified that the upload signature includes the put-if-absent precondition, exact content length and content type. The probe used no real S3 service.
- A final Chromium rerun passed both the mixed JSON/form credential throttle and public enquiry capture against the rebuilt app.
- Live OAuth callback, live identity email, Docker image build, production Redis outage, trusted edge configuration and real object storage validation remain unverified.
