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

## Outcome (2026-12-09)

### What was built

**The e2e workspace `app/__tests__/e2e`** (new, its own npm package)
- `package.json`: private, ESM, scripts `test` and `typecheck`. Dev dependencies: `@playwright/test` 1.65.2,
  `trading-signals` 8.4.1 (the independent indicator implementation), `@axe-core/playwright` 4.14.1, `typescript`
  ~6.0.3 and `@types/node`.
- `playwright.config.ts`:
  - **Projects:** `chrome-1280x800`, `chrome-1440x900`, and `edge-1280x800`, which runs only the smoke and viewport
    specs. They use the installed Chrome and Edge (`channel`), so no browser is downloaded.
  - **Runs:** `workers: 1`, `fullyParallel: false`, no retries. `webServer` reuses or starts the dev server on
    `http://localhost:5173`.
  - **Tags:** `@live` runs only with `E2E_LIVE=1`, and `@long` only with `E2E_LONG=1`.
  - **Output:** `E2E_OUT=<dir>` puts the results, the HTML report and `results.json` in that folder.
- `fixtures/`: the Bitstamp daily candles (5,592, 2011-08-18 → 2026-12-08), alternative.me and Bitview, copied from
  chunk 02, plus `meta.json` (captured 2026-12-08T09:08:17Z, block height 979242).
- `support/`, shared helpers:
  - `sources.ts`: routes the four REST sources to the fixtures, with a mode per source (`fixture`, `abort`, `503`,
    `hang`), an `asOf` day that cuts the history short, and a request log. Any external request that is not routed
    fails the test, so no live traffic leaks.
  - `bitstamp-ws.ts`: a `routeWebSocket` stub with `pushTrade`, `drop` and `refuseReconnects`.
  - `clock.ts`: the page clock pinned to the fixtures' capture time, plus the rollover helpers.
  - `app.ts`: the page object (status, header price, controls, Sources and Retry, rows and states, tallies, notes,
    the legend at a date, clearing the site data).
  - `test.ts`: the fixtures, and a console-error and page-error collector in every test.
  - Per-area helpers: `perf-probe`, `a11y-probe`, `failures-helpers`, `cache-tools`, `reference-weekly`,
    `reference-ind2`, `reference-library`, `long-metrics`, `fixture-data`, `network`.
- `specs/`: one file per area.

  | Spec | Chunk step | Written by |
  | --- | --- | --- |
  | `smoke.spec.ts` | 1 | QA-0 |
  | `perf.spec.ts` | 2 | QA-1 |
  | `a11y.spec.ts`, `viewport.spec.ts` | 3, 4 | QA-2 |
  | `source-failures.spec.ts`, `network.spec.ts` | 5 (with O1), 6 | QA-3 |
  | `cache.spec.ts`, `rollover.spec.ts` | 7, 8 | QA-4 |
  | `indicator-values.spec.ts` | 9 | QA-5 |
  | `long-session.spec.ts` (`@long`) | 10 | QA-6 |

**Run commands**

```bash
npm --prefix app/client run dev                                   # or let the config start it
npm --prefix app/__tests__/e2e test                               # all projects, fixtures only
E2E_OUT=<dir> npm --prefix app/__tests__/e2e test                 # results in <dir>
E2E_LIVE=1 npm --prefix app/__tests__/e2e test -- --grep @live --project=chrome-1280x800
E2E_LONG=1 E2E_LONG_SOURCE=fixture npm --prefix app/__tests__/e2e test -- specs/long-session.spec.ts --project=chrome-1280x800
E2E_LIVE=1 E2E_LONG=1 npm --prefix app/__tests__/e2e test -- specs/long-session.spec.ts --project=chrome-1280x800
E2E_PERF_BASE_URL=http://localhost:4173 E2E_PREVIEW_URL=http://localhost:4173 npm --prefix app/__tests__/e2e test -- specs/perf.spec.ts --project=chrome-1280x800
```

The last line measures the production build. Start it first with
`npm --prefix app/client run build && npm --prefix app/client run preview -- --port 4173 --strictPort`.

**App fixes** (`react-dev`, 9 files under `app/client/src`, +109/−51)
- `core/models/history.ts`: `HistoryState.cacheOnly`, true while the chart runs on the cache because the history
  load failed.
