import { DAY_SECONDS, utcDayStart, type Candle, type Trade } from '../models/candle';
import { REQUEST_TIMEOUT_MS, SourceError, failureReason, isAbortError, readJson, requestOk, toNumber } from './http';

export { SourceError, failureReason, isAbortError };

const OHLC_URL = 'https://www.bitstamp.net/api/v2/ohlc/btcusd/';
const STREAM_URL = 'wss://ws.bitstamp.net';
const TRADE_CHANNEL = 'live_trades_btcusd';
const USE_BITSTAMP_PROXY = import.meta.env.VITE_BITSTAMP_PROXY === 'true';

export const FIRST_DAILY_CANDLE_TIME = 1_313_625_600;
export const HISTORY_PAGE_SIZE = 1000;

const PAGE_RETRY_DELAYS_MS = [1000, 2000, 4000];
const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10_000, 30_000];
const POLL_AFTER_DOWN_MS = 10_000;
const POLL_INTERVAL_MS = 15_000;
const SUBSCRIBE_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 60_000;
const HEARTBEAT_INTERVAL_MS = 30_000;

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

async function requestOhlc(params: Record<string, number>, signal?: AbortSignal): Promise<Candle[]> {
  const url = USE_BITSTAMP_PROXY
    ? new URL('/api/bitstamp/ohlc', window.location.origin)
    : new URL(OHLC_URL);
  url.searchParams.set('step', String(DAY_SECONDS));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await requestOk(url, signal, REQUEST_TIMEOUT_MS);
  const body = await readJson(response);
  return parseOhlcResponse(body);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function planHistoryPages(from: number, nowSeconds: number): number[] {
  const today = utcDayStart(nowSeconds);
  const start = utcDayStart(from);
  const span = HISTORY_PAGE_SIZE * DAY_SECONDS;
  const count = Math.max(1, Math.floor(Math.max(0, today - start) / span) + 1);
  return Array.from({ length: count }, (_, index) => start + index * span);
}

export interface HistoryRequestOptions {
  signal?: AbortSignal;
  onProgress?: (loaded: number, total: number) => void;
  onRetry?: (pageStart: number, attempt: number, reason: string) => void;
}

async function fetchPageWithRetry(start: number, options: HistoryRequestOptions, signal: AbortSignal): Promise<Candle[]> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await requestOhlc({ limit: HISTORY_PAGE_SIZE, start }, signal);
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (attempt >= PAGE_RETRY_DELAYS_MS.length) throw error;
      options.onRetry?.(start, attempt + 1, failureReason(error));
      await wait(PAGE_RETRY_DELAYS_MS[attempt], signal);
    }
  }
}

export async function fetchDailyHistory(from: number, options: HistoryRequestOptions = {}): Promise<Candle[]> {
  const starts = planHistoryPages(from, Date.now() / 1000);
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  options.signal?.addEventListener('abort', forwardAbort, { once: true });
  let loaded = 0;
  options.onProgress?.(0, starts.length);
  try {
    const pages = await Promise.all(
      starts.map(async (start) => {
        const page = await fetchPageWithRetry(start, options, controller.signal);
        loaded += 1;
        options.onProgress?.(loaded, starts.length);
        return page;
      }),
    );
    const candles: Candle[] = [];
    for (const page of pages) {
      if (page.length === 0) break;
      for (const candle of page) {
        const last = candles[candles.length - 1];
        if (!last || candle.time > last.time) candles.push(candle);
      }
    }
    return candles.filter((candle) => candle.time >= utcDayStart(from));
  } catch (error) {
    controller.abort();
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', forwardAbort);
  }
}

export async function fetchFormingCandle(signal?: AbortSignal): Promise<Candle> {
  const candles = await requestOhlc({ limit: 1 }, signal);
  const latest = candles[candles.length - 1];
  if (!latest) throw new SourceError('no candle in response');
  return latest;
}

export async function fetchDailyCandlesFrom(start: number, limit: number, signal?: AbortSignal): Promise<Candle[]> {
  return requestOhlc({ limit, start }, signal);
}

function parseTrade(data: unknown): Trade | null {
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  const price = toNumber(record.price);
  const amount = toNumber(record.amount);
  const time = toNumber(record.timestamp);
  if (!Number.isFinite(price) || price <= 0) return null;
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (!Number.isFinite(time) || time <= 0) return null;
  return { price, amount, time };
}

export type FormingCandleOrigin = 'poll' | 'resync';

export interface LiveFeedHandlers {
  onStreamConnecting(): void;
  onStreamUp(): void;
  onStreamDown(reason: string, requested: boolean): void;
  onTrade(trade: Trade): void;
  onFormingCandle(candle: Candle, origin: FormingCandleOrigin, requestedAt: number): void;
  onPollFailed(reason: string): void;
  onResyncFailed(reason: string): void;
}

export interface LiveFeed {
  stop(): void;
  resync(): void;
  retryNow(): void;
}

