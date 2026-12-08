# Indicators

Prefix: IND
Scope: the curated indicator set: how each indicator is calculated, where it is drawn on each timeframe, and the toggles that show or hide it

Sources for the formulas and the reasons for this set: `docs/research/btc-indicators-and-chart-libraries.md`. The
state each indicator contributes to the confluence panel is defined in `confluence.md` (CONF-1).

### IND-1 — Indicator list, toggles and reset
Source: §4.3
Actor / preconditions: the owner; the chart is shown.
Behaviour:
- The indicator list shows all eighteen indicators in four groups, in this order:
  - **Trend & Momentum**: Bull Market Support Band, 200-week SMA, 50/200-day SMA cross, RSI, MACD.
  - **Cycle Valuation**: Pi Cycle Top, 2-Year MA Multiplier, Mayer Multiple, Fear & Greed Index, MVRV Z-score.
  - **Context**: Bollinger Bands, Volume, Halving markers.
  - **Optional**: ATR, OBV, Stochastic RSI, Golden Ratio Multiplier, Power-law trend.
- Each row has the indicator's name, a toggle that shows or hides it on the chart, and an info control (CONF-6).
  Rows in the first two groups also show the indicator's state (CONF-1).
- Toggles are saved separately for each timeframe and restored on the next visit.
- Indicators that are on by default:

  | Timeframe | Overlays | Lower panes |
  | --------- | -------- | ----------- |
  | 1D | 50/200-day SMA cross, Bollinger Bands, 200-week SMA, Halving markers | Volume, RSI, MACD |
  | 1W | Bull Market Support Band, 200-week SMA, Pi Cycle Top, Halving markers | RSI, MACD, Mayer Multiple |
  | 1M | 200-week SMA, 2-Year MA Multiplier, Halving markers | RSI, MACD, Mayer Multiple |

  Everything else is off by default.
- A "Reset to defaults" control restores the default toggles on all three timeframes.
- Parameters cannot be changed.
Acceptance:
- On a first-ever visit each timeframe shows exactly the indicators in the table.
- Turning an indicator on or off changes the chart at once, affects only the selected timeframe, and survives a
  reload.
- "Reset to defaults" returns all three timeframes to the table.
- Hiding an indicator does not change either tally (CONF-2, CONF-3).
- Every toggle can be operated with the keyboard and has an accessible name.
Edge & error cases:
- The limit of four lower panes applies (CHART-6).
- An indicator whose feed is unavailable keeps its toggle and shows "unavailable" in place of its values.
- Saved toggles that cannot be read are replaced by the defaults.

### IND-2 — Calculation rules
Source: §4.3
Changed by: CR 2026-12-08-ind2-forming-period.md
Actor / preconditions: candles are loaded (DATA-1, DATA-2).
Behaviour:
- Every calculation uses closing prices unless its entry says otherwise.
- SMA(n) is the mean of the last n values. EMA(n) uses the factor 2 ÷ (n + 1) and starts from the SMA of the first
  n values. RMA(n), Wilder's average, uses the factor 1 ÷ n and starts from the SMA of the first n values. Standard
  deviation is the population standard deviation.
- An indicator has no value until it has enough candles (its warm-up), and its line starts at its first value.
- Three kinds of indicator:
  - **Native**: calculated on the candles of the selected timeframe. RSI, MACD, Bollinger Bands, Volume, ATR, OBV
    and Stochastic RSI.
  - **Daily-defined**: always calculated on daily candles. On 1W and 1M each bar shows the value at that bar's last
    daily candle. The 50/200-day SMA cross, Pi Cycle Top, 2-Year MA Multiplier, Mayer Multiple, Golden Ratio
    Multiplier, Power-law trend, Fear & Greed Index and MVRV Z-score.
  - **Weekly-defined**: always calculated on weekly candles. On 1D each day shows the value of the week that
    contains it, giving a line that steps each Monday. On 1M each bar shows the value of the week that contains the
    month's last day. The Bull Market Support Band and the 200-week SMA.
