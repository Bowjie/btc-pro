import { utcDayStart } from '../models/candle';
import type { FearGreedPoint } from '../models/feed';
import { REQUEST_TIMEOUT_MS, SourceError, readJson, requestOk, toNumber } from './http';

const FEAR_GREED_URL = 'https://api.alternative.me/fng/?limit=0';

function parsePoint(row: unknown): FearGreedPoint | null {
  if (typeof row !== 'object' || row === null) return null;
  const record = row as Record<string, unknown>;
  const value = toNumber(record.value);
  const timestamp = toNumber(record.timestamp);
  const classification = typeof record.value_classification === 'string' ? record.value_classification.trim() : '';
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  if (classification === '') return null;
  return { time: utcDayStart(timestamp), value, classification };
}

export function parseFearGreedResponse(body: unknown): FearGreedPoint[] {
  const rows = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).data : undefined;
  if (!Array.isArray(rows)) throw new SourceError('unreadable response');
  const byTime = new Map<number, FearGreedPoint>();
  for (const row of rows) {
    const point = parsePoint(row);
    if (point && !byTime.has(point.time)) byTime.set(point.time, point);
  }
  if (byTime.size === 0) throw new SourceError('no values in response');
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export async function fetchFearGreed(signal?: AbortSignal): Promise<FearGreedPoint[]> {
  const response = await requestOk(FEAR_GREED_URL, signal, REQUEST_TIMEOUT_MS);
  return parseFearGreedResponse(await readJson(response));
}
