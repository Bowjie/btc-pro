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

## Outcome (2026-12-08)

### What was built

The whole of `app/client`: Vite 8 + React 19 + TypeScript ~6.0 + ESLint 10 flat config, `lightweight-charts` 5.3,
`@fontsource/nunito` (500–800), and the OFL and Lightweight Charts NOTICE texts in `public/licenses/`. Every folder of
`docs/react-folder-structure.md` exists. The pieces:

- `core/models`: candle, timeframe, price scale, data status, source state, preference, and history/feed state.
- `core/services/bitstamp.ts`: history paging, the forming and closed-day requests, and the live feed with
  reconnect, polling and re-sync.
- `core/storage`: the IndexedDB cache and the `localStorage` preferences.
- `core/indicators/candle-periods.ts`: weekly and monthly aggregation.
- `features/chart`:
  - the framework-free market data store;
  - the chart wrapper, with the only `createChart`;
  - the value legend, Reset view and the "UTC" label;
  - the header, timeframe switch, scale control and tab title;
  - the loading, error and footer components;
  - the hooks.
- `features/data-status`: status rules, status pill, Sources list, Retry, row registry.
- `shared/components`: SegmentedControl, Button, ResetIcon, ErrorBoundary, AreaFailure.
- `shared/styles`: `tokens.css` (verbatim copy) and `global.css` (focus ring, tabular numbers, `.sr-only`).

Behaviour implemented: DATA-1, DATA-2, DATA-3, DATA-4, DATA-8 (with the status CR), CHART-1, CHART-2, CHART-3,
CHART-4, CHART-5, CHART-7, CHART-8 and CHART-9. CHART-6 is chunk 01.

### Group A: source re-check (from this machine, 2026-12-08 about 05:08 UTC, `Origin: http://localhost:5173`)

| Source | HTTP | `access-control-allow-origin` | Notes |
| --- | --- | --- | --- |
| Bitstamp OHLC `start=1313625600&limit=2` | 200 | `*` | 2011-08-18 O/H/L/C 10.90, vol 0.48990826; 2011-08-19 O 11.85 H 11.85 L 11.15 C 11.69 |
| Bitstamp last page `start=1745625600&limit=1000` | 200 | `*` | 592 candles to 2026-12-08, so 5,592 candles in 6 requests |
| Bitstamp `limit=1` | 200 | `*` | today's forming candle |
| alternative.me `fng/?limit=1` | 200 | `*` | value 7, "Extreme Fear" |
| Bitview `series/mvrv_z/day1` | 200 | `*` | 64 KB JSON, shape below |
| mempool.space `blocks/tip/height` | 200 | `*` | `979242` (text/plain) |
| `wss://ws.bitstamp.net` `live_trades_btcusd` | open in 886 ms | n/a | `bts:subscription_succeeded`, 2 trades in 3.1 s |

**Bitview `mvrv_z/day1` shape** (§10 had it as unverified; chunk 01 needs it for DATA-6):
- One object, not an array: `{"version":…, "index":"day1", "type":"Float", "start":0, "end":6551, "data":[6551 numbers or null]}`.
- The date of `data[i]` is 2009-01-01 + (`start` + i) days. The last element is 2026-12-08.
- The first 593 elements are `null`; the first value is on 2010-08-17. No nulls after that.

**Heartbeat** (checked later in the session): `{"event":"bts:heartbeat"}` on the socket gets
`{"event":"bts:heartbeat","channel":"","data":{"status":"success"}}` back in about 1 s.

### Verification

```
npm --prefix app/client run typecheck   → tsc -b --noEmit, exit 0
npm --prefix app/client run lint        → eslint ., exit 0
npm --prefix app/client run build       → ✓ 93 modules, index.js 449.10 kB (142.60 kB gzip), exit 0
node scripts/check-docs.mjs             → check-docs: OK (4 areas, 43 entries, 2 change requests)
```

The main session's greps found:
- no colour literal outside `tokens.css`;
- no comment except in `tokens.css`;
- `lightweight-charts` imported only in `features/chart`;
- the network used only in `core/services`, and storage only in `core/storage`;
- no React in `core/`;
- no cross-feature import that bypasses an `index.ts`.

