# Research — Bitcoin indicator set and chart libraries

Checked: 2026-12-08. Labels: **V** verified against the primary source that day, **C** claimed by a secondary
source, **I** inferred.

## Question

Which free indicators should a personal Bitcoin chart show on the 1 month, 1 week and 1 day timeframes so that they
work together as a confluence set, and which free libraries should draw the chart and calculate them?

## Context and constraints

- Personal, single-user web app; free and open-source components only.
- "Free indicators" means public formulas available without a subscription. Nothing proprietary or closed.
- The set is curated: one or two indicators per category, not a library of toggles.

## Evidence quality

No indicator set guarantees results. The support behind each claim is uneven:

| Claim | Evidence | Label |
| --- | --- | --- |
| Trend-following rules have some predictive power on BTC | Gerritsen et al. 2020: seven trend indicators, 2010–2019; trading-range breakout beat buy-and-hold on bootstrapped Sharpe | V (abstract) |
| Simple rules can beat buy-and-hold out of sample after costs | Deprez & Frömmel 2024: 75,360 rules with multiple-hypothesis correction | V (abstract) |
| Moving-average rules (5–100 day) predict BTC returns | Detzel, Liu, Strauss, Zhou, Zhu 2021 | C |
| Counter-evidence | A study of about 15,000 rules found no out-of-sample predictability for Bitcoin | C |
| Pi Cycle Top | CoinGlass: the windows "were chosen by fitting past cycle tops"; no cross at the November 2021 high or in the 2024–25 rally | V |
| Power law | arXiv 2611.13962: "a good fit is weak evidence" | V (abstract) |
| 200-week SMA as a "floor" | 58 of 697 weekly closes were below it, including 30 weeks in 2022–23 and a run from 2026-11-15 | C |
| RSI 70/30, MACD crosses, Bollinger tags, Bull Market Support Band | Convention and popularity; no BTC-specific higher-timeframe test found | I |

Two consequences for the design:

1. **Do not sum everything into one score.** Trend and valuation indicators disagree by design in a bear market, so
   they are tallied in two separate groups.
2. **Build weekly and monthly candles from daily UTC candles.** Exchanges disagree on the week boundary (Kraken's
   weekly bars open on Thursday), while the weekly conventions assume Monday-to-Sunday weeks.

## Recommended set

Shared formulas: SMA(n) is the mean of the last n closes. EMA(n) uses α = 2/(n+1), seeded with SMA(n). Wilder's
RMA(n) uses α = 1/n, seeded with SMA(n). EMA- and RMA-based values need roughly 3–5× the period before they match
other platforms closely (I).

### Trend and momentum

| Indicator | Formula and defaults | Drawn | Timeframes | First value after | Bullish / bearish / neutral | Weakness | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bull Market Support Band | SMA(20) and EMA(21) of weekly closes, filled between | Overlay | Weekly-defined | 21 weeks | Price above both / below both / inside the band | Community convention, no formal test; whipsaws at regime changes | TradingView open script (V) |
| 200-week SMA | SMA(200) of weekly closes | Overlay | Weekly-defined | 200 weeks | Price above and average rising / price below | Broken in 2022–23 and 2026; very slow | Adler chart page (C) |
| 50/200-day SMA cross | SMA(50) and SMA(200) of daily closes | Overlay | Daily-defined | 200 days | 50 above 200 and price above 200 / 50 below 200 and price below 200 / mixed | Late; whipsaws in ranges | StockCharts (V) |
| RSI | 100 − 100/(1+RS), RS = RMA(gains,14) ÷ RMA(losses,14) | Own pane, 0–100 | Native | 15 bars | Above 50 / below 50; above 70 and below 30 are extremes, not reversals | Stays overbought for months in bull runs | TradingView (V), Wilder |
| MACD | EMA(12) − EMA(26); signal EMA(9); histogram = MACD − signal | Own pane | Native | 34 bars | MACD above signal / below signal | Lagging; unbounded | StockCharts (V), Appel |
| Bollinger Bands | SMA(20) ± 2 × 20-period standard deviation | Overlay | Native | 20 bars | No direction: stretched up, stretched down, squeeze | Bollinger: tags are "not signals" | StockCharts (V) |
| Volume + SMA(20) | Bar volume coloured by close ≥ open, plus 20-bar average | Own pane | Native | 20 bars | Confirmation only | Single-exchange volume is a small slice of the market | Convention (I) |

