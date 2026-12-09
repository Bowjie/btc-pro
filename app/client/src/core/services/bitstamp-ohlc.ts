import { DAY_SECONDS, type Candle } from '../models/candle.js';
import { SourceError, toNumber } from './http.js';

function parseCandle(row: unknown): Candle | null {
  if (typeof row !== 'object' || row === null) return null;
  const record = row as Record<string, unknown>;
  const candle: Candle = {
    time: toNumber(record.timestamp),
    open: toNumber(record.open),
    high: toNumber(record.high),
    low: toNumber(record.low),
    close: toNumber(record.close),
    volume: toNumber(record.volume),
  };
  const finite = Object.values(candle).every((value) => Number.isFinite(value));
  if (!finite) return null;
  if (!Number.isInteger(candle.time) || candle.time % DAY_SECONDS !== 0) return null;
  if (candle.open <= 0 || candle.high <= 0 || candle.low <= 0 || candle.close <= 0 || candle.volume < 0) return null;
  if (candle.high < candle.low) return null;
  return candle;
}

export function parseOhlcResponse(body: unknown): Candle[] {
  const data = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).data : undefined;
  const rows = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).ohlc : undefined;
  if (!Array.isArray(rows)) throw new SourceError('unreadable response');
  const byTime = new Map<number, Candle>();
  for (const row of rows) {
    const candle = parseCandle(row);
    if (candle) byTime.set(candle.time, candle);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}
