# R3–R7 functional completion checkpoint

Master, origin/master and the remote master matched at `4d933fc` when work began. The consolidated branch includes the R1 invitation and tenant protections. Local implementation is authorised while the production release gates remain open.

Commit `97fd0e8` extends Organisation Settings with workspace name and timezone editing. The settings API validates the timezone and requires the existing organisation settings capability. Queries and updates use the active membership's organisation ID. Changing the workspace name refreshes the switcher. No database migration, environment change or dependency is required.

R3.2-01 and R3.2-14 have local evidence. R3.2-03 and R3.2-04 remain partial. Other business profile fields and regional preferences remain open. No R4–R7 requirements were implemented at this checkpoint. See the [backlog](R3_R7_REMAINING_REQUIREMENTS.md) and [test results](R3_R7_TEST_RESULTS.md).

Next, finish the R3 business profile fields and add a restricted-member settings regression. Then reconcile the existing identity, MFA and integration flows with the requirement rows before starting R4. The consolidated business journey and live provider acceptance have not run.
