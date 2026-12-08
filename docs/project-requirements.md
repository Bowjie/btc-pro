# Project requirements — BTC Pro

Status: frozen (2026-12-08)
Owner: Aira Astilla

## 1. Overview

### 1.1 Purpose

BTC Pro is a personal web app that shows one Bitcoin (BTC/USD) price chart with a curated set of free technical
indicators on the monthly, weekly and daily timeframes. It exists so the owner can read the higher-timeframe state
of Bitcoin in one place: the indicators are chosen to complement each other, and a confluence panel shows how many
of them currently read bullish, neutral or bearish.

### 1.2 Goals and success criteria

- The owner can open the app and see the full BTC/USD history from 2011-08-18 with the default indicators within
  5 seconds on a first visit and within 1.5 seconds on later visits.
- The price and the forming candle update on their own within 1 second of a trade on the source exchange, with no
  page reload.
- Switching between 1D, 1W and 1M takes under 300 ms and needs no network request.
- For the selected timeframe the owner can read two tallies at a glance, Trend & Momentum and Cycle Valuation, each
  counting its indicators as bullish, neutral or bearish.
- Everything the app uses is free: no paid data plan, no API key, no paid library.

### 1.3 Platforms

Web only, on a desktop browser. No mobile app and no public API.

## 2. Users and roles

- **Owner** — the single person who runs the app on their own machine to view the chart. There is no login and no
  other role.

### 2.1 Permissions

N/A — single user with no login, so there is no access control.

## 3. Scope

### 3.1 In scope (first release)

- One screen with a BTC/USD candlestick chart on exactly three timeframes: 1 day, 1 week, 1 month.
- Full daily history from Bitstamp, weekly and monthly candles built from it, and a browser cache of closed candles.
- Live updates trade by trade from Bitstamp's public WebSocket, with a polling fallback.
- The curated indicator set in §4.3: thirteen indicators that are part of the recommended reading and five optional
  ones that are off by default, each with a show/hide toggle remembered in the browser.
- Two extra free feeds: the Fear & Greed Index and the on-chain MVRV Z-score.
- The confluence panel in §4.4 with two separate tallies.
- Logarithmic and linear price scales, zoom and pan, crosshair with a value legend, stacked lower panes.
- Data-status display and failure handling for every source, plus the required attributions and a disclaimer.

### 3.2 Out of scope

- Login, accounts, multiple users, sharing.
- Any timeframe other than 1D, 1W and 1M, and any asset or currency other than BTC/USD.
- Editing indicator parameters, adding custom indicators, drawing tools, alerts and notifications.
- A single combined bullish/bearish score. The two tallies are never merged.
- Trading, order placement, portfolio tracking, and any buy or sell recommendation.
- A backend, a database server, and server-side caching.
- Phone and tablet layouts, and a light theme.
- Ichimoku, Supertrend, EMA ribbons, the rainbow chart and other indicators rejected in
  `docs/research/btc-indicators-and-chart-libraries.md`.

### 3.3 Later

- Deploying the app as a static site so it can be opened from other devices.
- A phone layout.
- An automatic fallback candle source (Binance BTCUSDT) and an automatic fallback for the MVRV Z-score (Coin
  Metrics) when the primary source is down.
- A table showing every indicator's state on all three timeframes side by side.
- More on-chain metrics (realized price, NUPL, Puell Multiple).
- A current price readout in AUD.

## 4. Features

### 4.1 Market data

Prefix: DATA · Functionality: `docs/functionality/market-data.md`

Loads, caches and keeps current all the data the chart and indicators need, and reports the state of each source.

User stories:

- As the owner, I want the whole BTC/USD history loaded so that long-cycle indicators such as the 200-week SMA have
  enough data.
- As the owner, I want the price to move as trades happen so that the chart is as current as a trading platform.
- As the owner, I want later visits to open quickly so that I do not wait for the history each time.
- As the owner, I want to know when the data is stale or a source is down so that I do not read old numbers as
  current.

Business rules:

- Candles are BTC/USD daily candles from Bitstamp, starting 2011-08-18, with days opening at 00:00 UTC.
- Weekly candles open Monday 00:00 UTC and monthly candles are calendar months in UTC; both are built in the browser
  from the daily candles.
- Only closed daily candles are cached. The forming candle is always taken from the live sources.
- The Fear & Greed Index, the MVRV Z-score and the block height are optional feeds: when one fails, the chart and
  every indicator that does not need it keep working.
- No request carries a key, a login or any personal data.

Screens / entry points:

- The chart screen: header status indicator and its source list.

### 4.2 Chart

Prefix: CHART · Functionality: `docs/functionality/chart.md`

The single screen of the app: the candlestick chart, its controls, the lower panes, and the screen's loading,
error and attribution elements.

