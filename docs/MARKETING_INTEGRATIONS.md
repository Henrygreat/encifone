# Growth integrations

Growth uses the existing CRM database, Redis rate limiter, and client portal. There are no new environment variables. Set the existing `APP_URL` to the correct public origin and configure the trusted reverse proxy to replace client-supplied forwarding headers.

Shared Resend Inbox email and transactional finance email are independent of marketing dispatch. A future marketing sender needs an authorised provider configuration, verified sender identity, suppression and unsubscribe handling, and authenticated delivery callbacks. Existing Twilio replies and Website Chat do not establish marketing consent. WhatsApp and social publishing integrations are unavailable. Use mocked or sandbox providers for validation and avoid live bulk sends.

Content Studio reuses the organisation AI configuration and usage ledger. AI generation was verified against a mocked gateway. Social exports are for manual use. Feedback does not post to review providers. Enquiry URL UTM fields are limited to 80 characters each. Use campaign labels and omit personal information from these fields.
