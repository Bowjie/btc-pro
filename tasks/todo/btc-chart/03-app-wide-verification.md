# 03 — App-wide verification

**Agent(s)**: `qa-engineer`. **Output**: `app/__tests__/e2e` (Playwright tests) and its report.

Verifies the finished app as a whole. Each chunk already checked its own acceptance criteria when it closed; this
chunk covers only what cuts across them: performance, accessibility, failure and recovery, the smallest viewport,
and the correctness of the indicator values. It adds no behaviour.

## Inputs

- `docs/functionality-of-app.md` (the index) and the four area files, for the behaviour being exercised
- `docs/project-requirements.md` §1.2 (success criteria), §6 (what happens when each source fails), §7.3
  (performance), §7.5 (accessibility), §7.7 (browsers and viewport)
- Chunk hand-offs: the Outcome of `tasks/done/btc-chart/00-chart-live-data.md`,
  `tasks/done/btc-chart/01-indicators.md` and `tasks/done/btc-chart/02-confluence-hints.md` (known issues, how to
  read values from the page)
- `docs/design-system/btc-pro/README.md` (contrast targets and pointer-target sizes)
- `docs/research/btc-market-data-sources.md` (source URLs to block or stub)
- `TASKS.md` › Locked decisions

## Steps

A chunk is a whole phase of the feature (2 to 4 per feature), so it holds several steps; group them by agent, and mark which groups can run in parallel.

**Group A — `qa-engineer`**

1. Set up Playwright in `app/__tests__/e2e` against the dev server (`npm --prefix app/client run dev`,
   `http://localhost:5173`), Chromium at 1280 × 800 and 1440 × 900. Record the run command in the Outcome.
2. **Performance** (§1.2, §7.3): first visit with an empty cache shows the chart within 5 seconds; a second visit
   within 1.5 seconds; a timeframe switch completes within 300 ms with no network request; a live trade is on
   screen within 1 second (drive the stream with a stubbed WebSocket so the timing is measurable).
3. **Accessibility** (§7.5): every control is reachable and operable by keyboard in a sensible order with a
   visible focus ring; controls have accessible names; states, statuses and notes are readable as text; run an
   automated contrast and naming check and report anything below WCAG 2.2 AA.
4. **Viewport** (§7.7, CHART-9): at 1280 × 800 nothing overlaps or clips, the indicator list is fully visible, the
   attribution, the four credits and the disclaimer are visible without scrolling, and every hint stays on
   screen; below 1280 px the page scrolls sideways.
5. **Source failures** (§6): block each source in turn (Bitstamp REST with and without a cache, the WebSocket,
   alternative.me, Bitview, mempool.space) and check the behaviour in the "If it fails" column, the status label,
   the source list and Retry.
   - **Also confirm O1 from chunk 02's Outcome.** Offline with a cache, push a live trade. Check whether the
     header, the indicator states, and the 1W forming candle with its legend all show the same price. A mismatch
     is a defect in chunk 00's forming-candle code; it becomes `03b` under WORKFLOW's rules.
6. **Network loss and recovery**: go offline for more than 60 seconds, check Stale and the stale line of the
   confluence panel, come back online, and check that the forming candle is re-synced and the status returns to
   Live.
7. **Cache**: clear the site data and confirm the history rebuilds and the chart is identical; corrupt the stored
   preferences and confirm the defaults are used.
8. **Day rollover**: with a mocked clock, cross 00:00 UTC and confirm a new daily candle starts, the closed one is
   re-fetched, and on a Monday and on the 1st the weekly and monthly candles roll over.
9. **Indicator values**: fetch the same Bitstamp daily candles in the test, calculate RSI 14, MACD 12/26/9, SMA 50
   and 200 and Bollinger Bands 20/2 with an independent implementation (the `trading-signals` package as a dev
   dependency of the e2e workspace), and compare with the app's legend values on five closed 1D bars spread over
   the history and on two closed 1W bars. Values must agree to two decimals.
10. **Long session**: leave the app running for 30 minutes with live trades and confirm no console errors and no
    steady growth in memory.
11. Report pass or fail per scenario with evidence (test output, screenshots). Defects above low severity become
    `03b-fix-<name>.md`.

## Acceptance criteria

- §1.2 and §7.3: all four performance targets are met, with the measured times reported.
- §7.5: no keyboard trap, no control without an accessible name, no text or state below AA contrast, no state
  conveyed by colour alone.
- §7.7 and CHART-9: the 1280 × 800 checks pass.
- §6: every source failure behaves as its "If it fails" column says, and recovers through Retry or on its own.
- Network loss and recovery, cache rebuild and day rollover behave as DATA-3, DATA-4 and DATA-8 describe.
- The compared indicator values agree with the independent calculation to two decimals.
- The 30-minute session ends with no console errors.

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build
```

Followed by the Playwright run command recorded in step 1.

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.