### Build loop

- **Writers:** one `frontend` agent at first. At the owner's request a second `frontend` agent took
  `features/data-status/` and the footer, loading and error components in parallel, on disjoint files with agreed
  contracts. After review round 2 the first agent's context was retired, also at the owner's request, and a fresh
  `react-dev` agent fixed the QA defects from a written hand-off note.
- **Review loop: 3 rounds**, two `code-reviewer` agents in parallel (A: core, store, chart; B: data status, UI,
  wiring).
  - Round 1: CHANGES REQUIRED. A had 13 findings, 4 of them medium bugs in the rollover, refetch, clock and silent
    socket paths. B had 10 findings, including the missing TradingView attribution in the loading and error states.
  - Round 2: CHANGES REQUIRED. A had 6 findings, including pane removal leaking series and the idle watchdog. B had 2
    accessibility findings.
  - Round 3: PASS from both.
  - A spot-review of the QA fixes: PASS.
- **QA loop: 2 rounds**, `qa-engineer` with the Playwright MCP.
  - Round 1: FAIL on two low defects. D1: the 1D default view showed 364 candles. D2: the Live price row flipped
    between OK and Failed while polling worked.
  - Round 2: PASS, both defects fixed and the smoke pass clean.
  - QA confirmed on real data:
    - 5,592 daily candles from 2011-08-18 (10.90) with no gaps, and 800 weekly and 185 monthly candles;
    - a second visit with one request and the chart in 0.55–0.63 s;
    - timeframe switches in 15–45 ms with no request;
    - the 2011-08-19 legend: O 11.85 H 11.85 L 11.15 C 11.69;
    - every status transition, and polling at about 10 s, then every 15 s;
    - CHART-9 at 1280 × 800 in all three states.
- No loop hit the cap, so there is no `00b-fix` chunk. Evidence (temporary scratchpad):
  `C:\Users\aastilla\AppData\Local\Temp\claude\s\327689035329\scratchpad\qa-round1\` and `…\qa-round2\`.

### Deviations from the steps

- TypeScript is pinned to `~6.0.3`, because typescript-eslint needs a version below 6.1.
- ESLint 10 was added by hand, because create-vite 9 now ships oxlint.
- Aggregation lives in `core/indicators/candle-periods.ts` (the folder covers "sampling rules"). The orchestrating
  store lives in `features/chart/market-data-store.ts`: it is framework-free, and no `core/` folder fits an
  orchestrator.
- One chart card for all panes, because Lightweight Charts draws every pane on one canvas. The mockup draws two
  cards; the look carries over.
- Empty space to the right of the last candle is capped at the default padding (8, 5 or 4 bars), so a full zoom-out
  reaches 2011-08-18.
- The default range is re-applied on layout changes until the user zooms or pans (fix for D1).
- The last-price axis label's text colour is chosen by the library (black), not `--color-text-on-fill`.
- Some control heights, line heights and the 12.5 px and 18 px font sizes are literals copied from the mockup,
  because no token exists for them. Colour, radius and spacing all come from tokens.

### Hand-off for chunk 01 (all exported from `features/chart/index.ts` unless noted)

```ts
useMarketSelector<T>(selector: (s: MarketSnapshot) => T, isEqual?: (a: T, b: T) => boolean): T
useCandles(tf): { timeframe, candles: readonly Candle[], formingTime: number | null, dataVersion, tickVersion }
useMarketStore(): MarketDataStore          // subscribe, getSnapshot, retryCandles, retryLivePrice (stable)
useMarketData(): MarketSnapshot            // whole snapshot, kept for compatibility; prefer useMarketSelector
useChartSettings(): { timeframe, priceScale, priceScales, setTimeframe(tf), setPriceScale(tf, scale) }
useChartHandle(): ChartHandle | null       // null while no chart is mounted
type ColorToken = `--${string}`
interface ChartPane { index(); height(); setHeight(px); setStretch(f); removed(); remove() }
interface ChartSeriesOptions { kind: 'line' | 'histogram' | 'area'; pane: 'price' | ChartPane; color: ColorToken;
  opacity?; lineWidth?: 1|2|3|4; lineStyle?: 'solid' | 'dotted' | 'dashed'; valueFormat?: 'price' | 'ratio' | 'volume';
  autoscale?; priceScaleId?; lastValueVisible?; topColor?: ColorToken; bottomColor?: ColorToken }
