# 02 — Confluence and hints

**Agent(s)**: `frontend`. **Output**: `app/client`, and the docs-sync for CONF-6.

Completes the app: a state for each tally indicator, the two tallies, the context notes, the provisional line, and
the info control on every indicator with its hover hint and full note.

## Inputs

- `docs/functionality/confluence.md` CONF-1 to CONF-6: the behaviour this chunk implements
- `docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`: this chunk finishes it; it wins over CONF-6
  where they differ. Its Contract table is the hint text, to be used exactly
- `docs/functionality/indicators.md` IND-1 (the row that carries the state label and info control) and the entries
  each state reads from
- `docs/functionality/market-data.md` DATA-7 (next-halving estimate shown in the halving note) and DATA-8 (the
  stale condition)
- Chunk 01 hand-off: `tasks/done/btc-chart/01-indicators.md` › Outcome (how to read each indicator's latest value
  and feed availability, and where the state label and info control go)
- Chunk 00 hand-off: `tasks/done/btc-chart/00-chart-live-data.md` › Outcome (data status, preference store)
- `docs/project-requirements.md` §4.4, §7.5, §10
- `docs/react-folder-structure.md`
- `docs/design-system/btc-pro/README.md` (hint placement and behaviour, layout decisions) and the frames
  `Main.dc.html`, `Hint.dc.html`, `InfoNote.dc.html`, `FeedDown.dc.html`, `Status.dc.html`,
  `DesignSystem.dc.html` in `docs/design-system/btc-pro/project/`
- `docs/research/btc-indicators-and-chart-libraries.md`: the weakness and source of each indicator, for the full
  notes
- `TASKS.md` › Locked decisions
- Chunk 01's open low findings Q13 and Q14: they were moved to `01b-fix-indicators.md`, then folded into this chunk
  by the owner on 2026-12-08. Background is in `tasks/done/btc-chart/01-indicators.md` › Outcome (Build loop, Owner
  decisions at close). The code is in `src/features/chart/chart-primitives.ts` (`MarkerLabelBoard`) and
  `src/features/indicators/indicator-renderer.ts` (the overlay point builder).

## Steps

A chunk is a whole phase of the feature (2 to 4 per feature), so it holds several steps; group them by agent, and mark which groups can run in parallel.

**Group A — `frontend`**

1. `src/core/confluence`: the ten state rules of CONF-1 as pure functions (bullish, neutral, bearish,
   unavailable), the RSI overbought and oversold flag, the two tallies with fixed membership, and the three
   context notes of CONF-4.
2. State labels in the indicator rows of the first two groups: glyph, word and colour together.
3. `src/features/confluence`: the strip under the chart with the "Trend & Momentum · timeframe" card, the "Cycle
   Valuation" card (counts, proportional bar, indicator names per count, "n of 5 available", the same-on-every-
   timeframe and cheap/overheated line), and the notes card with the context notes, the provisional line with the
   countdown to the selected timeframe's candle close, the stale line, and "No indicator set guarantees results."
4. Recalculate states, tallies and notes at most once per second from live values (CONF-5).
5. Info control on all eighteen rows:
   - hover or keyboard focus shows the hint with "What it does", "Purpose" and "Click for details", placed as in
     the mockup so it never covers the row's state label or toggle and stays on screen for the last rows;
   - Escape, pointer leave or blur closes it, and it stays open while the pointer moves onto it;
   - click, Enter or Space opens the full note with its four parts (what it measures and parameters, how the state
     or note is decided, known weakness, source link), closable by keyboard.
6. Write the full-note text for the eighteen indicators from the functionality docs and the research file; the
   cycle indicators say they are fitted to a small number of past tops, and Pi Cycle Top says it did not fire at
   the November 2021 high or in the 2024–25 rally.
7. **Q13 (from chunk 01): gaps on a log scale.**
   - The problem: on a log price scale, price-pane overlay values ≤ 0 are left out of the line data, so Lightweight
     Charts joins the neighbouring points. On 1M Log with Bollinger Bands on, the lower band runs as a straight line
     from Feb 2017 (47.87) to Nov 2018 (312.79), and again from Feb 2021 to Nov 2021.
   - The fix: send those points as whitespace (`{ time }` with no value), so the line has a real gap.
   - Keep the full redraw on a Log/Linear switch, so the whole line returns on Linear.
