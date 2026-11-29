# OAuth authentication guide

Kora uses NextAuth v4 and the existing Prisma Account and VerificationToken models. Password sign-in remains available. Identity OAuth requests only OIDC identity scopes. Its adapter stores the provider identifier and discards tokens on account creation. Existing historical Account token columns remain for compatibility and need an operator audit. Identity credentials cannot authorise a mailbox, calendar or social connection.

| Method | Application configuration | Production callback |
| --- | --- | --- |
| Google | Existing `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and optional `GOOGLE_IDENTITY_ENABLED=false` to switch off | `https://kora.encif.com/api/auth/callback/google` |
| Microsoft | `MICROSOFT_IDENTITY_ENABLED=true`, `MICROSOFT_IDENTITY_CLIENT_ID`, `MICROSOFT_IDENTITY_CLIENT_SECRET`, `MICROSOFT_IDENTITY_TENANT_ID` as a tenant UUID | `https://kora.encif.com/api/auth/callback/azure-ad` |
| Magic link | `IDENTITY_MAGIC_LINK_ENABLED=true`, `IDENTITY_RESEND_API_KEY` and verified sender address `IDENTITY_EMAIL_FROM` | `https://kora.encif.com/api/auth/callback/email` |

Set the canonical `APP_URL` to `https://kora.encif.com`. NextAuth uses `NEXTAUTH_URL` when explicitly set. Register exact web callbacks in the [Google developer console](https://developers.google.com/identity/protocols/oauth2/web-server) and [Microsoft Entra app registration](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app). Keep client secrets in deployment settings. Do not add Google Workspace or Microsoft Graph service scopes to the identity apps.

Google registration requires the verified-email claim. Google accounts that already exist in Kora must authenticate with their existing method and link explicitly. Microsoft is limited to the configured tenant and prelinked identities. It does not use the Entra email claim as account ownership proof. New Google users can create an organisation through `/workspace-setup`. An invitation is redeemed through the existing invitation flow. A matching email domain grants no membership.

To link Google or Microsoft, sign in with a password-backed account and open **Account Security → Connected sign-in methods**. Confirm the current password and complete the provider consent in the same browser within five minutes. NextAuth validates PKCE, state and nonce. A separate expiring Redis intent authorises the link once. Removing an identity requires current-password verification and retains password access. Provider-only step-up, passkeys, MFA and session revocation remain open.

Magic links use the existing Resend gateway with independent platform credentials and are delivered only to already verified Kora addresses. They expire after ten minutes. Verify sender setup in Resend and use a sandbox or approved test mailbox before enabling. Additional OAuth sign-in providers remain pending.
