import type { BrowserContext, Route } from '@playwright/test';
import {
  DAY_SECONDS,
  FIXTURE_BLOCK_HEIGHT,
  MVRV_EPOCH_SECONDS,
  fixtureCandles,
  fixtureFearGreed,
  fixtureMvrv,
  isoDay,
  lastFixtureCandle,
  toUtcDay,
  type Candle,
} from './fixture-data.ts';

export type SourceName = 'bitstamp' | 'alternative-me' | 'bitview' | 'mempool';
export type SourceMode = 'fixture' | 'abort' | '503' | 'hang';
export type BitstampRequestKind = 'history-page' | 'forming' | 'closed-refetch' | 'other';

export const SOURCE_NAMES: readonly SourceName[] = ['bitstamp', 'alternative-me', 'bitview', 'mempool'];

export interface SourceRequest {
  at: number;
  source: SourceName;
  url: string;
  mode: SourceMode;
  kind: BitstampRequestKind | null;
  start: number | null;
  limit: number | null;
}

export interface BlockedRequest {
  at: number;
  url: string;
  kind: 'http' | 'websocket';
}

export interface SourcesOptions {
  asOf?: string | number | Date | null;
  blockHeight?: number;
}

export type RequestMatcher = Partial<Pick<SourceRequest, 'source' | 'kind' | 'mode'>> | ((entry: SourceRequest) => boolean);

const SOURCE_HOSTS: Readonly<Record<SourceName, string>> = {
  bitstamp: 'www.bitstamp.net',
  'alternative-me': 'api.alternative.me',
  bitview: 'bitview.space',
  mempool: 'mempool.space',
};

const SOURCE_PATTERNS: Readonly<Record<SourceName, string>> = {
  bitstamp: 'https://www.bitstamp.net/**',
  'alternative-me': 'https://api.alternative.me/**',
  bitview: 'https://bitview.space/**',
  mempool: 'https://mempool.space/**',
};

const BITSTAMP_WS_HOST = 'ws.bitstamp.net';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const JSON_HEADERS = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const TEXT_HEADERS = { 'access-control-allow-origin': '*', 'content-type': 'text/plain' };

interface HungRequest {
  route: Route;
  source: SourceName;
  respond: () => Promise<void>;
}

function isAllowedUrl(url: URL): boolean {
  if (url.protocol === 'data:' || url.protocol === 'blob:' || url.protocol === 'about:') return true;
  if (LOCAL_HOSTS.has(url.hostname)) return true;
  if (url.protocol === 'https:' && (url.port === '' || url.port === '443') && Object.values(SOURCE_HOSTS).includes(url.hostname)) return true;
  return false;
}

function isAllowedSocketUrl(url: URL): boolean {
  if (LOCAL_HOSTS.has(url.hostname)) return true;
  return url.protocol === 'wss:' && (url.port === '' || url.port === '443') && url.hostname === BITSTAMP_WS_HOST;
}

function formatRow(candle: Candle) {
  return {
    timestamp: String(candle.time),
    open: candle.open.toFixed(2),
    high: candle.high.toFixed(2),
    low: candle.low.toFixed(2),
    close: candle.close.toFixed(2),
    volume: candle.volume.toFixed(8),
  };
}

