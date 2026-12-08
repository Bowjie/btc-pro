# 00 — Chart with live data

**Agent(s)**: `frontend`. **Output**: `app/client` (new Vite app), and the Outcome of this file.

Delivers a working app: the BTC/USD candlestick chart on 1D, 1W and 1M with full history, a browser cache, live
trade-by-trade updates, the header, the data status, the loading and error states and the footer. No indicators
and no confluence panel yet.

## Inputs

- `docs/functionality/market-data.md` DATA-1, DATA-2, DATA-3, DATA-4, DATA-8: the data behaviour this chunk
  implements
- `docs/functionality/chart.md` CHART-1, CHART-2, CHART-3, CHART-4, CHART-5, CHART-7, CHART-8, CHART-9: the screen
  behaviour this chunk implements (CHART-6 is chunk 01)
- `docs/change-request/2026-12-08-status-connecting-offline.md`: this chunk finishes it; it wins over DATA-8 where
  they differ (status labels `Connecting` and `Offline`)
- `docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`: its visual direction applies here through the
  tokens; its hover hint is chunk 02
- `docs/project-requirements.md` §1.2, §6, §7.3, §7.5, §7.6, §7.7, §8.3, §10
- `docs/react-folder-structure.md`: the folder layout to follow exactly
- `docs/design-system/btc-pro/README.md`, `docs/design-system/btc-pro/project/tokens.css`, and the frames
  `Main.dc.html`, `Weekly-1280.dc.html`, `Loading.dc.html`, `Error.dc.html`, `Status.dc.html`, `Focus.dc.html`,
  `DesignSystem.dc.html` in `docs/design-system/btc-pro/project/`
- `docs/research/btc-market-data-sources.md`: tested request and response examples for Bitstamp
- `docs/research/btc-indicators-and-chart-libraries.md`: the Lightweight Charts notes (panes, log scale,
  attribution, markers)
- `TASKS.md` › Locked decisions

## Steps

A chunk is a whole phase of the feature (2 to 4 per feature), so it holds several steps; group them by agent, and mark which groups can run in parallel.

**Group A — main session, before delegating (source re-check, §10 assumptions)**

1. From this machine, request each source once with an `Origin: http://localhost:5173` header and record the HTTP
   status and the `access-control-allow-origin` header:
   - `https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=2&start=1313625600`
   - `https://api.alternative.me/fng/?limit=1`
   - `https://bitview.space/api/series/mvrv_z/day1` (also record the exact response shape: keys, where the values
     are, how dates are derived)
   - `https://mempool.space/api/blocks/tip/height`
2. Open `wss://ws.bitstamp.net` from Node, subscribe to `live_trades_btcusd`, and confirm that a trade arrives.
3. Paste the results into the Outcome. If Bitstamp cannot be reached from this machine, stop the chunk and record
   it as open: the fallback source is not in scope and needs the owner. If only an optional feed fails, record it
   for chunk 01 and carry on.

**Group B — `frontend` (after A)**

4. Scaffold the app in `app/client` with Vite's React + TypeScript template. Add ESLint. `package.json` scripts:
   `dev` (port 5173), `build`, `typecheck` (`tsc --noEmit`), `lint`. Install `lightweight-charts` (5.x) and the
   bundled Nunito font. Create the folders of `docs/react-folder-structure.md`.
5. Styles: copy the tokens into `src/shared/styles/tokens.css`, add global styles (page surface, font, tabular
   numerals, focus ring, `min-width: 1280px`), and build the page grid of the mockup: header, chart card, footer.
   The right-hand indicator column (376 px) and the confluence strip under the chart are added by chunks 01 and 02;
   until then the chart card uses their space.
6. `src/core/models`: `Candle`, `Timeframe`, `PriceScale`, `DataStatus`, `SourceState`, `Preference`.
7. `src/core/services/bitstamp`: history paging (DATA-1), the forming-candle request, and the trade stream with
   reconnect backoff, polling fallback and re-sync (DATA-4).
8. `src/core/storage`: the IndexedDB candle cache with a version (DATA-3) and the `localStorage` preferences
   (timeframe, scale per timeframe) with validation of saved values.
