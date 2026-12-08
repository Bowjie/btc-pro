import type {
  IndicatorColorToken,
  IndicatorDefinition,
  IndicatorGroupDefinition,
  IndicatorHistogramLine,
  IndicatorId,
  IndicatorLegendLine,
  IndicatorLineStroke,
  IndicatorPlotLine,
  IndicatorValueFormat,
} from './indicator';
import type { Timeframe } from './timeframe';

export const INDICATOR_GROUPS: readonly IndicatorGroupDefinition[] = [
  { id: 'trend-momentum', name: 'Trend & Momentum' },
  { id: 'cycle-valuation', name: 'Cycle Valuation' },
  { id: 'context', name: 'Context' },
  { id: 'optional', name: 'Optional' },
];

export const MAX_LOWER_PANES = 4;

const SECOND_LINE_OPACITY = 0.7;
const BOLLINGER_MIDDLE_OPACITY = 0.55;

function line(
  key: string,
  label: string | null,
  color: IndicatorColorToken,
  format: IndicatorValueFormat,
  stroke: IndicatorLineStroke = 'primary',
  opacity = stroke === 'secondary' ? SECOND_LINE_OPACITY : 1,
): IndicatorPlotLine {
  return { key, label, color, format, draw: 'line', stroke, opacity };
}

function histogram(
  key: string,
  label: string | null,
  colorBy: IndicatorHistogramLine['colorBy'],
  format: IndicatorValueFormat,
): IndicatorHistogramLine {
  return { key, label, color: '--color-up', downColor: '--color-down', colorBy, format, draw: 'histogram' };
}

function legendOnly(
  key: string,
  label: string | null,
  color: IndicatorColorToken,
  format: IndicatorValueFormat,
): IndicatorLegendLine {
  return { key, label, color, format, draw: 'legend' };
}

function on(...timeframes: Timeframe[]): Readonly<Record<Timeframe, boolean>> {
  return { '1D': timeframes.includes('1D'), '1W': timeframes.includes('1W'), '1M': timeframes.includes('1M') };
}

const PERCENT_SCALE = { min: 0, max: 100 };

