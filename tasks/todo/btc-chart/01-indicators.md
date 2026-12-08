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

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.

Must include: how chunk 02 reads the latest value of each indicator and the feed availability (function names and
return shapes), and where the state label and info control go in the indicator row.
