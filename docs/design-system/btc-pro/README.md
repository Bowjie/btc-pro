# BTC Pro — chart screen mockup (revision 2: soft dark)

The visual contract for the single chart screen (`docs/project-requirements.md` §9), revised to the direction
locked in `docs/change-request/2026-12-08-soft-ui-and-indicator-hints.md`: a soft, friendly dark look, and a hover
hint on every indicator's info control. Layout, frames, sample data, wording and spec coverage are those of the
first version; the visual language changed and one frame was added.

- **Published copy:** Claude Design canvas, private to the owner — https://claude.ai/artifact/H7HrcKaw4Ye2faEseLtTMB
  (slug `82731192-ab33-4417-a7a2-a3e283ca0282`).
- **Local copy:** this folder. Open `index.html` in Chrome or Edge to see every frame, or open one file in
  `project/` on its own. The full-screen frames are fluid: resize the window to check 1280 × 800.
- **All figures are sample data.** Prices, volumes and readings come from `generator/data.mjs`, a seeded random
  walk pinned to rough BTC/USD levels (2026 is invented). The indicator values, states and tallies are calculated
  from that sample with the rules in `docs/functionality/`, so each frame agrees with itself. Nothing here is
  market data.

## Typeface

**Nunito**, a rounded sans, under the **SIL Open Font License 1.1** (the Nunito Project Authors). Weights used:
500, 600, 700, 800. Its figures are tabular by default at every weight (measured: ten 1s, ten 0s and ten 8s are
the same width at regular and at semibold weight), so no second numeric face is needed; `font-variant-numeric: tabular-nums` stays
set so a fallback face keeps prices steady too.

- **The app bundles the font files** (for example the `@fontsource/nunito` package or the WOFF2 files under
  `src/shared/styles/`), with the OFL text. Nothing is loaded from another site at run time.
- **The mockup** asks Google Fonts for Nunito, which is the one web font source the Design canvas allows. That is
  the only network request the artboards make. **Without a network connection the frames still open** and fall
  back to the system stack in `--font-sans` (Segoe UI on Windows); spacing shifts slightly, nothing breaks.

## Files

| Path | What it is |
| ---- | ---------- |
| `project/tokens.css` | The design tokens as CSS custom properties (colours, radii, spacing, shadows, type). Single source: lift it into `src/shared/styles/tokens.css` |
| `project/*.dc.html` | One artboard per frame (table below). Static HTML with inline styles and inline SVG |
| `project/canvas.json` | Where each artboard sits on the canvas |
| `index.html` | Local viewer that lists and embeds the frames. Not published |
| `generator/` | Node scripts that write the files above: `data.mjs` (sample data, indicator maths, state rules), `chart.mjs` (panes), `ui.mjs` (tokens, components, hint text), `generate.mjs` (frames, contrast check). Not published |

The canvas holds exactly the contents of `project/`. The artboards load `./support.js`, which only the canvas
provides; opened locally the browser reports that one file as missing and draws the same static markup.

```
node docs/design-system/btc-pro/generator/generate.mjs            # add --report for the contrast table
```

Each block in the markup carries a `data-component` attribute with its target in
`docs/react-folder-structure.md`, for example `features/chart/PricePane`, `features/indicators/IndicatorRow`,
`features/confluence/Tally`, `shared/components/HintTooltip`, `shared/components/InfoPopover`.

## Frames