8. **Q14 (from chunk 01): rings over labels.**
   - The problem: cross-marker rings are always drawn, so at full zoom-out a ring can sit on another marker's pill
     text or on a halving label ("Death c●oss", "Halving 20●6" on 1D).
   - The fix: in the `MarkerLabelBoard`, treat every ring as an obstacle when placing pills and halving labels, or
     draw the labels above the rings, so that no ring covers label text.
   - Rings are still always drawn.
9. Run the verification command, start the dev server, and check all three timeframes with no console errors. For
   Q13 and Q14, also check 1D, 1W and 1M at full zoom-out, and 1M Log with Bollinger Bands on.

**Group B — main session, at close-out**

10. Docs-sync for the hints CR: update CONF-6 in `docs/functionality/confluence.md` with a `Changed by:` line, the
   index row and the change log in `docs/functionality-of-app.md`, set the CR to `implemented`, and run
   `node scripts/check-docs.mjs`.

## Acceptance criteria

- CONF-1: each of the ten states agrees with its rule when checked against the legend values; switching timeframe
  changes only the RSI and MACD states; a blocked feed reads "unavailable"; every state is readable as text.
- CONF-2: the counts add up to the available indicators, match the list, and the heading names the timeframe.
- CONF-3: the counts are identical on 1D, 1W and 1M; with both feeds blocked it reads "3 of 5 available"; there is
  no combined score, overall label or buy/sell wording.
- CONF-4: the Bollinger and volume notes agree with the legend; the halving note shows the days since 2024-04-20
  and, when the block height is available, the estimated next halving.
- CONF-5: a state changes on its own when the price crosses its level; the countdown matches the selected
  timeframe; the stale line appears after 60 seconds without the network.
- CONF-6: all eighteen indicators have a hint whose text equals the CR's Contract table, shown on hover and on
  keyboard focus and closed by Escape; clicking opens the full note with its four parts; both work with the
  keyboard; the note is available when the indicator is hidden or unavailable; the general line is visible.
- At 1280 × 800 the hint of every row stays inside the screen and does not cover that row's state label or
  toggle.
- The screen matches the mockup frames `Main`, `Hint`, `InfoNote` and `FeedDown`.
- IND-8 / CHART-3 (Q13): on 1M Log with Bollinger Bands on, the lower band has a gap wherever its value is ≤ 0, and
  no straight segment bridges it. On Linear the whole lower band is drawn.
- IND-5 / IND-10 / IND-13 (Q14): at full zoom-out on 1D, 1W and 1M with the 50/200-day SMA cross and Pi Cycle Top on,
  no ring covers the text of a pill or a halving label, and every ring is still drawn.
- No regression from chunk 01: the pane order, the four-pane limit, the price-pane minimum and the reference-level
  axis labels still behave as chunk 01's Outcome describes.

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build && node scripts/check-docs.mjs
```

QA launches the app with `npm --prefix app/client run dev` and opens `http://localhost:5173`.

## Outcome (2026-12-08)

### What was built

The app is now complete. All developer work was done by `react-dev`, at the owner's request. Three agents worked in
parallel on files that did not overlap:
- **A, confluence:** steps 1–4.
- **B, hints and notes:** steps 5–6.
- **C, chart fixes:** steps 7–8.

**`core/models/confluence.ts`**
- The types for states, the RSI flag, tallies, notes and readings.

**`core/confluence`** (pure functions)
- `indicator-states.ts`: the ten CONF-1 rules and the RSI flag (above 70 / below 30).
- `tally-membership.ts`:
  - a literal list of the ten tally ids, typed `Record<TallyIndicatorId, true>`;
  - the members are taken from `INDICATOR_DEFINITIONS` by group and filtered by that list, so a new indicator
    added to a group is left out rather than crashing.
