# R3–R7 implementation backlog

Baseline `4d933fc` includes the R1 invitation and R2 stability repairs. R1 production evidence and release acceptance remain open. Local independent work is authorised. The [requirements matrix](../KORA_MASTER_REQUIREMENTS_MATRIX.csv) remains the requirement-level index.

| Milestone | Outstanding implementation and evidence |
| --- | --- |
| R3 Foundation | Reconcile live email and OAuth evidence with existing guarded flows. Finish business profile fields, staff permissions and administration, personal preferences, MFA and recovery, and integration lifecycle evidence. Extend negative role and cross-tenant tests before releasing new privileged actions. |
| R4 CRM | Verify lead qualification, opportunity progression, proposal acceptance, contract/onboarding and client portal in one isolated journey. Repair the first broken transition and continue through the remaining CRM, portal and client success requirements. |
| R5 Operations | Extend existing project and task, catalogue, request, helpdesk, knowledge and asset services. Verify primary actions with two organisations and cover the work-to-report journey. |
| R6 Finance | Extend existing estimate, invoice, reconciliation, expense and recurring billing paths. Verify signed webhook processing in sandbox, partial balances, the branded PDF link and currency-separated reporting. |
| R7 Communications | Extend the existing inbox and provider registry. Reconcile Gmail and Graph sync, SMTP/IMAP, outbound delivery, webhooks, booking, WhatsApp, virtual numbers and shared integrations. Keep live credentials and provider approval separate from contract test evidence. |

R8 and Phase 7 are outside this checkpoint.
