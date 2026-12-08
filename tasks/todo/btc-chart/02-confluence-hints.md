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
7. Run the verification command, start the dev server, and check all three timeframes with no console errors.

**Group B — main session, at close-out**

8. Docs-sync for the hints CR: update CONF-6 in `docs/functionality/confluence.md` with a `Changed by:` line, the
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

## Verification

```bash
npm --prefix app/client run typecheck && npm --prefix app/client run lint && npm --prefix app/client run build && node scripts/check-docs.mjs
```

QA launches the app with `npm --prefix app/client run dev` and opens `http://localhost:5173`.

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.
