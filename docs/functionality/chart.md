# Chart

Prefix: CHART
Scope: the single chart screen: candlesticks, timeframe and scale controls, navigation, legend, lower panes, header, and the screen's loading, error and attribution elements

### CHART-1 — Candlestick chart
Source: §4.2
Actor / preconditions: the owner opens the app; candles are loaded (DATA-1, DATA-2).
Behaviour:
- The price pane shows BTC/USD candles for the selected timeframe, with one colour for candles that close at or
  above their open and another for candles that close below it.
- The time axis shows UTC dates. The price axis is on the right, in USD.
- A horizontal line with a price label marks the latest price.
- The forming candle is the right-most candle and changes with live trades (DATA-4).
- On opening a timeframe the visible range is the last 365 candles on 1D, the last 208 candles on 1W, and all
  candles on 1M.
- With automatic scaling, the price axis fits the candles in view. Indicator lines do not stretch it and may run
  off the top or bottom of the pane.
Acceptance:
- Each timeframe shows candles whose open, high, low and close match the data (checked through the legend,
  CHART-5).
- The right-most candle moves when the header price moves.
- On 1M with the 2-Year MA Multiplier shown, the candles still fill the pane's height and the ×5 line may be cut
  off.
Edge & error cases:
- Flat candles (open, high, low and close equal) are drawn as a horizontal tick.
- The chart resizes with the browser window down to 1280 px wide; below that the page scrolls horizontally.

### CHART-2 — Timeframe switch
Source: §4.2
Actor / preconditions: the owner; the chart is shown.
Behaviour:
- A control offers exactly three timeframes: 1D, 1W and 1M. One is always selected.
- Selecting a timeframe redraws the candles, every visible indicator, the panes and the confluence panel for that
  timeframe, using data already in the browser.
- The selection is saved and restored on the next visit. On a first-ever visit it is 1D.
Acceptance:
- The control shows 1D, 1W and 1M and nothing else, with the selected one marked.
- Switching completes within 300 ms and the network log shows no request caused by it.
- After a reload the previously selected timeframe is selected.
- The control can be operated with the keyboard.
Edge & error cases:
- If the saved value is missing or not one of the three, 1D is used.

### CHART-3 — Logarithmic and linear price scale
Source: §4.2
Actor / preconditions: the owner; the chart is shown.
Behaviour:
- A control switches the price pane between a linear and a logarithmic price scale.
- The default is linear on 1D and logarithmic on 1W and 1M.
- The choice is saved separately for each timeframe and restored on the next visit.
- The scale applies to the price pane only; lower panes are always linear.
Acceptance:
- On a first-ever visit 1D is linear, and 1W and 1M are logarithmic.
- On the logarithmic scale the distance from 100 to 1,000 on the price axis equals the distance from 1,000 to
  10,000.
- Changing the scale on one timeframe leaves the other two unchanged, and all three survive a reload.
Edge & error cases:
- If a saved value is missing or invalid, the timeframe's default is used.

### CHART-4 — Zoom, pan and reset
Source: §4.2
Actor / preconditions: the owner; the chart is shown.
Behaviour:
- The mouse wheel zooms the time axis around the pointer; dragging the chart pans it; dragging the price axis
  scales prices manually.
- A "Reset view" control returns to the timeframe's default visible range and automatic price scaling.
- Zoom and pan apply to every pane together, because the panes share the time axis.
- The visible range is not saved: switching timeframe or reloading returns to the default range.
Acceptance:
- Zooming out fully on 1D shows the first candle, 2011-08-18.
- After zooming and panning, "Reset view" restores the range described in CHART-1.
- Panning the price pane moves the lower panes by the same amount of time.
Edge & error cases:
- The chart cannot be panned so far that no candle is visible.

### CHART-5 — Crosshair and value legend
Source: §4.2
Actor / preconditions: the owner; the chart is shown.
Behaviour:
- Moving the pointer over any pane shows a vertical line through every pane at that bar, and a horizontal line with
  a value label in the pane under the pointer.
- The price pane's legend shows the bar's date, open, high, low, close, the change from open to close in percent,
  and volume in BTC.
- Each visible indicator has a legend line with its name and its value or values at that bar, in its line colour.
- When the pointer is outside the chart, the legends show the latest bar.
- Dates read "18 Aug 2011" on 1D, "Week of 15 Aug 2011" on 1W and "Aug 2011" on 1M.
- Prices and price-like values show two decimals with thousands separators; ratios and oscillators show two
  decimals.
