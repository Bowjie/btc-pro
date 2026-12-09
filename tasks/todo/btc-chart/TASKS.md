# Feature: BTC chart

The whole first release of BTC Pro: one screen with a live BTC/USD chart on 1D, 1W and 1M, the curated indicator
set, and the confluence panel with two tallies.

Run **one chunk per fresh session**, starting with `.claude/prompts/how-to-start-a-task.md`. When a chunk is
finished, close it as described in "Closing a chunk" of `WORKFLOW.md`. This file stays in `tasks/todo` until every
box is ticked.

## Locked decisions

Full text: `docs/project-requirements.md` §3, §4, §6, §7, §8.3, §10; CR
`docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`; CR
`docs/change-request/2026-12-08-status-connecting-offline.md`; CR
`docs/change-request/2026-12-08-ind2-forming-period.md` (IND-2: when an indicator value becomes final).

- **Stack**: React + TypeScript + Vite in `app/client`, client-rendered, one screen, no routing. npm, Node 24.
  No backend and no database.
- **Chart library**: TradingView Lightweight Charts 5.x, used directly without a wrapper, imported only inside
  `src/features/chart/`. Its attribution logo stays on.
- **Indicators**: in-house pure functions in `src/core/indicators/`. No indicator library at run time.
- **Folder layout**: `docs/react-folder-structure.md`, exactly.
- **Styling**: CSS Modules. Tokens are copied from `docs/design-system/btc-pro/project/tokens.css` into
  `src/shared/styles/tokens.css` and used through `var()`; no colour, radius or spacing value is hard-coded in a
  component. No UI component library.
- **Font**: Nunito, bundled with the app (for example `@fontsource/nunito`), with its OFL text. Nothing is loaded
  from another site at run time except the data sources in §6.
- **Mockup revision 2 is the visual contract** (`docs/design-system/btc-pro/`, approved 2026-12-08). Where it adds
  wording the functionality docs do not give (legend sub-labels such as "20w SMA" and "× 5", the "Sources"
  heading, failure texts such as "Failed: HTTP 503", the countdown format "(5d 09:38:53 left)", the marker label
  "Halving 2024", "UTC" at the end of the time axis), the mockup's wording is used. The mockup draws the chart with
  static SVG; the app draws it with Lightweight Charts, and only the look carries over.
- **Data**: Bitstamp BTC/USD daily candles from 2011-08-18 (`start=1313625600`, 1000 per page) and the public
  WebSocket channel `live_trades_btcusd`. Weeks open Monday 00:00 UTC; months are calendar months in UTC. Closed
  daily candles are cached in IndexedDB; preferences are in `localStorage`.
- **Status labels**: `Connecting`, `Live`, `Polling`, `Reconnecting`, `Stale`, `Offline`. Never a dash.
- **Confluence**: two tallies, never one score; tally membership is fixed; no buy or sell wording anywhere.
- **Unit tests**: none in this feature (Unit Test Rules). Each chunk's verification is typecheck, lint and build.
- **Comments**: none in code except TODO (Code Comments Rule).
- **No security chunk**: no area handles auth, payments, file upload or personal data.

## Shared inputs (every chunk)

- `WORKFLOW.md` rules that apply to the agents (Code Comments Rule, Unit Test Rules)
- `docs/functionality/market-data.md` (DATA-1 … DATA-8), `docs/functionality/chart.md` (CHART-1 … CHART-9),
  `docs/functionality/indicators.md` (IND-1 … IND-20), `docs/functionality/confluence.md` (CONF-1 … CONF-6)
- `docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`
- `docs/change-request/2026-12-08-status-connecting-offline.md`
- `docs/react-folder-structure.md`
- `docs/design-system/btc-pro/README.md` and `docs/design-system/btc-pro/project/`

## Progress

- [x] 00 — Chart with live data (`00-chart-live-data.md`) — `frontend`
- [x] 01 — Indicators (`01-indicators.md`) — `frontend`
- [x] 02 — Confluence and hints (`02-confluence-hints.md`) — `frontend`
- [x] 03 — App-wide verification (`03-app-wide-verification.md`) — `qa-engineer`
- [ ] 03b — Start script and low fixes (`03b-fix-start-and-lows.md`) — `react-dev`, then `qa-engineer`

## Dependencies

- 01 needs 00: it draws on the chart, reads the candles, and adds rows to the source list that 00 builds.
- 02 needs 01: states are calculated from the indicator values, and the info control and state label go into the
  indicator rows that 01 builds. 02 also fixes chunk 01's open low findings Q13 and Q14. They were moved to `01b`,
  then folded into 02 by the owner on 2026-12-08.
- 03 needs 02: it verifies the finished app.
- 03b needs 03: it comes from the owner's decisions at 03's close (2026-12-09), an `npm start` script and four low
  fixes.
- Parallel: inside 01, the calculation engine (`src/core/indicators/`) and the three feed services
  (`src/core/services/`) touch different files and can go to two `frontend` agents at once; the chart and list
  work starts when both are done.
