# R3–R7 functional completion checkpoint

R6 now covers draft deletion, archive and restore, test invoice isolation and reporting verification. [R6 invoice record management](R6_INVOICE_RECORD_MANAGEMENT.md)

## Continuation from 17af174

| Milestone | Local changes and evidence |
| --- | --- |
| R3 | `32dff16` adds signed-in profile editing for display name, phone, job title, language and timezone preferences. Sign-in email is shown read-only. Chromium verifies reload persistence, origin enforcement and rejection of attempts to change the email via the profile API. All three authenticated dashboard layout cases now run. |
| R4 | `1cb48f4` restricts CRM, sales and client owner responses to the fields required to display owners. The lead list and detail regression checks the exact response shape. |
| R5 | `5f5aa82` exposes recent article versions, staff request discussion and asset purchase costs and currency. Chromium verified version creation, note persistence and asset purchase cost display. |
| R6 | `106c44c` asserts the generated invoice PDF embeds a clickable URI for the signed public invoice. Existing payment and revocation integration tests ran. Live Pay Now checkout remains open. |
| R7 | `1cb48f4` adds staff-controlled Inbox lead capture with permissions, tenant isolation and retry safety. Chromium ran website chat through CRM lead creation. Integration tests cover a foreign request and two concurrent capture attempts. |

Two new additive migrations, `20261129235900_staff_personal_profile` and `20261130095900_inbox_lead_capture`, were applied to isolated PostgreSQL. The existing migration service should apply them before starting a new app revision. There are no new deployment variables or dependencies. A rollback can use the previous application image with the nullable fields retained.

Existing tests now cover more steps in the 35-step programme across isolated fixtures. The connected onboarding journey, remaining R3 personal security/preferences, full R5 workflows and provider-backed mailbox and Stripe acceptance are open. No R3–R7 release gate is closed.

## Earlier checkpoint

Master, origin/master and the remote master matched at `4d933fc` when work began. The consolidated branch includes the R1 invitation and tenant protections. Local implementation is authorised while the production release gates remain open.

Commit `97fd0e8` extends Organisation Settings with workspace name and timezone editing. The settings API validates the timezone and requires the existing organisation settings capability. Queries and updates use the active membership's organisation ID. Changing the workspace name refreshes the switcher. No database migration, environment change or dependency is required.

| Milestone | Latest local implementation | Evidence and remaining scope |
| --- | --- | --- |
| R3 | `2c79c1a` adds company registration number and business address, team and department creation, member assignment and staff profile editing. It limits workforce API responses to intended fields and rejects foreign department and membership IDs. | Chromium verified persistence and workforce actions. Integration tests verified restricted-member denial and tenant isolation. Personal settings, MFA, custom permissions and remaining organisation settings are open. |
| R4 | `145c74d` and `fb248bd` enforce expiry and a single public proposal response, report conflicts and hide actions when the proposal is closed to responses. | Integration tests cover valid transitions, expiry, draft rejection and concurrent responses. The full sales, onboarding and portal journey remains open. |
| R5 | `1e9d1d8` validates project and task ownership for timesheets and derives the project from the selected task. | Integration tests cover foreign tasks, foreign projects, mismatched links and persisted valid entries. The operational journey and time-entry UI remain open. |
| R6 | `fb07df8` checks client and project tenant scope when creating an invoice from work records. | Integration tests confirm a legacy cross-tenant request cannot create an invoice. Complete finance acceptance and sandbox payment remain open. |
| R7 | `cd0a995` adds exact phone matching and conversation history for SMS, scoped to the organisation. | Mock Twilio integration tests cover single and ambiguous matches, tenant isolation and outbound delivery handling. Live Twilio, mailbox synchronisation and other provider journeys remain open. |

Apply migration `20261129235000_organisation_business_profile` through the existing migration service before starting the new app revision. It adds nullable columns and preserves existing data. An application rollback can leave the columns in place. No new environment variables or dependencies were added.

See the [remaining requirements](R3_R7_REMAINING_REQUIREMENTS.md) and [test results](R3_R7_TEST_RESULTS.md). No R3–R7 milestone has passed its release gate. The consolidated business journey and live provider acceptance remain open.
