# R3–R7 test results

## Continuation from 17af174

- Chromium recorded 17 passed with no skips against a local production build. The three dashboard cases now sign in and verify each theme. The website chat case checks the created lead persisted in CRM.
- Vitest recorded 154 passed across 29 files after the CRM data projection change. TypeScript and ESLint passed with the two existing React Hook Form warnings. Production build and runtime passed with inbox lead capture before the final owner-projection change.
- Prisma Client generation, validation and schema drift checks passed. Both new migrations applied on the isolated local database. All 42 migration checksums matched.
- Docker, live OAuth, Stripe sandbox checkout, live provider mailbox operations and the full 35-step journey were not run as a single acceptance scenario.

## Current checkpoint

- Vitest passed 154 tests across 29 files on the isolated validation database. An additional targeted run after the proposal conflict UI change passed all eight proposal and client tests.
- Chromium passed 14 tests against a local production build. Three dedicated dashboard layout cases were skipped because their authenticated fixture was unavailable. The recovery test exercised all three appearance themes and verified organisation profile and workforce operations.
- TypeScript, lint and the production build passed. The two existing React Hook Form lint warnings remain.
- The additive profile migration applied successfully. Prisma validation and client generation passed, all 40 migration checksums matched, and schema diff showed no drift.
- Twilio contract coverage used a mock. Docker builds, live provider operations and the 35-step consolidated acceptance scenario remain unverified in this batch.

## Previous checkpoint

| Check | Result |
| --- | --- |
| Vitest on the local validation database | 148 passed in 29 files |
| Chromium application recovery | One passed after correcting the test to verify the profile on the settings page after switching organisations. Covered invalid timezone rejection, successful edit, refresh persistence, switcher update and unchanged settings in the other workspace. |
| TypeScript and lint | Passed. Lint reported two existing React Hook Form warnings. |
| Next.js production build | Passed with TypeScript validation. |
| Docker, live provider and consolidated R3–R7 journey | Not run at this checkpoint. |