User stories:

- As the owner, I want to switch between the daily, weekly and monthly chart so that I can see the same market at
  three horizons.
- As the owner, I want a logarithmic scale so that early price history stays readable next to today's prices.
- As the owner, I want to hover over any bar and read its prices and indicator values so that I can inspect the
  past.
- As the owner, I want the app to remember my timeframe and scale so that it opens the way I left it.

Business rules:

- The timeframes are exactly 1D, 1W and 1M. The first-ever default is 1D.
- The default price scale is linear on 1D and logarithmic on 1W and 1M, and the choice is remembered per timeframe.
- The price axis fits the candles in view; indicator lines may run off the top or bottom of the pane.
- At most four lower panes are shown at once.
- The TradingView, Bitstamp, alternative.me, Bitview and mempool.space attributions and a "not financial advice"
  disclaimer are always visible.

Screens / entry points:

- The chart screen (the only screen; there is no routing).

### 4.3 Indicators

Prefix: IND · Functionality: `docs/functionality/indicators.md`

The curated indicator set, how each indicator is calculated and drawn on each timeframe, and the toggles that show
or hide them.

User stories:

- As the owner, I want a recommended set of indicators that complement each other so that I am not reading the same
  signal five times.
- As the owner, I want to hide indicators I am not using so that the chart stays readable.
- As the owner, I want Bitcoin's long-cycle indicators visible on the weekly and monthly charts too so that I can
  read them at any horizon.

Business rules:

- The set is fixed, with standard parameters that cannot be edited:

  | Group | Indicator | Parameters |
  | ----- | --------- | ---------- |
  | Trend & Momentum | Bull Market Support Band | 20-week SMA and 21-week EMA |
  | Trend & Momentum | 200-week SMA | 200 weekly closes |
  | Trend & Momentum | 50/200-day SMA cross | 50 and 200 daily closes |
  | Trend & Momentum | RSI | 14, Wilder smoothing |
  | Trend & Momentum | MACD | 12, 26, 9 |
  | Cycle Valuation | Pi Cycle Top | 111-day SMA and 2 × 350-day SMA |
  | Cycle Valuation | 2-Year MA Multiplier | 730-day SMA and 5 × 730-day SMA |
  | Cycle Valuation | Mayer Multiple | close ÷ 200-day SMA |
  | Cycle Valuation | Fear & Greed Index | alternative.me, 0–100 |
  | Cycle Valuation | MVRV Z-score | on-chain feed |
  | Context | Bollinger Bands | 20, 2 |
  | Context | Volume with average | 20-bar SMA |
  | Context | Halving markers | 2012, 2016, 2020, 2024, next estimate |
  | Optional | ATR | 14 |
  | Optional | OBV | — |
  | Optional | Stochastic RSI | 14, 14, 3, 3 |
  | Optional | Golden Ratio Multiplier | 350-day SMA × 1.6, 2, 3, 5, 8, 13, 21 |
  | Optional | Power-law trend | fixed coefficients |

- Indicators defined on daily closes are always calculated on daily closes and shown on weekly and monthly bars at
  each bar's last daily close. Indicators defined on weekly closes are calculated on weekly closes and shown on
  daily and monthly bars from the week that contains the bar's last day. RSI, MACD, Bollinger Bands, Volume, ATR,
  OBV and Stochastic RSI are calculated on the candles of the selected timeframe.
- Each timeframe has its own default set of visible indicators, and the toggles are remembered per timeframe.
- Optional indicators are off by default and never count in a tally.

Screens / entry points:

- The chart screen: indicator list, chart overlays and lower panes.

### 4.4 Confluence

Prefix: CONF · Functionality: `docs/functionality/confluence.md`

Turns the indicators into a readable summary: a state per indicator and two tallies.

User stories:

- As the owner, I want each indicator to say whether it currently reads bullish, neutral or bearish so that I do not
  have to interpret every line myself.
- As the owner, I want trend and valuation counted separately so that a cheap-but-falling or expensive-but-rising
  market stays visible instead of cancelling out.
- As the owner, I want to see how to read each indicator and where it has failed so that I do not over-trust it.

Business rules:

- The Trend & Momentum tally counts five indicators: Bull Market Support Band, 200-week SMA, 50/200-day SMA cross,
  RSI and MACD.
- The Cycle Valuation tally counts five indicators: Pi Cycle Top, 2-Year MA Multiplier, Mayer Multiple, Fear & Greed
  Index and MVRV Z-score.
- The two tallies are shown side by side and are never added into one score.
- Tally membership is fixed. Hiding an indicator on the chart does not remove it from its tally.
- An indicator whose data is missing is "unavailable" and is left out of the counts.
- States use live values, including the forming candle, and are marked provisional until that candle closes.
- Bollinger Bands, Volume and the halving markers give context notes only. Optional indicators give no state.