- `core/services/http.ts`: `FEED_TIMEOUT_MS` renamed `REQUEST_TIMEOUT_MS` (30 s). The three feed services use the new
  name, and `bitstamp.ts` now passes it to every OHLC request.
- `features/chart/market-data-store.ts`:
  - trades build the forming 1D, 1W and 1M candles while `cacheOnly` (`pendingCandle`, `formFromPending`,
    `liveCandles()`);
  - a history load starts from the last candle that was not closed locally;
  - `applyHistory` merges the pending candle, re-fetches days it cannot confirm as final, starts a new day when a
    trade has already crossed midnight, and keeps days that closed locally during the load;
  - `startNewDay` waits while `cacheOnly`; the tab-visible re-sync uses `liveCandles()`;
  - `refetchClosed` updates the header price after merging the forming candle;
  - `historyController` is cleared before `applyHistory`.
- `features/data-status/derive-status.ts`: while `cacheOnly`, the status is Stale with the cache write time. The
  order is Offline › Stale after 60 s › Connecting › Stale while cache only › Live › Polling › Reconnecting.
- `features/chart/ValueLegend.module.css`: the legend row backing is the opaque `var(--color-surface-chart)`; it was
  85 % `color-mix` and let the candles through.

### Verification

```
npm --prefix app/client run typecheck        → tsc -b --noEmit, exit 0
npm --prefix app/client run lint             → eslint ., exit 0
npm --prefix app/client run build            → index.js 548.03 kB (172.93 kB gzip), exit 0, with Vite's "chunks larger than 500 kB" warning
npm --prefix app/__tests__/e2e run typecheck → tsc --noEmit, exit 0
npm --prefix app/__tests__/e2e test -- --workers=1
                                             → 197 passed, 2 failed, 4 skipped (24.0 min), all three projects
E2E_LIVE=1 … --grep @live --project=chrome-1280x800
                                             → 1 failed: Bitstamp REST refused (30 × ERR_CONNECTION_CLOSED)
E2E_PERF_BASE_URL=http://localhost:4173 … specs/perf.spec.ts --project=chrome-1280x800
                                             → 6 passed (production build)
E2E_LONG=1 E2E_LONG_SOURCE=fixture … specs/long-session.spec.ts --project=chrome-1280x800
                                             → 1 passed (30.1 min)
node scripts/check-docs.mjs                  → check-docs: OK (4 areas, 43 entries, 4 change requests)
```

- **The 2 failures** are the dev server's second visit, on both Chrome sizes (see the performance table). It was
  already known before the fix and is an owner question.
- **The 4 skipped** are info-only tests: the production-build visit, which needs `E2E_PREVIEW_URL` and was run
  separately, and the mockup screenshots at 1440 × 900, which run only on the 1440 project.
- **The bundle** grew from 546.88 kB to 548.03 kB with the fix.
- **The run was quiet:** one worker, nothing else running, against one dev server.

### Result per acceptance line

| Acceptance line | Result | Evidence (final run, unless noted) |
| --- | --- | --- |
| §1.2 and §7.3: the four performance targets | Production build: PASS on all four. Dev server: the second visit fails | The table below |
| §7.5: keyboard, names, contrast, not colour alone | PASS, after A11Y-1 | axe: 0 violations in 14 states on both Chrome sizes. Lowest text 4.85:1 (hint and Sources list), lowest legend text 5.58:1, at the worst pixel. Every control is reached by Tab and Shift+Tab, with no trap. The focus ring is 2 px `#c9d0ff`, 8.33:1 (QA-2). Enter and Space work. States are a glyph plus a word. The canvas is excluded from axe and sampled by pixel instead |
| §7.7 and CHART-9: 1280 × 800 | PASS on Chrome 1280 × 800, Edge 1280 × 800 and Chrome 1440 × 900 | See "Layout at 1280 × 800" below the table |
| §6: every source failure, then recovery | PASS, after D1–D3 | Each source is checked in abort, 503 and hang: Bitstamp REST with and without a cache, the WebSocket, alternative.me, Bitview and mempool.space. Each test checks the "If it fails" behaviour, the status, the Sources row and Retry. 24 tests per Chrome project |
| DATA-3, DATA-4, DATA-8: network, cache, rollover | PASS | See "Network, cache and rollover" below the table |
| Indicator values agree to 2 decimals | PASS, 63 of 63 | RSI 14, MACD 12/26/9 (3 lines), SMA 50 and 200, and Bollinger 20/2 (3 lines). Checked on 5 closed 1D bars (2013-11-18, 2016-01-15, 2019-10-25, 2022-06-13, 2025-08-20) and 2 closed 1W bars (the weeks of 2018-02-05 and 2024-08-05) |
| The 30-minute session ends with no console errors | PASS on fixtures; live not verified | QA-6, before the fix: 30.2 min, 3,507 trades, heap +2.48 %, R² 0.007, no problems. Final run on the fixed code: 30 min, 3,508 trades, Live throughout, 0 console or page errors. Over minutes 5–30, the heap went from 33.30 to 32.97 MB (Theil–Sen 0.023 MB/min, R² 0.23, flat), and nodes (963), listeners (347) and layout objects (720) were flat. Live: Bitstamp REST refused this machine |

