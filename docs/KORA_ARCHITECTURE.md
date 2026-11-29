# Kora architecture and constraints

Kora is a multi-tenant business workspace built on Next.js App Router 16.4.6, React 19.3.0, TypeScript 5, Prisma 7.10.1 and NextAuth 4.24.15. The manifest pins pnpm 11.9.0 and the production Docker base uses Node 22 Alpine. PostgreSQL with pgvector stores domain data. Redis provides rate limits and BullMQ uses the existing worker. S3-compatible object storage and third-party services depend on deployment configuration.

| Boundary | Current implementation | Rule for authorised future work |
| --- | --- | --- |
| Web and UI | Server layouts and authenticated pages under `src/app`, existing Bento components, shared three-theme tokens | Use page-scoped changes, existing components and branding. Gate actions on the server |
| Identity | NextAuth credentials, provider-specific sign-in, explicit linking, session-version validation | Require distinct credentials and consents for identity and service access |
| Tenancy | `src/core/tenancy.ts` validates active membership; `src/core/permissions.ts` supplies roles and capabilities | Scope reads, writes, caches, approvals and queue work at their own boundary. Derive tenant identity server-side |
| Portal | Separate client session and client-level scope | Test two tenants and two clients in one tenant. Protect data in API responses as well as views |
| Persistence | `prisma/schema.prisma`, additive migrations and isolated validation | Preserve existing records, use composite foreign keys for new tenant links where suitable, and record deployment sequencing |
| API and workers | App Router handlers, server actions, Redis queue in `src/workers/index.ts` | Bounded requests, verified webhooks, idempotency and loss-aware retries. External publication with an ambiguous result requires reconciliation |
| Secrets | Existing auth options and provider adapters, encrypted service credentials | Redact errors, keep secrets server-side, validate scoped access and document rotation and rollback |
| AI | `src/lib/ai-gateway` already provides an Anthropic adapter and provider abstraction | Extend the gateway after the Phase 7 release gate. Treat retrieved content as untrusted, apply permissions at indexing and retrieval, and require explicit approval for consequential actions |
| Infrastructure | One Next.js build with separate worker and migrate targets | Keep existing Compose dependency order and the migration service. Reuse existing PostgreSQL, Redis and worker. No extra infrastructure without a validated operational need |

See [original architecture](ARCHITECTURE.md), [design system](DESIGN_SYSTEM.md), [security notes](SECURITY.md) and [AI architecture](AI_ARCHITECTURE.md). Future sections describe design constraints and acceptance, separate from current capability.