Screens / entry points:

- The chart screen: confluence panel and the state shown beside each indicator.

## 5. Data model (conceptual)

There is no database. These entities exist only in the browser.

| Entity | Key fields | Relationships | Notes |
| ------ | ---------- | ------------- | ----- |
| Candle | open time (UTC), open, high, low, close, volume, timeframe | Weekly and monthly candles are derived from daily candles | Closed daily candles are cached; weekly and monthly are never stored |
| Sentiment point | date, value 0–100, classification | — | Fear & Greed Index, daily from 2018-02-01 |
| On-chain point | date, MVRV Z-score | — | Daily |
| Halving event | number, date, block height | — | Constants; the next one is an estimate |
| Indicator series | indicator, timeframe, time, values | Calculated from candles and the points above | Never stored; recalculated on load |
| Preference | selected timeframe, price scale per timeframe, visible indicators per timeframe | — | Stored in the browser only |

### 5.1 Data retention and deletion

Cached candles and preferences stay in the browser until the owner clears the site data. Nothing is stored anywhere
else. A cache written by an older version of the app is discarded and rebuilt.

### 5.2 Seed and reference data

Halving dates (UTC) and block heights: 2012-11-28 (210,000), 2016-07-09 (420,000), 2020-05-11 (630,000),
2024-04-20 (840,000). The next halving is at block 1,050,000. The power-law coefficients and every indicator
threshold in §4 are constants in the code.

## 6. Integrations and external services

All sources are free, need no key, and are called directly from the browser. Details and test results are in
`docs/research/btc-market-data-sources.md`.

| Service | Purpose | Auth | Sandbox available? | If it fails |
| ------- | ------- | ---- | ------------------ | ----------- |
| Bitstamp REST `GET https://www.bitstamp.net/api/v2/ohlc/btcusd/` | Daily BTC/USD candles from 2011-08-18; forming candle for polling | None | No; the public endpoint is used | With a cache: the cached chart is shown and marked stale. Without one: an error with Retry |
| Bitstamp WebSocket `wss://ws.bitstamp.net`, channel `live_trades_btcusd` | Live trades | None | No | Reconnect with backoff, and poll the REST endpoint meanwhile |
| alternative.me `GET https://api.alternative.me/fng/?limit=0` | Fear & Greed Index | None | No | The indicator is unavailable; everything else works |
| Bitview `GET https://bitview.space/api/series/mvrv_z/day1` | MVRV Z-score | None | No | The indicator is unavailable; everything else works |
| mempool.space `GET https://mempool.space/api/blocks/tip/height` | Block height for the next-halving estimate | None | No | The estimate is omitted; past halvings still show |

Recorded replacements, not built in the first release: Binance BTCUSDT (`data-api.binance.vision`) for candles and
live price, and the Coin Metrics Community API for the MVRV Z-score.

## 7. Non-functional requirements

### 7.1 Security and authentication

No authentication. The app holds no secrets and no keys. It only sends unauthenticated read requests to the public
sources in §6 and never sends data about the owner.

### 7.2 Privacy and compliance

N/A — the app holds no personal data. Preferences and cached candles stay in the owner's browser.

### 7.3 Performance and scale

One user. About 5,600 daily candles growing by one a day. Targets: first visit shows the chart within 5 seconds on
a broadband connection; later visits within 1.5 seconds; a timeframe switch within 300 ms; a live trade is on
screen within 1 second; indicators and tallies recalculate at most once per second.

### 7.4 Availability and backups

N/A — the app runs locally on demand and stores nothing that needs a backup. The cache can always be rebuilt from
the source.

### 7.5 Accessibility

Controls (timeframe, scale, toggles, info notes, retry) are operable by keyboard with a visible focus indicator and
have accessible names. Text and interface colours meet WCAG 2.2 AA contrast on the dark theme. States are never
conveyed by colour alone: every state also has a text label. The chart canvas itself is not screen-reader
accessible; the confluence panel carries the same reading as text.

### 7.6 Localisation

English only. Prices in USD with thousands separators and two decimals. Candle boundaries and chart dates are UTC.
"Last updated" times are shown in the browser's local time zone.

### 7.7 Supported browsers and devices

The current versions of Chrome and Edge on desktop, at a viewport of 1280 px wide or more. Narrower viewports
scroll horizontally and are not adapted.

### 7.8 Logging and monitoring

N/A — no logging service. Source failures are shown in the app's data status and written to the browser console.

## 8. Technology stack

### 8.1 Database

N/A — no database. The browser's IndexedDB holds the candle cache and `localStorage` holds preferences.

