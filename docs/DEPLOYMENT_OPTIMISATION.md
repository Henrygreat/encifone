# Docker build and Coolify deployment optimisation

## Root cause

The old worker target copied its source, package manifest and TypeScript configuration from the app builder. In BuildKit that made the full Next.js build a prerequisite of the worker image, even though the worker ran `tsx` directly. The app supplied public branding build arguments and the worker did not. Independently solved app and worker graphs could therefore run their copies of the build concurrently, as shown in the Coolify log. The dependency install already ran Prisma generation in `postinstall`, and each builder ran it again. The worker also copied the complete development dependency tree, and recursive ownership changes added filesystem layers.

Concurrent builds are a confirmed source of avoidable resource pressure. The supplied log does not establish whether the production TypeScript step was OOM-killed, I/O-stalled or simply slow. Check host memory, kernel logs and disk telemetry if a single build still stalls.

## Build architecture

| Target | Before | After |
| --- | --- | --- |
| App | Full install, explicit client generation and Next.js build. Standalone runtime plus Prisma files and a recursive ownership layer. | Reuses the install-time generated client, runs the **only** Next.js build, and copies standalone output, static assets and public assets. |
| Worker | Full install and full Next.js build; runtime included the complete development tree and TypeScript source. | Shared build dependencies and generated client, followed by a small esbuild compilation of the worker entry point. Runtime contains a locked worker dependency subset, the compiled entry point and document fonts. No Next.js build or Next.js runtime. |
| Migrate | Full development tree and generated application client. | Independent locked Prisma CLI runtime, schema and migrations. No application client generation or Next.js build. |

A normal Compose build requests three images, one Next.js production compilation and one worker bundle. The app and worker share a Prisma generation layer. Changes to migrations alone do not invalidate dependency installation. A locked BuildKit pnpm store reuses package downloads and limits concurrent writes. The runtime manifests use the same pnpm lockfile as the application. The worker build checks its external imports against its runtime manifest so newly introduced dependencies fail during build if absent.

The Docker build keeps TypeScript validation enabled. It limits Turbopack’s Rayon thread pool and Next.js page-data/static-generation workers to two, and caps Node old-space at 3 GiB per process for the build. Those controls do not impose a total RSS limit. Redis, app, worker and migrate use rotating Docker `local` logs with 10 MB segments and three files. Local PostgreSQL uses the same settings. Production PostgreSQL is separately managed and its logs require settings on that resource.

Files changed include `Dockerfile`, `.dockerignore`, `.gitignore`, both Compose files, `next.config.ts`, the pnpm manifests and lockfile, `docker/` worker packaging, CI’s Docker smoke job, and a shared error module with updated service imports to separate it from Next.js request handling. Existing migration files, service names, environment variables, branding arguments and database/Redis settings are preserved.

## Local measurements and validation

Docker Desktop Linux/amd64, about 15.5 GiB allocated to the daemon. Image sizes are the Docker CLI’s reported sizes and include shared layers, so adding the rows does not give total disk usage.

| Measurement | Before, `401344a` | Optimised |
| --- | ---: | ---: |
| Next.js production compilations with Kora enabled | 2 | 1 |
| App image | 482 MB | 360 MB |
| Worker image | 3.66 GB | 839 MB |
| Migration image | 2.72 GB | 604 MB |
| Compose build with Kora enabled, cold compilation and cached dependencies | 263.0 s | 32.5 s |
| First optimised run with a new pnpm store | — | 94.6 s |
| Rebuild with a warm dependency cache and changed source | — | 32.7 s |

The local builds reused different cached dependency and export layers. These timings are observations, not a controlled cold-build benchmark or a production SLA. The optimised Kora build completed its TypeScript check in 15.2 s. Sampled runtime usage on the isolated stack was about 221 MiB for the app, 88 MiB for the worker and 6 MiB for Redis. Peak build memory and production disk usage were not measured.

- Type checking, Prisma client generation and validation, both Compose configurations, Docker production builds and all 132 Vitest tests passed. ESLint passed with two pre-existing warnings.
- A fresh isolated PostgreSQL 18 database received all 26 existing migrations. The app and worker started only after the migration job exited 0. The real app image reported HTTP 200 readiness on a non-default container port. Redis recorded completed recurring billing and appointment reminder jobs from the compiled worker.
- A separate intentionally unreachable local database caused migration to exit 1 and left both dependent containers in the `created` state. No production server, database or volume was used.
- Seven Chromium workflows passed against the optimised default image, covering sign-in/navigation, invoice and portal workflows, external website chat and Calendar. The branding smoke test also passed against the container built with Kora enabled, including all three themes.

## Coolify rollout

1. Keep the Git-based Docker Compose resource pointed at the repository root and `docker-compose.yml`. Keep the existing managed networking, external PostgreSQL connection and public domain on the app service. Keep build caching enabled. Verify the installed Coolify version supports the settings before editing a live resource. [Coolify Docker Compose](https://coolify.io/docs/docs/applications/builds/docker-compose)
2. On the 8 GB host, set Coolify’s **Concurrent builds** to **1** if the setting is available, and avoid overlapping deployments. This governs independent deployments. If service builds still compete for CPU or disk, use the supported custom build command `COMPOSE_PARALLEL_LIMIT=1 docker compose build` or set that variable in the deployment helper process environment. Verify in the logs that Coolify’s generated file and environment flags remain present. Existing service RAM/CPU limits apply at runtime. [Coolify server limits](https://coolify.io/docs/core/infrastructure/servers/manage-server) · [Docker Compose environment controls](https://docs.docker.com/compose/how-tos/environment-variables/envvars/)
3. Check free space before the first rollout. Keep the current healthy images and one tested rollback set. Take the normal database backup and test the release against staging first. Leave the existing production trigger and environment configuration in place. Public branding variables remain app build arguments.
4. Review deployment logs for a single Next.js compilation whose TypeScript check completes. Confirm `migrate` exits 0 before the new app and worker start, Redis and the readiness endpoint are healthy, and the worker heartbeat updates and jobs complete. A failed migration must block dependent startup. Use forward-compatible migrations because old services can still be active during cutover. If managed Coolify output changes the dependency gates in a given version, stop the rollout and restore those gates before releasing.

## Retention and rollback

On a 75 GB disk, start with a 15–20 GB free-space target and a build-cache budget around 8–10 GB, then tune from host telemetry and database growth. Inspect `df -h`, `df -i`, `docker system df -v`, `docker buildx ls` and `docker buildx du`. Watch for kernel OOM messages and I/O stalls as well as disk utilisation. Configure bounded BuildKit GC for the actual driver on the host. The Docker driver uses daemon settings and can require a maintenance-window restart. A dedicated BuildKit driver uses its own GC settings. Start selectively with cache older than a week, outside deployments, after checking which builder the command targets. [Docker BuildKit GC](https://docs.docker.com/build/cache/garbage-collection/)

Keep the current and previous healthy app/worker image sets explicitly tagged or stored in the release registry. Review Coolify's Docker cleanup settings and ensure cleanup preserves those rollback images. Remove individually identified obsolete release images only after confirming they are neither in use nor rollback candidates. Cache cleanup is separate from image and volume retention. Avoid blanket image, system or volume pruning. PostgreSQL and Redis data volumes and backups must be preserved.

For rollback, restore the previous validated app and worker images or return Coolify to the previous release commit and its Compose file. Keep the external database, Redis volumes, branding arguments and secrets. This change adds no migrations. If any separate release has already changed the database, verify old-image compatibility before restarting it. Follow the [rollback runbook](ROLLBACK.md) and recheck app readiness and worker jobs.
