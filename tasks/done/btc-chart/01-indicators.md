# 01 — Indicators

**Agent(s)**: `frontend` (two in parallel for groups A and B, then one for group C). **Output**: `app/client`.

Adds the whole curated indicator set to the chart from chunk 00: the calculation engine, the three extra feeds, the
overlays, markers and lower panes, and the indicator list with its toggles. No states, tallies or info controls
yet; those are chunk 02.

## Inputs

- `docs/functionality/indicators.md` IND-1 to IND-20: the behaviour this chunk implements
- `docs/functionality/market-data.md` DATA-5, DATA-6, DATA-7, and DATA-8 for the three feed rows of the source list
- `docs/functionality/chart.md` CHART-6 (lower panes), CHART-5 (legend lines of indicators), CHART-7 (Fear & Greed
  badge), CHART-1 (indicator lines do not stretch the price axis)
- `docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`: visual direction only; the hint is chunk 02
- Chunk 00 hand-off: `tasks/done/btc-chart/00-chart-live-data.md` › Outcome (source re-check results including the
  Bitview response shape, chart wrapper API, candle store, source-list registration, preference store)
- `docs/project-requirements.md` §4.3, §5.2, §6, §7.3, §7.5
- `docs/react-folder-structure.md`
- `docs/design-system/btc-pro/README.md` (line colours per indicator, layout decisions) and the frames
  `Main.dc.html`, `Daily.dc.html`, `Monthly.dc.html`, `FourPanes.dc.html`, `FeedDown.dc.html`,
  `DesignSystem.dc.html` in `docs/design-system/btc-pro/project/`
- `docs/research/btc-market-data-sources.md` (feed request examples) and
  `docs/research/btc-indicators-and-chart-libraries.md` (formulas and sources)
- `TASKS.md` › Locked decisions

## Steps

A chunk is a whole phase of the feature (2 to 4 per feature), so it holds several steps; group them by agent, and mark which groups can run in parallel.

**Group A — `frontend`, calculation engine (parallel with B). Writes only `src/core/models/` and
`src/core/indicators/`.**

1. Models: `IndicatorId`, `IndicatorGroup`, `IndicatorKind` (native, daily-defined, weekly-defined),
   `IndicatorSeries`, and a definition per indicator (name, group, kind, overlay or pane, default visibility per
   timeframe, line tokens).
2. Primitives as pure functions: SMA, EMA seeded with the SMA, Wilder's RMA seeded with the SMA, population
   standard deviation (IND-2).
3. One file per indicator, IND-3 to IND-20, each returning its series from candles (or from the feed points for
   Fear & Greed and MVRV Z-score), with the zero-divisor rules stated in each entry.
4. The sampling rules of IND-2: daily-defined values onto weekly and monthly bars, weekly-defined values onto
   daily and monthly bars, and event markers onto the bar that contains their date.
5. Recalculation of the forming candle's values only, at most once per second; closed bars are not recomputed on
   each trade.

**Group B — `frontend`, feeds (parallel with A). Writes only `src/core/services/` and the source registration in
`src/features/data-status/`.**