- `tallies.ts`: the counts, the names per state, and the "n of 5 available" figure.
- `weekly-average.ts`: the 200-week SMA now and one week earlier, computed from the weekly candles. It is
  bit-identical to the engine's `sma-200w`.
- `context-notes.ts`:
  - Bollinger: stretched up / stretched down / inside, plus squeeze;
  - Volume: the last closed candle against its 20-bar average;
  - Halving: the days since the last halving and the next estimate.
- `candle-close.ts`: the next 1D, 1W and 1M close.
- `empty-readings.ts`: a fallback in which every state is unavailable.
- `confluence.ts`: `computeConfluence`, which joins the above.

**`shared/components`**
- `StateChip`: glyph + word + `--color-state-*`, with the RSI flag.
- `TallyBar`: `aria-hidden`, because the counts are its text.
- `HintTooltip`: `role="tooltip"`, "What it does", "Purpose", "Click for details".
- `InfoPopover`: a non-modal `role="dialog"` with four sections; the source link is shown only for `https:`.

**`shared/hooks`**
- `useEscapeKey`: it honours `defaultPrevented`.
- `useOutsideClick` and `useWindowLayoutChange`.

**`features/confluence`**
- `second-clock.ts`: one ticking clock for the whole app, aligned to the second.
- `confluence-store.ts`: a store with no React in it.
  - It samples the market snapshot once a second.
  - It recalculates at once on a timeframe switch, a full compute, a feed change or a new halving estimate.
  - It derives DATA-8 through `deriveDataStatus`.
- The provider, context and selectors.
- `IndicatorStateLabel`: the content of the row's state slot.
- The components `ConfluencePanel`, `Tally`, `ContextNotes` and `ProvisionalLine` (the only part that re-renders
  every second).
- `note-text.ts`: the countdown is `hh:mm:ss` on 1D, so a close reads 24:00:00, and `Nd hh:mm:ss` on 1W and 1M.

**`features/indicators`**
- `indicator-notes.ts`: the 18 hints, word for word from the CR, and the four-part notes.
- `IndicatorInfo`: the 24 × 24 button, named "About <name>".
- `info-layer-store.ts`: one active hint or note for the whole list.
- `info-anchor.ts`: fixed placement, clamped to the viewport, with a wedge-shaped bridge from the icon to the
  bubble.
- `IndicatorList` renders the info control itself; its `renderInfo` prop was removed.
- `IndicatorRow`: the info slot is now a `div`, and the row is raised while its layer is open.

**`features/chart`**
- `chart-api.ts`: `ChartSeriesPoint.value` is optional (a whitespace point), and points can carry `gapAfter`.
- `chart-handle.ts`:
  - a `gapAfter` point gets a transparent colour;
  - `createChartHandle(chart, priceSeries)`;
  - `setResetExclusion`.
- `chart-primitives.ts`:
  - the halving markers are a series primitive on the candle series, with the dotted lines drawn under the series
    and the labels in a top view;
  - the rings are drawn in the background pass, and the pills and halving labels in the foreground pass;
  - `MarkerLabelBoard` keeps named obstacles (legend, Reset view, rings);
  - halving labels try 4 slots, then are dropped;
  - the layout is cached per frame, keyed on the pane size, a version, the marker positions and
    `document.fonts.status`.
- `ChartCanvas.tsx`: passes the candle series to the handle and reports the Reset view button's rectangle.

**`features/data-status/DataStatusIndicator.tsx`** (main session): its Escape handler now honours
`defaultPrevented`, so one Escape closes only one layer.

**`App.tsx`**
- `ConfluenceProvider` sits inside `IndicatorProvider`.
- `<IndicatorList renderState={…} />`.
- `ConfluencePanel` sits under the chart, inside `ErrorBoundary` "Confluence".

**Behaviour implemented:** CONF-1 to CONF-6, the state slot and info control of IND-1, and the fixes for chunk 01's
open Q13 and Q14.

**Docs-sync for the hints CR:**
- CONF-6 in `docs/functionality/confluence.md` is rewritten, with a `Changed by:` line;
- a change-log row is added in `docs/functionality-of-app.md`. The CONF-6 index row needs no change: its title and
  status stay the same;