function numberParam(url: URL, name: string): number | null {
  const raw = url.searchParams.get(name);
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function bitstampKind(url: URL, start: number | null, limit: number | null): BitstampRequestKind {
  if (!url.pathname.startsWith('/api/v2/ohlc/btcusd')) return 'other';
  if (start === null && limit === 1) return 'forming';
  if (start !== null && limit === 1000) return 'history-page';
  if (start !== null && limit !== null && limit <= 2) return 'closed-refetch';
  return 'other';
}

export class Sources {
  private readonly modes: Record<SourceName, SourceMode> = {
    bitstamp: 'fixture',
    'alternative-me': 'fixture',
    bitview: 'fixture',
    mempool: 'fixture',
  };
  private readonly log: SourceRequest[] = [];
  private readonly blocked: BlockedRequest[] = [];
  private readonly hung: HungRequest[] = [];
  private readonly overrides = new Map<number, Candle>();
  private fearGreedLatest: { value: number; classification: string } | null = null;
  private asOfDay: number;
  private blockHeight: number;
  private installed = false;

  constructor(private readonly context: BrowserContext, options: SourcesOptions = {}) {
    this.asOfDay = options.asOf === undefined || options.asOf === null ? lastFixtureCandle().time : toUtcDay(options.asOf);
    this.blockHeight = options.blockHeight ?? FIXTURE_BLOCK_HEIGHT;
  }

  async install(): Promise<this> {
    if (this.installed) return this;
    this.installed = true;
    await this.context.route(
      (url) => !isAllowedUrl(url),
      async (route) => {
        this.blocked.push({ at: Date.now(), url: route.request().url(), kind: 'http' });
        await route.abort('blockedbyclient').catch(() => undefined);
      },
    );
    await this.context.routeWebSocket(
      (url) => !isAllowedSocketUrl(url),
      (ws) => {
        this.blocked.push({ at: Date.now(), url: ws.url(), kind: 'websocket' });
        void ws.close({ code: 1008, reason: 'blocked by e2e' });
      },
    );
    for (const source of SOURCE_NAMES) {
      await this.context.route(SOURCE_PATTERNS[source], (route) => this.handle(source, route));
    }
    return this;
  }

  setMode(source: SourceName | 'all', mode: SourceMode): void {
    const targets = source === 'all' ? SOURCE_NAMES : [source];
    for (const target of targets) this.modes[target] = mode;
  }

  mode(source: SourceName): SourceMode {
    return this.modes[source];
  }

  async release(source?: SourceName): Promise<number> {
    const pending = this.hung.filter((entry) => source === undefined || entry.source === source);
    for (const entry of pending) this.hung.splice(this.hung.indexOf(entry), 1);
    await Promise.all(pending.map((entry) => entry.respond().catch(() => undefined)));
    return pending.length;
  }

  hanging(source?: SourceName): number {
    return this.hung.filter((entry) => source === undefined || entry.source === source).length;
  }

  setAsOf(day: string | number | Date | null): void {
    this.asOfDay = day === null ? lastFixtureCandle().time : toUtcDay(day);
  }

  asOf(): string {
    return isoDay(this.asOfDay);
  }

  setBlockHeight(height: number): void {
    this.blockHeight = height;
  }

  overrideCandle(candle: Candle): void {
    this.overrides.set(toUtcDay(candle.time), { ...candle, time: toUtcDay(candle.time) });
  }

  clearOverrides(): void {
    this.overrides.clear();
  }

  setFearGreedLatest(latest: { value: number; classification: string } | null): void {
    this.fearGreedLatest = latest;
  }

  candles(): Candle[] {
    const asOf = this.asOfDay;
    const base = fixtureCandles();
    const result: Candle[] = [];
    for (const candle of base) {
      if (candle.time > asOf) break;
      result.push(this.overrides.get(candle.time) ?? candle);
    }
    let previous = result[result.length - 1];
    for (let time = (previous?.time ?? asOf - DAY_SECONDS) + DAY_SECONDS; time <= asOf; time += DAY_SECONDS) {
      const close = previous?.close ?? 1;
      const synthetic = this.overrides.get(time) ?? { time, open: close, high: close, low: close, close, volume: 0 };
      result.push(synthetic);
      previous = synthetic;
    }
    return result;
  }

  formingCandle(): Candle {
    const candles = this.candles();
    const last = candles[candles.length - 1];
    if (!last) throw new Error('No fixture candle at or before asOf');
    return last;
  }

  requests(match?: RequestMatcher): SourceRequest[] {
    const entries = [...this.log];
    return match === undefined ? entries : entries.filter((entry) => matches(entry, match));
  }

  clearLog(): void {
    this.log.length = 0;
  }

  async waitForRequest(match: RequestMatcher, options: { timeout?: number; since?: number } = {}): Promise<SourceRequest> {
    const timeout = options.timeout ?? 15_000;
    const since = options.since ?? 0;
    const deadline = Date.now() + timeout;
    for (;;) {
      const found = this.log.find((entry) => entry.at >= since && matches(entry, match));
      if (found) return found;
      if (Date.now() > deadline) {
        throw new Error(`No ${describe(match)} request within ${timeout} ms. Log: ${JSON.stringify(this.log.slice(-10))}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  unexpectedRequests(): BlockedRequest[] {
    return [...this.blocked];
  }

  private async handle(source: SourceName, route: Route): Promise<void> {
    const url = new URL(route.request().url());
    const start = numberParam(url, 'start');
    const limit = numberParam(url, 'limit');
    const mode = this.modes[source];
    this.log.push({
      at: Date.now(),
      source,
      url: url.toString(),
      mode,
      kind: source === 'bitstamp' ? bitstampKind(url, start, limit) : null,
      start,
      limit,
    });
    if (mode === 'hang') {
      this.hung.push({ route, source, respond: () => this.respond(source, route, this.modes[source] === 'hang' ? 'abort' : this.modes[source]) });
      return;
    }
    await this.respond(source, route, mode).catch(() => undefined);
  }

  private async respond(source: SourceName, route: Route, mode: SourceMode): Promise<void> {
    if (mode === 'abort' || mode === 'hang') {
      await route.abort('failed');
      return;
    }
    if (mode === '503') {
      await route.fulfill({ status: 503, headers: JSON_HEADERS, body: '{"error":"Service Unavailable"}' });
      return;
    }
    const url = new URL(route.request().url());
    if (source === 'bitstamp') {
      await route.fulfill({ status: 200, headers: JSON_HEADERS, body: this.bitstampBody(url) });
    } else if (source === 'alternative-me') {
      await route.fulfill({ status: 200, headers: JSON_HEADERS, body: this.fearGreedBody() });
    } else if (source === 'bitview') {
      await route.fulfill({ status: 200, headers: JSON_HEADERS, body: this.mvrvBody() });
    } else {
      await route.fulfill({ status: 200, headers: TEXT_HEADERS, body: String(this.blockHeight) });
    }
  }

  private bitstampBody(url: URL): string {
    if (!url.pathname.startsWith('/api/v2/ohlc/btcusd')) {
      return JSON.stringify({ status: 'error', reason: 'not stubbed', code: 'API0002' });
    }
    const limit = Math.max(1, Math.min(1000, numberParam(url, 'limit') ?? 1000));
    const start = numberParam(url, 'start');
    const candles = this.candles();
    const rows = start === null ? candles.slice(-limit) : candles.filter((candle) => candle.time >= start).slice(0, limit);
    return JSON.stringify({ data: { pair: 'BTC/USD', ohlc: rows.map(formatRow) } });
  }

  private fearGreedBody(): string {
    const body = fixtureFearGreed();
    const asOf = this.asOfDay;
    const data = body.data.filter((row) => Number(row.timestamp) <= asOf);
    const latest = this.fearGreedLatest;
    const first = data[0];
    if (latest !== null && first !== undefined) data[0] = { ...first, value: String(latest.value), value_classification: latest.classification };
    return JSON.stringify({ ...body, data });
  }

  private mvrvBody(): string {
    const body = fixtureMvrv();
    const lastIndex = Math.floor((this.asOfDay - MVRV_EPOCH_SECONDS) / DAY_SECONDS) - body.start;
    const data = body.data.slice(0, Math.max(0, lastIndex + 1));
    return JSON.stringify({ ...body, end: body.start + data.length, data });
  }
}

function matches(entry: SourceRequest, match: RequestMatcher): boolean {
  if (typeof match === 'function') return match(entry);
  return (
    (match.source === undefined || entry.source === match.source) &&
    (match.kind === undefined || entry.kind === match.kind) &&
    (match.mode === undefined || entry.mode === match.mode)
  );
}

function describe(match: RequestMatcher): string {
  return typeof match === 'function' ? 'matching' : JSON.stringify(match);
}

export async function installSources(context: BrowserContext, options: SourcesOptions = {}): Promise<Sources> {
  return new Sources(context, options).install();
}
