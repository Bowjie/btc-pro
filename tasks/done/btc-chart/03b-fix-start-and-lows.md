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

## Outcome (2026-12-09)

### What was built

**App** (`react-dev`; 7 files changed and 1 new under `app/client`)
- `package.json`: `"start": "npm run build && vite preview"`. `dev` is unchanged.
- `vite.config.ts`: `preview: { port: 4173, strictPort: true }`. Plain `npm run preview` is now also strict on 4173.
- `src/features/chart/axis-font.ts` (new): `resolveAxisFont()` and `loadAxisFont()`.
  - It probes the regular and bold axis faces, `${size}px <--font-sans>` and `bold ${size}px <--font-sans>`. These are
    the strings Lightweight Charts' `makeFont` builds.
  - If either face is not loaded, the chart starts with the fallback stack (the token without its first family, or
    `sans-serif`), then switches to `--font-sans` once both faces have loaded.
  - Empty tokens, a missing `document.fonts`, or a `check()` that throws all fall back to "real family, no switch".
- `src/features/chart/ChartCanvas.tsx`:
  - **A1:** the font logic above replaces `document.fonts.ready.then(...)`.
  - **ResizeObserver:** `autoSize: true` is removed. Our own `ResizeObserver` on the container calls
    `chart.resize(w, h)` with no forced repaint, and is disconnected in cleanup.
  - **L2:** the Reset view `<button>` now comes before the chart container in the DOM. Its place on screen is
    unchanged, and `attributionLogo: true` stays.
- `src/features/chart/ChartHeader.tsx` and `.module.css` (A2):
  - the badge slot is wrapped in `.badgeSlot` (`flex: 0 1 auto; min-width: 0`), so the header owns the shrink rule;
  - `:where(.header > *) { flex: none }` keeps every other header child whole;
  - `.header { min-width: 0 }`.
- `src/features/indicators/FearGreedBadge.tsx` and `.module.css` (A2):
  - only the words "Fear & Greed" (`.label`) shrink, with an ellipsis; the value stays whole (`flex: none`);
  - the unavailable pill is now `<span>Fear & Greed</span><span> unavailable</span>`, so only the label shrinks. Its
    text is unchanged.

**E2E** (`qa-engineer`; 7 files changed and 1 new under `app/__tests__/e2e`)
- `playwright.config.ts`: `webServer` is now a list. It holds the dev server on 5173, plus
  `npm --prefix ../../client start` on 4173 with a 300 s timeout.
- `specs/perf.spec.ts`:
  - the performance targets are measured on `http://localhost:4173` by default;
  - `E2E_PERF_BASE_URL` still overrides the address;
  - `E2E_PERF_DEV=1` (optionally with `E2E_PERF_DEV_URL`) adds a dev-server describe with no timing assertions;
  - the old `E2E_PREVIEW_URL` describe is gone, since its job is now the default.
- `specs/cache.spec.ts`: A1 is strict. Ten warm loads in a row are each compared with one cold load: axis column 0 px,
  plot 0 px, same axis width.
- `specs/a11y.spec.ts`: L2. Reset view now comes before the TradingView logo, and the status-pill test expects
  Reset view after Tab.
- `specs/viewport.spec.ts`:
  - **A2:** at 1280 × 800 with 900,000.00, +89,900.00 % and Stale, in two variants ("88 · Extreme Greed" and
    unavailable), it checks that nothing overflows, the status pill is fully inside the viewport, no element
    overlaps another, the value and link are not cut, and the label is wider than 0. It also checks that the label is
    not cut at a realistic price.
  - **ResizeObserver:** no window error on 1D, 1W and 1M, nor on a resize from 1440 to 1280.
- `specs/live-socket.spec.ts` (new, `@live`): one real Bitstamp WebSocket from the `npm start` origin, with every REST
  source on the fixtures.
- `support/test.ts`:
  - `expectNone()` now also fails on window errors, so every test guards against the ResizeObserver error;
  - the new `liveSocket` option is allowed only in `@live` tests.
