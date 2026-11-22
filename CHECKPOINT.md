# Property Nights checkpoint — 2026-11-17

## WP-3 consolidated repairs — 2026-11-22

- Rebuilt the Windows launcher. Host & Play reserves one seat for the selected Google profile. Host Only leaves all seats available. The local server must respond before a tunnel is started, and the launcher verifies the public sign-in endpoint and game page before opening a room. If the first route fails, the launcher requests one fresh route.
- The launcher lists saved matches for the selected host. Save Match and Stop Hosting preserve the SQLite snapshot, and the in-game More menu has Save Match and Save & Exit. Resuming preserves the room, seats, rules, funds, loans, and turn state. Saved matches in progress require their original hosting mode.
- The bank issues eligible loans automatically on 1, 2, 3, 4, 5, 6, 8, or 10 GO crossings. The fixed fee is 10% through three crossings and 20% for longer plans. Active legacy loans remain payable. Unsigned legacy bank approvals are closed. Personal loans still require signed agreements.
- Multi-deed trades preserve signatures, revisions, ownership restrictions, and the private-sale cap. Combined agreements can include cash, rent concessions, revenue shares, and a personal loan secured by retained deeds. The bank-sale preview separates the base rate and development premium. The roster shows cash and book net worth for every player, with a breakdown.
- Rent draws the full amount immediately within the configured credit floor. The move preview shows projected cash and any shortfall. Beyond the floor the full rent goes into recovery before any funds transfer.
- Verified with isolated SQLite databases. The production build and 45 automated tests passed. Two Edge sessions checked profile review, moves, purchases, banking, loan reload and repayment, rent above and below the credit floor, two-for-one exchange and counteroffer, auction, net worth, and Save & Exit. The rebuilt launcher passed Host Only, 52-space setup, manual save, stop, and same-room resume. Public HTTPS and WebSockets passed with two test profiles, including Host & Play, Host Only, the fixed Google handoff, and identical player IDs and turn phase at a new hostname.
- Injected a first-route failure in an isolated launcher worker. It requested exactly one replacement tunnel, and the replacement served the invitation over HTTPS.
- Pending acceptance with the owner: sign in from a fresh Host & Play invite with the selected Google account, verify the existing profile and seat, then have a friend sign in from another network and join on a physical phone.
- The current owner-directed reserve is 300 credits. Earlier credit figures and thresholds below are historical.

## WP-3 implementation checkpoint — 2026-11-19

- Live repairs resumed from `c21b0f7` after the workstation restart. The `wp3-pre-live-repair` tag preserves that baseline. Tests used isolated copies or fixtures and left the real saved matches in place.
- Replaced round-triggered negotiations with saved per-player forward-travel and GO-crossing progress, and replaced percentage auction voting with strict majority. Added eligibility messaging, visible High and Low tokens, direct Banking and Bank Manager approvals, and profile review before seating.
- Rebuilt and exercised the Windows package and public HTTPS hosting. The launcher waits for Cloudflare registration and route publication. Two test sessions exchanged real WebSocket traffic over the public host and restored the same saved room on a new hostname. See `WP3-BUTTON-MATRIX.md` for the tested controls. The next acceptance step is a fresh two-account Google login using the new invitation, including the guest profile screen, followed by a physical-phone check.

- Visual rebuild and direct deed exchange added after the initial WP-3 checkpoint `4fffbaa`. Verified both board sizes, five simulated browser sizes, the model previews, and a pending deed swap in the browser. See `VISUAL-REVIEW.md` and `ASSET-LICENSES.md`. The published invite is still pending the Firebase provider support email and deployment login.

- Added ten recolorable tokens, saved display and motion preferences, a six-action dock, a sortable two-column deed collection, enlarged deeds, filtered activity, and an agreement dashboard. Preserved the existing game data and board spaces.
- Server enforces up to three valid proposal initiations, signatures tied to a specific revision, unanimous readiness, combined consideration, secured player loans, and automatic collected-rent or immediate sale-proceeds splits. Coalition cash pooling and deed titles follow the original rules. Per-asset contributions and contract-level payment ledgers remain open.
- Production build and 27 tests passed. Two-client and three-client smoke programs passed. Browser checks covered classic Thane and extended London, Low zoom at phone width, buying Whitechapel Road, and reopening its deed after reload. Fixed an uncentered deed dialog and horizontal header overflow. Catch-up is integrated and still needs browser verification with missed events.
- Built the Windows launcher and desktop shortcut. Hosting process correctly stopped when the hosted sign-in page was absent. Firebase project and web app exist on Spark. Google provider still needs the owner-approved support email and the Firebase CLI still needs authorization before deployment. Public HTTPS invites and public Google login remain unverified.
- Exact next steps: rebuild the visual shell against the correction brief, compare the approved concept once attached, then complete the Firebase deploy and test a new public invitation with two Google accounts.
- Live balance at this checkpoint was 2,303.53351 Codex credits. Recheck before continuing and stop implementation at 2,100.

