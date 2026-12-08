# Confluence

Prefix: CONF
Scope: the state of each indicator, the two tallies built from those states, the context notes, and the explanation shown for each indicator

The indicators themselves are defined in `indicators.md`. Evidence behind the readings:
`docs/research/btc-indicators-and-chart-libraries.md`.

### CONF-1 — Indicator states
Source: §4.4
Actor / preconditions: the owner; candles are loaded.
Behaviour:
- Each of the ten tally indicators has one state: **bullish**, **neutral**, **bearish** or **unavailable**.
- "Price" below is the latest price (the close of the forming daily candle).
- Rules:

  | Indicator | Bullish | Bearish | Neutral |
  | --------- | ------- | ------- | ------- |
  | Bull Market Support Band | Price above both the 20-week SMA and the 21-week EMA | Price below both | Price between them or on one of them |
  | 200-week SMA | Price above the average, and the average is higher than one week earlier | Price below the average | Otherwise |
  | 50/200-day SMA cross | 50-day SMA above 200-day SMA, and price above the 200-day SMA | 50-day SMA below 200-day SMA, and price below the 200-day SMA | Otherwise |
  | RSI (selected timeframe) | Above 50 | Below 50 | Exactly 50 |
  | MACD (selected timeframe) | MACD line above signal line | MACD line below signal line | Equal |
  | Pi Cycle Top | Never | 111-day SMA at or above twice the 350-day SMA | Otherwise |
  | 2-Year MA Multiplier | Price below the 730-day SMA | Price above five times the 730-day SMA | Otherwise |
  | Mayer Multiple | Below 0.8 | Above 2.4 | 0.8 to 2.4 |
  | Fear & Greed Index | 25 or lower | 75 or higher | 26 to 74 |
  | MVRV Z-score | Below 0 | Above 7 | 0 to 7 |

- RSI and MACD use the candles of the selected timeframe, so their state can differ between 1D, 1W and 1M. The
  other eight use their own daily or weekly data and have the same state on every timeframe.
- RSI also shows the flag "overbought" above 70 and "oversold" below 30. The flag does not change the state.
- An indicator is **unavailable** when its feed failed or it has no value yet.
- Each state is shown beside the indicator in the indicator list (IND-1) as a text label with a colour.
- In the Cycle Valuation group, bullish means historically cheap and bearish means historically overheated; this is
  stated in the panel.
Acceptance:
- For each indicator, the state shown agrees with the rule in the table when checked against the values in the
  chart legend.
- Switching timeframe can change only the RSI and MACD states.
- With the Fear & Greed feed blocked, its state reads "unavailable".
- Every state is readable as text, without relying on colour.
Edge & error cases:
- Fear & Greed and MVRV Z-score use their most recent published value, which can be a day or more old.
- Hiding an indicator on the chart does not change its state.

### CONF-2 — Trend & Momentum tally
Source: §4.4
Actor / preconditions: the owner; candles are loaded.
Behaviour:
- The confluence panel shows a "Trend & Momentum" tally for the selected timeframe over five indicators: Bull
  Market Support Band, 200-week SMA, 50/200-day SMA cross, RSI and MACD.
- It shows three counts, bullish, neutral and bearish, as numbers with labels and as a proportional bar, and names
  the indicators in each count.
- It is never added to the Cycle Valuation tally.
Acceptance:
- The three counts add up to the number of available indicators, five when all are available.
- The counts match the states shown in the indicator list.
- The tally's heading names the selected timeframe, for example "Trend & Momentum · 1W".
Edge & error cases:
- An unavailable indicator is left out of the counts and the tally reads, for example, "4 of 5 available".

### CONF-3 — Cycle Valuation tally
Source: §4.4
Actor / preconditions: the owner; candles are loaded.
Behaviour:
- The confluence panel shows a "Cycle Valuation" tally over five indicators: Pi Cycle Top, 2-Year MA Multiplier,
  Mayer Multiple, Fear & Greed Index and MVRV Z-score.