9. Weekly and monthly aggregation as pure functions (DATA-2), including the forming week and month.
10. `src/features/chart`: the Lightweight Charts wrapper (one component that owns `createChart`), candles in the
    token colours, the last-price line, UTC time axis, default visible range per timeframe, automatic price scale
    fitted to the candles, timeframe switch, log/linear control, zoom and pan, "Reset view", crosshair, and the
    value legend with date, open, high, low, close, change and volume (CHART-1 to CHART-5).
11. Header (CHART-7): pair, live price, change since the daily open, timeframe switch, scale control, data status,
    and the tab title. The Fear & Greed badge is chunk 01.
12. `src/features/data-status` (DATA-8 with the CR): the six status labels, the opened "Sources" list with the
    candles and live-price rows, Retry, and console logging of failures. Chunk 01 adds the three feed rows.
13. Loading and error states (CHART-8) and the footer with the credits and the disclaimer (CHART-9).
14. Run the verification command, start the dev server, and confirm the screen renders with no console errors.

**Group C — main session, at close-out**

15. Docs-sync for the status CR: update DATA-8 in `docs/functionality/market-data.md` with a `Changed by:` line,
    the index row and the change log in `docs/functionality-of-app.md`, set the CR to `implemented`, and run
    `node scripts/check-docs.mjs`.

## Acceptance criteria

- DATA-1: on a first visit the earliest 1D candle is 2011-08-18 (open 10.90), the latest is the current UTC day,
  and there is no gap between them; the history arrives in pages of 1000.
- DATA-2: the first 1W candle opens Monday 2011-08-15 and the first 1M candle is August 2011; a sampled week and
  month match the values aggregated from their daily candles.
- DATA-3: a second visit makes one candle request instead of the full set and shows the chart within 1.5 seconds;
  after clearing site data the full history loads again.
- DATA-4: the header price and the last candle change on their own; with the WebSocket blocked the status reads
  Polling and the price still updates within 15 seconds; unblocking returns it to Live without a reload.
- DATA-8: the status shows Connecting on open, then Live; Stale with the last-update time after 60 seconds without
  a price; Offline when history fails with no cache; the source list shows candles and live price as OK or failed
  with a time; Retry requests failed sources again. The status is never a dash and is readable without colour.
- CHART-1: each timeframe shows candles matching the data, the right-most candle moves with the price, and the
  default ranges are 365, 208 and all candles.
- CHART-2: the control offers exactly 1D, 1W and 1M; switching takes under 300 ms with no network request; the
  choice survives a reload; it works with the keyboard.
- CHART-3: first-visit defaults are linear on 1D and logarithmic on 1W and 1M; each timeframe keeps its own
  choice across a reload.
- CHART-4: zooming out fully on 1D reaches 2011-08-18; "Reset view" restores the default range and automatic
  scaling.
- CHART-5: hovering the 1D bar of 2011-08-19 shows open 11.85, high 11.85, low 11.15, close 11.69; the date
  formats are "18 Aug 2011", "Week of 15 Aug 2011" and "Aug 2011"; with the pointer away the legend shows the
  latest bar.
- CHART-7: the header price equals the forming daily candle's close on every timeframe; the change is measured
  from the current UTC day's open; the tab title follows the price.
- CHART-8: the loading state shows "Loading price history" with pages loaded; with Bitstamp blocked and no cache
  the error and Retry appear, and Retry recovers after unblocking.
- CHART-9: the TradingView attribution, the four source credits and the disclaimer are visible without scrolling
  at 1280 × 800, in the normal, loading and error states.
- The screen matches the mockup's header, chart card, status pill, loading, error and footer treatment, and every
  colour, radius and spacing value comes from the tokens.

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build && node scripts/check-docs.mjs
```

QA launches the app with `npm --prefix app/client run dev` and opens `http://localhost:5173`.

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.

Must include: the Group A source re-check results (status, CORS header, the Bitview response shape), the names and
signatures chunk 01 builds on (candle store, chart wrapper API for adding series and panes, source-list
registration, preference store), and the docs-sync done for DATA-8.