### Cycle valuation

These are defined on daily closes. On weekly and monthly charts they are calculated on daily closes and plotted at
each bar's last daily close.

| Indicator | Formula | Drawn | First value after | Reading | Weakness | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Pi Cycle Top | SMA(111) vs 2 × SMA(350) | Overlay, two lines plus cross marker | 350 days | Bearish when the 111 line is at or above the doubled 350 line; otherwise neutral; never bullish | Fired near the 2013, 2017 and April 2021 highs, missed November 2021 and 2024–25 | CoinGlass (V); Philip Swift (C) |
| 2-Year MA Multiplier | SMA(730) and 5 × SMA(730) | Overlay, two lines | 730 days | Below the 2-year average bullish; above ×5 bearish; between neutral | The upper line may never be reached again as cycles flatten | blockchain.com (V); Swift (C) |
| Mayer Multiple | Close ÷ SMA(200) | Own pane, lines at 0.8, 1.0, 2.4 | 200 days | Below 0.8 bullish; above 2.4 bearish | 2.4 comes from unpublished simulations; peaks shrink each cycle | Glassnode (C) |
| Halving markers | 2012-11-28, 2016-07-09, 2020-05-11, 2024-04-20; next at block 1,050,000 | Vertical lines | None | Context only | Four data points | Several sites (C) |
| Fear & Greed Index | alternative.me, 0–100, daily | Badge, optional pane | Data from 2018-02-01 (V) | 25 or lower contrarian bullish; 75 or higher contrarian bearish | Composite of volatility, momentum, social and dominance; attribution mandatory | alternative.me (V) |
| MVRV Z-score | (market cap − realized cap) ÷ standard deviation of market cap | Own pane | On-chain feed | Below 0 bullish; above 7 bearish (conventional zones) | Needs a second feed; peaks have shrunk each cycle | Convention (I); feed in `btc-market-data-sources.md` |

### Available but off by default

| Indicator | Formula and defaults | Drawn | Why off |
| --- | --- | --- | --- |
| ATR | RMA(14) of true range | Own pane | Volatility only, no direction (V, StockCharts) |
| OBV | Running total: add volume on up closes, subtract on down closes | Own pane | Absolute value is meaningless; depends on one exchange's volume (V, StockCharts) |
| Stochastic RSI | (RSI − min) ÷ (max − min) over 14; %K = SMA 3, %D = SMA 3 | Own pane | TradingView warns of "more bad signals as well as the good ones" (V); partly duplicates RSI |
| Golden Ratio Multiplier | SMA(350) × 1.6, 2, 3, 5, 8, 13, 21 | Overlay | Shares the 350-day line with Pi Cycle; tops assigned in hindsight (C) |
| Power-law trend | log10(price) = −16.509 + 5.690 × log10(days since 2009-01-03) | Overlay | Contested statistically; coefficients from a community script (C); no verified source for corridor bands |

Golden Ratio Multiplier sources (checked 2026-12-09):

- **App link**: https://www.lookintobitcoin.com/charts/golden-ratio-multiplier/ — live chart on Look Into Bitcoin,
  Philip Swift's site. https://www.bitcoinmagazinepro.com/charts/golden-ratio-multiplier/ answers 301 to this URL.
  Page title "The Golden Ratio Multiplier | Look Into Bitcoin" (V); the chart is client-rendered and was not read.
- **Original**: https://medium.com/@positivecrypto/the-golden-ratio-multiplier-c2567401e12a — Philip Swift, "The
  Golden Ratio Multiplier", Medium, 2019-06-17. Returned 403 to an automated fetch; date and method from a TradingView
  repost that links to it (C).

### Considered and rejected