**Layout at 1280 × 800**
- Header 1256 × 44, chart 870 × 446, confluence panel 870 × 230, list 376 × 684, footer 1256 × 40 at y 752–792.
- All 18 rows and all 18 hints are inside the viewport.
- The attribution, the four credits and the disclaimer show at `scrollY = 0`.
- At 1279 and 1024 px wide the page scrolls sideways.

**Network, cache and rollover**
- **Network:** after more than 60 s offline, the status is Stale and the stale line shows. Back online, the forming
  candle is re-synced from REST and the status is Live.
- **Cache:**
  - clearing the site data reloads the history in 6 pages and gives the same chart: the same SHA-256 and a 0 px
    diff (QA-4);
  - a warm load makes 1 request;
  - corrupt preferences fall back to the defaults;
  - 8 kinds of corrupt cache record are rebuilt from the source.
- **Rollover:** day, week, month, and week and month together, each with exactly one re-fetch of the closed day. Past
  the end of the fixture, the states keep updating with no reload.

**Performance**, 5 runs each. The time runs from navigation start until the chart shows the forming day and every
default legend line has a number.

| Target | Dev server, 1280 × 800 | Dev server, 1440 × 900 | Production build, 1280 × 800 |
| --- | --- | --- | --- |
| First visit, empty cache, ≤ 5 s | median 1.27 s, max 1.31 s | median 1.47 s, max 1.64 s | median 0.62 s, max 0.78 s |
| Second visit, ≤ 1.5 s | **median 1.49 s, max 1.66 s: FAIL** | **median 1.45 s, max 1.52 s: FAIL** | median 0.65 s, max 0.73 s |
| Timeframe switch, ≤ 300 ms, no request | median 96 ms, max 193 ms, 0 requests | median 90 ms, max 219 ms, 0 requests | median 70 ms, max 129 ms, 0 requests |
| Live trade on screen, ≤ 1 s | median 261 ms, max 271 ms | median 266 ms, max 270 ms | median 264 ms, max 270 ms |
| Recalculation, ≤ once a second | PASS | PASS | PASS |
| Live cold first visit, ≤ 5 s | not verified: Bitstamp REST refused this machine | | |

- On the dev server's second visit, the cached chart is drawn at a median of 1.05 s (0.97 s at 1440). The forming
  day comes later: it waits for the one REST page (at about 0.85–1.0 s), then for the full indicator recompute (F1).
- About 0.6–0.7 s of each dev-server visit is Vite serving 196 unbundled modules.
- Before the fix, the dev server's second visit was a median of 2.03 s, max 2.20 s.

### Defects found and fixed

