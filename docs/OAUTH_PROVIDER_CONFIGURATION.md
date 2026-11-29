# OAuth provider configuration

Google, Microsoft and magic link environment variables and production callbacks are documented in the [identity guide](OAUTH_AUTHENTICATION_GUIDE.md). Sign-in credentials are independent of all service credentials.

## GitHub identity

Register a GitHub OAuth app with the exact callback `https://kora.encif.com/api/auth/callback/github`. Configure `GITHUB_IDENTITY_ENABLED=true`, `GITHUB_IDENTITY_CLIENT_ID`, and `GITHUB_IDENTITY_CLIENT_SECRET` on the application service. Use a separate OAuth app for a different callback environment. [GitHub OAuth web flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)

Use **Account Security** on a password-backed Kora account and explicitly link GitHub. Complete the same-browser authorisation and confirm sign-in after signing out. The flow uses state and PKCE, requests `read:user`, and links by stable GitHub identifier. Sign-in is limited to previously linked Kora accounts. GitHub email is unused, and no GitHub repository permission or token is stored. Live GitHub provider verification remains pending.

Facebook Pages authorisation uses its separate callback and settings documented in [provider setup](SOCIAL_MEDIA_PROVIDER_SETUP.md). Other identity providers have no active callback configuration.