- the CR is set to `implemented`, and its _Implemented by_ points at `tasks/done`.
- Housekeeping: the `.gitkeep` files were removed from `core/confluence`, `features/confluence` and `shared/hooks`.

### Verification

```
npm --prefix app/client run typecheck   → tsc -b --noEmit, exit 0
npm --prefix app/client run lint        → eslint ., exit 0
npm --prefix app/client run build       → index.js 546.88 kB (172.66 kB gzip), exit 0, with Vite's "chunks larger than 500 kB" warning
node scripts/check-docs.mjs             → check-docs: OK (4 areas, 43 entries, 3 change requests)
```

The main session's greps found:
- no colour literal outside `tokens.css`, apart from the `rgba()` builder in `css-tokens.ts`, which was already
  there;
- no comments;
- `lightweight-charts` imported only in `features/chart`;
- the network used only in `core/services`, and storage only in `core/storage`;
- no React in `core/`;
- no cross-feature import that bypasses an `index.ts`;
- no import of `features/` from `shared/`.

**Offline checks against the real candles:**
- **A:** the 200-week SMA matches the engine bit for bit in 15 cases; the eight fixed states are the same on 1D, 1W
  and 1M; the countdown and the 962-day halving figure are right.
- **B:** the 18 hints match the CR, with 0 differences.
- **C:** the 1M Log lower band has gaps exactly where its value is ≤ 0, and nothing bridges them.

### Build loop

- **Writers:**
  - three `react-dev` agents (A, B and C), all started in one message;
  - every fix round resumed the agent that owned the file;
  - the main session made one edit, the Escape handler in `DataStatusIndicator.tsx`.
- **Review loop: 2 rounds, plus a spot review.** Two `code-reviewer` agents ran in parallel: R1 for A's files, R2
  for B's and C's.
  - **Round 1: CHANGES REQUIRED.**
    - **R1, 11 findings.**
      - **F1 (medium):** with no live price, the four price-based states read "unavailable" and the Bollinger note
        read "not enough data". Fixed: the price now falls back to the forming 1D close, which is how CONF-1 defines
        "price".
      - **Cheap fixes:** the header wrap, the weekly cache, membership taken from the groups, the renames, dead
        exports, the dead Offline branch, 24:00:00, and the guarded constructor.
      - **Skipped:**
        - F3, the provider pipes data through an effect. It mirrors `IndicatorProvider`, and the fix would need
          other features' exports.
        - F8, the status is derived twice. They differ by at most 1 s.
    - **R2, 12 findings.**
      - **F1 (medium):** two hints, or a hint and a note, could overlap. Fixed: one active layer for the whole
        list.
      - **Cheap fixes:**
        - a halving label hid a ring; the label now moves up a slot or is dropped;
        - Escape coordination;
        - the hint is always described;
        - focus returns with `preventScroll`;
        - the radius token, the Source heading, the hint clamped to the viewport, and the pill cache.
      - **Left to the owner:** F7 (Fear & Greed weakness) and F8 (Golden Ratio URL).
  - **Round 2: PASS from both.**
    - R1 N1 (a medium smell: a new indicator in a group would crash the store) was fixed in the same round.
    - R1 N2 (the "Live" line during Connecting) was skipped. The header shows Connecting, and the line turns Stale
      after 60 s.
    - The R2 width-cache smell (fallback-font widths) was fixed.
  - **Spot review after QA round 1: PASS.** R2 checked the halving-primitive move against the LWC 5.3 source.
- **QA loop: 2 rounds**, with `qa-engineer` and the Playwright MCP.
  - **Setup:**
    - Bitstamp REST, alternative.me, Bitview and mempool.space were served from chunk 01's fixtures;
    - the WebSocket was live, or mocked with `routeWebSocket` for set prices;
    - `page.clock` was used for the rollover.
  - **Round 1: PASS.** Every acceptance line passed, and three low defects were found:
    - D1: the hint closed on a diagonal pointer path;
    - D2: a pill sat under Reset view on 1D;
    - D3: candles were drawn over "Halving 2020".

    O4 (a dated sentence in the 200-week SMA note) was also noted. The second round was used for these cheap
    fixes, as in chunk 01.
  - **Round 2: PASS.** D1 to D3 and O4 were fixed, the smoke pass was clean, and no new defect was found.
