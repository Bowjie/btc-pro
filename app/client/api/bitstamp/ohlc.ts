import { DAY_SECONDS, utcDayStart, type Candle } from '../../src/core/models/candle.js';
import { parseOhlcResponse } from '../../src/core/services/bitstamp-ohlc.js';

const BITSTAMP_OHLC_URL = 'https://www.bitstamp.net/api/v2/ohlc/btcusd/';
const UPSTREAM_TIMEOUT_MS = 12_000;
const NO_STORE = { 'Cache-Control': 'no-store' };
const HISTORICAL_CACHE = {
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'Vercel-CDN-Cache-Control': `public, s-maxage=${DAY_SECONDS}`,
};

function readQuery(params: URLSearchParams) {
  const step = params.get('step');
  const limitText = params.get('limit');
  const startText = params.get('start');
  if (step !== String(DAY_SECONDS) || !limitText || !/^[1-9]\d{0,3}$/.test(limitText)) return null;
  const limit = Number(limitText);
  if (limit > 1000 || params.size !== (startText === null ? 2 : 3)) return null;
  if (startText === null) return { limit, start: null };
  if (!/^(0|[1-9]\d{0,11})$/.test(startText)) return null;
  const start = Number(startText);
  if (start > 253_402_297_199 || start % DAY_SECONDS !== 0) return null;
  return { limit, start };
}

function isCompleteHistoricalPage(candles: Candle[], start: number | null, limit: number): boolean {
  if (start === null || candles.length !== limit) return false;
  const yesterday = utcDayStart(Date.now() / 1000) - DAY_SECONDS;
  return start + limit * DAY_SECONDS <= yesterday
    && candles.every((candle, index) => candle.time === start + index * DAY_SECONDS);
}

function errorResponse(status: number): Response {
  const headers = status === 405 ? { ...NO_STORE, Allow: 'GET' } : NO_STORE;
  return Response.json({ status }, { status, headers });
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET') return errorResponse(405);
    const query = readQuery(new URL(request.url).searchParams);
    if (!query) return errorResponse(400);
    const { limit, start } = query;
    const url = new URL(BITSTAMP_OHLC_URL);
    url.searchParams.set('step', String(DAY_SECONDS));
    url.searchParams.set('limit', String(limit));
    if (start !== null) url.searchParams.set('start', String(start));

    const timeout = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
    try {
      const upstream = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'BTC-Pro' },
        redirect: 'error',
        signal: AbortSignal.any([request.signal, timeout]),
      });
      if (!upstream.ok) {
        void upstream.body?.cancel().catch(() => undefined);
        const status = upstream.status >= 400 && upstream.status <= 599 ? upstream.status : 502;
        return errorResponse(status);
      }

      const body: unknown = await upstream.json();
      const candles = parseOhlcResponse(body);
      const headers = isCompleteHistoricalPage(candles, start, limit) ? HISTORICAL_CACHE : NO_STORE;
      return Response.json(body, { headers });
    } catch {
      return errorResponse(timeout.aborted ? 504 : 502);
    }
  },
};
