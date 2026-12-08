import type { IndicatorGroup, IndicatorId } from '../../core/models/indicator';

export type HttpsUrl = `https://${string}`;

export interface IndicatorHint {
  readonly whatItDoes: string;
  readonly purpose: string;
}

export interface IndicatorSource {
  readonly href: HttpsUrl;
  readonly label: string;
}

export interface IndicatorNote {
  readonly hint: IndicatorHint;
  readonly measures: string;
  readonly decided: string;
  readonly weakness: string;
  readonly source: IndicatorSource;
}

export const NOTE_HEADINGS = {
  measures: 'What it measures',
  weakness: 'Known weakness',
  source: 'Source',
} as const;

const DECIDED_HEADINGS: Record<IndicatorGroup, string> = {
  'trend-momentum': 'How its state is decided',
  'cycle-valuation': 'How its state is decided',
  context: 'How its note is decided',
  optional: 'State and note',
};

export function decidedHeading(group: IndicatorGroup): string {
  return DECIDED_HEADINGS[group];
}

const NO_STATE_NO_NOTE =
  'It has no state and no note, and it is not counted in either tally. It is there to look at on the chart only.';

export const INDICATOR_NOTES: Record<IndicatorId, IndicatorNote> = {
  bmsb: {
    hint: {
      whatItDoes: 'Shades the zone between the 20-week SMA and the 21-week EMA.',
      purpose: 'Shows whether price is holding above the zone that has tended to support bull markets.',
    },
    measures:
      'Two averages of weekly closes: the 20-week SMA and the 21-week EMA, with the zone between them shaded. Both are calculated on weekly candles on every timeframe, so on 1D the band steps each Monday. The parameters are fixed.',
    decided:
      'Bullish while the latest price is above both lines. Bearish while it is below both. Neutral while it is between them or on one of them. The state is the same on every timeframe.',
    weakness:
      'It is a community convention with no formal test behind it, and it whipsaws when the market changes regime, as the price crosses the band back and forth.',
    source: {
      href: 'https://www.tradingview.com/script/5Cm4VgCD-Bull-Market-Support-Band-20W-SMA-21W-EMA',
      label: 'TradingView: Bull Market Support Band script',
    },
  },
  'sma-200w': {
    hint: {
      whatItDoes: 'Averages the last 200 weekly closes.',
      purpose: 'Marks the very long-term trend. Price has spent little time below it.',
    },
    measures:
      'The average of the last 200 weekly closes, about four years of prices. It is calculated on weekly candles on every timeframe. The parameter is fixed.',
    decided:
      'Bullish while the latest price is above the average and the average is higher than one week earlier. Bearish while the price is below the average. Neutral otherwise, for example above an average that is falling. The state is the same on every timeframe.',
    weakness:
      'It is very slow, and it is not a reliable floor: weekly closes have fallen below it before, including 30 weeks in 2022–23 and again in 2026.',
    source: {
      href: 'https://axeladlerjr.com/charts/bitcoin-200-week-moving-average/',
      label: 'Axel Adler Jr: Bitcoin 200-week moving average',
    },
  },
  'sma-cross': {
    hint: {
      whatItDoes: 'Compares the 50-day and 200-day averages and marks where they cross.',
      purpose: 'Shows whether the medium-term trend is above or below the long-term one.',
    },
    measures:
      'The 50-day and 200-day SMAs of daily closes. A golden cross marker shows where the 50-day line moves above the 200-day line, and a death cross marker where it moves below. Both are calculated on daily candles on every timeframe. The parameters are fixed.',
    decided:
      'Bullish while the 50-day SMA is above the 200-day SMA and the latest price is above the 200-day SMA. Bearish while the 50-day SMA is below the 200-day SMA and the price is below the 200-day SMA. Neutral otherwise. The state is the same on every timeframe.',
    weakness:
      'It is late, because both averages trail the price, and it whipsaws when the price moves sideways in a range.',
    source: {
      href: 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential',
      label: 'StockCharts ChartSchool: Moving averages',
    },
  },
  rsi: {
    hint: {
      whatItDoes: 'Measures recent gains against recent losses on a 0–100 scale.',
      purpose: 'Shows whether momentum is with buyers (above 50) or sellers (below 50), and when it is stretched.',
    },
    measures:
      'The Relative Strength Index over 14 bars of the selected timeframe: 100 − 100 ÷ (1 + RS), where RS is the Wilder average of gains divided by the Wilder average of losses. It runs from 0 to 100, with reference lines at 30, 50 and 70. The parameter is fixed.',
    decided:
      'Bullish above 50, bearish below 50, and neutral at exactly 50. It uses the candles of the selected timeframe, so it can differ between 1D, 1W and 1M. Above 70 it is also flagged overbought, and below 30 oversold; the flag does not change the state.',
    weakness:
      'In a strong trend it can stay overbought or oversold for months, so an extreme reading is not a turning point. No test of the 70 and 30 levels on Bitcoin’s higher timeframes was found.',
    source: {
      href: 'https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/',
      label: 'TradingView: Relative Strength Index',
    },
  },
  macd: {
    hint: {
      whatItDoes: 'Tracks the gap between a fast and a slow average, with a signal line.',
      purpose: 'Shows whether momentum is strengthening or fading.',
    },
    measures:
      'The 12-bar EMA minus the 26-bar EMA of closes on the selected timeframe (the MACD line), the 9-bar EMA of that line (the signal line), and the gap between the two as a histogram. The parameters are fixed.',
    decided:
      'Bullish while the MACD line is above the signal line, bearish while it is below, and neutral when they are equal. It uses the candles of the selected timeframe, so it can differ between 1D, 1W and 1M.',
    weakness:
      'It lags the price, because it is built from averages, and it has no fixed range, so its values cannot be compared from one period to another.',
    source: {
      href: 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-moving-average-convergence-divergence-oscillator',
      label: 'StockCharts ChartSchool: MACD',
    },
  },
  'pi-cycle': {
    hint: {
      whatItDoes: 'Compares the 111-day average with twice the 350-day average.',
      purpose: 'Warns when price has run up unusually fast, as it did near some past cycle tops.',
    },
    measures:
      'Compares two averages of daily closes: the 111-day SMA and twice the 350-day SMA. A cross marker shows where the 111-day line moves up to or above the doubled 350-day line. The parameters are fixed.',
    decided: 'Bearish while the 111-day SMA is at or above twice the 350-day SMA. Neutral otherwise. It is never bullish.',
    weakness:
      'Its two windows are fitted to a small number of past tops. It did not fire at the November 2021 high or in the 2024–25 rally.',
    source: {
      href: 'https://www.coinglass.com/pro/onchain/bitcoin-pi-cycle-top-moving-average-signal',
      label: 'CoinGlass: Pi Cycle Top',
    },
  },
  'two-year-ma': {
    hint: {
      whatItDoes: 'Draws the 2-year average and five times that average.',
      purpose: 'Frames where price sits between historically cheap and historically overheated.',
    },
    measures:
      'The 730-day (two-year) SMA of daily closes and five times that average, drawn as two lines. Both are calculated on daily candles on every timeframe. The parameters are fixed.',
    decided:
      'Bullish, meaning historically cheap, while the latest price is below the 730-day SMA. Bearish, meaning historically overheated, while it is above five times that average. Neutral in between. The state is the same on every timeframe.',
    weakness:
      'Its two levels are fitted to a small number of past tops and bottoms. As cycles flatten, the upper line may never be reached again.',
    source: {
      href: 'https://www.blockchain.com/en/explorer/charts/2y-moving-average',
      label: 'Blockchain.com: 2-year moving average',
    },
  },
  mayer: {
    hint: {
      whatItDoes: 'Divides price by its 200-day average.',
      purpose: 'Shows how far price is stretched above or below its long-term trend.',
    },
    measures:
      'The daily close divided by the 200-day SMA of daily closes, drawn in its own pane with reference lines at 0.8, 1.0 and 2.4. It is calculated on daily candles on every timeframe. The parameter is fixed.',
    decided:
      'Bullish, meaning historically cheap, below 0.8. Bearish, meaning historically overheated, above 2.4. Neutral from 0.8 to 2.4. The state is the same on every timeframe.',
    weakness:
      'Its 2.4 level comes from unpublished simulations fitted to a small number of past tops, and both levels are conventions rather than tested rules. Its peaks have shrunk each cycle.',
    source: {
      href: 'https://studio.glassnode.com/charts/mayer-multiple',
      label: 'Glassnode Studio: Mayer Multiple',
    },
  },
  'fear-greed': {
    hint: {
      whatItDoes: 'Scores market mood from 0 (extreme fear) to 100 (extreme greed).',
      purpose: 'A contrarian gauge: extreme fear has tended to come with low prices, extreme greed with high ones.',
    },
    measures:
      'alternative.me’s daily score of market mood from 0 (extreme fear) to 100 (extreme greed), built from volatility, momentum, social media and Bitcoin dominance. It is published once a day, from 1 February 2018. The header badge shows the latest value, and the pane is optional.',
    decided:
      'Bullish, read the contrarian way, at 25 or lower. Bearish at 75 or higher. Neutral from 26 to 74. It uses the most recent published value, which can be a day or more old, and it reads unavailable when the feed fails.',
    weakness:
      'It is a composite from a single publisher, so its reading depends on that publisher’s method and inputs. Its 25 and 75 levels are conventions, not tested rules.',
    source: {
      href: 'https://alternative.me/crypto/fear-and-greed-index/',
      label: 'alternative.me: Fear & Greed Index',
    },
  },
  'mvrv-z': {
    hint: {
      whatItDoes: "Compares Bitcoin's market value with the value at which its coins last moved.",
      purpose: 'Shows whether holders overall sit on large profits (overheated) or on losses (cheap).',
    },
    measures:
      'Bitcoin’s market value minus its realized value (each coin valued at the price it last moved), divided by the standard deviation of market value. It is taken daily as published by Bitview and drawn in its own pane with reference lines at 0 and 7.',
    decided:
      'Bullish, meaning historically cheap, below 0. Bearish, meaning historically overheated, above 7. Neutral from 0 to 7. It uses the most recent published value, which can be a day or more old, and it reads unavailable when the feed fails.',
    weakness:
      'Its zones at 0 and 7 are conventions fitted to a small number of past tops and bottoms, not tested rules, and its peaks have shrunk each cycle. It also depends on a second data feed.',
    source: {
      href: 'https://bitview.space/',
      label: 'Bitview: MVRV Z-score data (CC BY 4.0)',
    },
  },
  bollinger: {
    hint: {
      whatItDoes: 'Draws a band two standard deviations either side of the 20-bar average.',
      purpose: 'Shows how volatile price is and when it is stretched to an edge.',
    },
    measures:
      'A middle band, the 20-bar SMA of closes on the selected timeframe, and upper and lower bands two standard deviations above and below it. The parameters are fixed.',
    decided:
      'It has no state and is not counted in either tally. Its note reads stretched up when the latest price is above the upper band, stretched down when it is below the lower band, and inside the bands otherwise. It adds squeeze when the band width, (upper − lower) ÷ middle, is the lowest of the last 125 bars.',
    weakness:
      'Its author says that touches of the bands are not signals on their own. In a strong trend the price can run along one band for a long time.',
    source: {
      href: 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/bollinger-bands',
      label: 'StockCharts ChartSchool: Bollinger Bands',
    },
  },
  volume: {
    hint: {
      whatItDoes: 'Shows how much bitcoin traded on Bitstamp in each bar, with a 20-bar average.',
      purpose: 'Helps judge whether a move had real participation behind it.',
    },
    measures:
      'The bitcoin traded on Bitstamp in each bar of the selected timeframe, coloured like its candle, with the 20-bar SMA of volume as a line. The forming bar’s volume is partial and grows during the period.',
    decided:
      'It has no state and is not counted in either tally. Its note says whether the last closed candle’s volume was above or below its 20-bar average.',
    weakness:
      'Volume from a single exchange is a small slice of all bitcoin trading, so it shows participation on Bitstamp, not in the whole market.',
    source: {
      href: 'https://www.bitstamp.net/api/',
      label: 'Bitstamp: public API (volume data)',
    },
  },
  halving: {
    hint: {
      whatItDoes: 'Marks the dates when the new-bitcoin reward was halved.',
      purpose: 'Gives the four-year supply cycle as context for the chart.',
    },
    measures:
      'A vertical line on the bar of each past halving, when the reward for mining a block was cut in half: 28 November 2012, 9 July 2016, 11 May 2020 and 20 April 2024 (UTC). The next halving happens at block 1,050,000 and is not drawn.',
    decided:
      'It has no state and is not counted in either tally. Its note gives the days since the last halving and, when the block height is available, the estimated date of the next halving and the days until it, counting 10 minutes per block.',
    weakness:
      'Only four halvings have happened, so the four-year cycle rests on four data points. The next date is an estimate that moves as block times vary.',
    source: {
      href: 'https://mempool.space/',
      label: 'mempool.space: block height',
    },
  },
  atr: {
    hint: {
      whatItDoes: 'Averages the size of recent price ranges.',
      purpose: 'Shows how much price typically moves per bar.',
    },
    measures:
      'The Average True Range over 14 bars of the selected timeframe. A bar’s true range is the largest of its high − low and the distances from the previous close to its high and to its low; the ATR is the Wilder average of those ranges. The parameter is fixed.',
    decided: NO_STATE_NO_NOTE,
    weakness: 'It measures volatility only and says nothing about direction.',
    source: {
      href: 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-true-range-atr-and-average-true-range-percent-atrp',
      label: 'StockCharts ChartSchool: Average True Range',
    },
  },
  obv: {
    hint: {
      whatItDoes: 'Adds volume on up bars and subtracts it on down bars.',
      purpose: 'Shows whether volume is flowing in or out over time.',
    },
    measures:
      'On-Balance Volume: a running total of Bitstamp volume on the selected timeframe. A bar that closes above the previous close adds its volume, one that closes below subtracts it, and one that closes level leaves the total unchanged. It starts at 0 on the first candle.',
    decided: NO_STATE_NO_NOTE,
    weakness:
      'Its absolute value means nothing, because it depends on where the history starts, so only its direction counts. It also uses a single exchange’s volume.',
    source: {
      href: 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/on-balance-volume-obv',
      label: 'StockCharts ChartSchool: On-Balance Volume',
    },
  },
  'stoch-rsi': {
    hint: {
      whatItDoes: 'Shows where the RSI sits within its own recent range.',
      purpose: 'A faster, more sensitive read of momentum swings.',
    },
    measures:
      'Where the 14-bar RSI sits between its lowest and highest values of the last 14 bars, on a 0–100 scale. %K is the 3-bar average of that value and %D the 3-bar average of %K, with reference lines at 20 and 80. The parameters are fixed.',
    decided: NO_STATE_NO_NOTE,
    weakness:
      'Being faster, it gives “more bad signals as well as the good ones”, as TradingView puts it, and it partly repeats the RSI.',
    source: {
      href: 'https://www.tradingview.com/support/solutions/43000502333-stochastic-rsi-stoch-rsi/',
      label: 'TradingView: Stochastic RSI',
    },
  },
  'golden-ratio': {
    hint: {
      whatItDoes: 'Draws the 350-day average multiplied by 1.6, 2, 3, 5, 8, 13 and 21.',
      purpose: 'Offers reference levels where past cycles met resistance.',
    },
    measures:
      'The 350-day SMA of daily closes and that average multiplied by 1.6, 2, 3, 5, 8, 13 and 21, drawn as eight lines. They are calculated on daily candles on every timeframe, and the ×2 line is the doubled 350-day line of Pi Cycle Top. The parameters are fixed.',
    decided: NO_STATE_NO_NOTE,
    weakness:
      'Its multiples are fitted to a small number of past tops, which were matched to the lines in hindsight. It shares its 350-day line with Pi Cycle Top, so it adds little independent evidence.',
    source: {
      href: 'https://www.bitcoinmagazinepro.com/charts/golden-ratio-multiplier/',
      label: 'Bitcoin Magazine Pro: Golden Ratio Multiplier',
    },
  },
  'power-law': {
    hint: {
      whatItDoes: "Draws a fixed long-term growth curve fitted to Bitcoin's whole history.",
      purpose: 'A rough reference for where price sits against its long-run path.',
    },
    measures:
      'A fixed curve: price = 10 ^ (−16.509 + 5.690 × log10(d)), where d is the number of days since 3 January 2009. It does not use price data and never changes for past dates. On a log scale it is a smooth, gently flattening curve.',
    decided: NO_STATE_NO_NOTE,
    weakness:
      'It is fitted to Bitcoin’s whole history, and a good fit is weak evidence that the path will continue. Its coefficients come from a community script and were not checked against the original paper.',
    source: {
      href: 'https://arxiv.org/abs/2611.13962',
      label: 'arXiv 2611.13962: Bitcoin power-law fit',
    },
  },
};
