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