### 8.2 Backend API

N/A — no backend. Every source in §6 allows direct calls from the browser.

### 8.3 Frontend (web only)

- React with TypeScript, built with Vite as a client-rendered single page: the owner's choice, and enough for one
  screen with no server.
- TradingView Lightweight Charts 5.x, used directly without a wrapper: free (Apache-2.0), with native multi-pane
  support and a logarithmic scale. It requires the TradingView attribution.
- Indicator calculations written in-house as pure functions: the set needs only SMA, EMA, Wilder's RMA and a rolling
  standard deviation, and the cross-timeframe rules are custom in any case. `trading-signals` (MIT) is the reference
  for unit tests once those are allowed.
- State with React's own hooks and context; no state library.
- Styling with CSS Modules and design tokens taken from the mockup; no UI component library.
- Folder structure: `docs/react-folder-structure.md`.

### 8.4 Mobile (mobile only)

N/A — web only.

### 8.5 Hosting, environments, and deployment

Local only. The owner starts the app on their own machine with Node 24 and npm and opens it on `localhost`. There
is no staging or production environment, no CI/CD, and no secret to manage.

## 9. UI mockups

One mockup of the chart screen, drafted by Claude as an HTML file and approved by the owner before any client code
is written, stored in `docs/design-system/btc-pro/`. Direction: a dark trading-terminal look for desktop. There are
no brand assets.

## 10. Constraints and assumptions

- Everything must be free: data, libraries and hosting.
- The sources were tested on 2026-12-08 from a non-Australian connection. It is assumed they are reachable from the
  owner's connection in Australia; the first build chunk re-checks this.
- The sources are third-party services with no uptime promise. The exact response shape of the Bitview series was
  not verified and is confirmed in the first build chunk.
- Attribution duties: a link to TradingView for Lightweight Charts; the Fear & Greed Index source acknowledged
  beside its data; Bitview credited under CC BY 4.0.
- Volume is Bitstamp's own BTC volume, a small part of the whole market.
- The app informs and does not advise. Trend-following rules have modest academic support on Bitcoin; the cycle
  indicators are fitted to three or four past tops and have missed since. No indicator set guarantees results.
- Per `WORKFLOW.md`, no unit tests are written until the app is fully developed.

## 11. Open questions

| # | Question | Answer |
| - | -------- | ------ |
| 1 | Should the app combine the indicators into an overall reading? | Yes: the chart plus a confluence panel |
| 2 | How should the confluence panel add the indicators up? | Two tallies, Trend & Momentum and Cycle Valuation, never one score |
| 3 | Which frontend framework? | React with Vite, as a plain React library app, not Next.js or Angular |
| 4 | Where will the app run? | Local only |
| 5 | How is the mockup handled? | Claude drafts it and the owner approves it before client code |
| 6 | How should the price stay current? | Automatically, trade by trade like a trading platform, from a free stream |
| 7 | How much control over the indicators? | A curated set with show/hide toggles; parameters are not editable |
| 8 | Which price? | BTC/USD |
| 9 | Which indicator set? | The researched recommended set in §4.3 |
| 10 | Which extra feeds? | Fear & Greed Index and MVRV Z-score |
| 11 | Which screen and theme? | Desktop, dark theme only |

## 12. Glossary

| Term | Meaning |
| ---- | ------- |
| Timeframe | The period one candle covers: 1D, 1W or 1M |
| Candle | Open, high, low, close and volume for one period |
| Forming candle | The candle of the current period, which still changes with each trade |
| Closed candle | A candle whose period has ended; it no longer changes |
| SMA / EMA / RMA | Simple, exponential, and Wilder's moving average |
| Warm-up | The number of candles an indicator needs before its first value |
| Overlay | An indicator drawn on the price pane |
| Pane | A separate strip under the price chart that shares its time axis |
| Daily-defined / weekly-defined | An indicator calculated on daily or weekly closes whatever timeframe is shown |
| Native | An indicator calculated on the candles of the selected timeframe |
| State | An indicator's current reading: bullish, neutral, bearish or unavailable |
| Tally | The count of bullish, neutral and bearish states in one group |
| Confluence | Several independent indicators pointing the same way |
| Provisional | A state based on the forming candle, which can change until the candle closes |
| Bull Market Support Band | The zone between the 20-week SMA and the 21-week EMA |
| Pi Cycle Top | The 111-day SMA compared with twice the 350-day SMA |
| Mayer Multiple | Price divided by its 200-day SMA |
| MVRV Z-score | Market value minus realized value, divided by the standard deviation of market value |
| Fear & Greed Index | alternative.me's daily 0–100 sentiment index |
| Halving | The event every 210,000 blocks that halves the new-bitcoin reward |