| # | Frame | File | Size | Covers |
| - | ----- | ---- | ---- | ------ |
| 1 | 1W default view: log scale, Bull Market Support Band, 200-week SMA, Pi Cycle pair, 2024 halving, crosshair on a past week, panes RSI / MACD / Mayer Multiple | `project/Main.dc.html` | 1440 × 900 | CHART-1..7, CHART-9, IND-1, IND-3, IND-4, IND-6, IND-7, IND-10, IND-12..14, CONF-1..5, DATA-8 |
| 2 | 1D default view: linear scale, 50/200-day SMA with golden and death cross markers, Bollinger Bands, stepped 200-week SMA, panes Volume / RSI / MACD | `project/Daily.dc.html` | 1440 × 900 | CHART-1..7, CHART-9, IND-1, IND-4..9, IND-13, CONF-1..5 |
| 3 | 1M default view: log scale, 200-week SMA, 2-Year MA and its ×5 line running off the top, four halvings, panes RSI / MACD / Mayer Multiple | `project/Monthly.dc.html` | 1440 × 900 | CHART-1..7, CHART-9, IND-1, IND-4, IND-6, IND-7, IND-11..13, CONF-1..5 |
| 1b | Frame 1 at the smallest supported viewport | `project/Weekly-1280.dc.html` | 1280 × 800 | CHART-1 (edge), CHART-9, §7.7 |
| 8 | Four lower panes; the other pane toggles are disabled with "Hide a pane first" | `project/FourPanes.dc.html` | 1440 × 900 | CHART-6, IND-1 (edge), IND-9 |
| 12 | **New.** Hover or keyboard focus on the info control: the hint, open on RSI | `project/Hint.dc.html` | 1440 × 900 | CONF-6 as changed by the CR |
| 9 | Click on the info control: the full note, open on Pi Cycle Top; chart panned to 2019–2022 so the April 2021 cross marker and the 2020 halving show | `project/InfoNote.dc.html` | 1440 × 900 | CONF-6, IND-10, IND-13, CHART-4 |
| 4 | First visit: "Loading price history", 3 of 6 pages | `project/Loading.dc.html` | 1280 × 800 | CHART-8, CHART-7 (edge), CHART-9 (edge) |
| 5 | Error with no cache: "Could not load price history from Bitstamp" and Retry, credits still shown | `project/Error.dc.html` | 1280 × 800 | CHART-8, CHART-9 (edge), DATA-8 (edge) |
| 6 | Data status: Live, Polling, Reconnecting, Stale; the opened source list with Retry; the stale line of the confluence panel | `project/Status.dc.html` | 980 × 540 | DATA-8, CONF-5 |
| 7 | Fear & Greed feed down: badge, source list, indicator row, "4 of 5 available" tally | `project/FeedDown.dc.html` | 1240 × 540 | IND-14 (edge), IND-1 (edge), CONF-1, CONF-3 (edge), CHART-8, DATA-5, DATA-8 |
| 10 | Keyboard focus on the timeframe switch and on a toggle | `project/Focus.dc.html` | 760 × 330 | CHART-2, IND-1, §7.5 |
| 11 | Design system: tokens and components, with the hint in its hover and keyboard-focus variants | `project/DesignSystem.dc.html` | 1440 × 2960 | §7.5, §8.3, §9, the CR |

## What changed in revision 2

