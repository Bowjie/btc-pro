# Market data

Prefix: DATA
Scope: loading, caching and live-updating BTC/USD candles and the extra feeds, and reporting the state of each source

Source details and tested request examples: `docs/research/btc-market-data-sources.md`.

### DATA-1 — Load daily BTC/USD history
Source: §4.1
Actor / preconditions: the owner opens the app; the browser can reach Bitstamp.
Behaviour:
- The app requests daily candles from `GET https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start=<unix seconds>`.
- With no cache, the first page starts at 1313625600 (2011-08-18 00:00 UTC) and each further page starts 1000 days
  later, until the current UTC day is covered. Pages may be requested in parallel.
- Each candle keeps its open time (UTC), open, high, low, close and volume in BTC.
- The candle of the current UTC day is the forming candle; every earlier candle is closed.
Acceptance:
- On a first visit the chart's earliest daily candle is 2011-08-18 with open 10.90 and close 10.90.
- The latest daily candle is the current UTC day.
- Consecutive daily candles are exactly one day apart with no gap, from 2011-08-18 to today.
- On 2026-12-08 this is 5,592 candles loaded in 6 requests; the count grows by one per day.
- The chart is visible within 5 seconds on a broadband connection.
Edge & error cases:
- Days with zero volume (30 in 2011, 3 in January 2015) are shown as flat candles and are not treated as gaps.
- A page that fails is retried up to 3 times with increasing delays; if it still fails, DATA-8 applies.
- A page that returns no candles ends the paging.

### DATA-2 — Build weekly and monthly candles
Source: §4.1
Actor / preconditions: daily candles are loaded (DATA-1).
Behaviour:
- A weekly candle covers Monday 00:00 UTC to the following Monday. A monthly candle covers a calendar month in UTC.
- Open is the open of the period's first daily candle, close is the close of its last, high and low are the highest
  high and lowest low, and volume is the sum.
- The week and the month that contain the current UTC day are forming candles and change with it.
- Weekly and monthly candles are built in the browser and never requested from a source.
Acceptance:
- The first weekly candle opens on Monday 2011-08-15 and is built from the four days 2011-08-18 to 2011-08-21.
- The first monthly candle is August 2011, built from 2011-08-18 to 2011-08-31.
- For any week or month, the candle's open, high, low, close and volume match the values aggregated from its daily
  candles.
- On 2026-12-08 there are 800 weekly and 185 monthly candles.
Edge & error cases:
- The first week and first month are partial and are still shown.
- At Monday 00:00 UTC and on the 1st at 00:00 UTC a new forming candle starts and the previous one becomes closed.

### DATA-3 — Cache closed candles in the browser
Source: §4.1
Actor / preconditions: the history has been loaded at least once in this browser.
Behaviour:
- Closed daily candles are stored in the browser's IndexedDB. The forming candle is never stored.
- On a later visit the app draws the chart from the cache, then requests only the candles from the last cached day
  onward (that day is fetched again and replaces the cached copy).
- The cache carries a version; a cache with a different version is discarded and the full history is loaded again.
Acceptance:
- On a second visit the browser's network log shows one candle request instead of six.
- On a second visit the chart is visible within 1.5 seconds.
- After the site data is cleared, the next visit loads the full history again and the chart is identical.
Edge & error cases:
- If IndexedDB is unavailable or a read fails, the app loads the full history and carries on without a cache.
- If the cache is more than 1000 days behind, the missing range is loaded in as many pages as it needs.
- If Bitstamp cannot be reached but a cache exists, the cached chart is shown and marked stale (DATA-8).

### DATA-4 — Live trade stream
Source: §4.1
Actor / preconditions: the history is loaded; the app is open.
Behaviour:
- The app connects to `wss://ws.bitstamp.net` and subscribes to the channel `live_trades_btcusd`.
- Each trade sets the forming daily candle's close to the trade price, raises its high or lowers its low when the
  price exceeds them, and adds the trade amount to its volume. The forming weekly and monthly candles follow.
- The screen is redrawn at most a few times per second, and a trade is visible within 1 second.
- At 00:00 UTC a new daily candle starts. The candle that just closed is fetched once from the REST endpoint,
  replaces the locally built one, and is added to the cache.
- If the stream closes, errors, or the server asks for a reconnect, the app reconnects with increasing delays of
  1, 2, 5, 10 and then 30 seconds.
- While the stream has been down for more than 10 seconds, the app polls
  `GET https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1` every 15 seconds and uses the returned
  forming candle.
- After a reconnect, and when the browser tab becomes visible again, the forming candle is fetched once from the
  REST endpoint so that trades missed in between are included.