| ID | Entry | Severity | Found by | What was wrong | Fix |
| --- | --- | --- | --- | --- | --- |
| D1 (= O1) | DATA-4, DATA-8 Edge | medium | QA-3 | With a cache and Bitstamp REST down, trades moved the header and the states but not the forming candles or their legends | Trades build the forming 1D, 1W and 1M candles while `cacheOnly` |
| D2 | DATA-3, DATA-8 Edge, §6 | medium | QA-3 | With a cache and the history load failed, the status read Live after the first trade | Stale, with the cache write time, while `cacheOnly` |
| D3 | DATA-1, DATA-8, §6 | medium | QA-3 | A hanging Bitstamp REST request had no timeout: Loading forever | 30 s timeout on every OHLC request; then the normal failure path (Offline and Retry, or Stale on the cache) |
| A11Y-1 | §7.5 | medium | QA-2 | The legend row backing let the canvas through: Bollinger text 4.13:1 at 1440 × 900 on 1D | Opaque backing; lowest legend text now 5.58:1 |
| R1-F1 | DATA-4 | medium (new in the fix) | code-reviewer | A Retry that crossed midnight while `cacheOnly` never re-fetched the closed day | Unconfirmed days are re-fetched in `applyHistory` |
| R1-F2 | DATA-3, DATA-4 | medium (pre-existing) | code-reviewer | The catch-up could overwrite a re-fetched final day with its pre-midnight copy, and cache it | The load starts from the last candle not closed locally, and keeps days closed during the load |
| R1-F3 | DATA-4 | low (pre-existing) | code-reviewer | A trade after midnight was dropped when a load crossed midnight | `startNewDay(pending)` after the load |
| R1-F4 | DATA-4 | low | code-reviewer | The tab-visible re-sync ignored `cacheOnly` | Uses `liveCandles()` |
| R2-1 | DATA-4, CHART-7 | low (pre-existing) | code-reviewer | After a closed-day re-fetch the header price lagged the forming candle | `setPrice` after the merge (main session) |
| R2-2 | DATA-4 | low | code-reviewer | A catch-up started from `startNewDay` could be blocked by a stale `historyController` | Cleared before `applyHistory` (main session) |

### Build loop

- **Writers:**
  - QA-0 to QA-6, seven `qa-engineer` agents. QA-0 set up the workspace; the six others ran in parallel, one per
    area, each owning its own spec and helper files.
  - One `react-dev` agent, in a git worktree, for the app fixes. Its diff was applied to the main tree only after
    the QA runs that were still going had finished, so hot reload did not disturb them. The main session made the two
    one-line fixes of review round 2.
- **Review loop on the app fix: 3 rounds, PASS.**
  - Round 1: CHANGES REQUIRED. F1 (medium, new), F2 (medium, pre-existing), F3 and F4 (low), F5 (duplicated
    day-building logic, skipped as churn), F6 (the timeout name). All but F5 fixed.
  - Round 2: CHANGES REQUIRED. R2-1 and R2-2 (low), fixed by the main session; R2-3 (clock skew, a nit) left.
  - Round 3: PASS. The loop used its last round and closed with nothing open.
- **QA loop: 2 rounds, PASS.**
  - Round 1 is phase 2: D1–D3 and A11Y-1 found.
  - Round 2: QA-3 and QA-2 reran their specs on the fixed app, twice each (30 of 30, and 66 passed with 2 skipped).
    QA-4, QA-5 and a main-session run (cache, rollover, indicator values, smoke: 31 passed) found no regression.
  - The final quiet run (phase 5) is the regression check for every area: 197 passed, and the 2 failures are the
    dev server's second visit, which was known before the fix.
- **Test review: one pass** (owner decision), `code-reviewer`, read-only, over `app/__tests__/e2e/**`. CHANGES
  REQUIRED with 14 findings, each sent to the agent that owned the file:
  - high: tests ran in parallel and disturbed the timings (now `workers: 1`); the a11y check asserted the 95th
    percentile instead of the worst pixel; the O1 check did not assert the candle dates; Stale was checked on one
    sample only;
  - medium: the console-noise filter was not limited to the stubbed hosts; the leak rule in the long session was too
    lenient; a hang wait was hard-coded; four races with the flowing clock; negative matchers that could not fail;
  - low: http allowed on source hosts; duplicated helpers; a rollover `since` taken after the jump; two assertions
    that could not fail; `expectNone` missing in three specs.
  - All fixed except the duplicated helpers (only `FIXTURE_CLOSED_COUNT` was shared; the rest is churn). No second
    pass, per the owner decision; the final run is the check.
- **No loop hit its cap with anything open.** `03b-fix-start-and-lows.md` comes from the owner's decisions at close,
  not from a loop cap.
