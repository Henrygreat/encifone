# Social media integration guide

## Available workflow

1. Open **Marketing & Growth → Social Media** and choose a date, calendar view and optional platform.
2. Compose a draft and save its planning date. An editor can move an unapproved draft by dragging it to another visible date or by editing its date.
3. A user with organisation settings permission can approve the copy for export. Download the approved text and publish through the authorised platform account. The monthly CSV lists draft metadata.
4. With a configured AI provider, use **Draft with Kora AI** to create a Content Studio draft. Review and edit the result before using it in a post.

## Provider prerequisites for future implementations

Facebook Pages supports opt-in text publishing. Other providers retain manual export. The following prerequisites are provider-side and should be checked when implementing and validating each adapter.

### Facebook Page publishing

Apply `20261129100000_growth_social_delivery` and follow the [Meta connection setup](SOCIAL_MEDIA_PROVIDER_SETUP.md). Request `pages_manage_posts` and `pages_read_engagement` through the platform Meta app and enable `FACEBOOK_PUBLISHING_ENABLED=true` for both app and worker. Reconnect each Page so the new consent result can be recorded. Existing discovery-only connections default to publishing disabled. The Graph callback remains `https://kora.encif.com/api/v1/integrations/facebook/callback`. [Official Page Feed requirements](https://developers.facebook.com/docs/graph-api/reference/page/feed/)

Approve a Facebook Pages draft, choose one or more connected Pages and submit an optional UTC time. A blank time queues it for the next worker sweep. Open the draft to view or cancel scheduled destinations. Check the provider link after confirmation. Unknown outcomes require direct review on the Page. Failed, cancelled and unknown destinations are retained and cannot be re-queued on the same draft. Media and analytics remain unavailable.

| Provider | Official access |
| --- | --- |
| Facebook Pages | Use authorised Page access and the applicable post permissions. Confirm app review and the user's Page access. [Meta Page Feed](https://developers.facebook.com/docs/graph-api/reference/page/feed/) |
| Instagram | Use an eligible professional account and the content-publishing permissions for the selected login flow. [Meta Instagram Platform](https://developers.facebook.com/docs/instagram-platform/) |
| LinkedIn | Organisation publishing requires the organisation-posting scope and an eligible Page role. Check Community Management access and the supported API version. [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api) |
| X | Verify current create-post access, application plan and user-authorised OAuth scopes. [X Create Post](https://docs.x.com/x-api/posts/create-post) |
| TikTok | Use Content Posting API Direct Post authorisation. Unaudited clients are subject to visibility restrictions. [TikTok Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-get-started) |
| YouTube | Use YouTube Data API OAuth upload authorisation and review project quota and auditing requirements. [YouTube quota and audits](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits) |

A future adapter needs encrypted tenant credentials, OAuth state validation, provider capability discovery, revocation handling, idempotent dispatch, publication confirmation and engagement provenance. Use authorised sandbox accounts and retain manual export while adapters are unverified. No provider configuration is required for manual planning.
