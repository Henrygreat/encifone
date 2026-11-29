# Social media provider setup

## Facebook Pages authorisation

A platform operator registers a Meta app and enables the appropriate Facebook Login and Pages API access. Request approval for `pages_show_list` for Page discovery. Publishing and insights will require separate scope authorisation when those features are implemented. Test with eligible app-role users and Pages before requesting production access. See [Meta Graph API setup](https://developers.facebook.com/docs/graph-api/get-started/) and [Page Feed requirements](https://developers.facebook.com/docs/graph-api/reference/page/feed/).

1. Register `https://kora.encif.com/api/v1/integrations/facebook/callback` as the exact valid OAuth redirect URI. The platform panel generates it from `APP_URL`.
2. Set `FACEBOOK_PAGES_CLIENT_ID` to the Meta app ID, `FACEBOOK_PAGES_CLIENT_SECRET` in deployment secrets, `FACEBOOK_GRAPH_API_VERSION` to an app-supported version such as `v27.0` if available for your app, and `FACEBOOK_PAGES_ENABLED=true`.
3. Verify PostgreSQL has the social-account migration and Redis is available.
4. An organisation settings manager opens **Social Media → Connected accounts**, approves consent, and selects an eligible Page. Repeat for another Page. Reconnect through the same consent flow when expired. Discovery is bounded to the first 100 returned Pages. Connection expiry conservatively tracks the authorising user token expiry.
5. Use Disconnect locally to erase Kora's stored Page token. Revoke the Meta app grant from Meta's settings if provider-side revocation is also required.

The callback exchanges the code server-side. It shows Page IDs and labels for selection and stores the selected token encrypted. See the [Social Media integration guide](SOCIAL_MEDIA_INTEGRATION_GUIDE.md) for opt-in text publication through the worker. Actual Meta approval, live permissions and reconnect behavior require provider-side testing.

## Remaining providers

Instagram, Threads, LinkedIn, X, TikTok, YouTube and Pinterest appear as upcoming with documentation. Google Business Profile, Bluesky and Mastodon are future adapters. No live adapter or callback is available for those providers. See the [existing provider prerequisite guide](SOCIAL_MEDIA_INTEGRATION_GUIDE.md).