- `support/sources.ts`: `setFearGreedLatest()`.

### Root causes

- **ResizeObserver window error: Lightweight Charts' own `autoSize`.**
  - `ChartWidget._installObserver` calls `_internal_resize(w, h, true)`, which repaints synchronously inside the
    observer callback. That resizes canvases that other observers watch, inside the same loop.
  - Found by deferring each observer in turn over 5 loads each. Deferring only `autoSize` gave 0 errors; deferring the
    Reset view, legend or canvas observers left 1 error per load. The hint-bubble observer does not exist on load.
  - A `requestAnimationFrame` resize with a forced repaint was tried first. It removed the error but changed one corner
    pixel on cold loads, which broke A1. The plain `chart.resize(w, h)` lets the chart library paint in its own next
    frame.
- **A1: the price axis's `TextWidthCache` kept the fallback font's measurements.**
  - It stores `measureText` metrics, including the ascent and descent that place each label vertically, and is cleared
    only when the font string changes.
  - The old code applied the identical string again after `document.fonts.ready`, which can resolve before Nunito has
    even been requested. So the fallback metrics stayed.
  - Reproduced reliably by delaying every `.woff2` by 1.5 s on warm loads. Before the fix the axis column differed by
    5,096 px in 3 of 3 loads; after it, 0 px on 1D, 1W and 1M, on both axes.
  - The bold face (R1-1) is also waited for, because major time-axis labels are bold. That race never reproduced
    here, so that part is a safeguard.

### Verification

```
npm --prefix app/client run typecheck            → exit 0
npm --prefix app/client run lint                 → exit 0
npm --prefix app/client run build                → index-91BgRgB9.js 548.94 kB (173.27 kB gzip), exit 0, with Vite's "chunks larger than 500 kB" warning
npm --prefix app/__tests__/e2e run typecheck     → exit 0
E2E_OUT=… npm --prefix app/__tests__/e2e test -- --workers=1
                                                 → 208 passed, 2 skipped, 0 failed (28.1 min), all three projects
E2E_OUT=… … specs/perf.spec.ts --project=chrome-1280x800 (npm start, 4173)
                                                 → 5 passed
E2E_LIVE=1 … specs/live-socket.spec.ts --grep @live --project=chrome-1280x800
                                                 → 1 passed (one run)
node scripts/check-docs.mjs                      → check-docs: OK (4 areas, 43 entries, 4 change requests)
```

- **The 2 skipped tests** are the 1440 × 900 mockup screenshots on the two 1280 projects; they run only on the 1440
  project.
- **The static checks were run again after the machine shut down during close-out.** The build gave the same bundle
  hash that QA tested.

### Result per acceptance line

| Acceptance line | Result | Evidence (final run) |
| --- | --- | --- |
| `npm start` builds and serves; second visit ≤ 1.5 s, first visit ≤ 5 s (5 runs) | PASS | On 4173 at 1280 × 800: first visit median 715.7 ms, max 748.6 ms; second visit median 619.4 ms, max 686.3 ms. At 1440 × 900, second visit median 617.6 ms, max 754.2 ms. Also on 4173: timeframe switch median 66.5 ms, max 143 ms (n = 30, 0 requests, 0 new sockets); live trade median 263.5 ms, max 270 ms; recalculation at most once a second |
| CHART-9 / §7.7: header at 1280 × 800 with an extreme price and Stale | PASS | Chrome 1280, Chrome 1440 resized to 1280 × 800, and Edge 1280. Document `scrollWidth` 1280 = `clientWidth`; header 1256 wide with no internal overflow; status pill at x 1015–1264, y 15–45. Label 12 px ("Extreme Greed") or 67 px (unavailable); no overlaps; value and link whole. At a realistic price the label is 77/77, not cut. Before the fix: header 1303 px, status pill 31 px past the viewport |
| A1: the price axis is identical on a cold load and 10 warm loads | PASS | Both Chrome projects: every warm load had axis 0 px, plot 0 px and the same axis X (784 at 1280, 944 at 1440) |
| §7.5: Tab reaches Reset view before the logo, Shift+Tab the reverse; axe 0 | PASS | Stops 7–9: status pill → Reset view → "Charting by TradingView". Shift+Tab is the exact reverse of all 48 stops. axe found 0 violations in every state |
| No "ResizeObserver loop" window error on load or resize | PASS | None on any project, on 1D, 1W, 1M or the resize from 1440 to 1280. `expectNone()` now fails on any window error, and the whole suite stays green |
| No regression | PASS | 208 passed, 2 skipped, 0 failed |