- **EMA ribbon**: many lines carrying one piece of information; duplicates the moving averages above.
- **Ichimoku**: five lines and a cloud dominate the price pane; its trend read duplicates the moving averages.
- **Supertrend**: another trend-state line; TradingView notes it "generates false signals" (V).
- **Bollinger Band Width**: the squeeze flag is derived from the bands instead of spending a pane.
- **Anchored VWAP**: needs a user-chosen anchor and intraday volume.
- **CMF and MFI**: more volume oscillators with the same single-exchange weakness as OBV.
- **Rainbow chart**: no scientific basis by its author's own statement, and already refitted once (V).
- **Realized price, NUPL, Puell Multiple, hash ribbons**: further on-chain metrics; MVRV Z-score is the one chosen.

### Default layout

| Timeframe | Overlays on by default | Lower panes |
| --- | --- | --- |
| 1D | 50-day and 200-day SMA, Bollinger Bands, 200-week SMA, halving markers | Volume, RSI, MACD |
| 1W | Bull Market Support Band, 200-week SMA, Pi Cycle pair, halving markers | RSI, MACD, Mayer Multiple |
| 1M | 200-week SMA, 2-year MA and ×5, halving markers | RSI, MACD, Mayer Multiple |

Log price scale by default on 1W and 1M.

## Chart libraries

| Library | Latest (date) | Licence | Size (min / gzip) | Fit |
| --- | --- | --- | --- | --- |
| **Lightweight Charts** | 5.3.0 (2026-11-10) | Apache-2.0 plus attribution | 194.9 kB / 61.9 kB | Best fit |
| KLineChart | 10.1.1 (2026-11-16) | Apache-2.0 | 228.8 kB / 58.8 kB | 27 built-in indicators, but defaults follow other market conventions (RSI 6/12/24) |
| TradingView Advanced Charts | Private repo | Proprietary | n/a | **Not eligible**: licences are not provided "for personal use, hobbies, studies, or testing" (V) |
| Apache ECharts | 6.1.0 (2026-05-19) | Apache-2.0 | 1.11 MB / 368 kB | General-purpose; financial interaction needs hand configuration |
| Highcharts Stock | 13.1.1 (2026-09-20) | Proprietary, free personal use | 278 kB / 102 kB | Not open-source |
| DXcharts Lite | 2.7.39 (2026-10-08) | MPL-2.0 | Not measured | Viable alternative; features not examined |
| amCharts 5 | 5.25.1 (2026-12-07) | Free "linkware" | Not measured | Mandatory logo; not open-source |

Lightweight Charts details (V unless marked):

- **Attribution**: include the NOTICE text and a link to tradingview.com. The `attributionLogo` option (default
  `true`) satisfies the link requirement.
- **Panes**: native since v5 through `addSeries(definition, options, paneIndex)`; panes share the time scale.
- **Log scale**: `PriceScaleMode.Logarithmic`.
- **Markers and drawings**: `createSeriesMarkers`; the repository's plugin examples include a vertical line and a
  bands indicator, which are examples to copy, not npm exports (I).
- **Modules**: ESM-only, ES2020.
- **No built-in indicators.**
- **React**: official tutorial; `lightweight-charts-react-components` 2.8.1 supports v5, but one component around
  `createChart` is enough.

## Indicator calculation

| Option | Latest (date) | Licence | Notes |
| --- | --- | --- | --- |
| **Write our own** | n/a | n/a | The whole set reduces to SMA, EMA, RMA and a rolling standard deviation |
| **trading-signals** | 8.4.1 (2026-11-22) | MIT | TypeScript, zero dependencies; RSI uses Wilder smoothing (V); checked against Tulip Indicators |
| lightweight-charts-indicators | 0.28.1 (2026-12-04) | MIT, ports keep their script licences | 1,700+ ports, 69 MB unpacked; the opposite of a curated set |
| indicatorts | 2.6.2 (2026-12-01) | MIT | "No longer actively developed" (V) |
| @debut/indicators | 2.0.1 (2026-05-16) | GPL-3.0 | Copyleft |
| technicalindicators | 3.1.0 (2020-03-16) | MIT | Abandoned; rounds RSI to 2 decimals (V) |
| talib.js / talib-web | 2020–2021 | BSD-3 | Stale WASM ports |

