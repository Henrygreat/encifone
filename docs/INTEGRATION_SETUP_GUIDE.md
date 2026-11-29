# Integration setup guide

Use **Administration → Integrations** to search providers, filter by category and find connections that need attention. Organisation settings permission controls management. A platform operator with an allowlisted user ID can review configuration and copy OAuth callbacks at `/platform/integrations`.

Set `APP_URL=https://kora.encif.com` and use placeholders from `.env.example` as the inventory of optional deployment variables. Keep credentials in Coolify secret configuration. Configure one provider at a time and verify it in staging. Use the existing migration service and deploy the app with its matching worker.

- [OAuth provider configuration](OAUTH_PROVIDER_CONFIGURATION.md)
- [Social Media integration guide](SOCIAL_MEDIA_INTEGRATION_GUIDE.md)
- [Email integration guide](EMAIL_INTEGRATION_GUIDE.md)
- [Calendar and booking guide](CALENDAR_BOOKING_GUIDE.md)

Read the [final status matrix](PHASE_6_FINAL_COMPLETION_REPORT.md) for open adapters. A connected account or a configured secret is insufficient to claim provider dispatch or synchronisation.