**The strict checks can fail.** QA ran each one against a broken scratch copy, outside the repo:
- A2 with a header that cannot shrink: "scrollWidth 1317 > clientWidth 1256" and "status pill … not fully inside".
- A1 with the fonts blocked on warm loads: 11 px on the axis and 135 px on the plot.
- ResizeObserver with an observer that resizes its own target: 12 window errors.
- The tab-order tests failed against the old order before they were updated.

**Live WebSocket check (step 1), one run, from the origin `http://localhost:4173`:**
- exactly one socket to `wss://ws.bitstamp.net/`, with no errors;
- `bts:subscribe` to `live_trades_btcusd`, answered by `bts:subscription_succeeded`;
- 4 real trades, the header at 47,126.77, and the status Live;
- 9 REST requests, all on the fixtures, and none reached a server.

**Dev server, info only:** the second visit is still a median of 1476.4 ms and a max of 1537.3 ms; the first visit
is a median of 1621.9 ms. `npm start` is the everyday way to run the app.

### Build loop

- **Writers:** one `react-dev` agent in the main tree (group A, plus the round-1 fixes), and one `qa-engineer` agent
  (group B). The main session made the two round-2 cleanups.
- **Review loop: 3 rounds, PASS.**
  - Round 1: CHANGES REQUIRED. R1-1, a low bug: the font wait covered only the regular face, while major time-axis
    labels are bold. The rest were smells:
    - R1-2: the badge could overlap its neighbours once the label is fully cut;
    - R1-3: the header and badge shrink rules depended on each other;
    - R1-4: the fallback font assumed a comma in the token;
    - R1-5: `check()` was unguarded;
    - R1-6: dropping `autoSize` loses its forced repaint;
    - R1-7: the mount effect was too long;
    - R1-8: the preview port lived in the npm script.

    R1-1, R1-3, R1-4, R1-5, R1-7 (the font logic only) and R1-8 were fixed. R1-2 and R1-6 were skipped; see below.
  - Round 2: PASS, with two low cleanups that the main session fixed: R2-1 builds the probe size with
    `readTokenNumber` plus `px`, the way the chart library does; R2-2 removes a duplicated `loaded` guard.
  - Round 3: PASS. Both cleanups checked; no new findings.
- **QA loop: 1 round, PASS.** Every acceptance line passes, with no app defect.
- **No loop hit its cap with anything open**, so there is no `nnb-fix` chunk.
- **Docs-sync:** none. This chunk finishes no change request and changes no behaviour.

### Deviations from the steps

- **The live WebSocket check (step 1) moved from `react-dev` to `qa-engineer`,** because it needs a browser. It is
  `specs/live-socket.spec.ts`, tagged `@live`.
- **The port lives in `vite.config.ts`,** not as `--port 4173 --strictPort` in the script (review R1-8). The effect is
  the same: `npm start` fails fast if 4173 is taken.
- **A1 is checked on the dev server,** the suite's default address, and so are A2 and the ResizeObserver tests. Only
  perf and the live check target `npm start`.
- **`expectNone()` now also fails on window errors.** That goes further than step 7 asked; the whole suite stayed
  green with it.

### Owner decisions at plan approval (2026-12-09)

1. **A2:** only the words "Fear & Greed" in the badge shrink and end in "…" when space runs out. The value, the
   credit link, the price, the change and the status pill stay whole, and the full text stays in the DOM.