The Bitcoin-cycle indicators are custom whichever library is used: none of the libraries covers Pi Cycle, Mayer,
the 2-Year MA Multiplier or the Golden Ratio Multiplier (V for `trading-signals`).

## Recommendation

- **Chart**: Lightweight Charts 5.x, used directly without a wrapper. The trade-off is that every indicator value
  is supplied by the app and the TradingView attribution must be shown.
- **Indicators**: an in-house module. Only four primitives are needed, the cross-timeframe sampling is custom
  anyway, and seeding stays under our control. Use `trading-signals` as the reference in unit tests once they are
  allowed.
- Choose KLineChart instead only if built-in indicators matter more than ecosystem size; its defaults would still
  need changing and the cycle indicators would still be custom.

## Risks and unknowns

- The cycle tools are fitted to three or four historical tops. The app must say so next to them.
- The MVRV Z-score thresholds (0 and 7) and the Mayer thresholds (0.8 and 2.4) are conventions, not tested rules.
- Philip Swift's original articles could not be read (client-rendered or blocked pages), so those definitions rest
  on secondary sources.
- The power-law coefficients come from a community script and were not checked against the original paper.

## Sources (accessed 2026-12-08)

Charting and libraries:

- https://registry.npmjs.org/ (versions, dates, licences) and https://bundlephobia.com/api/size (sizes)
- https://tradingview.github.io/lightweight-charts/docs/release-notes
- https://github.com/tradingview/lightweight-charts
- https://tradingview.github.io/lightweight-charts/docs/api/interfaces/IPaneApi
- https://tradingview.github.io/lightweight-charts/docs/api/enumerations/PriceScaleMode
- https://tradingview.github.io/lightweight-charts/examples/panes/multiple-panes
- https://www.tradingview.com/free-charting-libraries/
- https://github.com/klinecharts/KLineChart
- https://shop.highcharts.com/license-eula
- https://github.com/devexperts/dxcharts-lite
- https://github.com/bennycode/trading-signals
- https://github.com/anandanand84/technicalindicators
- https://github.com/cinar/indicatorts, https://github.com/debut-js/Indicators, https://github.com/deepentropy/lightweight-charts-indicators

Indicators:

- https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/
- https://www.tradingview.com/support/solutions/43000502344-macd-moving-average-convergence-divergence/
- https://www.tradingview.com/support/solutions/43000502333-stochastic-rsi-stoch-rsi/
- https://www.tradingview.com/support/solutions/43000634738-supertrend/
- https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/bollinger-bands
- https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential
- https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-moving-average-convergence-divergence-oscillator
- https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-true-range-atr-and-average-true-range-percent-atrp
- https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/on-balance-volume-obv
- https://www.coinglass.com/pro/onchain/bitcoin-pi-cycle-top-moving-average-signal
- https://www.tradingview.com/script/elqHbZ9a-Pi-Cycle-Top-Indicator
- https://www.blockchain.com/en/explorer/charts/2y-moving-average
- https://www.tradingview.com/script/5Cm4VgCD-Bull-Market-Support-Band-20W-SMA-21W-EMA
- https://axeladlerjr.com/charts/bitcoin-200-week-moving-average/
- https://www.blockchaincenter.net/en/bitcoin-rainbow-chart/
- https://alternative.me/crypto/fear-and-greed-index/
- https://studio.glassnode.com/charts/mayer-multiple
- https://arxiv.org/abs/2611.13962
- https://research-portal.uu.nl/en/publications/the-profitability-of-technical-trading-rules-in-the-bitcoin-marke/
- https://econpapers.repec.org/RePEc:eee:reveco:v:93:y:2024:i:pb:p:858-874
- https://ideas.repec.org/a/bla/finmgt/v50y2021i1p107-137.html
- https://link.springer.com/article/10.1007/s10479-019-03357-1
