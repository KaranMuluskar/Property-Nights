# Property Nights hosting

Open **Property Nights.exe** or the desktop shortcut. Choose the map, board size, player capacity, starting funds, taxes, debt limit, and match ending. The launcher remembers these choices.

1. Select your existing **Google host profile**.
2. Leave **Resume Saved Match** on **New Match** or select the match you want to continue.
3. Choose **Host & Play** to reserve one seat for that Google profile and open the invite in your browser. Choose **Host Only** to leave every seat open and manage the match from the launcher. A match already in progress resumes with its original seats and rules.
4. Wait for the launcher to show the verified HTTPS invite, then use **Copy Invite Link**. Players reconnect on the new link using their original Google accounts. In a new lobby, start the match when everyone is ready.
5. Click **Save Match** in the launcher or under **More** in the game. **Save & Exit** returns a seated host to the home screen. **Stop Hosting** saves the match and closes its temporary link.

Each guest reviews their Google-linked player profile and chooses **Continue to Lobby** before taking a seat. A player reconnecting to a saved match can resume directly. Negotiations open once every active player completes a physical lap and crosses GO. Bank auctions can open once more than half the eligible voters approve.

## One-time Firebase setup

Use a Firebase project on the free Spark plan. Enable Google under **Build → Authentication → Sign-in method**, choose the support email, then add a **Web app** in project settings. Keep PROJECT_ID.firebaseapp.com in Authentication's authorized domains. The launcher uses this default Firebase Authentication domain for both the sign-in page and its Google callback. For a custom Google OAuth client, register https://PROJECT_ID.firebaseapp.com/__/auth/handler on that client.

Save the Firebase Web app configuration object as JSON on the host. From the repository, run:

    node hosting/configure-broker.mjs C:\path\to\firebase-web-config.json
    pnpm.cmd dlx firebase-tools login
    Set-Location hosting/auth-site
    pnpm.cmd dlx firebase-tools deploy --only hosting --project PROJECT_ID

The config script keeps the signing key in the game's local .env and puts only the public key and Firebase Web configuration on the site. The launcher checks that the deployed key matches before starting a tunnel. Match state and game files stay on the laptop. Keep it awake during a hosting session.

## Build the launcher

Run **pnpm.cmd build**, then **powershell.exe -NoProfile -ExecutionPolicy Bypass -File hosting/build.ps1**. This produces the executable and creates the desktop shortcut. First public hosting downloads the official Cloudflare binary and validates the release's SHA-256 digest. Keep the launcher and its project folder together.

- [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)
- [Firebase Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
- [Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