### Decisions made while away

| Question | Chosen | Alternatives | Why |
| --- | --- | --- | --- |
| ResizeObserver fix: a deferred, forced repaint or the plain `chart.resize` | Plain `chart.resize(w, h)`, no forced repaint | `requestAnimationFrame` + forced repaint (the brief's suggestion) | The forced repaint changed a corner pixel on cold loads and broke A1; the plain call removes the error with no side effect |
| R1-2: the badge may overlap instead of overflow once its label is fully cut | Not fixed; the A2 test checks non-overlap with the longest classification | Give the label a minimum width | At the acceptance input with "Extreme Greed" the label keeps 12 px and nothing overlaps (measured); a minimum width would bring the overflow back |
| R1-6: dropping `autoSize` loses its forced repaint, so the canvas lags one frame during a live window drag | Accepted, recorded here | Keep `autoSize` | `autoSize` is the cause of the window error; the lag is cosmetic and only while dragging |
| R1-7: split the mount effect | Font logic extracted to `axis-font.ts`; the size observer stays inline | Also extract the observer | Churn for a 4-line observer |
| R2-1, R2-2 (low cleanups) | Fixed by the main session, checked in review round 3 | Another `react-dev` round | One line each |
| A second `webServer` in the e2e config | Yes, `npm start` on 4173 | Start it by hand for perf runs | The step says perf measures `npm start`; the cost is a build (about 1–2 s) when 4173 is not already running |
| QA doc drift: the chunk cites CHART-9 as "nothing overlaps or clips", but CHART-9's Acceptance only names the logo, credits and disclaimer | Reported, docs not edited | Write a CR now | The functionality docs change only through a CR; left to the owner (see "Owner decisions at close") |

### Owner decisions at close (2026-12-09)

1. **CHART-9 doc drift: a small doc-only CR.**
   - `docs/change-request/2026-12-09-chart9-layout-1280.md` is written and synced in this session.
   - CHART-9 is renamed "Attribution, disclaimer and layout at 1280 × 800". It gains an acceptance line (no region
     overlaps or clips at 1280 × 800) and an edge case (the header at an extreme price; only the words "Fear & Greed"
     shrink).
   - The index row and the change log are updated. `check-docs`: OK (4 areas, 43 entries, 5 change requests).
2. **Commit:** the owner reviews and commits. Nothing is committed in this session.

### Notes for later

- **IndexedDB and localStorage are per origin.** The first visit on `npm start` (`localhost:4173`) loads the full
  history once, and its preferences start at the defaults, apart from those on `localhost:5173`.
- **Run commands:**
  - Everyday use: `npm --prefix app/client start`, then open `http://localhost:4173`.
  - Development: `npm --prefix app/client run dev` (5173).
  - The suite: `npm --prefix app/__tests__/e2e test`. It builds the app first unless 4173 is already up. If a server
    is already running on 4173 from older code, restart it, or perf will measure the old build.
  - Live socket: `E2E_LIVE=1 npm --prefix app/__tests__/e2e test -- specs/live-socket.spec.ts --grep @live --project=chrome-1280x800`.
    A bare `--grep @live` also runs the perf spec's live first visit, which uses Bitstamp REST, and Bitstamp refuses
    this machine.
  - Dev-server timings, info only: add `E2E_PERF_DEV=1` to a perf run.
- **A limit in the chart library:** the time axis keeps a small `TextWidthCache(5)`, used only to align edge labels.
  It is never cleared; it only drops old entries once 5 are stored. Waiting for both faces is the most we can do.
- **Evidence** (scratchpad, temporary): `C:\Users\aastilla\AppData\Local\Temp\claude\s\101035604597\scratchpad\chunk03b\`
  - `ro-*`: the observer experiments;
  - `a1-*`, `r1-a1*`: A1 before and after, and the delayed-font runs;
  - `a2\`: the A2 screenshots;
  - `qa\`: QA's final run, perf, the live socket run and the broken copies (`mut\`).
