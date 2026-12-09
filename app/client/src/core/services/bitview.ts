import { DAY_SECONDS } from '../models/candle';
import type { DatedPoint } from '../models/feed';
import { REQUEST_TIMEOUT_MS, SourceError, readJson, requestOk } from './http';

const MVRV_Z_URL = 'https://bitview.space/api/series/mvrv_z/day1';
const SERIES_EPOCH = 1_230_768_000;

function seriesObject(body: unknown): Record<string, unknown> | null {
  const candidate = Array.isArray(body) && body.length === 1 ? (body[0] as unknown) : body;
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) return null;
  return candidate as Record<string, unknown>;
}

export function parseMvrvZResponse(body: unknown): DatedPoint[] {
  const series = seriesObject(body);
  const start = series?.start;
  const data = series?.data;
  if (typeof start !== 'number' || !Number.isInteger(start) || start < 0 || !Array.isArray(data)) {
    throw new SourceError('unreadable response');
  }
  const points: DatedPoint[] = [];
  data.forEach((value: unknown, index) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      points.push({ time: SERIES_EPOCH + (start + index) * DAY_SECONDS, value });
    }
  });
  if (points.length === 0) throw new SourceError('no values in response');
  return points;
}

export async function fetchMvrvZ(signal?: AbortSignal): Promise<DatedPoint[]> {
  const response = await requestOk(MVRV_Z_URL, signal, REQUEST_TIMEOUT_MS);
  return parseMvrvZResponse(await readJson(response));
}
