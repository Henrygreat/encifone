# Email integration guide

Open **Integrations → Email → Resend**. Use the existing mailbox setup to configure an authorised sender and store its key and webhook signing secret. Copy the endpoint shown by Kora when creating the Resend inbound and delivery event subscription. Test the mailbox in Kora, then use an authorised test address to verify an incoming message, thread reply and delivery state. Inspect failed and bounce events in the inbox. Use a verified Resend domain for the sender.

Platform magic links use separate configuration and an already verified Kora address. Invoice and other transactional paths retain their existing settings. See [OAuth identity setup](OAUTH_AUTHENTICATION_GUIDE.md).

Gmail, Google Workspace, Outlook, Microsoft 365, SMTP/IMAP and Zoho mailbox adapters remain open. No callback URL exists for them. Email campaigns currently support authoring and approval. Bulk sending requires separate consent, suppression and verified unsubscribe enforcement and is unavailable.