- **Evidence** (scratchpad, temporary): `C:\Users\aastilla\AppData\Local\Temp\claude\s\936656523196\scratchpad\chunk03\`
  - `qa0\` … `qa6\`: each agent's runs, screenshots and reports;
  - `main-perf-dev1\`, `main-perf-prod1\`: the quiet performance runs on the code before the fix;
  - `main-regress1\`: the regression run on the fixed app;
  - `final-run\` and `final-run.log`: the final quiet run;
  - `final-perf-prod\` and `final-perf-prod.log`: the production build;
  - `final-live\`: the live try, with its trace;
  - `final-long\` and `final-long.log`: the 30-minute session on the fixed code;
  - `fix-round.patch`: the app fix as applied; `state.md`: the orchestration log.

### Low findings left open

None blocks an acceptance line. They are listed for the owner.

- **F1 (performance):** on a second visit the indicators are recomputed in full when the feeds arrive and again after
  the closed-day re-fetch, about 0.5 s (`indicator-store.ts:100-105,150-154` → `indicator-renderer.ts:225,419` →
  `chart-handle.ts:209`). Together with the dev server's unbundled modules, this is what puts its second visit over
  1.5 s.
- **ResizeObserver:** once per page load, the browser raises "ResizeObserver loop completed with undelivered
  notifications" as a window error event. The dev server's client logs it in the terminal as `[vite] (client)
  [Unhandled error]`. It reaches neither the console nor Playwright's page errors, and nothing breaks. Likely
  Lightweight Charts' `autoSize`.
- **L1:** a few small links (the credits) are under 24 × 24 px; they pass WCAG 2.5.8 through its spacing exception.
- **L2:** in the tab order, the TradingView logo comes before Reset view.
- **L3:** differences from the mockup that earlier chunks accepted: one confluence card instead of two, the
  TradingView logo in the lowest pane, axis labels.
- **A1:** after a warm load, the price-axis labels are sometimes drawn about 1 px higher than on a cold load (about
  40 % of loads). Suspected: the axis font is measured before Nunito loads (`ChartCanvas.tsx:244-245`). The plot is
  identical.
- **A2:** with an extreme price (900,000.00, +89,900.00 %) and the Stale label, the header gets wider than 1280 px and
  clips the status pill. Realistic prices fit.
- **Heap noise:** the Theil–Sen slope is about 0.023–0.029 MB/min on the dev build (R² 0.007 and 0.23), under the leak
  limit of 0.05 MB/min. In the final run the heap ended lower than it was at minute 5.
- **Observations, not defects:**
  - after a closed-day re-fetch, the forming candle's open comes from REST;
  - a new day starts with the first trade or poll after midnight, while the countdown already counts the new day;
  - when Bitstamp refuses, the 6 history pages × 4 tries (1 + 3 retries) make 24 requests in about 7 s;
  - while the first REST failure is still unknown (about 7 s, or up to the 30 s timeout per try on a hang), the
    header can move ahead of the cached candles;
  - after Retry, `mergeForming` keeps the higher of the two highs.

### Deviations from the steps

- **Chrome and Edge instead of Chromium.** The installed browsers are §7.7's supported browsers. Edge runs the smoke
  and viewport specs at 1280 × 800.
- **The clock is pinned** to the fixtures' capture time (2026-12-08T09:08:17Z) and then flows, so the suite gives the
  same result on any later day.
- **Step 2, first visit:** measured in a fresh browser context with empty storage, after one warm-up load, so the dev
  server's module transforms are cached. A cold-server first load is not a user-facing number.
- **Step 2 on two servers:** the dev server (the step's target) and the production build (`vite preview`, info only).
  The dev server misses the 1.5 s second visit; the production build meets every target. See the owner question.
- **Steps 9 and 2 on fixtures, not live:** the indicator values are compared on the same fixture candles the app
  draws. Only the `@live` first visit and the 30-minute session were allowed to go live.
- **Step 10 on fixtures:** Bitstamp REST refused this machine (connection closed, and one reply without a CORS
  header) during the one allowed live run. The app showed Offline and Retry correctly, and the WebSocket delivered a
  real trade. The 30 minutes ran on fixtures with stubbed trades instead, by QA-6 before the fix and again
  in the final run after it.
- **Step 11: defects were fixed in this session** instead of becoming `03b` (owner decision 1).
- **The fix was written in a git worktree** (`.claude/worktrees/agent-a1550c49e3275ce5c`), then applied to the main
  tree; the worktree and its branch were removed at close.
- **Indicator reference:** `trading-signals` seeds its EMA with the first price, while IND-2 seeds it with the SMA.
  The two differ only in the first ~300 bars (MACD up to 0.41 on 1D, 0.79 on 1W). IND-2 decided: a short IND-2
  reference in `support/reference-ind2.ts` is the tiebreaker, and `trading-signals` agrees with it to 7e-10 after the
  warm-up.

### Owner decisions at plan approval (2026-12-09)

1. **Defects above low are fixed in this session:** `react-dev` fixes, `code-reviewer` reviews, QA retests, up to 3
   rounds per loop; only what is still open at the cap becomes `03b`. This overrides step 11.
2. **A little live traffic:** one `@live` cold first visit and QA-6's single 30-minute live run; everything else on
   fixtures.
3. **One `code-reviewer` pass on the e2e suite.**

### Decisions made while away

| Question | Chosen | Alternatives | Why |
| --- | --- | --- | --- |
| D2: on the cache only, after a trade, Live or Stale? | Stale | Live, because the stream is connected | DATA-8 Edge, DATA-3 and §6 are the specific rules for this case and win over the general "Live = stream connected"; the chart is not up to date |
| D2: which time the Stale label shows | The cache write time | The last trade's time | It is the time the chart data was last confirmed |
| F1: fix the redundant recomputes now? | No, left low | Add it to the fix round | The production build meets 1.5 s (median 0.65 s on the fixed code); the miss is on the dev server only, where unbundled modules add about 0.6 s |
| ResizeObserver window error | Not fixed | Fix in the fix round | No acceptance line; not a console error or page error; likely inside Lightweight Charts |
| Review F5 (duplicated day-building logic) | Skipped | Refactor | Churn in a file under a fix; no behaviour change |
| Review R2-3 (clock skew) | No change | Guard it | Nit severity; no acceptance line depends on it |
| Test-review duplicated helpers | Only `FIXTURE_CLOSED_COUNT` shared | Move all helpers to `support/` | Churn across six agents' files; no false pass |
| Where `react-dev` worked | A git worktree, applied after the QA runs | The main tree at once | Hot reload would have disturbed the running QA and perf runs |
| The two round-2 one-liners | Made by the main session | Another `react-dev` round | One line each, and the review loop had one round left for the check |
| The live 30-minute run refused by Bitstamp | Ran on fixtures with stubbed trades; live left not verified | Retry live | The owner allowed one live run; more traffic to a refusing host is not useful |
| The `@live` cold first visit refused by Bitstamp (2026-12-09 00:57 UTC, 30 × `ERR_CONNECTION_CLOSED`) | Recorded as not verified; the production build's fixture first visit (0.62 s) stands in | Retry later, or from another network | The owner allowed one try; the refusal is the host's, and the app handled it as §6 says (Offline, Retry, live WebSocket price) |
| The 30-minute session after the fix | Run again on fixtures with stubbed trades | Live; skip it | The store changed after QA-6's run; live is refused and was allowed once |
| A1 and A2 | Left low | Fix | Cosmetic, intermittent or unrealistic input; no acceptance line fails |
| Docs-sync | None | A CR | The fixes bring the app in line with DATA-3, DATA-8 and CHART-7 as written |

### Owner decisions at close (2026-12-09)

The owner reviewed the open points.

1. **The dev server's second visit: add `npm start`.** The script builds the app and serves it with `vite preview`,
   for everyday use. The production build meets every target. F1 is not fixed. Done in `03b`.
2. **D2: keep Stale.** A cached chart whose history load failed reads "Stale — last updated <cache time>", even while
   live trades arrive.
3. **The live checks Bitstamp refused: accepted as not verified.** These are the live cold first visit and the live
   30-minute session. The fixture results stand.
4. **Low findings to fix in `03b`:**
   - A1, the axis shifting 1 px after a warm load;
   - A2, the header overflowing at an extreme price;
   - L2, the TradingView logo before Reset view in the tab order;
   - the ResizeObserver window error.

   Accepted as they are: L1, L3, the heap noise, and the duplicated test helpers.

### Notes for later

- **Reading values:** use the page object in `support/app.ts`; the legend at a date is read by moving the mouse until
  the legend's date equals the target.
- **No live traffic by default.** `sources.ts` fails any test that makes an unrouted external request.
- **Keep runs serial** (`workers: 1`): the timings and the shared dev server need it.
- **`test-results/`, `playwright-report/` and `node_modules/`** in the e2e folder are git-ignored.
