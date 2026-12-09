export type Series = (number | null)[];

export interface ReferenceSet {
  rsi: Series;
  macd: Series;
  signal: Series;
  histogram: Series;
  sma50: Series;
  sma200: Series;
  bbUpper: Series;
  bbMiddle: Series;
  bbLower: Series;
}

export type ReferenceKey = keyof ReferenceSet;

function mean(values: readonly number[]): number {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function populationSd(values: readonly number[], average: number): number {
  let sum = 0;
  for (const value of values) sum += (value - average) ** 2;
  return Math.sqrt(sum / values.length);
}

export function ind2Sma(values: readonly number[], n: number): Series {
  return values.map((_, index) => (index + 1 < n ? null : mean(values.slice(index + 1 - n, index + 1))));
}

function seededAverage(values: readonly (number | null)[], n: number, factor: number): Series {
  const out: Series = values.map(() => null);
  const first = values.findIndex((value) => value !== null);
  if (first === -1) return out;
  const seedEnd = first + n - 1;
  if (seedEnd >= values.length) return out;
  const seedWindow = values.slice(first, seedEnd + 1);
  if (seedWindow.some((value) => value === null)) throw new Error('A gap inside the series');
  let previous = mean(seedWindow as number[]);
  out[seedEnd] = previous;
  for (let index = seedEnd + 1; index < values.length; index += 1) {
    const value = values[index];
    if (value === null || value === undefined) throw new Error('A gap inside the series');
    previous = previous + factor * (value - previous);
    out[index] = previous;
  }
  return out;
}

export function ind2Ema(values: readonly (number | null)[], n: number): Series {
  return seededAverage(values, n, 2 / (n + 1));
}

export function ind2Rma(values: readonly (number | null)[], n: number): Series {
  return seededAverage(values, n, 1 / n);
}

export function ind2Rsi(closes: readonly number[], n: number): Series {
  const gains: Series = [null];
  const losses: Series = [null];
  for (let index = 1; index < closes.length; index += 1) {
    const change = (closes[index] as number) - (closes[index - 1] as number);
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? -change : 0);
  }
  const averageGain = ind2Rma(gains, n);
  const averageLoss = ind2Rma(losses, n);
  return closes.map((_, index) => {
    const gain = averageGain[index];
    const loss = averageLoss[index];
    if (gain === null || gain === undefined || loss === null || loss === undefined) return null;
    if (loss === 0) return 100;
    return 100 - 100 / (1 + gain / loss);
  });
}

export function ind2Reference(closes: readonly number[]): ReferenceSet {
  const ema12 = ind2Ema(closes, 12);
  const ema26 = ind2Ema(closes, 26);
  const macd: Series = closes.map((_, index) => {
    const fast = ema12[index];
    const slow = ema26[index];
    return fast === null || fast === undefined || slow === null || slow === undefined ? null : fast - slow;
  });
  const signal = ind2Ema(macd, 9);
  const histogram: Series = macd.map((value, index) => {
    const line = signal[index];
    return value === null || line === null || line === undefined ? null : value - line;
  });
  const bbMiddle: Series = [];
  const bbUpper: Series = [];
  const bbLower: Series = [];
  closes.forEach((_, index) => {
    if (index + 1 < 20) {
      bbMiddle.push(null);
      bbUpper.push(null);
      bbLower.push(null);
      return;
    }
    const window = closes.slice(index - 19, index + 1);
    const middle = mean(window);
    const sd = populationSd(window, middle);
    bbMiddle.push(middle);
    bbUpper.push(middle + 2 * sd);
    bbLower.push(middle - 2 * sd);
  });
  return {
    rsi: ind2Rsi(closes, 14),
    macd,
    signal,
    histogram,
    sma50: ind2Sma(closes, 50),
    sma200: ind2Sma(closes, 200),
    bbUpper,
    bbMiddle,
    bbLower,
  };
}
