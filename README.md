# Property Nights — Work Package 1

Private, server-authoritative property game for 2–10 friends. React, TypeScript, Three.js, Socket.IO and local SQLite. The Windows host runs the game calculations; each browser renders its own board.

The 22 classic deed rent rows in `shared/board.ts` follow the [UK deed table](http://www.jdawiseman.com/papers/trivia/monopoly-rents.html), scaled by 10,000 to match the approved million-scale examples. The six extra deeds use the work package's provisional schedule.

## Start locally

Requires Node.js 24 and pnpm. Copy `.env.example` to `.env`. Set `DEV_AUTH=true` only for local testing. Run:

```powershell
pnpm install
pnpm dev
```

Open `http://localhost:5173`. For a production-style local run, set `BASE_URL=http://localhost:3001`, use `pnpm build`, then `pnpm start` and open `http://localhost:3001`. `start-local.cmd` performs install, build and start on Windows. SQLite saves live in `data/property-nights.sqlite`; back up this file while the server is stopped. `pnpm test` runs focused game tests. `pnpm exec tsx tests/smoke.ts` tests two clients against a running local server with `DEV_AUTH=true`.

## Google login

1. Create or select a project in [Google Auth Platform](https://console.cloud.google.com/auth/overview). Complete **Branding** with the app name and contact details. Set **Audience** to **External** for personal Google accounts. If the project is in Testing and Google requires a test-user list, add the accounts that will sign in.
2. In **Clients**, create a **Web application** client. Add `http://127.0.0.1:3001/api/auth/google/callback` under **Authorized redirect URIs** for the built app. For Vite, register `http://localhost:5173/api/auth/google/callback` and use `BASE_URL=http://localhost:5173` while running it. For a public deployment, register `https://your-hostname/api/auth/google/callback` and use that HTTPS origin as `BASE_URL`. The scheme, host, port and path must match exactly. [Google OAuth client setup](https://support.google.com/cloud/answer/15549257).
3. Copy `.env.example` to `.env` if needed. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `BASE_URL` on the host, then restart the server. Open exactly the address in `BASE_URL` and choose **Continue with Google**. The app requests the OpenID and profile scopes.
4. To verify identity and saves, sign in, create a lobby, upload a photo, sign out, and use the same Google account to sign back in. The photo and lobby should reappear under your profile and **Recent Tables**. Also open a room invite while signed out and check that Google sign-in takes you back to that room.

Set `DEV_AUTH=false` for any public tunnel. Local development login is also blocked when the request hostname is not loopback or forwarded client headers are present. Google credentials are never embedded in client code.

On the player card, choose **Profile photo** to upload JPEG, PNG, WebP, GIF, or AVIF. The browser crops the center to a square and saves it as a JPEG. Choose **Use emoji instead** to remove it. Photos are stored in the same SQLite database as profiles and saves.

## Public HTTPS via Cloudflare Tunnel

The Node server listens on `127.0.0.1:3001`; do not open a router port. For a short test after configuring Google OAuth for the temporary URL, use `cloudflared tunnel --url http://localhost:3001`. The temporary URL changes on restart, so each URL needs a matching Google redirect setting. [Quick Tunnel guide](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

For a stable hostname, install `cloudflared`, authenticate to your Cloudflare account, run `cloudflared tunnel create property-nights`, then `cloudflared tunnel route dns property-nights game.your-domain.com`. Create `%USERPROFILE%\.cloudflared\config.yml`:

```yaml
tunnel: TUNNEL_UUID
credentials-file: C:\Users\YOUR_USER\.cloudflared\TUNNEL_UUID.json
ingress:
  - hostname: game.your-domain.com
    service: http://127.0.0.1:3001
  - service: http_status:404
```

Set `BASE_URL=https://game.your-domain.com`, `DEV_AUTH=false`, and run `cloudflared tunnel run property-nights`. [Named Tunnel guide](https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/create-local-tunnel/). A domain and Google credentials are owner supplied; public hosting has not been exercised here.

## Playing

Sign in, customize the player card, create a lobby, and share its invite link. The host selects Classic 40 or Extended 52, Thane or London, starting balance, and tax amounts. Everyone must be ready. Active players roll two server-generated dice and move by their sum. Only 6 + 6 earns an extra roll after resolving the landing. Resolve a purchase or bank auction, then end the turn. Income Tax and Super Tax are one-time landing payments, defaulting to 2M and 1M respectively, following the classic UK £200/£100 amounts scaled to the million-value edition. Click or tap any board tile or owned deed to see it. Complete a color group and build evenly. Drag to rotate, scroll or pinch to zoom, and use pan gestures to inspect close-up tiles; Reset view restores the camera. The host can end a match; properties owned decide the winner, then cash. Bankruptcy currently settles with available cash and returns deeds to the bank.

The board uses original vector location artwork from `src/locationArt.ts`, printed into the raised 3D tiles at runtime. Both map themes share the same economic slots and have their own location motifs.

## Scope and current limits

Google OAuth integration is implemented but needs owner credentials for live verification. The public tunnel also needs owner setup. Loans, mortgages, negotiations, banker controls, coalitions, contracts and full liquidation are reserved for Work Package 2. Player images use built-in avatars or the Google photo; custom image upload is not implemented. Event cards have original text and deterministic cycling; illustrated card art and deeper animation polish remain for Work Package 3.