- **QA confirmed with the fixtures and mocked prices:**
  - **CONF-1:** every state against the legend; only RSI and MACD change with the timeframe; F&G blocked reads
    "unavailable"; RSI shows "oversold" on 1D and 1W.
  - **CONF-2 and CONF-3:**
    - Trend 0/0/5 on every timeframe, and Cycle 4/1/0 identical on all three;
    - "3 of 5" with both feeds blocked, "4 of 5" with F&G blocked;
    - no buy or sell wording.
  - **CONF-4:**
    - the Bollinger and Volume notes against an independent recompute and the legend;
    - halving "962 days … next estimated 12 Apr 2028, in 491 days", and only the days since with mempool blocked.
  - **CONF-5:**
    - a state flips by itself 0.4–1.2 s after a pushed price;
    - the countdown is right on all three timeframes, and the 1D midnight rollover needs no reload;
    - the Stale line appears 60–65 s after the last trade;
    - a warm start uses the cached close.
  - **CONF-6:**
    - 18 of 18 hints match the CR from the DOM;
    - hover, focus, Escape, blur and pointer-leave all work;
    - one layer at a time;
    - the note has four parts, works with the keyboard, returns focus, and opens when the indicator is hidden or
      unavailable;
    - at 1280 × 800 every hint is inside the screen (x 592–884, span 126–736) and covers no state label, toggle or
      neighbouring icon.
  - **Q13:**
    - gaps on 1M Log over 2017-05 → 2018-10 and 2021-01 → 2021-12, and over the warm-up run 2013-03 → 2015-05;
    - small gaps on 1W Log;
    - the whole band on Linear.
  - **Q14:** on 1D, 1W and 1M at full zoom-out, at DPR 2, no ring covers pill or label text, and every ring is
    drawn.
  - **No regression:** pane order, the four-pane limit, the price-pane minimum (snaps back to exactly 0.500), the
    reference labels, and no console errors.
  - **Layout at 1280 × 800:** chart 870 × 446, confluence panel 870 × 230, list 376 × 684.
  - **Frames:** Main, Hint, InfoNote and FeedDown match.
