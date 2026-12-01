# R6 invoice record management

Implementation commit `944a13d` on `feature/kora-r3-r7-functional-completion`.

Invoice records now have a status-aware action menu. Finance managers can permanently delete eligible drafts individually or as an atomic selection of up to 100 invoices. A confirmation dialog names the action and shows the number of selected records. Finance users can archive and restore invoice records, including issued invoices, without changing the accounting status.

## Record and accounting rules

- Only unnumbered and unissued drafts are eligible for deletion. Payment allocations, credit notes, checkout history, and links to estimates, time entries, service requests, subscriptions, or retainers block deletion. Audit records retain the deleted invoice identifiers and block replay of their creation keys.
- An administrator with finance and organisation settings permissions can create or delete a clearly marked test draft. Test drafts are independent of customer and work records. Issuance is blocked in the service and database. Deletion cleans up the draft and its lines while preserving separate payment and audit records.
- Existing archive markers are supported. New archives retain the original invoice status, number, balance and ledger entries. Issued invoices stay in receivables, ageing and forecast calculations after archive. Drafts, deleted drafts, and void invoices remain outside collectible totals.
- Voiding preserves issued numbers and rejects payments, credits and pending checkout. Duplicating creates a fresh one-off draft with the line prices, tax, discounts and customer context. Issuance assigns the next number. No payment allocations, credits, checkout links, or source billing identifiers are copied.
- Existing credit-note and Stripe refund workflows remain available where eligible. Finance users can also record the remaining amount of a refund made outside Kora against a single manually allocated payment. The external reference is audited. Repeating the same request does not apply the refund again.
- The additive migration `20261201090000_invoice_test_record_marker` defaults existing invoices to genuine and restricts marked test records to unissued drafts. It was applied to the local validation database. The existing migration service must run before the updated application in a future authorised release.

## Validation

The local production build, TypeScript, and targeted ESLint passed. Nine PostgreSQL integration tests and five authenticated Chromium tests passed.

The finance integration suite checks role and tenant denial, mixed-selection rollback, rejection of payment, credit-note and checkout dependencies, retained numbering, archive and restore, audit records, draft replay protection, and manual refund reconciliation. It checks outstanding, overdue, aged receivables and expected collections with draft, void and archived invoices in the same organisation.

The Chromium regression exercises cancel and confirm, single test draft and bulk draft deletion, archive and restore from the menu, rejection of a foreign-origin request, and the absence of Delete on an issued item. Existing browser cases cover invoice creation and payment, catalogue estimates, and client portal invoice access.

Live payment provider and email verification remains a release gate. The local Stripe dependency and reconciliation tests use fixtures.