6. Services for alternative.me (DATA-5, hourly refresh), Bitview (DATA-6, hourly refresh, dated points built from
   the response shape recorded in chunk 00's Outcome) and mempool.space (DATA-7, next-halving estimate).
7. Register the three feeds in the source list with OK or failed and a time, covered by Retry (DATA-8).

**Group C — `frontend`, chart and list (after A and B)**

8. Draw every indicator through the chart wrapper: overlay lines and filled bands on the price pane, cross and
   halving markers, and lower panes in the fixed order of CHART-6 with their reference lines and fixed scales.
   Overlay lines must not stretch the automatic price scale (CHART-1).
9. The four-pane limit with the disabled toggles and "Hide a pane first", the price pane at no less than half the
   chart height, and resizable pane separators (CHART-6).
10. A legend line per visible indicator with the mockup's sub-labels, a dash where there is no value, and the
    date of a lagging MVRV value (CHART-5, IND-15).
11. `src/features/indicators`: the list in the right-hand column with the four groups in order, a colour swatch,
    name and toggle per row, defaults per timeframe, toggles saved per timeframe, and "Reset to defaults" (IND-1).
    Leave the places for the state label and the info control as the mockup has them; chunk 02 fills them.
12. The Fear & Greed badge in the header with the alternative.me credit, and the unavailable texts for the badge
    and the two feed panes (IND-14, IND-15).
13. Run the verification command, start the dev server, and check all three timeframes with no console errors.

## Acceptance criteria

- DATA-5: the badge shows the latest value and classification from the feed; with alternative.me blocked the feed
  is listed as failed and the rest of the app works.
- DATA-6: the app holds one MVRV Z-score per day and shows the feed's last value with its date; with Bitview
  blocked the feed is listed as failed and the rest of the app works.
- DATA-7: the next-halving estimate equals the request time plus (1,050,000 − height) × 10 minutes; with
  mempool.space blocked it is omitted. (It is displayed by chunk 02; here it is available from the service.)
- DATA-8 (optional feeds): the source list has five rows, and Retry requests a failed feed again.
- CHART-6: panes appear in the fixed order; a fifth cannot be turned on and says why; with four panes the price
  pane is still at least half the chart height.
- CHART-5 (indicator lines): hovering a bar shows a value for every visible indicator that has one, and a dash
  otherwise.
- CHART-7 (badge): the Fear & Greed badge is in the header with its credit.
- IND-1: a first visit shows exactly the default set of each timeframe; a toggle changes only the selected
  timeframe and survives a reload; "Reset to defaults" restores all three; every toggle works by keyboard and has
  an accessible name.
- IND-2: on 1W a daily-defined value on a closed week equals its 1D value on that Sunday; on 1D a weekly-defined
  value is the same on all seven days of a closed week; only the right-most values change with live trades.
- IND-3: on 1W the band starts on the week of 2012-01-02; on 1D it is a stepped zone that changes each Monday.
- IND-4: on 1W the line starts on the week of 2015-06-08.
- IND-5: on 1D the lines start on 2011-10-06 and 2012-03-04, and every crossing has a golden or death cross
  marker.
- IND-6: first values on 2011-09-01 (1D), the week of 2011-11-21 (1W) and October 2012 (1M); the scale is 0–100
  with lines at 30, 50 and 70.
- IND-7: the signal line and histogram start on 2011-09-20 (1D), the week of 2012-04-02 (1W) and May 2014 (1M);
  the histogram equals MACD minus signal.
- IND-8: first values on 2011-09-06 (1D), the week of 2011-12-26 (1W) and March 2013 (1M); the bands are
  symmetric about the middle band.
- IND-9: each bar matches the candle's volume; the average starts at the 20th candle; the pane says the volume is
  Bitstamp's.
- IND-10: the lines start on 2011-12-06 and 2012-08-01; cross markers fall in April 2013, December 2013, December
  2017 and April 2021 and none later; the legend shows the ratio.
- IND-11: both lines start on 2013-08-16 and the upper is five times the lower.
- IND-12: the line starts on 2012-03-04 and equals close divided by the 200-day SMA; lines at 0.8, 1.0 and 2.4.
- IND-13: the four halving lines are on the right bars on each timeframe.
- IND-14: with the pane on, the line starts on 2018-02-01; the credit is beside the badge and the pane; the
  unavailable text shows when the feed is down.
- IND-15: with the pane on, the latest value matches the feed and the lines at 0 and 7 show; the unavailable text
  shows when the feed is down.
- IND-16: the ATR line starts at the 14th candle and is never negative.
- IND-17: OBV changes between bars by exactly the later bar's volume with the sign of the close change.
- IND-18: %K and %D stay within 0–100 and %D is the mean of the last three %K values.
- IND-19: all eight lines start on 2012-08-01 and the ×2 line equals the Pi Cycle's doubled 350-day line.
- IND-20: the trend value is 9,907.65 on 2020-01-01 and 57,923.79 on 2024-01-01.
- The 1D, 1W and 1M default views match the mockup frames `Daily`, `Main` and `Monthly` in layout, line colours and
  list treatment (state labels and info controls excepted).

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build
```

QA launches the app with `npm --prefix app/client run dev` and opens `http://localhost:5173`.

## Outcome (2026-12-08)

### What was built

The whole indicator set is now on the chart from chunk 00. That covers:
- the calculation engine;
- the three optional feeds and their source rows;
- the overlays, cross markers, halving lines and lower panes;
- the indicator legend lines;
- the indicator list with its toggles;
- the Fear & Greed badge.

All developer work was done by `react-dev`, at the owner's request.

**`core/models`**
- `indicator.ts`: ids, groups, kinds, definitions, series, markers, input, result and latest values.
- `indicator-definitions.ts`:
  - `INDICATOR_DEFINITIONS` in IND-1 order, and `INDICATOR_GROUPS`;
  - `defaultIndicatorVisibility(tf)`, `isIndicatorId` and `MAX_LOWER_PANES`.
- `feed.ts`: the feed types.

**`core/indicators`**
- `primitives.ts`: SMA, EMA and RMA steps, `WindowStep` (returns the window oldest to newest), mean and population SD.
- `calculator.ts` and `sampling.ts` (the IND-2 sampling).
- `indicator-engine.ts`.
- One file per indicator, IND-3 to IND-20.

**`core/services`**
- `http.ts`:
  - the shared `SourceError` and fetch helpers;
  - `FEED_TIMEOUT_MS` = 30 s for the optional feeds.
- `alternative-me.ts`, `bitview.ts` and `mempool-space.ts`.
- `bitstamp.ts` now imports the helpers; its behaviour is unchanged.

**`core/storage/preferences.ts`**: `btc-pro:indicators:<tf>`, validated per key. An unknown or non-boolean entry
falls back to that indicator's default.

**`features/data-status`**
- `optional-feeds-store.ts`: framework-free; hourly refresh, Retry, abort and timeout.
- `OptionalFeedsProvider` (mounted in `App.tsx`).
- The source rows Fear & Greed (3), MVRV Z-score (4) and Block height (5).
- The feed hooks.

**`features/indicators`**
- `indicator-store.ts`: one shared computation per timeframe, cached; the forming bar updates at most once a second.
- `indicator-renderer.ts`: framework-free; draws only through `ChartHandle`.
- The components: `IndicatorProvider`, `IndicatorChartLayer`, `IndicatorList`, `IndicatorRow` and `FearGreedBadge`.
- The visibility rules: pane order, the four-pane limit, and saved toggles over the limit.

**`features/chart`** (additions to the wrapper)
- `chart-primitives.ts`:
  - band fill;
  - point markers and time (halving) markers;
  - axis-label primitive;
  - `MarkerLabelBoard`, which places the pills without overlap and away from the price legend.
- `chart-handle.ts` and `chart-api.ts`:
  - autoscale with `fixedRange` / `autoscaleInclude`;
  - `tickLabels: 'hidden'`, `addAxisLabels`, `update(point, historical)` and `addBand`;
  - `addPointMarkers` / `addTimeMarkers`, `setPricePaneStretch` and `subscribeLayout`;
  - the legend `credit` and `note`, and the `percent` format.
  - `ChartPane.moveTo` was removed (see the Q1 deviation).
- `ChartCanvas.tsx`:
  - lower panes are kept linear;
  - the minimum bar spacing is the fit-all spacing.

**`shared/components/ToggleSwitch`**: a 36 × 24 switch.

Behaviour implemented: DATA-5, DATA-6, DATA-7, DATA-8 (the three optional rows and their Retry), CHART-1 (indicator
lines), CHART-5 (indicator legend lines), CHART-6, CHART-7 (badge) and IND-1 to IND-20. No change request was finished
here, so no docs-sync was done.

### Verification

```
npm --prefix app/client run typecheck   → tsc -b --noEmit, exit 0
npm --prefix app/client run lint        → eslint ., exit 0
npm --prefix app/client run build       → index.js 504.14 kB (159.16 kB gzip), exit 0, with Vite's "chunks larger than 500 kB" warning
node scripts/check-docs.mjs             → check-docs: OK (4 areas, 43 entries, 2 change requests)
```

The main session's greps found:
- no colour literal outside `tokens.css`;
- no comments;
- `lightweight-charts` imported only in `features/chart`;
- the network used only in `core/services`, and storage only in `core/storage`;
- no React in `core/`;
- no cross-feature import that bypasses an `index.ts`.

**Engine check offline** against the real data, with no network: 5,592 Bitstamp daily candles and the Bitview series,
captured in chunk 00. 50 rows, 0 FAIL. This includes an independent reference for RSI, MACD, ATR, SMA, Bollinger and
Stochastic RSI (0 mismatches), and the forming update against a fresh full compute (0 diffs). Scripts:
`C:\Users\aastilla\AppData\Local\Temp\claude\s\491951102756\scratchpad\chunk01\engine-check\` and `…\r1\`.

### Build loop

- **Writers:** three `react-dev` agents.
  - A (engine) and B (feeds) worked in parallel, then C (chart and list).
  - Every fix round resumed the agent that owned the file; no fresh agent was needed.
  - The main session made one edit: it clamped Stochastic RSI %K and %D to 0–100, because running-sum drift gave
    −1e-13.
- **Review loop: 2 rounds**, with two `code-reviewer` agents in parallel: R1 for the core, R2 for the features.
  - **Round 1: CHANGES REQUIRED.**
    - R1, 9 findings, including:
      - R1-1 (high): Stochastic RSI read the wrong ring-buffer slot, so nearly every value was wrong;
      - R1-2 (medium): a feed request with no timeout could block refresh and Retry for the whole session.
    - R2, 7 findings, including R2-1 (medium): the price-pane minimum was skipped after the first correction.
    - Accepted without a code change:
      - R1-3, in-place result arrays: this is now the documented contract below;
      - R1-5, seconds vs ms: this is the house convention;
      - R1-6, the engine's cache key: the store recomputes on `dataVersion`.
  - **Round 2: PASS from both.** R2-8 (low, sub-pixel price-pane share) was fixed during QA.
- **QA loop: 3 rounds (the cap)**, with `qa-engineer` and the Playwright MCP.
  - **Setup:**
    - Bitstamp REST was served from fixtures, with no live REST request;
    - the WebSocket was live;
    - Bitview and alternative.me were served from fixtures, after one live alternative.me capture.
  - **Round 1: FAIL.**
    - Q1 (high): `PaneApi.moveTo` asserted on panes the library had not laid out yet, so every first visit on 1D
      crashed the chart.
    - Q2 (high): lower panes copied the Log mode.
    - Q3 (medium): reference lines were outside the automatic range.
    - Q4–Q9 (low).
  - **Round 2:** QA's own verdict was FAIL, on Q9 still being partly open. By the WORKFLOW definition the round was a
    PASS: every acceptance criterion passed and nothing was above low.
    - It found new low issues: Q10 (the reference labels collided with the automatic ticks on every default view),
      Q11 (zoom-out on 1W and 1M, in chunk 00 code) and Q12 (pills under the legend).
    - The last round was used for these cheap fixes, because Q10 was visible on every default view.
  - **Round 3: PASS.** Two new low cosmetic findings remained open. They were moved to `01b-fix-indicators.md`, which
    the owner then folded into **chunk 02** at close:
    - Q13: the lower band bridges its gaps on Log;
    - Q14: a ring can cover label text at full zoom-out.
- **QA confirmed on real data:**
  - every warm-up date in the acceptance criteria on 1D, 1W and 1M;
  - 25 SMA crosses, the same as an independent recompute;
  - the Pi Cycle crosses on 2013-04-05, 2013-12-05, 2017-12-16 and 2021-04-12, and none later;
  - all 12 halving positions;
  - IND-20 at 9,907.65 and 57,923.79;
  - IND-2 sampling: 1W equals the 1D Sunday value, and 1D is constant across a closed week;
  - 5,958 MVRV points and the lagging-date text;
  - every feed failure and Retry path;
  - the toggles surviving a reload, and Reset;
  - keyboard use and names ("Show <name>");
  - pane order across many permutations, and the four-pane limit;
  - the price pane at ≥ ½ after repeated drags;
  - timeframe switches in 28–182 ms with no request;
  - a cold first visit in about 1.1 s with fixtures;
  - no console errors;
  - the Daily, Main and Monthly frames matched.
- **Evidence** (scratchpad, temporary): `C:\Users\aastilla\AppData\Local\Temp\claude\s\491951102756\scratchpad\chunk01\`
  `qa-r1\`, `qa-r2\` and `qa-r3\`. The Bitstamp, Bitview and alternative.me fixtures are in `…\chunk01\fixtures\`.

### Deviations from the steps

- **Review baseline:** chunk 00 was not committed when the chunk started, so the review baseline was a copy of
  `app/client` in the scratchpad (`chunk01\baseline\`), not a git diff.
- **Optional-feed store location:** it lives in `features/data-status/optional-feeds-store.ts`, like
  `market-data-store.ts`, because no `core/` folder fits an orchestrator.
- **No `moveTo`:** lower panes are rebuilt in CHART-6 order whenever the visible set changes. The panes that match the
  start of the new order are kept, and the rest are removed and appended. `ChartPane.moveTo` is gone from the
  wrapper.
- **Log scale:** CHART-3's Log/Linear applies to the price pane only. Every lower pane is always linear.
- **Lower-pane axes:** a pane with reference lines shows only the reference labels, as the mockup does ("70 / 50 /
  30", "0.8 / 1.0 / 2.4", "0 / 7", "20 / 80", "25 / 75"), and its automatic ticks are hidden. MACD keeps its ticks
  and labels the zero line. The crosshair and the legend keep two decimals.
- **Cross-marker pills:** the rings are always drawn. A pill is drawn only where it fits inside the price pane without
  overlapping another pill, a halving label or the price legend.
- **Line widths:** they come from the definitions' stroke tokens (primary 2 px, secondary 1.25 px at 0.7, hair 1 px).
  The BMSB 20w SMA and the 200-week SMA are therefore 2 px, where the mockup draws 1.25 and 1.75 px, and the volume
  average is 1.25 px, not 1.5.
- **Rounded bar ends not built:** the mockup has rounded ends on the 1W/1M volume and histogram bars, but the
  library's histogram has no corner option.
- **Disabled pane toggles:** they use `aria-disabled` and stay focusable, with "Hide a pane first" linked by
  `aria-describedby`. The mockup uses `disabled`.
- **Badge `data-component`:** it is `features/indicators/FearGreedBadge`; the mockup says `features/chart/…`.
- **Literal font size:** `IndicatorRow.module.css` keeps `font-size: 11.5px` (FourPanes mockup) as a literal, because
  no token exists for it, as chunk 00 did with 12.5 px.
- **Chunk 00 behaviour changed:** the minimum bar spacing is now the fit-all spacing on every timeframe (Q11). A full
  zoom-out on 1W and 1M fills the width, and 1D still reaches 2011-08-18.
- **Bundle size:** 504 kB, so Vite prints its advisory chunk-size warning. Most of it is `lightweight-charts`.

### Hand-off for chunk 02 (all exported from `features/indicators/index.ts` unless noted)

```ts
useIndicatorReadings(): IndicatorReadings
interface IndicatorReadings {
  timeframe: Timeframe;                 // timeframe of the computed result (the selected one)
  result: IndicatorResult | null;       // full arrays, aligned 1:1 with result.times; NaN = no value
  latest: IndicatorLatestValues | null; // Record<IndicatorId, { time: number | null; date: number; values: Record<lineKey, number> } | null>
  latestDailyTime: number | null;       // time of the latest 1D candle (for lag checks)
  availability: FeedAvailability;       // { fearGreed: boolean; mvrvZ: boolean } — available = has points
  feeds: FeedStatuses;                  // Record<'fear-greed' | 'mvrv-z', 'pending' | 'available' | 'unavailable'>
  version: number;                      // bumps on every compute and forming update (at most 1 per second)
}
useIndicatorSnapshot(): IndicatorSnapshot   // { timeframe, result, candles, latest, latestDailyTime, computeId, changedFrom, version }
useIndicatorToggles(): IndicatorToggles     // { timeframe, visibility, paneCount, setVisible(id, on), resetToDefaults() }
useFeedStatuses(): FeedStatuses
hasStateSlot(definition): boolean           // true for 'trend-momentum' and 'cycle-valuation'
STATE_GROUPS, FORMING_UPDATE_INTERVAL_MS (= 1000), FEAR_GREED_CREDIT
// from features/data-status/index.ts:
useFearGreedLatest(): FearGreedPoint | null // { time, value, classification }
useMvrvZLatest(): DatedPoint | null
useFeedAvailability(): FeedAvailability
useNextHalving(): HalvingEstimate | null    // { height, blocksRemaining, time (UTC s), requestedAt (ms) }; null if failed, pending or height ≥ 1,050,000
```

**Reading the values**
- **Latest values:** `latest[id]` holds the right-most bar where the indicator's first line has a value, with every
  line at that bar.
  - For fear-greed and mvrv-z it is the feed's last point, and `date` is that point's own day (the IND-15 lag).
  - Halving is `null`.
- **Line keys:**

  | Indicator | Line keys |
  | --- | --- |
  | `bmsb` | `sma`, `ema` |
  | `sma-200w` | `value` |
  | `sma-cross` | `sma50`, `sma200` |
  | `rsi` | `value` |
  | `macd` | `macd`, `signal`, `histogram` |
  | `pi-cycle` | `fast`, `slow`, `ratio` |
  | `two-year-ma` | `sma`, `upper` |
  | `mayer` | `value` |
  | `fear-greed`, `mvrv-z` | `value` |
  | `bollinger` | `upper`, `middle`, `lower` |
  | `volume` | `volume`, `average` |
  | `atr` | `value` |
  | `obv` | `value` |
  | `stoch-rsi` | `k`, `d` |
  | `golden-ratio` | `sma`, `x1_6` … `x21` |
  | `power-law` | `value` |

- **Visibility:** all 18 indicators are computed whatever is visible, so hiding one changes nothing that these hooks
  return (CONF-1).
- **Same value on every timeframe:** the daily- and weekly-defined values in `latest` are the same on every
  timeframe, because the forming 1W and 1M bars carry the latest daily and weekly value. Only RSI and MACD differ by
  timeframe.
- **Gap for the 200-week SMA state ("higher than one week earlier"):** the selected-timeframe result doesn't hold the
  previous week's value on 1M. On 1D it is 7 bars back, and on 1W 1 bar back. Chunk 02 should add a selector for the
  store's cached 1W result (`indicator-store.ts` keeps one engine and result per timeframe), or compute it from the
  weekly candles.
- **"Price" in CONF-1** is the market store's latest price (`useMarketSelector(s => s.price.value)` from
  `features/chart`), not an indicator value.

**Contract notes**
- **Arrays are live views:** `result` arrays are mutated in place by forming updates at indices `>= changedFrom`.
  React to `version`, and don't keep an old result to compare against.
- **Units:** `time` is in UTC seconds, and every `…At` is in ms (house convention).

**Where the state label and the info control go**
- `IndicatorList` takes `renderState?: (definition: IndicatorDefinition) => ReactNode` and
  `renderInfo?: (definition: IndicatorDefinition) => ReactNode`. Use it in `App.tsx` as
  `<IndicatorList renderState={…} renderInfo={…} />`.
- `IndicatorRow` has the props `state?` and `info?`, and renders them in two slots:
  - `<span className={styles.stateSlot} data-slot="state">`: 86 px wide, between the name and the info slot. It is
    rendered only when `hasStateSlot(definition)` is true.
  - `<span className={styles.infoSlot} data-slot="info">`: 24 × 24, just before the toggle, on every row.
- The row `<li>` is `position: relative` with `data-indicator={id}`, so the hint can be placed against it
  (`right: 70px; top: 0`, as in the mockup).

### Decisions made while away

| Question | Chosen | Alternatives | Why |
| --- | --- | --- | --- |
| Review baseline with chunk 00 uncommitted | A copy of `app/client` in the scratchpad | Wait for a commit | The plan's fallback; git untouched |
| Feed availability after a failed hourly refresh | Available while it has points; the row shows the failure | Unavailable on any failure | DATA-5: "A failed hourly refresh keeps the previous values" |
| Pending text on an hourly refresh | Only the first load and Retry show "Checking" | Checking on every refresh | No flicker in the source list |
| An empty feed response | `Failed: no values in response` | — | Mirrors chunk 00's "no candles in response" |
| 1M weekly-defined value of a month whose last day falls in the still-forming week | Follows that week until it closes, per IND-2 | Use the last closed week | IND-2 wording; affects at most 6 days a month (clarified by the owner's CR, see below) |
| Forming month sampling | The week of its last daily candle | — | The calendar last day hasn't happened yet |
| BMSB 20w SMA before week 21 | Hidden with the EMA until the 21st week | Drawn from week 20 | IND-3: "Before the 21st weekly candle nothing is drawn" |
| Pi Cycle ratio | New value format `percent` | Ratio | IND-10 asks for a percentage |
| Fear & Greed decimals | Two decimals in the legend; a whole number in the badge | Whole numbers everywhere | CHART-5 oscillator rule; the mockup badge "7 · Extreme Fear" |
| Provisional cross markers | Can appear or disappear on the forming day | Only on closed days | Consistent with IND-2's live recalculation |
| Sub-labels with no mockup | Golden Ratio "350d", "× 1.6" … "× 21"; Stochastic RSI "%K", "%D"; none for ATR, OBV, MVRV, F&G | — | Plainest form, following the mockup's pattern |
| Unavailable feed pane | The pane stays empty; its legend line reads "Fear & Greed unavailable" or "MVRV Z-score unavailable" | Centred text in the pane | No mockup (README open point 8); the legend is the pane's only text |
| MVRV lagging date | The value followed by "(6 Dec 2026)" in muted text | "as of 6 Dec 2026" | Plainest; the CHART-5 date format |
| Price-pane share with 1 or 2 lower panes | 72 % and 62 % | 55 % for all | The docs give only 55 % (3 panes) and 50 % (4 panes) |
| "Half of the chart's height" (CHART-6) | Half of the panes' total height including the separators, without the time axis | Pane heights only; the canvas including the axis | Closest to what QA can measure; matches the README's figures |
| Price-pane minimum after a drag | Corrected on release; the excess comes from the panes that grew | Block during the drag; re-split equally | The library has no minimum-height option; matches what the user dragged |
| Disabled pane toggles | `aria-disabled`, still focusable, with the reason linked | `disabled` | Keyboard users can reach "Hide a pane first" |
| Reference-level axis labels (Q8, Q10) | Only the reference labels, with the fewest decimals the levels need | Keep the automatic ticks | Matches the mockup; removed the collisions |
| Overlapping cross pills (Q5) | Rings always drawn; a pill only where it fits | Draw all pills; draw none | Every marker stays visible and readable |
| Zoom-out on 1W and 1M (Q11, chunk 00 code) | Fixed: the minimum bar spacing is the fit-all spacing | Leave as chunk 00 built it | A one-line cause; the halving labels overlapped |
| QA round 2 verdict | Judged PASS by WORKFLOW's definition, but the last round was used for the cheap low fixes | Close at round 2 | Q10 showed on every default view |
| Open low findings after round 3 | Moved to `01b-fix-indicators.md` | Fold them into chunk 02; accept them | WORKFLOW's cap rule; the owner then folded them into chunk 02 (see below) |

### Owner decisions at close (2026-12-08)

The owner reviewed the four open points and chose:
1. **IND-2 and live changes to earlier bars:** clarify the entry; no code change.
   - The doc contradicted itself: on 1D the days of the forming week carry the forming week's weekly-defined value,
     and on 1M a closed month whose last day falls in the forming week carries that week's value, yet the acceptance
     said earlier bars never change.
   - CR `docs/change-request/2026-12-08-ind2-forming-period.md` says a value is final once the period it is taken
     from has closed. It is implemented and docs-synced: IND-2 in `docs/functionality/indicators.md` and the index
     change log.
2. **Q13 and Q14:** folded into chunk 02 (steps 7–8 and three acceptance lines). `01b-fix-indicators.md` was deleted.
3. **Bundle-size warning** (504 kB, over Vite's 500 kB advisory size): accepted, with no change.
4. **Choices made with no mockup or doc:** all kept as built.
   - the 72 % and 62 % price-pane shares;
   - the unavailable text in the legend line;
   - the MVRV date format "(6 Dec 2026)";
   - the line widths from the stroke tokens;
   - no rounded bar ends.

None of these needs a change in later chunks, apart from Q13 and Q14 in chunk 02.

### Notes for later chunks and known issues (not defects)

- **Bitstamp traffic:** keep it low, as in chunk 00. Serve REST from fixtures; the captured pages are in the
  scratchpad (temporary). Chunk 03 should save its own fixtures under `app/__tests__/e2e`.
- **Engine cost:**
  - a full compute takes about 31–46 ms on 1D, 13 ms on 1W and 7 ms on 1M, for all 18 indicators;
  - the forming update takes 0.1–0.3 ms.
- **Not tested:**
  - the hourly feed refresh in real time (Retry was used instead);
  - device pixel ratios other than 1;
  - a midnight rollover with indicators on;
  - `vite preview` after QA round 1.
- **Rounding noise:** values such as Stochastic RSI can carry floating-point noise of about 1e-13. %K and %D are
  clamped to 0–100.
- **Housekeeping:** `features/indicators/.gitkeep` was removed, because the folder now has files.