interface ChartSeries { setData; update; setMarkers; addPriceLine(l): () => void; paneIndex(); removed(); remove() }
interface ChartLegendLine { id; target: 'price' | ChartPane | ChartSeries; order; name; color: ColorToken; values(time) }
interface ChartHandle { addSeries(o): ChartSeries; addPane(): ChartPane; paneCount(); paneHeights();
  addLegendLine(l): () => void; resolveColor(token, opacity?); subscribeCrosshair(l); crosshairTime() }
```

Snapshot and chart rules:
- `MarketSnapshot` = `{ startedAt, candles: Record<Timeframe, readonly Candle[]>, formingTimes, dataVersion,
  tickVersion, history: HistoryState (incl. failedAt), feed: FeedState, price: { value, updatedAt, dayOpen }, cache:
  { present, writtenAt }, sources: { candles, livePrice } }`.
- A candle is forming when `candle.time === formingTimes[tf]`. Candle times are UTC seconds; volume is in BTC.
  Updates arrive at most 4 times a second.
- Price-pane series default to `autoscale: false`, so the price axis fits the candles only. Lower panes default to
  `true`.
- Lower panes are created only through `addPane()`, and they are kept when they are empty. `pane.remove()` removes
  the pane's series from the chart first, then the pane.
- A disposed handle or a removed pane returns inert objects.
- Band fills (BMSB, Bollinger) need a custom series or plugin added inside `features/chart`.

Source rows, preferences and cache:
- **Source rows** (`features/data-status/index.ts`): `useSourceRow(row: SourceRow | null)` registers a row while
  the caller is mounted. `SourceRow` (in `core/models/source-state.ts`) = `{ id, label, order, state: SourceState,
  pendingText?, retry? }`. Candles and Live price are built in; use orders 3, 4 and 5 for Fear & Greed, MVRV Z-score
  and Block height. Retry runs only rows that have a `retry`. Also exported: `DataStatusIndicator`,
  `SourceRegistryProvider` (wraps the app in `App.tsx`), `useDataStatus(input)`, `deriveDataStatus(input, now)`,
  `STALE_AFTER_MS`.
- **Preferences** (`core/storage/preferences.ts`): `definePreference<T>(name, fallback, isValid)` returns
  `{ key, read(), write(v) }` and validates on read. Existing keys: `btc-pro:timeframe` and
  `btc-pro:price-scale:{1D,1W,1M}`. Chunk 01 adds `btc-pro:indicators:<tf>`.
- **IndexedDB:** database `btc-pro` (v1), store `candle-cache`, key `bitstamp-btcusd-1d`, record
  `{ version: 1, writtenAt, data: Float64Array }` with 6 numbers per closed candle.

### Docs-sync (status CR)

- `docs/functionality/market-data.md` DATA-8:
  - added Connecting and Offline, "never a dash", and the shared looks;
  - added the acceptance lines for Connecting, Stale with a cache, and Offline → Retry;
  - added `Changed by: CR 2026-12-08-status-connecting-offline.md`.
- `docs/functionality-of-app.md`: a change-log row. The DATA-8 index row is unchanged, because its title and status
  didn't change.
- The CR is set to `implemented (2026-12-08, feature `btc-chart`)`, and its *Implemented by* points here.

### Decisions made while away

| Question | Chosen | Alternatives | Why |
| --- | --- | --- | --- |
| Status precedence | Offline › Stale › Connecting › Live › Polling › Reconnecting | Connecting until the socket connects | Follows the CR's wording ("until the first live price arrives") and DATA-8 |
| Stale time when no price arrived this session | The cache's last write time | App open time; plain "Stale" | The closest real "last updated" |
| Header price before the first trade | The forming close from REST as soon as it is known | A dash until the first trade | CHART-7: the header price is the forming candle's close |
| Network failure wording | `Failed: no response`; HTTP failures `Failed: HTTP <status>` | The browser's own text | Mockup wording (FeedDown, DesignSystem frames) |
| TradingView attribution in the loading and error states | A small text link "Charts by TradingView" in both cards (kept by the owner at close) | Keep the chart canvas mounted behind overlays; read the AC as "when a chart is drawn" | The AC names these states; this is the smallest change |
| Live price row while polling | A successful poll marks it OK; failed reconnects after that don't change it, only a failed poll does | Keep showing the stream's failure | The row then says whether the live price is arriving, with no flapping |
| Status after a successful Retry from Offline | The store resets `startedAt` (and `firstLiveAt`), so the status is Connecting | A new `recoveredAt` field | One line, no contract change |
| A silently hanging or half-open socket | 10 s subscribe timeout; a heartbeat every 30 s; a 60 s idle watchdog | No watchdog; treat idle as a requested reconnect | Bitstamp's heartbeat was verified; a quiet market no longer looks like a dead socket |
| Duplicated card styles (4 places) | Left as they are | A shared card shell | Four short rule sets; a shell would tie the loading and error cards to the chart card's layout |
| 1M default range | Starts at logical 0, not −0.5, so about 0.4 px of the first candle's body is clipped | Turn off `fixLeftEdge` | Keeps the pan and zoom-out limits; all 185 candles visible |
| Retry from the error state | The error card shows "Retrying" until the chart appears; no page progress | Show the loading state again | CHART-8 asks for the loading state only on a first visit |
| Error-boundary fallback wording | "This part of the screen stopped working. Reload the page to try again." + Reload | — | No mockup covers it (kept by the owner at close) |
| Pending wording in the Sources list and loading state | "Loading" (Candles), "Connecting" (Live price), "Checking" (other rows), "Starting" (0 pages known) | — | Plain words; no doc or mockup gives any |
| Bitstamp blocked this machine (HTTP 403, bot protection) mid-session | No workaround; low request volume; QA captured the real pages once and replayed them | Wait without testing | Respects the bot protection; QA still verified real data |

### Owner decisions at close (2026-12-08)

The owner reviewed the open points and chose to keep each one as built:
- the "Charts by TradingView" text link in the loading and error cards (the mockup review is done);
- "Retrying" in the error card instead of page progress;
- the error-boundary wording;
- the 1M default range starting at logical 0, with its sub-pixel clip of the first candle.

None of these needs a change in later chunks.

### Notes for later chunks and known issues (not defects)

- **Bitstamp rate:**
  - Dozens of full history loads within minutes, from repeated headless runs, got this machine HTTP 403 from
    Bitstamp's bot protection for well under an hour.
  - Keep test traffic low: one live first visit, then fixtures through request routing.
  - The app handles the block correctly: Offline with Retry, or Stale with a cache.
- **`useMarketSelector`:** its memo depends on the selector, so the `isEqual` cache only holds back updates
  between store emits. If chunk 01 uses `isEqual` with an object-building selector as an effect dependency, keep the
  selector in a ref and depend on `[store]`.
- **Lower-pane legends** are repositioned on layout notifications, not while a pane separator is being dragged
  (relevant to CHART-6).
- **Midnight rollover** was checked only with a faked socket (QA: a new candle appeared, and the closed day was
  fetched once and cached), never live.
- **Small behaviours:**
  - trades that arrive before the history loads add no volume;
  - the header controls shift when the price first arrives, as in the mockup.
- **Not tested:**
  - a socket that never opens;
  - the re-sync when the tab becomes visible again;
  - a cache version mismatch, or IndexedDB unavailable;
  - the measured log-scale spacing.
- **No e2e test files exist yet.** QA used the Playwright MCP; chunk 03 sets up `app/__tests__/e2e`.
- **Housekeeping:**
  - the root `.gitignore` gained `.playwright-mcp/` from the Playwright plugin, not from an agent;
  - the mockup frames request a missing `./support.js` (404, harmless).
