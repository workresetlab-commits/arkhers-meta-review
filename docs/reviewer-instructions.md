# ArkHers Meta Review Demo — Reviewer Instructions

## What this demonstrates

1. Click **Continue with Facebook**.
2. Sign in as an administrator of the test Page.
3. Confirm only authorized Pages with `CREATE_CONTENT` are listed.
4. Select one safe test Page.
5. Select the provided Reel MP4 and enter a description.
6. Confirm the public audience disclosure.
7. Click **Publish Reel**.
8. Confirm the Reel ID, status, and permalink returned after read-back.

## Security boundaries

- App Secret and access tokens remain server-side.
- The UI never receives or displays Page tokens.
- The protected Satun Page ID `1901807103402660` is excluded.
- The demo does not request `publish_video`.
- The demo does not schedule or bulk publish.

## Setup before review

1. Create a local `.env` from `.env.example`.
2. Set the Meta App ID, App Secret, HTTPS callback URI, and session secret locally.
3. Run `bash scripts/start-demo.sh`.
4. Copy the printed HTTPS tunnel URL into the Meta app's Valid OAuth Redirect URIs as `/auth/callback`.
5. Open the tunnel URL in a private browser window and run the exact flow above.

Do not submit this package to Meta until a real test Reel has been read back and its permalink has been checked from a non-admin account.
