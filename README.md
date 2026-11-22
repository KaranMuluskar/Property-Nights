# Property Nights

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

Sign in, choose a token, create a lobby, and share its invite. The host selects the board size, theme, taxes, overdraft limit, and ending condition. After everyone readies, roll two server-generated dice. Tap the glowing token or choose **Move my token** to move by their sum. Only 6 + 6 earns an extra roll after resolving the landing. Unaffordable or declined purchases open a vote among the other active players. More than half the eligible voters must approve. Bids use K or M.

Use **Agreements** during negotiations or financial recovery. Sell eligible deeds to the bank, offer several deeds on either side of a signed trade, include a personal loan, or arrange a settlement. Negotiations open after every active player completes a physical lap and crosses GO. Unanimous readiness and cleared transactions resume regular turns.

Use **Bank** for automatic loans against unpledged deeds, worth half their original purchase price as collateral. Repayment plans run for 1, 2, 3, 4, 5, 6, 8, or 10 GO crossings. Fixed interest is 10% for plans of up to 3 crossings and 20% for longer plans. Interest rounds up to whole currency units. The regular installments divide the total evenly in whole units, and the final installment collects the remainder. Personal loans still require both signatures.

Bank-sale prices use 75% of the original deed price, rising to 125% once every deed has been bought. One to four houses add a flat 50% of the original price. A hotel adds 75%. The **Net worth** figures use those values, signed receivables, and outstanding liabilities. Contingent rent and revenue-sharing rights are excluded from the booked total.

Click or tap any board tile or owned deed to inspect it. Drag to rotate and use scroll or pinch to zoom in 3D. Low has board zoom and drag panning. The six player tokens and miniature architecture are original procedural geometry produced for this project. No external models or textures are bundled.

For a local WP-2 check, run `pnpm.cmd build`, then `$env:DEV_AUTH='true'; pnpm.cmd start` in PowerShell. Open [Property Nights](http://127.0.0.1:3001/) and use **Enter table**. A private browser window gives you a second local session. Use `pnpm.cmd test` for the focused checks and `pnpm.cmd exec tsx tests/wp2-smoke.ts` for the three-client multiplayer check against the running server.

The board uses original vector location artwork from `src/locationArt.ts`, printed into the raised 3D tiles at runtime. Both map themes share the same economic slots and have their own location motifs.

## Scope and current limits

For public sessions, use the Windows launcher's fixed-origin Google sign-in and temporary HTTPS tunnel. The launcher can host with or without taking a player seat, and resume a saved match with its original seats and rules. See [Windows hosting](hosting/README.md) for setup and hosting steps.