- **Evidence** (scratchpad, temporary): `C:\Users\aastilla\AppData\Local\Temp\claude\s\610611781322\scratchpad\chunk02\`
  `qa-r1\` and `qa-r2\`. The fixtures, with `routes.js`, are in `…\chunk02\fixtures\`. The offline harnesses are in
  `…\devA\`, `…\devB\` and `…\devC\`.
- **No loop hit the cap,** so there is no `02b-fix` chunk.

### Deviations from the steps

- **Q13 needed more than whitespace.** Lightweight Charts 5.3 drops whitespace rows and joins the line across them.
  So the last drawn point before a gap gets a transparent colour, which hides only the bridging segment. This is
  done on the log price pane only; lower panes are unchanged.
- **Q14: halving markers moved to the candle series.** In LWC 5.3 a pane primitive's `zOrder` is ignored, so pane
  primitives are drawn under every series. Pills avoid rings, the legend and Reset view.
- **A halving label can be moved or dropped.** It moves up to 3 slots higher to clear a ring, or is dropped while
  its dotted line stays. Fewer pills may show at full zoom-out.
- **The full note is aligned with its row.** The InfoNote frame has it at a fixed top of 214 px.
- **The RSI flag sits on a second line** inside the 86 px state slot. The DesignSystem frame shows it inline.
- **The hint and note use fixed positioning,** measured when they open, because the list scrolls. The bridge is a
  wedge (`clip-path`) instead of the mockup's strip one row tall, so a diagonal pointer path works (WCAG 1.4.13).
- **The Close button's hover** uses `--color-surface-hover`. There is also a 120 ms fade, which respects reduced
  motion, and a screen-reader "(opens in a new tab)".
- **Literal sizes with no token**, as in chunks 00 and 01:
  - font sizes 12.5 and 11.5 px;
  - line heights 13–19 px;
  - widths 292, 356, 70 and 330 px;
  - a bar height of 10 px;
  - z-index 30 and 20.
- **The bundle is now 546.88 kB.** It was 504 kB; the over-500 kB warning was already accepted.

### Hand-off for chunk 03

**Reading values from the page**
- **Rows:** each row is `li[data-indicator="<id>"]`.
  - The state chip carries `data-state="bullish|neutral|bearish|unavailable"`, and its text reads, for example,
    "bearish, oversold".
  - The info control is the button "About <name>".
- **Tallies:** each tally card is `data-component="features/confluence/Tally"`. It shows the three counts, "n of 5
  available" when fewer are available, and "Unavailable: …".
- **Notes card:** it holds the Bollinger, Volume and Halving notes, the "Live — …" or "Stale — last updated …" line,
  and "No indicator set guarantees results."

**Hint and note**
- The hint is the only `role="tooltip"` on the page, and the note is a `role="dialog"` named after the indicator.
- Only one can be open at a time.
- **Hint placement at 1280 × 800:** the bubble is at x 592–884; rows 1–10 are aligned to the row top (tops 126 …
  419), and rows 11–18 to the row bottom (bottoms 503 … 736).

**Test setup**
- Fixtures and the route code are in `…\scratchpad\chunk02\fixtures\` (temporary). Chunk 03 should save its own
  under `app/__tests__/e2e`.
- The Playwright MCP refuses to load scripts from the scratchpad, so paste the route code inline.
- `routeWebSocket` on `wss://ws.bitstamp.net` with pushed trades makes CONF-5 and the live-trade timing measurable.

**Not tested in this chunk**
- a squeeze, which is never true in the fixture data;
- the 1W and 1M rollovers;
- the hourly feed refresh;
- device pixel ratios other than 1 and 2.

**Known issues (not defects)**
- **O1 (chunk 00 code):** offline with a cache, a live trade updates the header and the states, but the 1W forming
  candle and its legend stay at the cached close, briefly.
- **O3:** if a hint was opened by keyboard focus and another icon is then hovered and left, the focused control's
  hint does not come back.
- **One Escape with two layers open:** it closes the layer whose listener was added first, which is the older one.
  Only one layer closes.
- **Reset view and rings:** on 1W at full zoom-out, a ring can sit partly under Reset view. It covers no text.
- **1M axis labels:** a "65,000.00" axis label sits under the current-price label. This comes from chunk 00 and 01
  code and is unchanged.

### Decisions made while away

