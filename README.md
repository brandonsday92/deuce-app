# THE DEUCE — V22

A mobile-first companion scorekeeper for the physical card game. React + Vite, no backend or accounts. Game data is stored locally in the browser.

## Development
- Run `npm install`.
- Run `npm run dev` to preview locally.
- Run `npm run build` to create the production `dist/` directory.

## Netlify
Import this repository into Netlify. The included `netlify.toml` specifies `npm run build` and the `dist` publish directory. Use a separate test site or deploy preview before updating production. Keep the production URL unchanged to retain local saves.

## V21 — Reliability & Rules
- Variant-specific seating, including opposite partners and alternating teams.
- Total-tricks tiebreaker, individual player names, and completed-game resume.
- Draft bid and trick autosaving, safer replacement of saved games, and final-round trump selection on resume.
- Official suit identities, mobile contrast and safe-area improvements, and historical score correction.
- Existing save key preserved, with a one-time pre-V21 backup.

The old GitHub version is preserved on `backup/pre-v21`. The V21 logic and a mobile-sized Chromium UI were checked before import; the standard Vite build and physical-phone testing remain to be verified.


## V22 — Brand & app experience

- Four reference-inspired vector sigils, charcoal and gold panels, and a framed wordmark.
- Installable PWA, version indicator and offline app shell. Generated PNG icons and content-hashed service worker are built into `dist` by `npm run build`.
- New versions wait for activation. Use Update now on the home screen; gameplay is never automatically reloaded. Service worker caches contain static assets only. Existing `the_deuce_v2` browser storage and schema are unchanged.
- Installed web apps can have separate browser storage on some devices. Finish a game before switching contexts. Offline fonts fall back to installed system fonts if the external font service is unavailable.
- On iPhone, open in Safari > Share > Add to Home Screen. On Android, use Chrome's Install app menu.

## V23 — Mobile gameplay

Compact phase-specific scorecard, fixed standings and primary action, clockwise bidding, first leader (ties resolved in bidding order), direct number picker, atomic two-side trick entry, compact setup and expandable history/results. Existing storage key, schema, scoring formula, and seating validation are unchanged. Large games or small screens may still scroll within the task area. V22 PWA installation and update behavior retained.

## V24 — The Record

Completed games are archived under `the_deuce_record_v1` on the same device, with stable game/profile IDs. Existing active-save key `the_deuce_v2` and schema remain unchanged except for optional identity/date metadata. The last surviving completed legacy game is imported with an unknown date; overwritten games cannot be recovered. Profile matching uses case-insensitive names; rename profiles through Players to preserve IDs. The Record provides variant filters, player/partnership/opponent W-L-D, charts, shareable recaps, and JSON backup/restore. Restore merges archives and retains local records on ID conflict; active-game replacement requires opt-in. Unreadable archives are protected from overwrite and can be exported as raw recovery data. No cross-device sync; browser storage can be cleared, so export backups regularly. PWA behavior and V23 gameplay layout are retained.

## V25 — Product polish & rulebook (release candidate)

Searchable rulebook based on the official project handoff, seven-step learn-to-play guide with practice questions, six variant seating/dealing guides, sigil reference, and a practice scoring calculator using the existing scoring engine. Rules are accessible from gameplay and the final-round trump picker without changing the active save. Settings provides reduced-motion and larger reference-text preferences in a separate local-storage key, backup/restore access, app version, install/update status, and About. The handoff does not specify a further tiebreaker after total tricks; the app's existing draw convention is explicitly identified. No changes to the game engine, archive schema, saved-game keys, or PWA worker.

## V26 — The Native Experience

Five persistent app sections (Home, Record, Players, Guide, Settings) sit outside full-screen setup and gameplay. The home screen prioritizes the saved game, shows the current round/phase and real record totals, and preserves the original Sovereign coin and sigils. Reloading after leaving the app in gameplay reopens that game; choosing Save & Exit keeps Home as the next launch destination. A separate optional `the_deuce_last_view_v1` preference tracks only this navigation choice. No scoring or saved-game/record schema changes. Native modal dialogs provide bottom sheets for number selection, confirmation, round edits and returning-player selection. Focus, Escape, touch feedback, safe areas, reduced motion, offline connection status, and a branded initial loading view are supported. Service worker activation remains user-controlled and cached gameplay remains available offline.

### V26.0.3 — iPhone standalone viewport
Removed the deprecated translucent status-bar meta tag for new installs. For existing iOS installations, try the full-document-height workaround only when the missing height matches the top inset (WebKit issue 313800). Interactive content stays anchored to the actual viewport. Settings includes opt-in display diagnostics in installed iOS mode. Because iOS can store status-bar behavior at installation, some affected devices may need to re-add the app after exporting a verified backup.

V26.0.4 reevaluates the legacy viewport on delayed startup measurements, resize, and app resume. A fresh Home Screen installation can be created under a distinct name to test the updated metadata without deleting the old installation.