## WP-2

- Added persistent roll-then-tap movement in all graphics modes, six distinct original token models, revised miniature estates and railways, and responsive board and agreement controls.
- Opened vote-gated bank auctions and uncapped owner auctions with validated K/M bids. Added scheduled negotiations, bank and private sales, persistent countersigned agreements, rent concessions, loans and collateral, bank corrections, recovery and signed settlements, coalitions, configured victory, and table chat.
- Baseline validation: production build, 22 focused tests, two-client and three-client smoke tests. The latter covers reconnects, one-time movement, auctions, negotiation, and agreement persistence.
- Browser validation: live 40-space Thane and 52-space London matches, High/Medium/Low, saved token choice, movement waiting through reload, clickable 3D token, simulated mobile token click, 1.2M bid, loan countersigning and reload, and unanimous negotiation resume.
- Old saves use their current ownership as the starting record of previously purchased deeds. Votes preserve their eligible voters if someone disconnects. Coalition members retain their underlying deed titles and split the shared cash by their signed ratio on dissolution after clearing liabilities.
- Next step: run an owner review on a physical phone, including zoom, token tapping, and negotiation panels across graphics modes. Google sign-in still needs the host's OAuth credentials for a real-account test. No WP-3 work started.

## Latest continuation

- Both board sizes now use dedicated corner squares and a shared deed orientation. Jail and Just Visiting have separate token areas. Three doubles in one turn still send a player to jail.
- The upgraded board adds rounded walnut rails, deeper tile borders, textured felt, detailed original miniatures, and six faced rolling dice. Verified the 40-space Thane board in Medium and the 52-space London board in High and Low. Physical phone performance is still open.
- Verified the lobby theme picker, profile photo upload and removal, photo persistence after reload, visibility to a second client, and deed persistence after a purchase. Build, 12 automated tests, and the two-client smoke test passed.
- Google OAuth is wired with invite return and single-use PKCE state. Local tests covered Google redirect parameters, invalid state, callback cancellation, and replay. The host has no Google credentials configured, so a real account round trip is pending.
- Next step: follow the Google login setup in README.md, then verify sign out, sign back in with the same Google account, and reopen its photo and saved match.

## Completed

- Preserved the existing server-authoritative game, saved matches, 40/52-space layouts, 2d6 turns, purchases, rent, taxes, houses, and multiplayer flow.
- Restyled the game as a burgundy tabletop with emerald felt, a walnut frame, warm lighting, wooden tile edges, and an engraved-style Property Nights center.
- Kept horizontal property bands and location-specific SVG art. Added compact raised location emblems to the 3D property tiles and original miniature scenes for special spaces.
- Added High, Medium, and Low graphics choices. Auto mode starts from browser capability and can step down when visible-frame cadence is low. Low mode uses a static canvas board and skips the large 3D bundle.
- Added Low mode zoom, drag panning, and a separate accessible tap target for every board space. The deed hand includes property art; purchases and payments show brief visual feedback.
- Corrected theme-specific names in new purchase, rent, auction, and building history. Existing Thane history is translated for display without altering saved records.

## Verification

- `pnpm.cmd build` passed. The Low mode entry bundle is about 95 KB gzip; the optional 3D board bundle is about 298 KB gzip.
- `pnpm.cmd test` passed: 7 tests, including 2d6 movement, double-six bonus, taxes, purchases, rent, and a Thane purchase-history name assertion.
- `pnpm.cmd exec tsx tests/smoke.ts` passed with two clients, server-generated dice, synchronization, and saved-game reload.
- Inspected 40- and 52-space boards in the browser. Four representative property tap targets, one on each side, opened the correct deed on each board. A zoomed and panned 52-space tile also opened correctly.
- Inspected a simulated 390×844 phone viewport in Low and High modes, including the deed hand. This was browser viewport simulation, not a physical phone test.
- Confirmed a saved Thane purchase now displays as Louiswadi in the activity panel.

## Remaining limitations

- The architectural emblems are lightweight procedural miniatures. Additional art direction and per-location sculpting would improve the most similar locations.
- Physical phone performance and touch behavior have not been measured. Auto mode uses frame cadence rather than a device-specific benchmark.
- London visual inspection in a live match and an actual physical-device frame-rate measurement remain open.

## Exact next step

Start a London-themed test match on both 40- and 52-space boards, inspect tile art and names at practical zoom, then profile a physical midrange phone in High, Medium, and Low modes and tune the auto-mode thresholds from those measurements.

## Credit guard

Live Codex usage tool reported 2,372.46908 credits at the last check, above the required 2,100-credit stop point. Recheck the live balance before resuming work; stop and checkpoint at or below 2,100.