export function startLiveFeed(handlers: LiveFeedHandlers): LiveFeed {
  let socket: WebSocket | null = null;
  let socketOpened = false;
  let stopped = false;
  let attempt = 0;
  let dropped = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let pollStartTimer: ReturnType<typeof setTimeout> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let pollInFlight = false;
  let resyncInFlight = false;
  let subscribeTimer: ReturnType<typeof setTimeout> | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let downSince: number | null = null;
  const controller = new AbortController();

  const clearWatchdogs = () => {
    clearTimeout(subscribeTimer);
    clearTimeout(idleTimer);
    clearInterval(heartbeatTimer);
    subscribeTimer = undefined;
    idleTimer = undefined;
    heartbeatTimer = undefined;
  };

  const clearPolling = () => {
    clearTimeout(pollStartTimer);
    clearInterval(pollTimer);
    pollStartTimer = undefined;
    pollTimer = undefined;
  };

  const poll = () => {
    if (stopped || pollInFlight) return;
    pollInFlight = true;
    const requestedAt = Date.now();
    fetchFormingCandle(controller.signal)
      .then((candle) => {
        if (!stopped && pollTimer !== undefined) handlers.onFormingCandle(candle, 'poll', requestedAt);
      })
      .catch((error: unknown) => {
        if (!stopped && pollTimer !== undefined && !isAbortError(error)) handlers.onPollFailed(failureReason(error));
      })
      .finally(() => {
        pollInFlight = false;
      });
  };

  const startPolling = () => {
    if (stopped || pollTimer !== undefined) return;
    pollTimer = setInterval(poll, POLL_INTERVAL_MS);
    poll();
  };

  const resync = () => {
    if (stopped || resyncInFlight) return;
    resyncInFlight = true;
    const requestedAt = Date.now();
    fetchFormingCandle(controller.signal)
      .then((candle) => {
        if (!stopped) handlers.onFormingCandle(candle, 'resync', requestedAt);
      })
      .catch((error: unknown) => {
        if (!stopped && !isAbortError(error)) handlers.onResyncFailed(failureReason(error));
      })
      .finally(() => {
        resyncInFlight = false;
      });
  };

  const detach = (target: WebSocket) => {
    target.onopen = null;
    target.onmessage = null;
    target.onerror = null;
    target.onclose = null;
  };

  const closeQuietly = (target: WebSocket) => {
    detach(target);
    if (target.readyState === WebSocket.CONNECTING) {
      target.onopen = () => target.close();
      target.onerror = () => undefined;
    } else if (target.readyState === WebSocket.OPEN) {
      target.close();
    }
  };

  const scheduleReconnect = () => {
    if (stopped) return;
    const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
    attempt += 1;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, delay);
  };

  const handleDown = (reason: string, requested: boolean) => {
    if (stopped) return;
    const firstDrop = !dropped;
    dropped = true;
    const now = Date.now();
    downSince ??= now;
    handlers.onStreamDown(reason, requested);
    if (firstDrop || (pollStartTimer === undefined && pollTimer === undefined)) {
      clearPolling();
      pollStartTimer = setTimeout(startPolling, Math.max(0, POLL_AFTER_DOWN_MS - (now - downSince)));
    }
    scheduleReconnect();
  };

  const drop = (target: WebSocket, reason: string, requested: boolean) => {
    if (socket !== target) return;
    socket = null;
    clearWatchdogs();
    closeQuietly(target);
    handleDown(reason, requested);
  };

  const resetIdle = (target: WebSocket) => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => drop(target, 'no response', false), IDLE_TIMEOUT_MS);
  };

  const markUp = (target: WebSocket) => {
    clearTimeout(subscribeTimer);
    subscribeTimer = undefined;
    resetIdle(target);
    clearInterval(heartbeatTimer);
    if (!USE_BITSTAMP_PROXY) {
      heartbeatTimer = setInterval(() => {
        if (socket === target && target.readyState === WebSocket.OPEN) target.send(JSON.stringify({ event: 'bts:heartbeat' }));
      }, HEARTBEAT_INTERVAL_MS);
    }
    downSince = null;
    attempt = 0;
    clearPolling();
    const wasDropped = dropped;
    dropped = false;
    handlers.onStreamUp();
    if (wasDropped) resync();
  };

  const handleMessage = (target: WebSocket, raw: unknown) => {
    if (typeof raw !== 'string') return;
    let message: unknown;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (typeof message !== 'object' || message === null) return;
    const { event, channel, data } = message as Record<string, unknown>;
    if (idleTimer !== undefined) resetIdle(target);
    if (event === 'bts:subscription_succeeded' && channel === TRADE_CHANNEL) {
      markUp(target);
    } else if (event === 'trade' && channel === TRADE_CHANNEL) {
      const trade = parseTrade(data);
      if (trade) handlers.onTrade(trade);
    } else if (event === 'bts:request_reconnect') {
      drop(target, 'reconnect requested', true);
    } else if (event === 'bts:error') {
      drop(target, 'stream error', false);
    }
  };

  function connect() {
    if (stopped || socket) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
    downSince ??= Date.now();
    let target: WebSocket;
    try {
      target = new WebSocket(USE_BITSTAMP_PROXY ? '/api/bitstamp/trades' : STREAM_URL);
    } catch {
      handleDown('no response', false);
      return;
    }
    socket = target;
    socketOpened = false;
    clearWatchdogs();
    subscribeTimer = setTimeout(() => drop(target, 'no response', false), SUBSCRIBE_TIMEOUT_MS);
    handlers.onStreamConnecting();
    target.onopen = () => {
      if (socket !== target) return;
      socketOpened = true;
      if (!USE_BITSTAMP_PROXY) {
        target.send(JSON.stringify({ event: 'bts:subscribe', data: { channel: TRADE_CHANNEL } }));
      }
    };
    target.onmessage = (event: MessageEvent) => {
      if (socket === target) handleMessage(target, event.data);
    };
    target.onerror = () => {
      drop(target, socketOpened ? 'connection lost' : 'no response', false);
    };
    target.onclose = () => {
      drop(target, socketOpened ? 'connection closed' : 'no response', false);
    };
  }

  connect();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(reconnectTimer);
      clearPolling();
      clearWatchdogs();
      controller.abort();
      if (socket) {
        const target = socket;
        socket = null;
        closeQuietly(target);
      }
    },
    resync,
    retryNow() {
      if (stopped) return;
      if (!socket) connect();
      if (pollTimer !== undefined) poll();
    },
  };
}