- A marker for an event on a given date is placed on the bar that contains that date.
- Values that depend on the forming candle are recalculated from live prices at most once per second.
- A value is final once the period it is taken from has closed:
  - a native value, when the bar's own candle closes;
  - a daily-defined value, when its daily candle closes;
  - a weekly-defined value, when its week closes (Monday 00:00 UTC).
  Final values never change.
- Until then it can change live, on earlier bars too:
  - on 1D, every day of the forming week shows the forming week's weekly-defined value;
  - on 1M, a month whose last day falls in the forming week shows that week's value until the week closes.
Acceptance:
- On 1W, the value of a daily-defined indicator on any closed weekly bar equals its 1D value on that week's Sunday.
- On 1D, a weekly-defined indicator has the same value on all seven days of a closed week, equal to its 1W value
  for that week.
- With the app left open, the right-most value of each visible indicator changes as the price changes.
- With the app left open, earlier bars change only while the period their value is taken from is still forming: on
  1D the days of the forming week, and on 1M a month whose last day falls in the forming week. All other bars never
  change.
Edge & error cases:
- Zero-volume flat candles are included in every calculation like any other candle.
- Where a division has a zero divisor, the entry of that indicator says what is shown.

### IND-3 — Bull Market Support Band
Source: §4.3
Actor / preconditions: weekly candles are loaded.
Behaviour:
- Weekly-defined. Two lines, the SMA(20) and the EMA(21) of weekly closes, with the area between them filled.
- Drawn on the price pane. On by default on 1W.
- The legend shows both values.
Acceptance:
- On 1W the band's first bar is the week of 2012-01-02 (the 21st weekly candle).
- On any closed week the SMA value equals the mean of the last 20 weekly closes.
- On 1D the band is a stepped zone that changes each Monday.
Edge & error cases:
- Before the 21st weekly candle nothing is drawn.

### IND-4 — 200-week SMA
Source: §4.3
Actor / preconditions: weekly candles are loaded.
Behaviour:
- Weekly-defined. One line: the SMA(200) of weekly closes.
- Drawn on the price pane. On by default on all three timeframes.
Acceptance:
- On 1W the line's first bar is the week of 2015-06-08 (the 200th weekly candle).
- On any closed week the value equals the mean of the last 200 weekly closes.
Edge & error cases:
- Before the 200th weekly candle nothing is drawn.

### IND-5 — 50/200-day SMA cross
Source: §4.3
Actor / preconditions: daily candles are loaded.
Behaviour:
- Daily-defined. Two lines: the SMA(50) and the SMA(200) of daily closes.
- A "golden cross" marker is placed where the 50-day line moves from below to above the 200-day line, and a "death
  cross" marker where it moves from above to below.
- Drawn on the price pane. On by default on 1D.
Acceptance:
- On 1D the 50-day line starts on 2011-10-06 and the 200-day line on 2012-03-04.
- Every crossing of the two lines has a marker of the right kind, and there is no marker elsewhere.
Edge & error cases:
- A day on which the two values are exactly equal is not a crossing; the marker is placed on the day the order
  actually changes.

### IND-6 — RSI
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. RSI = 100 − 100 ÷ (1 + RS), where RS is the RMA(14) of gains divided by the RMA(14) of losses, and a
  bar's gain or loss is the change of its close from the previous close.
- Drawn in its own pane with a fixed 0–100 scale and reference lines at 30, 50 and 70.
- On by default on all three timeframes.
Acceptance:
- The first value is on 2011-09-01 on 1D, the week of 2011-11-21 on 1W, and October 2012 on 1M (the 15th candle).
- Every value is between 0 and 100.
- The three reference lines are visible.
Edge & error cases:
- When the average loss is zero the RSI is 100. When the average gain is zero and the average loss is not, it is 0.

### IND-7 — MACD
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. MACD line = EMA(12) − EMA(26) of closes. Signal line = EMA(9) of the MACD line. Histogram = MACD line −
  signal line.
- Drawn in its own pane: two lines, a histogram whose bars are coloured by sign, and a zero line.
- On by default on all three timeframes.
Acceptance:
- The MACD line starts at the 26th candle. The signal line and histogram start at the 34th candle: 2011-09-20 on
  1D, the week of 2012-04-02 on 1W, and May 2014 on 1M.