export const INDICATOR_DEFINITIONS: readonly IndicatorDefinition[] = [
  {
    id: 'bmsb',
    name: 'Bull Market Support Band',
    legendName: 'Bull Market Support Band',
    group: 'trend-momentum',
    kind: 'weekly',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-bmsb',
    defaultOn: on('1W'),
    lines: [
      line('sma', '20w SMA', '--color-ind-bmsb', 'price'),
      line('ema', '21w EMA', '--color-ind-bmsb', 'price', 'secondary'),
    ],
    band: { between: ['sma', 'ema'] },
    markers: [],
  },
  {
    id: 'sma-200w',
    name: '200-week SMA',
    legendName: '200-week SMA',
    group: 'trend-momentum',
    kind: 'weekly',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-sma200w',
    defaultOn: on('1D', '1W', '1M'),
    lines: [line('value', null, '--color-ind-sma200w', 'price')],
    band: null,
    markers: [],
  },
  {
    id: 'sma-cross',
    name: '50/200-day SMA cross',
    legendName: '50/200-day SMA cross',
    group: 'trend-momentum',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-sma-cross',
    defaultOn: on('1D'),
    lines: [
      line('sma50', '50d', '--color-ind-sma-cross', 'price'),
      line('sma200', '200d', '--color-ind-sma-cross', 'price', 'secondary'),
    ],
    band: null,
    markers: ['golden-cross', 'death-cross'],
  },
  {
    id: 'rsi',
    name: 'RSI',
    legendName: 'RSI 14',
    group: 'trend-momentum',
    kind: 'native',
    placement: 'pane',
    pane: { order: 1, scale: PERCENT_SCALE, referenceLines: [30, 50, 70] },
    swatch: '--color-ind-rsi',
    defaultOn: on('1D', '1W', '1M'),
    lines: [line('value', null, '--color-ind-rsi', 'ratio')],
    band: null,
    markers: [],
  },
  {
    id: 'macd',
    name: 'MACD',
    legendName: 'MACD 12 26 9',
    group: 'trend-momentum',
    kind: 'native',
    placement: 'pane',
    pane: { order: 2, scale: null, referenceLines: [0] },
    swatch: '--color-ind-macd',
    defaultOn: on('1D', '1W', '1M'),
    lines: [
      line('macd', null, '--color-ind-macd', 'price'),
      line('signal', 'signal', '--color-ind-macd-signal', 'price', 'secondary'),
      histogram('histogram', 'histogram', 'sign', 'price'),
    ],
    band: null,
    markers: [],
  },
  {
    id: 'pi-cycle',
    name: 'Pi Cycle Top',
    legendName: 'Pi Cycle Top',
    group: 'cycle-valuation',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-pi-cycle',
    defaultOn: on('1W'),
    lines: [
      line('fast', '111d', '--color-ind-pi-cycle', 'price'),
      line('slow', '2 × 350d', '--color-ind-pi-cycle', 'price', 'secondary'),
      legendOnly('ratio', null, '--color-ind-pi-cycle', 'percent'),
    ],
    band: null,
    markers: ['pi-cycle-cross'],
  },
  {
    id: 'two-year-ma',
    name: '2-Year MA Multiplier',
    legendName: '2-Year MA Multiplier',
    group: 'cycle-valuation',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-two-year-ma',
    defaultOn: on('1M'),
    lines: [
      line('sma', '730d', '--color-ind-two-year-ma', 'price'),
      line('upper', '× 5', '--color-ind-two-year-ma', 'price', 'secondary'),
    ],
    band: null,
    markers: [],
  },
  {
    id: 'mayer',
    name: 'Mayer Multiple',
    legendName: 'Mayer Multiple',
    group: 'cycle-valuation',
    kind: 'daily',
    placement: 'pane',
    pane: { order: 4, scale: null, referenceLines: [0.8, 1, 2.4] },
    swatch: '--color-ind-mayer',
    defaultOn: on('1W', '1M'),
    lines: [line('value', null, '--color-ind-mayer', 'ratio')],
    band: null,
    markers: [],
  },
  {
    id: 'fear-greed',
    name: 'Fear & Greed Index',
    legendName: 'Fear & Greed Index',
    group: 'cycle-valuation',
    kind: 'daily',
    placement: 'pane',
    pane: { order: 6, scale: PERCENT_SCALE, referenceLines: [25, 75] },
    swatch: '--color-ind-fear-greed',
    defaultOn: on(),
    lines: [line('value', null, '--color-ind-fear-greed', 'ratio')],
    band: null,
    markers: [],
  },
  {
    id: 'mvrv-z',
    name: 'MVRV Z-score',
    legendName: 'MVRV Z-score',
    group: 'cycle-valuation',
    kind: 'daily',
    placement: 'pane',
    pane: { order: 5, scale: null, referenceLines: [0, 7] },
    swatch: '--color-ind-mvrv',
    defaultOn: on(),
    lines: [line('value', null, '--color-ind-mvrv', 'ratio')],
    band: null,
    markers: [],
  },
  {
    id: 'bollinger',
    name: 'Bollinger Bands',
    legendName: 'Bollinger Bands',
    group: 'context',
    kind: 'native',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-bollinger',
    defaultOn: on('1D'),
    lines: [
      line('upper', 'upper', '--color-ind-bollinger', 'price', 'hair'),
      line('middle', 'middle', '--color-ind-bollinger', 'price', 'hair', BOLLINGER_MIDDLE_OPACITY),
      line('lower', 'lower', '--color-ind-bollinger', 'price', 'hair'),
    ],
    band: { between: ['upper', 'lower'] },
    markers: [],
  },
  {
    id: 'volume',
    name: 'Volume',
    legendName: 'Volume (Bitstamp, BTC)',
    group: 'context',
    kind: 'native',
    placement: 'pane',
    pane: { order: 0, scale: null, referenceLines: [] },
    swatch: '--color-ind-volume-avg',
    defaultOn: on('1D'),
    lines: [
      histogram('volume', null, 'candle', 'volume'),
      line('average', 'SMA 20', '--color-ind-volume-avg', 'volume', 'secondary', 1),
    ],
    band: null,
    markers: [],
  },
  {
    id: 'halving',
    name: 'Halving markers',
    legendName: 'Halving markers',
    group: 'context',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-halving',
    defaultOn: on('1D', '1W', '1M'),
    lines: [],
    band: null,
    markers: ['halving'],
  },
  {
    id: 'atr',
    name: 'ATR',
    legendName: 'ATR',
    group: 'optional',
    kind: 'native',
    placement: 'pane',
    pane: { order: 7, scale: null, referenceLines: [] },
    swatch: '--color-ind-atr',
    defaultOn: on(),
    lines: [line('value', null, '--color-ind-atr', 'price')],
    band: null,
    markers: [],
  },
  {
    id: 'obv',
    name: 'OBV',
    legendName: 'OBV',
    group: 'optional',
    kind: 'native',
    placement: 'pane',
    pane: { order: 8, scale: null, referenceLines: [] },
    swatch: '--color-ind-obv',
    defaultOn: on(),
    lines: [line('value', null, '--color-ind-obv', 'volume')],
    band: null,
    markers: [],
  },
  {
    id: 'stoch-rsi',
    name: 'Stochastic RSI',
    legendName: 'Stochastic RSI',
    group: 'optional',
    kind: 'native',
    placement: 'pane',
    pane: { order: 3, scale: PERCENT_SCALE, referenceLines: [20, 80] },
    swatch: '--color-ind-stoch-rsi',
    defaultOn: on(),
    lines: [
      line('k', '%K', '--color-ind-stoch-rsi', 'ratio'),
      line('d', '%D', '--color-ind-stoch-rsi', 'ratio', 'secondary'),
    ],
    band: null,
    markers: [],
  },
  {
    id: 'golden-ratio',
    name: 'Golden Ratio Multiplier',
    legendName: 'Golden Ratio Multiplier',
    group: 'optional',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-golden-ratio',
    defaultOn: on(),
    lines: [
      line('sma', '350d', '--color-ind-golden-ratio', 'price'),
      line('x1_6', '× 1.6', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x2', '× 2', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x3', '× 3', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x5', '× 5', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x8', '× 8', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x13', '× 13', '--color-ind-golden-ratio', 'price', 'secondary'),
      line('x21', '× 21', '--color-ind-golden-ratio', 'price', 'secondary'),
    ],
    band: null,
    markers: [],
  },
  {
    id: 'power-law',
    name: 'Power-law trend',
    legendName: 'Power-law trend',
    group: 'optional',
    kind: 'daily',
    placement: 'overlay',
    pane: null,
    swatch: '--color-ind-power-law',
    defaultOn: on(),
    lines: [line('value', null, '--color-ind-power-law', 'price')],
    band: null,
    markers: [],
  },
];

export const INDICATOR_IDS: readonly IndicatorId[] = INDICATOR_DEFINITIONS.map((definition) => definition.id);

export const INDICATOR_DEFINITION_BY_ID: ReadonlyMap<IndicatorId, IndicatorDefinition> = new Map(
  INDICATOR_DEFINITIONS.map((definition) => [definition.id, definition]),
);

export function indicatorDefinition(id: IndicatorId): IndicatorDefinition {
  const definition = INDICATOR_DEFINITION_BY_ID.get(id);
  if (!definition) throw new Error(`Unknown indicator ${id}`);
  return definition;
}

export function defaultIndicatorVisibility(timeframe: Timeframe): Readonly<Record<IndicatorId, boolean>> {
  return Object.fromEntries(
    INDICATOR_DEFINITIONS.map((definition) => [definition.id, definition.defaultOn[timeframe]]),
  ) as Record<IndicatorId, boolean>;
}

export function isIndicatorId(value: unknown): value is IndicatorId {
  return typeof value === 'string' && INDICATOR_DEFINITION_BY_ID.has(value as IndicatorId);
}