- It has the same form as the Trend & Momentum tally and is shown next to it.
- It is the same on every timeframe, and the panel says so.
- There is no combined score, no overall label, and no buy or sell wording anywhere in the panel.
Acceptance:
- The three counts add up to the number of available indicators, five when all are available.
- The counts are identical on 1D, 1W and 1M at the same moment.
- With the Fear & Greed and MVRV Z-score feeds blocked, the tally reads "3 of 5 available" and counts only the
  other three.
Edge & error cases:
- Pi Cycle Top can only be bearish or neutral, so the bullish count is at most four.

### CONF-4 — Context notes
Source: §4.4
Actor / preconditions: the owner; candles are loaded.
Behaviour:
- Under the tallies the panel shows notes that are not counted:
  - **Bollinger Bands** (selected timeframe): "stretched up" when the latest price is above the upper band,
    "stretched down" when it is below the lower band, otherwise "inside the bands". In addition "squeeze" when the
    band width, (upper − lower) ÷ middle, is the lowest of the last 125 bars.
  - **Volume** (selected timeframe): whether the last closed candle's volume was above or below its 20-bar average.
  - **Halving**: the number of days since the last halving and, when the block height is available (DATA-7), the
    estimated date of the next one and the days until it.
- Optional indicators (ATR, OBV, Stochastic RSI, Golden Ratio Multiplier, Power-law trend) have no note.
Acceptance:
- The Bollinger note agrees with the latest price and band values in the legend.
- The volume note agrees with the last closed candle's volume and the average in the legend.
- The halving note shows the days since 2024-04-20.
Edge & error cases:
- A note whose indicator has no value yet reads "not enough data".
- With the block height unavailable, the halving note shows only the days since the last halving.

### CONF-5 — Provisional until the candle closes
Source: §4.4
Actor / preconditions: the owner; the live price is updating.
Behaviour:
- States, tallies and notes are recalculated from live values at most once per second.
- The panel shows the line "Live — based on the forming candle; readings can change until it closes", with the
  time remaining until the selected timeframe's candle closes: 00:00 UTC for 1D, Monday 00:00 UTC for 1W, and the
  1st of the month 00:00 UTC for 1M.
- When the data is stale (DATA-8) the line is replaced by "Stale — last updated" and the time.
Acceptance:
- With the app left open, a state changes on its own when the price crosses its rule's level.
- The time remaining counts down and matches the selected timeframe.
- With the network disconnected for more than 60 seconds, the stale line appears.
Edge & error cases:
- When a candle closes, the countdown restarts for the next candle without a reload.

### CONF-6 — How to read each indicator
Source: §4.4
Changed by: CR 2026-12-08-soft-ui-and-indicator-hints.md, CR 2026-12-09-conf6-cycle-indicators.md
Actor / preconditions: the owner; the indicator list is shown.
Behaviour:
- Every indicator row has an info control.
- **Hint.** Hovering the info control, or moving keyboard focus to it, shows a short hint:
  - "What it does" and "Purpose", with the text of the hint table in the CR's Contract section, exactly as written
    there;
  - then the line "Click for details".

  The hint opens to the left of the indicator list, level with its row. It never covers the row's state label or
  toggle. It stays open while the pointer moves onto it, and closes when the pointer leaves, when focus moves away,
  or when Escape is pressed.
- **Full note.** Clicking the info control, or pressing Enter or Space on it, opens a note with four parts: what
  the indicator measures and its parameters, how its state or note is decided, its known weakness, and a link to its
  source.
  - The weakness text for the cycle indicators says that they are fitted to a small number of past tops. These are
    Pi Cycle Top, the 2-Year MA Multiplier, the Mayer Multiple, the MVRV Z-score and the Golden Ratio Multiplier.
    Fear & Greed, a sentiment index, is not one of them.
  - The Pi Cycle Top note says that it did not fire at the November 2021 high or in the 2024–25 rally.
- The panel carries one general line: "No indicator set guarantees results."
Acceptance:
- All eighteen indicators have a hint whose text equals the CR's Contract table, shown on hover and on keyboard
  focus and closed by Escape.
- All eighteen indicators have a note with the four parts.
- The hint and the note open and close with the keyboard as well as the pointer.
- At 1280 × 800 the hint of every row stays inside the screen and does not cover that row's state label or toggle.
- The general line is visible in the panel.
Edge & error cases:
- The hint and the note are available even when the indicator is hidden or unavailable.