- **Palette.** Plum-navy surfaces (#1b1a28 page, #232232 and #272638 cards, #32314a raised) in place of
  near-black; off-white text (#ebe8f3); pastel mint and rose for up and down; a periwinkle accent. No pure black,
  no pure white.
- **Shape.** Everything is a soft card with 16 px corners, 8 px apart: the price pane, the lower panes (one card,
  soft dividers inside), the indicator list, each tally, the notes. The old header bar, footer bar and hairline
  dividers are gone. Controls are pills; the selected segment and a switched-on toggle are filled with the accent.
- **Type.** Nunito, one step larger than before: 12 px for axis labels, legends and pane labels (was 11), 13 px
  for rows and notes, 14 px for controls, 22 px price, 28 px tally counts.
- **A calmer chart.** Horizontal grid only. The second line of a pair is thin and soft (1.25 px at 70 % opacity)
  instead of dashed. Dots replace dashes on the halving and last-price lines; the crosshair and the pane reference
  lines are faint solid lines. Legend rows sit on soft rounded backings. Candles, volume bars and histogram bars
  have round corners on 1W and 1M, where a bar is at least 3 px wide; on 1D they are too thin for it to show.
- **Breathing room.** List rows are 28 px at 1280 × 800 and grow to 34 px when the window is taller. The footer
  takes two lines at 1280 px and one at 1440 px.
- **Hover hint** on every info control (below).

## Hover hint (CR 2026-12-08)

- **Content.** Two labelled lines, "What it does" and "Purpose", and the line "Click for details". The text for
  all eighteen indicators is the CR's Contract table, verbatim, in `HINTS` in `generator/ui.mjs`.
- **Placement.** The hint opens to the left of the indicator list, level with its row. It never covers the row's
  state label or toggle, nor the info icons above and below, so the pointer can run down the icons. For the first
  ten rows the hint's top is level with the row; from Bollinger Bands down its bottom is, so it stays inside the
  screen at 1280 × 800 (measured: across all eighteen rows the hints span 126 px to 736 px of the 800).
- **It works in the artboards**, with CSS only: `.hint-anchor:hover > .hint` and
  `.hint-anchor:has(:focus-visible) > .hint`. Hover an info icon, or Tab to it. A transparent strip joins the
  icon to the hint so the hint stays open while the pointer travels to it (WCAG 1.4.13). On the canvas this runs
  in Play, on the three frames marked interactive (1W, 1W at 1280 × 800, Hint). The Hint frame also has it fixed
  open on RSI so it shows without interaction.
- **Left for the build**, because CSS cannot do it: closing on Escape, and opening the full note on click, Enter
  or Space (the note is drawn in the InfoNote frame, not wired).

## Layout decisions

- **Three regions**, unchanged: header on top; the chart on the left with the confluence panel under it; the
  indicator list as a 376 px column on the right; the credits and disclaimer at the foot. The list and the panel
  do not both fit in one side column at 1280 × 800, and the list must stay fully visible because it carries the
  state labels.
- **The chart takes what is left.** The price pane gets 55 % of the chart height with three lower panes and 50 %
  with four (CHART-6). At 1280 × 800 that is 237 px of price pane and 65 px per pane (50 px with four); at
  1440 × 900, 303 px and 83 px. The cards and their gaps cost the chart about a tenth of its first-version
  height; it is still the largest element.
- **The page does not adapt below 1280 px.** The root has `min-width: 1280px`, so narrower windows scroll
  sideways (§7.7).
- **Colour belongs to data.** Mint and rose mean up and down (candles, volume, MACD histogram, header change) and
  bullish and bearish. The periwinkle accent marks what is selected, switched on, or a link.
- **The indicator list doubles as the chart key**: each row starts with a swatch of the indicator's line colour.
- **States are never colour alone**: a glyph (up triangle, bar, down triangle, dotted ring), the word, and the
  colour.
- **Two tallies, never merged**: two separate cards with big tabular counts, a proportional bar and the indicator
  names per count.
- **Smallest pointer target is 24 × 24 px** (WCAG 2.2 SC 2.5.8): toggles are 36 × 24, info controls 24 × 24.
- **Chart text is HTML placed by percentage; shapes are stretched SVG.** The build replaces this with Lightweight
  Charts; only the look carries over.

## Tokens

Everything is in `project/tokens.css`. Summary:

| Group | Tokens |
| ----- | ------ |
| Surfaces | `--color-surface-app` #1b1a28 · `-chart` #232232 · `-panel` #272638 · `-raised` #32314a · `-hover` #3d3c59 |
| Borders | `--color-border-subtle` #2f2e44 · `-default` #3b3a55 · `-control` #8482a6 |
| Text | `--color-text-primary` #ebe8f3 · `-secondary` #bdb9d1 · `-muted` #a39fbd · `-on-fill` #1b1a28 |
| Interaction | `--color-accent` #a9b0f5 · `--color-focus-ring` #c9d0ff (2 px solid, 2 px offset) |
| Direction | `--color-up` #75dab4 · `--color-down` #ee8185 |
| States | `--color-state-bullish` #75dab4 · `-neutral` #c9c5dc · `-bearish` #ee8185 · `-unavailable` #a39fbd |
| Status | `--color-status-live` #75dab4 · `-warning` #f3cf7a · `-stale` #ee8185 |
| Overlay lines | BMSB #7ab2fd · 200-week SMA #ebe8f3 · 50/200-day #fad95d · Pi Cycle #c5a00d · 2-Year MA #d6a4f4 · Bollinger #8e9abe · Golden Ratio #f5ab77 · Power-law #f594c3 · Halving #a39fbd |
| Pane lines | RSI #d6a4f4 · MACD #7ab2fd, signal #fad95d · Mayer #fad95d · Volume average #ebe8f3 · Stochastic RSI #d6a4f4 · MVRV #f594c3 · Fear & Greed #f5ab77 · ATR #c5a00d · OBV #7ab2fd |
| Type | Nunito (`--font-sans`), `tabular-nums`; 12 / 13 / 14 / 15 / 22 / 28 px; weights 500 / 600 / 700 / 800 |
| Spacing | 2 / 4 / 8 / 12 / 16 / 24 / 32 px; cards 8 px apart with 14 px padding |
| Radii | 6 / 10 / 16 px and pill |
| Elevation | `--shadow-card`, `--shadow-popover` |
| Sizes | header 44 · sidebar 376 · price axis 82 · time axis 24 · row 28 · control 24 px; lines 2 px and 1.25 px, hairlines 1 px |

### Measured contrast (WCAG 2.x ratio, from the token values)

The generator fails if any pair below drops under its target: 4.5:1 for text, 3:1 for control outlines. "Lower
glare" comes from the surfaces and hues, not from lower contrast.

| Colour | on app | on chart | on panel | on raised | on hover |
| ------ | ------ | -------- | -------- | --------- | -------- |
| `--color-text-primary` | 14.18 | 12.90 | 12.23 | 10.38 | 8.73 |
| `--color-text-secondary` | 9.00 | 8.19 | 7.76 | 6.59 | 5.54 |
| `--color-text-muted` | 6.74 | 6.13 | 5.81 | 4.93 | — |
| `--color-accent` (links; also the selected fill) | 8.34 | 7.59 | 7.19 | 6.10 | — |
| `--color-up`, `--color-state-bullish`, `--color-status-live` | 10.16 | 9.24 | 8.76 | 7.43 | — |
| `--color-down`, `--color-state-bearish`, `--color-status-stale` | 6.62 | 6.03 | 5.71 | 4.85 | — |
| `--color-state-neutral` | — | — | 8.80 | 7.47 | — |
| `--color-state-unavailable` | — | — | 5.81 | 4.93 | — |
| `--color-status-warning` | 11.44 | — | 9.87 | 8.37 | — |
| `--color-border-control` (non-text, 3:1) | 4.67 | 4.25 | 4.03 | 3.42 | — |
| `--color-focus-ring` (non-text, 3:1) | 11.39 | 10.36 | 9.82 | 8.33 | 7.01 |

`--color-text-on-fill` on its fills: up 10.16 · down 6.62 · accent 8.34.

Legend text in each line colour, on the chart surface: BMSB / MACD / OBV 7.14 · 200-week SMA / Volume average
12.90 · 50/200-day / MACD signal / Mayer 11.25 · Pi Cycle / ATR 6.25 · 2-Year MA / RSI / Stochastic RSI 7.78 ·
Bollinger 5.58 · Golden Ratio / Fear & Greed 8.15 · Power-law / MVRV 7.36 · Halving 6.13.

### Colour-vision separation

Checked with the dataviz skill's validator (`validate_palette.js --mode dark --surface #232232 --pairs all`):
OKLab ΔE × 100, the lower of protanopia and deuteranopia, then normal vision; targets 8 and 15.

| Set (lines and both candle colours together) | Colour-blind ΔE, worst pair | Normal ΔE, worst pair | Validator |
| -------------------------------------------- | --------------------------- | --------------------- | --------- |
| Candles up / down | 8.9 | 25.2 | pass |
| 1W default: BMSB, 200-week SMA, Pi Cycle | 8.9 (the candles; Pi Cycle vs down candle is 9.1) | 16.6 (Pi Cycle vs down candle) | pass |
| 1D default: 50/200-day, 200-week SMA, Bollinger | 8.2 (Bollinger vs down candle) | 16.3 (Bollinger vs down candle) | pass |
| 1M default: 200-week SMA, 2-Year MA | 8.9 (the candles) | 15.6 (2-Year MA vs down candle) | pass |
| MACD pane: line, signal, histogram colours | 8.9 (the candles) | 17.1 | pass |

Every default set now clears both separation floors and 3:1 against the chart surface; the first version had two
pairs under them. Two validator checks fail on purpose and are not about telling colours apart:

- **Lightness band.** The skill recommends OKLCH lightness 0.48–0.70 for marks on a dark surface. The owner asked
  for pastels, which sit at 0.72–0.94, so every colour here is above the band.
- **Chroma floor.** The 200-week SMA (off-white) and Bollinger Bands (slate) are neutrals by design.

Known limits, all between overlays that are not on together by default: BMSB blue and 2-Year MA lilac merge under
protanopia (ΔE 1; the band is filled, the 2-Year MA is not); the two optional overlays are weak against the
candles (Golden Ratio peach vs down candle 9 / 11, Power-law pink vs up candle 4 / 24 and vs down candle 8 / 9).
With dashes gone, the second cue for the second line of a pair is its weight and softness, plus the legend.

## Open points for the owner

Points 1–8 are unchanged from the first version; no decision has been made on them.

1. **Pi Cycle cross marker in the 1W default view.** IND-10 says there is no cross after April 2021 and CHART-1
   fixes the default range at the last 208 weeks, so the default view cannot contain one. The marker is shown in
   the InfoNote frame (chart panned to 2019–2022) and in the design system frame.
2. **Halving markers in the 1D default view.** The last halving (2024-04-20, IND-13) is outside the last 365
   candles (CHART-1), so the 1D frame has the indicator on with no line in view.
3. **Status before any data.** DATA-8 defines Live, Polling, Reconnecting and Stale; none describes the first
   load or the no-cache error. Those two frames show a dash in the status, like the price (CHART-7).
4. **Legend sub-labels.** CHART-5 asks for "name and value or values". The mockup adds short labels to multi-value
   lines ("20w SMA", "21w EMA", "111d", "2 × 350d", "730d", "× 5") and gives Halving markers no legend line,
   because they have no value.
5. **Wording the spec does not give**, added in the plainest form: "Fear & Greed" as a prefix inside the badge;
   "Sources" as the source-list heading; the failure texts ("Failed: HTTP 503"); the countdown "(5d 09:38:53
   left)"; the halving label "Halving 2024"; "UTC" at the end of the time axis; the context-note sentences around
   the spec's own terms; an "Unavailable" row naming the indicator left out of a tally.
6. **"Hide a pane first"** (CHART-6) sits under the indicator name, so a blocked row is two lines tall.
7. **RSI "overbought" / "oversold"** (CONF-1): the sample data never crosses 70 or 30 at the latest bar, so the
   flag appears only in the design system frame.
8. **Not drawn anywhere**: the panes for Stochastic RSI, MVRV Z-score, Fear & Greed, ATR and OBV, and the Golden
   Ratio and Power-law overlays. They are off by default; their rows, hints and colour tokens exist.
9. **New: the hint has no title.** The CR specifies two labelled lines and "Click for details", so the hint does
   not repeat the indicator's name; the highlighted row beside it carries the name.
10. **New: with four panes at 1280 × 800** each lower pane is about 50 px tall. It fits and reads, but it is the
    tightest state of the screen; RSI then labels 30 and 70 only.
