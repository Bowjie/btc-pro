# Research — free Bitcoin market-data sources

Checked: 2026-12-08. Labels: **[V]** verified by a live request that day, **[D]** documented in official docs,
**[I]** inferred. All requests left from a Singapore network edge, not an Australian IP, so access from Australia is
inferred, not verified.

## Question

Which free data sources can a browser-only, personal web app use to chart BTC on the 1 day, 1 week and 1 month
timeframes, with a live price and optional sentiment and on-chain data?

## Context and constraints

- Personal, single-user app with no login; everything must be free with no paid plan.
- Preferably no backend: the browser calls the source directly, so the source must send CORS headers.
- Long history matters: the 200-week SMA needs 3.8 years of candles before its first value, and monthly RSI and
  MACD need 15 and 34 monthly candles.
- Needs open, high, low, close and volume at daily resolution; weekly and monthly may be aggregated in the browser.

## Candidates compared

| Source (pair) | Earliest daily candle | Native 1d / 1w / 1M | Max per request; full daily history | Key and limits | CORS from `http://localhost:5173` | Volume |
| --- | --- | --- | --- | --- | --- | --- |
| **Bitstamp** (BTCUSD) | 2011-08-18 [V] | 1d only; the largest step is 3 days [V] | 1000 [V]; 6 requests | No key; 400 req/s and 10,000 per 10 min [D] | `*` on OHLC; preflight 204 [V] | Base BTC, single exchange |
| **Binance** (BTCUSDT) | 2017-08-17 [V] | 1d, 1w (Monday 00:00 UTC), 1M (1st, UTC) [V] | 1000 [D]; 4 requests [V] | No key; 6000 weight/min per IP [V] | `*` on `api.binance.com` and `data-api.binance.vision` [V] | Base BTC and quote USDT |
| **Kraken** (XBTUSD) | Daily: last 720 candles only. Weekly: 2013-10-03 [V] | 1d, 1w (opens Thursday 00:00 UTC) [V] | 720, no paging to older data [D][V] | No key | Reflects the origin [V] | Base BTC |
| **Coinbase Exchange** (BTC-USD) | 2015-07-20 [V] | 1d only [V] | 300 per request [D][V]; about 14 requests | No key | `*` [V] | Base BTC |
| **Bitfinex** (tBTCUSD) | 2013-03-31 [V] | 1D, 1W, 1M [D] | 10000 [D] | No key; 30 req/min [D] | No header, so a proxy would be required [V] | Base BTC |
| **CoinGecko** public | Last 365 days only [V] | 4-day candles beyond 30 days, no volume [D] | n/a | Key optional | `*` [V] | Unsuitable |
| **CryptoCompare / CoinDesk Data** | Not testable | n/a | n/a | 401, key required [V] | n/a | Unsuitable without signup |
| **Coin Metrics** `PriceUSD` | 2010-07-18 [V] | Daily close only [V] | 10000 [V] | No key | `*` [V] | None |
| **Bitview** `price_ohlc` | 2010-08-16 [V] | day1, week1, month1 [V] | Whole series in one request [V] | No key [D] | `*` [V] | No volume; values differ from Bitstamp |
| **Yahoo** BTC-USD | 2014-09-17 [V] | n/a | One request | Unofficial | No header [V] | Aggregated USD volume |
| **Stooq** CSV | Not reachable | n/a | n/a | n/a | Browser challenge, no CORS [V] | Unsuitable |

Bitstamp data quality: no missing days; 33 days have zero volume (30 in 2011, 3 in January 2015) and appear as flat
candles [V]. The `start` parameter returns candles within `start + limit × step`, so a start well before 2011-08-18
with a small limit returns an empty list [V].

## Sentiment and on-chain sources

| Source | What it gives | History | Key and limits | CORS | Terms |
| --- | --- | --- | --- | --- | --- |
| **alternative.me** | Fear & Greed value and label | 2018-02-01, daily [V] | None stated | `*` [V] | The source must be acknowledged prominently [D] |
| **Bitview (BRK)** | MVRV, MVRV Z, realized price, NUPL, Puell, hash rate | Daily from 2009-01-01 [V] | No key; fetch one series per request, a six-series bulk call was refused [V][D] | `*` [V] | CC BY 4.0 with credit; no uptime promise [D] |
| **Coin Metrics Community** | MVRV, market cap, supply, issuance USD, hash rate, price | 2009–2010 onward; MVRV lags about two days [V] | No key | `*` [V] | CC BY-NC 4.0 [V] |
| **mempool.space** | Tip height, difficulty, hash rate | Hash rate from 2009 [V] | No key; limits not found | `*` [V] | Not found |
| **blockchain.com charts** | Market price, hash rate, miner revenue | 2009 onward [V] | No key | `*` only with `&cors=true` [V] | No MVRV chart (404) [V] |
| **bitcoin-data.com** | MVRV Z and similar | Free tier is the last 4 years [D] | 10 req/hour, 15/day [V] | `*` [V] | Free data is delayed 7 days [V]. Not recommended |

## Recommendation

1. **Candles: Bitstamp BTC/USD daily**, with weekly and monthly candles aggregated in the browser (weeks open Monday
   00:00 UTC, months are calendar months in UTC). It is the deepest browser-callable exchange series, so no splice
   of two sources is needed: 5,592 daily candles on 2026-12-08, loaded in 6 requests [V].
2. **Live price: Bitstamp WebSocket** `wss://ws.bitstamp.net`, channel `live_trades_btcusd`. No auth; the handshake
   with a localhost origin succeeded and trades arrived [V]. Fallback: poll the OHLC endpoint with `limit=1`, which
   returns the forming candle [V]. Do not call `/api/v2/ticker/btcusd/` from the browser: its CORS header was
   inconsistent [V].
