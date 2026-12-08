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

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.