Acceptance:
- Hovering the 1D bar of 2011-08-19 shows open 11.85, high 11.85, low 11.15, close 11.69.
- Hovering a bar shows a value for every visible indicator that has one at that bar.
- Moving the pointer away shows the latest bar's values, which change with live trades.
Edge & error cases:
- An indicator with no value at the hovered bar (before its warm-up, or before its data starts) shows a dash.

### CHART-6 — Lower panes
Source: §4.2
Actor / preconditions: the owner; at least one pane indicator is visible (IND-1).
Behaviour:
- Each visible pane indicator has its own pane under the price pane, sharing the time axis.
- Panes appear in this fixed order: Volume, RSI, MACD, Stochastic RSI, Mayer Multiple, MVRV Z-score, Fear & Greed,
  ATR, OBV.
- At most four lower panes are shown at once. While four are shown, the toggles of the other pane indicators are
  disabled with the text "Hide a pane first".
- The price pane keeps at least half of the chart's height. The owner can drag the line between two panes to resize
  them; sizes are not saved.
- Hiding the last pane indicator gives the whole height to the price pane.
Acceptance:
- Turning a pane indicator on adds its pane in the fixed order; turning it off removes the pane.
- With four panes shown, a fifth pane indicator cannot be turned on and its toggle explains why.
- With four panes shown the price pane is still at least half of the chart's height.
Edge & error cases:
- If the saved toggles ask for more than four panes, the first four in the fixed order are shown and the rest are
  turned off.

### CHART-7 — Header with live price
Source: §4.2
Actor / preconditions: the owner; candles are loaded.
Behaviour:
- The header shows "BTC/USD", the latest price, and the change since the open of the current UTC day in USD and in
  percent, with a sign and a colour for up or down.
- The header also holds the timeframe switch (CHART-2), the scale control (CHART-3), the Fear & Greed badge
  (IND-14) and the data status (DATA-8).
- The browser tab title shows the latest price followed by "BTC Pro".
Acceptance:
- The header price equals the close of the forming daily candle on every timeframe.
- The change equals the latest price minus the open of the current UTC day's candle, and the percentage is that
  change divided by the open.
- The tab title's price follows the header price.
Edge & error cases:
- Before the first price arrives, the price and change show a dash.
- When the data is stale (DATA-8), the price stays on screen and the status says so.

### CHART-8 — Loading and error states
Source: §4.2
Actor / preconditions: the owner opens the app.
Behaviour:
- While the first history load is running and no cache exists, the chart area shows a loading state with the text
  "Loading price history" and the number of pages loaded out of the total.
- With a cache, the chart is drawn from it at once and no loading state is shown.
- If candles cannot be loaded and there is no cache, the chart area shows an error naming the source ("Could not
  load price history from Bitstamp") and a Retry button that starts the load again.
- If only an optional feed fails, the chart is shown normally and the affected indicator is marked unavailable.
Acceptance:
- On a first visit the loading state appears and is replaced by the chart.
- With Bitstamp blocked and no cache, the error and Retry appear; unblocking and pressing Retry shows the chart.
- With only alternative.me blocked, the chart loads and the Fear & Greed Index is marked unavailable.
Edge & error cases:
- Retry can be pressed repeatedly; a new attempt does not start while one is running.

### CHART-9 — Attribution, disclaimer and layout at 1280 × 800
Source: §4.2
Changed by: CR 2026-12-09-chart9-layout-1280.md
Actor / preconditions: the owner; the app is open.
Behaviour:
- The chart shows the TradingView attribution logo, which links to tradingview.com.
- A footer always shows: "Price data: Bitstamp", "Fear & Greed Index: alternative.me" as a link, "MVRV Z-score:
  Bitview (CC BY 4.0)" as a link, and "Block height: mempool.space".
- The footer also shows: "For personal information only. Not financial advice. Indicators describe the past and
  guarantee nothing."
- The alternative.me credit is repeated beside the Fear & Greed badge or pane (IND-14).
Acceptance:
- The attribution logo, each source credit and the disclaimer are visible without scrolling at 1280 × 800.
- At 1280 × 800 the header, the chart, the confluence panel, the indicator list and the footer do not overlap, and
  none of them is cut off.
- Each link opens the named site in a new tab.
Edge & error cases:
- The credits and the disclaimer stay visible in the loading and error states.
- At an extreme price (for example 900,000.00 and +89,900.00 %) with the status "Stale — last updated <time>", the
  header is no wider than the page at 1280 × 800. Only the words "Fear & Greed" in the badge shrink and end in "…".
  The Fear & Greed value, the alternative.me credit, the price, the change, the timeframe and scale controls, and the
  status pill stay whole and do not overlap. At realistic prices nothing is shortened.
