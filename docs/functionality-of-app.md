# Functionality of the app: index

> **Living document.** This is the source of truth for functional verification and describes what the app does *now*.
> This file is only the **index**. The behaviour details live in one file per area under `docs/functionality/`.
> It is written during requirements gathering, alongside the frozen `docs/project-requirements.md`. After that it
> changes only when a change request is implemented (see `docs/change-request/README.md`).

## How to read

Find the area or behaviour ID in the tables below, then open **only** the area file you need. There is no need to
read every area file.

## Conventions

- **One file per area**: `docs/functionality/<area>.md` (kebab-case), started from `docs/functionality/_template.md`.
  Each area matches a `§4.n` feature area of `project-requirements.md` and uses the same prefix, unless a change
  request introduced it.
- **IDs**: each area owns a unique uppercase prefix of 2–8 letters, and its entries are `<PREFIX>-<n>` (`AUTH-1`,
  `AUTH-2`, `ORDERS-1`, …), numbered within the area. A new entry takes the next free number in its file. IDs and
  prefixes are **never renumbered or reused**, even if an area is renamed.
- Each entry cites where it came from: `Source: §n.n` (a section of `project-requirements.md`) or `Source: CR <file>`.
- **Changed** behaviour: edit the entry in place and add `Changed by: CR <file>` under its `Source` line.
- **Removed** behaviour: keep the heading and replace the body with `Removed by CR <file>`. Here in the index, the row
  stays and its status becomes `removed`.
- New scope gets a new area and prefix. If entries ever move to another file, they keep their IDs and the Areas
  table records the new file.
- `Acceptance` lines must be observable and checkable, because they are what QA verifies against the running app.
- **Sync rule**: every docs-sync updates three things together: the area file(s), the matching rows in this index,
  and the change log. This index lists exactly the IDs the area files contain, no more and no less.

## Areas

| Area | Prefix | File | Scope |
| ---- | ------ | ---- | ----- |
| Market data | DATA | [market-data.md](functionality/market-data.md) | Loading, caching and live-updating BTC/USD candles and the extra feeds; source status |
| Chart | CHART | [chart.md](functionality/chart.md) | The chart screen: candles, timeframe, scale, navigation, legend, panes, header, loading and attribution |
| Indicators | IND | [indicators.md](functionality/indicators.md) | The curated indicator set, its calculation and drawing rules, and the toggles |
| Confluence | CONF | [confluence.md](functionality/confluence.md) | Indicator states, the two tallies, context notes and explanations |

## Entries

### Market data (`functionality/market-data.md`)

| ID | Behaviour | Status |
| -- | --------- | ------ |
| DATA-1 | Load daily BTC/USD history | active |
| DATA-2 | Build weekly and monthly candles | active |
| DATA-3 | Cache closed candles in the browser | active |
| DATA-4 | Live trade stream | active |
| DATA-5 | Fear & Greed feed | active |
| DATA-6 | MVRV Z-score feed | active |
| DATA-7 | Block height for the next-halving estimate | active |
| DATA-8 | Data status and source failures | active |

### Chart (`functionality/chart.md`)

| ID | Behaviour | Status |
| -- | --------- | ------ |
| CHART-1 | Candlestick chart | active |
| CHART-2 | Timeframe switch | active |
| CHART-3 | Logarithmic and linear price scale | active |
| CHART-4 | Zoom, pan and reset | active |
| CHART-5 | Crosshair and value legend | active |
| CHART-6 | Lower panes | active |
| CHART-7 | Header with live price | active |
| CHART-8 | Loading and error states | active |
| CHART-9 | Attribution, disclaimer and layout at 1280 × 800 | active |

### Indicators (`functionality/indicators.md`)

| ID | Behaviour | Status |
| -- | --------- | ------ |
| IND-1 | Indicator list, toggles and reset | active |
| IND-2 | Calculation rules | active |
| IND-3 | Bull Market Support Band | active |
| IND-4 | 200-week SMA | active |
| IND-5 | 50/200-day SMA cross | active |
| IND-6 | RSI | active |
| IND-7 | MACD | active |
| IND-8 | Bollinger Bands | active |
| IND-9 | Volume with 20-bar average | active |
| IND-10 | Pi Cycle Top | active |
| IND-11 | 2-Year MA Multiplier | active |
| IND-12 | Mayer Multiple | active |
| IND-13 | Halving markers | active |
| IND-14 | Fear & Greed Index | active |
| IND-15 | MVRV Z-score | active |
| IND-16 | ATR | active |
| IND-17 | OBV | active |
| IND-18 | Stochastic RSI | active |
| IND-19 | Golden Ratio Multiplier | active |
| IND-20 | Power-law trend | active |

### Confluence (`functionality/confluence.md`)

| ID | Behaviour | Status |
| -- | --------- | ------ |
| CONF-1 | Indicator states | active |
| CONF-2 | Trend & Momentum tally | active |
| CONF-3 | Cycle Valuation tally | active |
| CONF-4 | Context notes | active |
| CONF-5 | Provisional until the candle closes | active |
| CONF-6 | How to read each indicator | active |

## Change log

| Date | Change request | IDs added / changed / removed |
| ---- | -------------- | ----------------------------- |
| 2026-12-08 | [2026-12-08-status-connecting-offline](change-request/2026-12-08-status-connecting-offline.md) | changed DATA-8 |
| 2026-12-08 | [2026-12-08-ind2-forming-period](change-request/2026-12-08-ind2-forming-period.md) | changed IND-2 |
| 2026-12-08 | [2026-12-08-soft-ui-and-indicator-hints](change-request/2026-12-08-soft-ui-and-indicator-hints.md) | changed CONF-6 |
| 2026-12-09 | [2026-12-09-conf6-cycle-indicators](change-request/2026-12-09-conf6-cycle-indicators.md) | changed CONF-6 |
| 2026-12-09 | [2026-12-09-chart9-layout-1280](change-request/2026-12-09-chart9-layout-1280.md) | changed CHART-9 |