3. **Sentiment: alternative.me Fear & Greed**, with the required attribution beside the data.
4. **On-chain: Bitview `mvrv_z`** as the ready-made MVRV Z-score series. Replacement if Bitview disappears: Coin
   Metrics Community `CapMVRVCur` and `CapMrktCurUSD`, deriving realized cap = market cap ÷ MVRV and
   MVRV Z = (market cap − realized cap) ÷ running standard deviation of market cap [I].
5. **Halvings**: past dates are constants; the next one (block 1,050,000) is estimated from
   `https://mempool.space/api/blocks/tip/height` [V].
6. **No backend proxy is needed** for any recommended source.

Fallback candle source if Bitstamp ever fails: Binance BTCUSDT via `data-api.binance.vision`. If spliced onto
Bitstamp, splice at 2020-01-01 or later, where daily closes differ by a median of 0.03–0.08% per year (2017: 0.47%
median, worst day 9.0%) [V]. Volumes are not comparable: Binance's is about 10× Bitstamp's [V].

## Example requests

Bitstamp daily candles, paging forward 1000 days at a time from the first candle:

```
GET https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start=1313625600
{"data":{"pair":"BTC/USD","ohlc":[
  {"timestamp":"1313625600","open":"10.90","high":"10.90","low":"10.90","close":"10.90","volume":"0.48990826"},
  {"timestamp":"1313712000","open":"11.85","high":"11.85","low":"11.15","close":"11.69","volume":"1.92657814"}, ...]}}
```

Bitstamp forming candle (polling fallback):

```
GET https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1
```

Bitstamp live trades:

```
wss://ws.bitstamp.net
send: {"event":"bts:subscribe","data":{"channel":"live_trades_btcusd"}}
recv: {"event":"bts:subscription_succeeded","channel":"live_trades_btcusd","data":{}}
recv: {"data":{"id":694678979,"timestamp":"1796697767","amount":0.00062227,"price":47213.49,"type":1,...},"channel":"live_trades_btcusd","event":"trade"}
```

Fear & Greed, full history (about 305 KB):

```
GET https://api.alternative.me/fng/?limit=0
{"name":"Fear and Greed Index","data":[{"value":"7","value_classification":"Extreme Fear","timestamp":"1796688000","time_until_update":"76929"}, ...],"metadata":{"error":null}}
```

Bitview MVRV Z-score (arrays carry no timestamps; index 0 is 2009-01-01, and `start` is the index of the first
element returned):

```
GET https://bitview.space/api/series/mvrv_z/day1
bulk form seen in testing: [{"version":3623845223,"index":"day1","type":"Float","start":6549,"end":6551,"data":[-0.12572491,-0.1557981]}]
```

Block height:

```
GET https://mempool.space/api/blocks/tip/height
979227
```

Binance fallback:

```
GET https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&startTime=0&limit=1000
wss://data-stream.binance.vision/ws/btcusdt@kline_1d
```

## Risks and unknowns

- **Australian access is unverified.** Run the same requests once from the owner's connection.
- **Bitstamp CORS depends on its CDN.** The OHLC endpoint returned `*` on every test, but the ticker endpoint was
  inconsistent. Cache closed candles locally and keep Binance as the recorded fallback.
- **Bitstamp's early history is thin.** 2011 has very low volume and 30 flat days. Volume is one exchange's BTC
  volume, not market-wide.
- **No source gives OHLCV before 2011-08.** Earlier data is close-only.
- **Bitview promises no uptime**, and its methodology and the exact single-series response shape were not verified.
  Its price candles are not an exchange series; use it for on-chain metrics only.
- **Coin Metrics may wind down its free tier**: its docs now redirect to a login page and its CSV archive stopped in
  May 2026. The API worked on the check date.
- **Unconfirmed limits**: Bitstamp WebSocket reconnect and heartbeat rules, and rate limits for alternative.me and
  mempool.space, were not found.
- **USD versus USDT**: a Binance fallback is USDT-quoted; the difference is negligible since 2020 but grows during
  stablecoin stress.

## Sources (accessed 2026-12-08)

Endpoints tested directly:

- https://www.bitstamp.net/api/v2/ohlc/btcusd/ and `wss://ws.bitstamp.net`
- https://data-api.binance.vision/api/v3/klines, https://api.binance.com/api/v3/klines, `wss://data-stream.binance.vision`
- https://api.kraken.com/0/public/OHLC
- https://api.exchange.coinbase.com/products/BTC-USD/candles
- https://api-pub.bitfinex.com/v2/candles/trade:1D:tBTCUSD/hist
- https://api.coingecko.com/api/v3/coins/bitcoin/ohlc
- https://min-api.cryptocompare.com/data/v2/histoday
- https://community-api.coinmetrics.io/v4/timeseries/asset-metrics
- https://api.alternative.me/fng/
- https://api.blockchain.info/charts/market-price
- https://mempool.space/api/blocks/tip/height
- https://bitview.space/api.json and https://bitview.space/api/series/price_ohlc/day1
- https://bitcoin-data.com/v1/mvrv-zscore/last
- https://query1.finance.yahoo.com/v8/finance/chart/BTC-USD
- https://stooq.com/q/d/l/?s=btcusd&i=d

Documentation:

- https://www.bitstamp.net/api/
- https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints
- https://developers.binance.com/docs/binance-spot-api-docs/faqs/market_data_only
- https://docs.kraken.com/api/docs/rest-api/get-ohlc-data
- https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles
- https://docs.bitfinex.com/reference/rest-public-candles
- https://docs.coingecko.com/v3.0.1/reference/coins-id-ohlc
- https://alternative.me/crypto/fear-and-greed-index/
- https://bitview.space/terms/
- https://bitcoin-data.com/bguser/pricing