- On every bar the histogram value equals the MACD value minus the signal value.
Edge & error cases:
- Between the 26th and 33rd candle only the MACD line is drawn.

### IND-8 — Bollinger Bands
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. Middle band = SMA(20) of closes. Upper and lower bands = middle band ± 2 × the standard deviation of the
  same 20 closes.
- Drawn on the price pane as three lines with the area between the outer bands lightly filled.
- On by default on 1D.
- Context only: it gives a note (CONF-4), not a state.
Acceptance:
- The first values are on 2011-09-06 on 1D, the week of 2011-12-26 on 1W, and March 2013 on 1M (the 20th candle).
- On every bar the upper band minus the middle band equals the middle band minus the lower band.
Edge & error cases:
- On 1W the middle band coincides with the SMA line of the Bull Market Support Band.
- When all 20 closes are equal the three bands coincide.

### IND-9 — Volume with 20-bar average
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. One bar per candle showing its volume in BTC on Bitstamp, coloured like its candle, and a line showing the
  SMA(20) of volume.
- Drawn in its own pane. On by default on 1D.
- Context only: it gives a note (CONF-4), not a state.
Acceptance:
- Each volume bar matches the candle's volume in the legend.
- The average line starts at the 20th candle.
- The pane's label says the volume is Bitstamp's.
Edge & error cases:
- Zero-volume candles show no bar.
- The forming candle's volume is partial and grows during the period.

### IND-10 — Pi Cycle Top
Source: §4.3
Actor / preconditions: daily candles are loaded.
Behaviour:
- Daily-defined. Two lines: the SMA(111) of daily closes, and twice the SMA(350) of daily closes.
- A "Pi Cycle cross" marker is placed where the 111-day line moves from below to at or above the doubled 350-day
  line.
- The legend shows both values and their ratio (111-day line ÷ doubled 350-day line) as a percentage.
- Drawn on the price pane. On by default on 1W.
Acceptance:
- On 1D the 111-day line starts on 2011-12-06 and the doubled 350-day line on 2012-08-01.
- With Bitstamp data, cross markers fall in April 2013, December 2013, December 2017 and April 2021, and there is
  none after April 2021 up to 2026-12-08.
- The ratio shown equals the first value divided by the second.
Edge & error cases:
- A cross from above to below has no marker.

### IND-11 — 2-Year MA Multiplier
Source: §4.3
Actor / preconditions: daily candles are loaded.
Behaviour:
- Daily-defined. Two lines: the SMA(730) of daily closes, and five times that value.
- Drawn on the price pane. On by default on 1M.
Acceptance:
- On 1D both lines start on 2013-08-16 (the 730th daily candle).
- On every bar the upper line is exactly five times the lower line.
Edge & error cases:
- The upper line is often far above the candles and may be outside the visible price range (CHART-1).

### IND-12 — Mayer Multiple
Source: §4.3
Actor / preconditions: daily candles are loaded.
Behaviour:
- Daily-defined. Value = daily close ÷ SMA(200) of daily closes.
- Drawn in its own pane with reference lines at 0.8, 1.0 and 2.4.
- On by default on 1W and 1M.
Acceptance:
- On 1D the line starts on 2012-03-04.
- On any day the value equals that day's close divided by the 200-day SMA shown by IND-5.
- The three reference lines are visible.
Edge & error cases:
- None beyond the warm-up.

### IND-13 — Halving markers
Source: §4.3
Actor / preconditions: candles are loaded.
Behaviour:
- A vertical line with a label marks each past halving on the bar that contains its date: 2012-11-28, 2016-07-09,
  2020-05-11 and 2024-04-20 (UTC).
- The next halving is not drawn on the chart. Its estimated date (DATA-7) is given as text in the context notes
  (CONF-4).
- On by default on all three timeframes.
- Context only.
Acceptance:
- On 1D the four lines are on the four dates.
- On 1W they are on the weeks of 2012-11-26, 2016-07-04, 2020-05-11 and 2024-04-15.
- On 1M they are on November 2012, July 2016, May 2020 and April 2024.
Edge & error cases:
- The lines span the price pane only.

