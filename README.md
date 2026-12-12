# THE DEUCE — V21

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