| Question | Chosen | Alternatives | Why |
| --- | --- | --- | --- |
| How to split the developer work | Three `react-dev` agents (A confluence, B hints, C chart), each owning its own files | Two agents | The owner asked for at least two, to keep each context small; the three streams touch different files |
| Where the info control lives | `features/indicators/IndicatorInfo`, rendered by `IndicatorList`; `renderInfo` removed | Passed from `App.tsx` through `renderInfo` | `App.tsx` stays A's alone; no change to `features/indicators/index.ts`; the control and its text are about indicators |
| 200-week SMA "higher than one week earlier" | Computed from the weekly candles in `core/confluence` | A selector on the store's cached 1W result | Works on 1M without computing 1W; bit-identical to the engine |
| "Price" before the first live price | The forming 1D close (`price.value ?? candles['1D'].at(-1).close`) | Unavailable until the first trade | CONF-1 defines price as the close of the forming daily candle; the states then agree with the legend |
| Live recalculation | An external store that samples once a second; a switch or recompute applies at once | `useMemo` on the price, which runs up to 4 times a second | Strictly meets CONF-5 while RSI and MACD still update on a switch |
| Volume exactly equal to its average | "level with its 20-bar average" | Count it as below | The plainest wording |
| Panel before any daily candles | Hidden | Show "0 of 5" | Matches the Loading and Error frames |
| Which notes say "fitted to a small number of past tops" | Pi Cycle, 2-Year MA, Mayer, MVRV, Golden Ratio | Every Cycle Valuation indicator, Fear & Greed included | The research file supports it for these five; it would be false for a sentiment index. Left for the owner |
| Golden Ratio source | `bitcoinmagazinepro.com/charts/golden-ratio-multiplier/` | Leave the link out | The research file gives no URL; left for the owner |
| Hint and note placement | Fixed position measured on open, clamped to the viewport | Absolute `right: 70px` in the row | Absolute would be clipped by the scrolling list |
| Hint bridge shape | A wedge from the icon to the bubble | A strip one row tall, as in the mockup | QA's D1: a diagonal path closed the hint (WCAG 1.4.13) |
| Several layers at once | One active hint or note for the whole list | One per row | R2's F1: the layers overlapped |
| Escape with the source list and a hint both open | One Escape closes one layer | Both close | Predictable; the two never overlap on screen |
| Q14: a halving label over a ring | Move it up to 3 slots, then drop it; the line stays | Draw over the ring | "Every ring is still drawn" |
| Q14: labels drawn under the series (D3) | Halving markers moved to the candle series, labels in a top view | Leave as built | QA's D3; pane primitives can't draw on top in LWC 5.3 |
| Review smells skipped | R1 F3 (provider effect), F8 (status derived twice), N2 (Live line while Connecting); R2's spot-review smell (style read per scroll) | Fix them | Low; each fix would cross feature boundaries or adds nothing visible |
| O3 (focus hint not restored) | Not fixed | Fix | Minor; keyboard focus still works |
| QA round 2 | Used for the low fixes D1 to D3 and O4 | Close after round 1 | Cheap and visible at full zoom-out; two rounds were still unused |
| Spot review after the QA fixes | R2 re-reviewed the halving-primitive move | Go straight to QA | It was a structural change made after the review loop |

### Owner decisions at close (2026-12-09)

The owner reviewed the open points and chose the recommended option for each.

1. **Golden Ratio source: verify, then record.**
   - A `researcher` agent found that `bitcoinmagazinepro.com` now answers with a 301 redirect, for the whole domain,
     to `https://www.lookintobitcoin.com/charts/golden-ratio-multiplier/`. That page is Philip Swift's live chart.
   - The note's link and label now point at that page: "Look Into Bitcoin: Golden Ratio Multiplier", in
     `indicator-notes.ts`.
   - Both sources are recorded in `docs/research/btc-indicators-and-chart-libraries.md`, checked 2026-12-09.
   - Swift's original Medium article (2019-06-17) returned 403 to the automated fetch. If it opens in a browser, it
     would be the better link.
2. **Which notes carry "fitted to past tops": keep the app as built, and clarify the docs.**
   - The doc-only CR `docs/change-request/2026-12-09-conf6-cycle-indicators.md` names the five indicators: Pi Cycle
     Top, the 2-Year MA Multiplier, the Mayer Multiple, the MVRV Z-score and the Golden Ratio Multiplier. Fear &
     Greed is left out.
   - It is implemented and docs-synced: CONF-6 has a second `Changed by:` CR, and the index change log has a new
     row.
3. **O1: left to chunk 03.**
   - Step 5 of `03-app-wide-verification.md` now asks chunk 03 to confirm O1.
   - A mismatch becomes `03b`.
4. **Deviations from the mockup: all four kept as built.**
   - the full note aligned with its row;
   - the RSI flag on a second line;
   - the wedge-shaped bridge;
   - halving labels that move up or are dropped.
5. **Accepted as built**, with no change:
   - the bundle size;
   - the "Live" line while Connecting;
   - O3;
   - the Escape order.

   Q13 and Q14 are closed.

### Notes for later chunks

- **Bitstamp traffic:** keep it low. Serve REST from fixtures, as chunks 00 to 02 did.
- **`createChartHandle` now takes the price series.** Its only caller is `ChartCanvas.tsx`.
- **Cost of the confluence store:** it recomputes at most once a second. That includes a 200-week SMA over about
  800 weekly candles, which is cheap.