### IND-14 — Fear & Greed Index
Source: §4.3
Actor / preconditions: the Fear & Greed feed is loaded (DATA-5).
Behaviour:
- Daily-defined, from 2018-02-01.
- A badge in the header always shows the latest value and its classification (for example "7 · Extreme Fear"), with
  the credit "alternative.me" beside it.
- The toggle controls an optional pane, off by default, with a fixed 0–100 scale and reference lines at 25 and 75.
Acceptance:
- The badge shows the latest value and classification from the feed.
- With the pane on, its line starts on 2018-02-01 and its values match the feed.
- The alternative.me credit is visible beside the badge, and beside the pane when it is on.
Edge & error cases:
- When the feed is unavailable the badge reads "Fear & Greed unavailable" and the pane, if on, is empty with the
  same text.
- Bars before 2018-02-01 have no value.

### IND-15 — MVRV Z-score
Source: §4.3
Actor / preconditions: the MVRV Z-score feed is loaded (DATA-6).
Behaviour:
- Daily-defined, taken as published by the feed: (market value − realized value) ÷ standard deviation of market
  value.
- Drawn in its own pane with reference lines at 0 and 7. Off by default.
- The legend shows the value and, when the latest value is older than the latest candle, the date of that value.
Acceptance:
- With the pane on, the latest value matches the last element of the feed.
- The two reference lines are visible.
Edge & error cases:
- When the feed is unavailable the pane, if on, is empty with the text "MVRV Z-score unavailable".
- Bars after the feed's latest date have no value.

### IND-16 — ATR
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. True range = the largest of: high − low, the absolute value of high − previous close, and the absolute
  value of low − previous close. ATR = RMA(14) of the true range.
- Drawn in its own pane. Off by default. No state and no note.
Acceptance:
- The line starts at the 14th candle and every value is zero or more.
Edge & error cases:
- The first candle's true range is its high − low.

### IND-17 — OBV
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. A running total that starts at 0 on the first candle. A candle that closes above the previous close adds
  its volume; one that closes below subtracts it; one that closes equal leaves the total unchanged.
- Drawn in its own pane. Off by default. No state and no note.
Acceptance:
- Between two consecutive bars the value changes by exactly the later bar's volume, with the sign of the change in
  close.
Edge & error cases:
- The value depends on the first candle of the history, so only its direction is meaningful.

### IND-18 — Stochastic RSI
Source: §4.3
Actor / preconditions: candles of the selected timeframe are loaded.
Behaviour:
- Native. Raw value = 100 × (RSI − lowest RSI of the last 14 bars) ÷ (highest RSI − lowest RSI of the last 14
  bars), using the RSI of IND-6. %K = SMA(3) of the raw value. %D = SMA(3) of %K.
- Drawn in its own pane with a fixed 0–100 scale, two lines (%K and %D), and reference lines at 20 and 80.
- Off by default. No state and no note.
Acceptance:
- Every value is between 0 and 100.
- On every bar %D equals the mean of the last three %K values.
Edge & error cases:
- When the highest and lowest RSI of the last 14 bars are equal, the raw value keeps its previous value.

### IND-19 — Golden Ratio Multiplier
Source: §4.3
Actor / preconditions: daily candles are loaded.
Behaviour:
- Daily-defined. Eight lines: the SMA(350) of daily closes, and that value multiplied by 1.6, 2, 3, 5, 8, 13 and
  21.
- Drawn on the price pane. Off by default. No state and no note.
Acceptance:
- On 1D all lines start on 2012-08-01.
- The ×2 line equals the doubled 350-day line of the Pi Cycle Top (IND-10).
Edge & error cases:
- The higher multiples are usually outside the visible price range (CHART-1).

### IND-20 — Power-law trend
Source: §4.3
Actor / preconditions: candles are loaded.
Behaviour:
- Daily-defined. One line: price = 10 ^ (−16.509 + 5.690 × log10(d)), where d is the number of days since
  2009-01-03.
- Drawn on the price pane. Off by default. No state and no note. Only the trend line is drawn; corridor bands are
  not part of this entry.
Acceptance:
- The value on 2020-01-01 is 9,907.65 and on 2024-01-01 is 57,923.79.
- On the logarithmic price scale the line is a smooth, gently flattening curve.
Edge & error cases:
- The line does not depend on price data and never changes for past dates.
