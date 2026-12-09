# 03b — Start script and low fixes

**Agent(s)**: `react-dev`, then `qa-engineer`. **Output**: `app/client` (the start script and four small fixes) and
updates to `app/__tests__/e2e`.

Comes from the owner's decisions when chunk 03 closed (2026-12-09). Chunk 03 found no defect above low; this chunk
adds a production start script, which answers the dev server's second-visit miss, and fixes four low findings the
owner picked. It adds no behaviour.

## Inputs

- Chunk 03 hand-off: `tasks/done/btc-chart/03-app-wide-verification.md` › Outcome, in particular "Low findings left
  open", the performance table, and "Owner decisions at close"
- `docs/functionality/chart.md` CHART-9 (1280 × 800, nothing overlaps or clips)
- `docs/project-requirements.md` §7.3 (performance), §7.5 (accessibility), §7.7 (viewport), §8.5 (the owner starts
  the app locally with npm)
- `docs/design-system/btc-pro/README.md` and the mockups, for the header at 1280 × 800
- The e2e suite: `app/__tests__/e2e` (run commands in chunk 03's Outcome)

## Steps

The `react-dev` steps 1–5 touch different files apart from 4 and 5, which both touch `ChartCanvas.tsx`, so they can
go to one agent in order. Group B starts when group A is done.

**Group A — `react-dev`**

1. **`npm start`.** Add a `start` script to `app/client/package.json` that builds the app and serves the build with
   `vite preview` on a fixed port (`--strictPort`). It is for everyday use; `npm run dev` stays for development.
   - The data sources answer with CORS `*` (see `docs/research/btc-market-data-sources.md`), so another localhost
     port works. Confirm the WebSocket handshake works from that origin, with one connection and no REST calls.
   - IndexedDB and localStorage are per origin, so the first `npm start` visit loads the full history once. Note
     this in the Outcome.
2. **A2: the header at an extreme price.** At 1280 × 800, with the price 900,000.00, the change +89,900.00 % and the
   label "Stale — last updated <time>", the header gets wider than the page and clips the status pill
   (`features/chart/ChartHeader.tsx` and its CSS). Make it fit without clipping, for example by letting the change
   or the Fear & Greed pill shrink or wrap. Don't hard-code a value; use the tokens.
3. **A1: the price-axis labels after a warm load.** About 40 % of warm loads draw the price-axis labels about 1 px
   higher than a cold load does. The suspected cause is the axis font being measured before Nunito has loaded:
   `document.fonts.ready` → `applyOptions({ layout: { fontFamily } })` in `ChartCanvas.tsx`, around lines 244–245.
   Make cold and warm loads draw the same axis.
4. **L2: the tab order.** The TradingView logo, which Lightweight Charts renders inside the chart container, comes
   before Reset view in the tab order. Put Reset view first, and keep its place on screen and the logo
   (`attributionLogo: true` is a locked decision).
5. **The ResizeObserver window error.** On every page load the browser raises "ResizeObserver loop completed with
   undelivered notifications". The dev server logs it as `[vite] (client) [Unhandled error]`. Find the observer
   that causes it and stop it. The candidates are `resetButtonObserver` in `ChartCanvas.tsx` (line 196), whose
   callback changes the layout, and Lightweight Charts' `autoSize`.
6. Run typecheck, lint and build.

**Group B — `qa-engineer`** (after group A)

7. **Make the checks strict.** Each of these is now checked strictly, not just recorded:
   - A1: the cache spec's warm-load test compares the axis column strictly, over at least 10 warm loads;
   - L2: the a11y keyboard test expects Reset view before the logo;
   - the ResizeObserver error: a window `error` listener registered before the app loads sees none on 1D, 1W and
     1M, nor on a resize from 1440 to 1280 wide;
   - A2: a viewport test at 1280 × 800 checks the extreme-price header with the Stale label.
8. **Performance target.** The perf spec measures the app as `npm start` serves it. The dev-server numbers become
   info only, the same way the production build was in chunk 03.
9. **Final run.** Run the full suite with `--workers=1` on all projects, then the perf spec against `npm start`.

## Acceptance criteria

- `npm --prefix app/client start` builds the app and serves it. On it, the second visit shows the chart within
  1.5 s and the first visit within 5 s (perf spec, 5 runs, median and max reported).
- CHART-9 / §7.7: at 1280 × 800, with the price 900,000.00, +89,900.00 % and the Stale label, the header is no
  wider than the page and the status pill is fully visible.
- A1: the price axis is identical on a cold load and on 10 warm loads in a row.
- §7.5: Tab reaches Reset view before the TradingView logo, and Shift+Tab reaches them in reverse. axe still finds
  0 violations.
- No "ResizeObserver loop" window error on load (1D, 1W and 1M) or on a resize.
- No regression: the full e2e suite passes on all projects.

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build
npm --prefix app/__tests__/e2e run typecheck
npm --prefix app/__tests__/e2e test -- --workers=1
```

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.
