import { BollingerBands, EMA, MACD, RSI, SMA } from 'trading-signals';
import type { ReferenceSet, Series } from './reference-ind2.ts';

export function libraryReference(closes: readonly number[]): ReferenceSet {
  const rsi = new RSI(14);
  const macd = new MACD(new EMA(12), new EMA(26), new EMA(9));
  const sma50 = new SMA(50);
  const sma200 = new SMA(200);
  const bands = new BollingerBands(20, 2);
  const out: ReferenceSet = {
    rsi: [],
    macd: [],
    signal: [],
    histogram: [],
    sma50: [],
    sma200: [],
    bbUpper: [],
    bbMiddle: [],
    bbLower: [],
  };
  const push = (series: Series, value: number | null | undefined) => series.push(value ?? null);
  for (const close of closes) {
    push(out.rsi, rsi.add(close));
    const m = macd.add(close);
    push(out.macd, m?.macd);
    push(out.signal, m?.signal);
    push(out.histogram, m?.histogram);
    push(out.sma50, sma50.add(close));
    push(out.sma200, sma200.add(close));
    const b = bands.add(close);
    push(out.bbUpper, b?.upper);
    push(out.bbMiddle, b?.middle);
    push(out.bbLower, b?.lower);
  }
  return out;
}
