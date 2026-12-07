# ArkHers Meta Review Demo — Design

## Intent
Provide a truthful, minimal web flow that Meta reviewers can use to verify ArkHers's Facebook Pages API integration for publishing Reels. The demo must show Facebook Login, Page selection, video selection, Reel publishing, and the resulting status/permalink.

## Scope
- Facebook Login for the ArkHers app.
- List only Pages returned for the authorized user with the required Page tasks.
- Exclude the protected Satun Page ID `1901807103402660` from all UI and API actions.
- Select a Page and a local demo video.
- Publish through the official Page Reels API (`/{page_id}/video_reels`) using the authorized Page token.
- Show the returned Reel/video ID, publication state, and permalink when available.
- Record a reviewer screencast from this exact flow.

## Non-goals
- No bulk publishing.
- No scheduling.
- No Messenger, WhatsApp, Business Manager, analytics, or user-profile features beyond login identity.
- No storage of App Secret, User token, or Page tokens in source control, browser local storage, logs, or chat.
- No interaction with the protected Satun Page.

## Approach
Use a small Node.js/Express server with a plain HTML/CSS/JavaScript UI. Keep OAuth and Graph API calls server-side. Store secrets only in a local `.env` file excluded from source control. Expose the local server through a temporary HTTPS tunnel for Meta's redirect URL and reviewer access.

## Required permissions
- `pages_show_list`
- `pages_read_engagement`
- `pages_manage_posts`
- `public_profile` only for login identity if Meta requires it

Do not request `publish_video`; current Meta Reels Publishing documentation does not require it for Page Reels.

## Verification gates
1. Run the server and OAuth callback locally.
2. Confirm `/me/accounts` returns the expected Pages and `CREATE_CONTENT` tasks without displaying tokens.
3. Confirm the protected Satun Page is absent from the selectable list.
4. Publish one non-production test Reel only after the user explicitly selects the test Page/video.
5. Read back the returned status/permalink.
6. Verify the permalink from a non-admin Facebook account.
7. Capture the reviewer screencast only after the above checks pass.
8. Save a completion record only after public visibility is verified.

## Open dependency
A real Facebook Login callback requires the ArkHers App ID and an App Secret configured locally by the user or vault. The secret must never be sent in chat or committed to disk.