Acceptance:
- With the app open and untouched, the header price and the last candle change on their own.
- The header price equals the price of the most recent trade received on the stream.
- With the WebSocket blocked, the status shows polling and the price still updates at least every 15 seconds.
- When the WebSocket is unblocked, the status returns to live without a reload.
- Across 00:00 UTC a new daily candle appears without a reload.
Edge & error cases:
- A trade message that cannot be parsed is ignored.
- If both the stream and polling fail, the last known price stays on screen and is marked stale (DATA-8).

### DATA-5 — Fear & Greed feed
Source: §4.1
Actor / preconditions: the app is open.
Behaviour:
- The app requests `GET https://api.alternative.me/fng/?limit=0` when it opens and then once an hour.
- Each point keeps its UTC date, its value from 0 to 100, and its classification text.
Acceptance:
- The latest value and classification shown in the app match the first element of the response.
- The series starts on 2018-02-01.
Edge & error cases:
- If the request fails or the response cannot be read, the Fear & Greed Index is unavailable (IND-14, CONF-1), the
  failure is listed in the data status (DATA-8), and the rest of the app works.
- A failed hourly refresh keeps the previous values.

### DATA-6 — MVRV Z-score feed
Source: §4.1
Actor / preconditions: the app is open.
Behaviour:
- The app requests the daily MVRV Z-score series from `GET https://bitview.space/api/series/mvrv_z/day1` when it
  opens and then once an hour.
- The series carries no dates: element 0 of the full series is 2009-01-01 and each further element is one day
  later. The app turns each value into a dated point.
Acceptance:
- The app holds one MVRV Z-score value per day, and the latest value shown matches the last element of the
  response.
- The date shown for the latest value is the date of that last element.
Edge & error cases:
- The latest value can be a day or more behind today; the app uses the most recent value and shows its date.
- If the request fails or the response cannot be read, the MVRV Z-score is unavailable (IND-15, CONF-1), the
  failure is listed in the data status (DATA-8), and the rest of the app works.

### DATA-7 — Block height for the next-halving estimate
Source: §4.1
Actor / preconditions: the app is open.
Behaviour:
- The app requests the current block height from `GET https://mempool.space/api/blocks/tip/height` when it opens.
- The next halving is at block 1,050,000. Its estimated date is now plus the remaining blocks times 10 minutes.
Acceptance:
- The estimated date equals the time of the request plus (1,050,000 − height) × 10 minutes, shown to the day.
Edge & error cases:
- If the request fails, the estimate is omitted and the past halvings still show (IND-13).
- If the height is 1,050,000 or more, no estimate is shown.

### DATA-8 — Data status and source failures
Source: §4.1
Changed by: CR 2026-12-08-status-connecting-offline.md
Actor / preconditions: the app is open.
Behaviour:
- The header shows one status with a text label, and never a dash:
  - **Connecting**: from the moment the app opens until the first live price arrives, from the stream or from
    polling, whether or not a cache exists.
  - **Live**: the trade stream is connected.
  - **Polling**: the stream is down and the price comes from polling.
  - **Reconnecting**: neither has delivered yet after a drop.
  - **Stale**: no price update has arrived for more than 60 seconds; the label includes the time of the last
    update in the browser's local time zone.
  - **Offline**: the price history could not be loaded and there is no cache (the error state of CHART-8). It
    stays until a Retry succeeds, and then becomes Connecting.
- Connecting looks like the Reconnecting status and Offline looks like the Stale status.
- Opening the status lists each source (candles, live price, Fear & Greed, MVRV Z-score, block height) with either
  "OK" or its failure and the time it happened.
- A Retry action requests every failed source again.
- Failures are also written to the browser console.
Acceptance:
- On opening the app the status reads Connecting, then Live once the first live price arrives.
- With every source reachable, the status reads Live and every source reads OK.
- With one optional feed blocked, the status still reads Live, that feed is listed as failed, and Retry requests it
  again.
- With the network disconnected for more than 60 seconds, the status reads Stale with the last update time.
- With a cache and no network, the status goes from Connecting to Stale after 60 seconds without a price.
- With Bitstamp blocked and no cache, the status reads Offline; after unblocking, Retry turns it to Connecting and
  then Live.
- The status is never a dash and is readable without relying on colour.
Edge & error cases:
- When candles cannot be loaded and there is no cache, the screen shows the error state of CHART-8 instead of a
  chart, and the status reads Offline.
- When candles cannot be refreshed but a cache exists, the chart shows the cached candles and the status reads
  Stale.
