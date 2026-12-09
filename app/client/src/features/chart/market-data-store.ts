import { aggregateCandles, periodStart, updateLastPeriod } from '../../core/indicators/candle-periods';
import { DAY_SECONDS, utcDayStart, type Candle, type Trade } from '../../core/models/candle';
import type { FeedState, HistoryState } from '../../core/models/history';
import type { SourceState } from '../../core/models/source-state';
import { TIMEFRAMES, type Timeframe } from '../../core/models/timeframe';
import {
  FIRST_DAILY_CANDLE_TIME,
  SourceError,
  failureReason,
  fetchDailyCandlesFrom,
  fetchDailyHistory,
  isAbortError,
  startLiveFeed,
  type FormingCandleOrigin,
  type LiveFeed,
} from '../../core/services/bitstamp';
import { readCandleCache, writeCandleCache, type CachedCandles } from '../../core/storage/candle-cache';

const TICK_EMIT_INTERVAL_MS = 250;
const CLOSED_CANDLE_FETCH_LIMIT = 2;

export interface PriceState {
  value: number | null;
  updatedAt: number | null;
  dayOpen: number | null;
}

export interface CacheState {
  present: boolean;
  writtenAt: number | null;
}

export interface MarketSources {
  candles: SourceState;
  livePrice: SourceState;
}

export interface MarketSnapshot {
  startedAt: number | null;
  candles: Readonly<Record<Timeframe, readonly Candle[]>>;
  formingTimes: Readonly<Record<Timeframe, number | null>>;
  dataVersion: number;
  tickVersion: number;
  history: HistoryState;
  feed: FeedState;
  price: PriceState;
  cache: CacheState;
  sources: MarketSources;
}

interface CacheReadResult {
  cached: CachedCandles | null;
  error: unknown;
}

const EMPTY_CANDLES: Readonly<Record<Timeframe, readonly Candle[]>> = { '1D': [], '1W': [], '1M': [] };
const NO_FORMING: Readonly<Record<Timeframe, number | null>> = { '1D': null, '1W': null, '1M': null };

function isoDay(timeSeconds: number): string {
  return new Date(timeSeconds * 1000).toISOString().slice(0, 10);
}

function readCache(): Promise<CacheReadResult> {
  return readCandleCache().then(
    (cached) => ({ cached, error: null }),
    (error: unknown) => ({ cached: null, error }),
  );
}

function mergeForming(local: Candle, rest: Candle, keepLocalClose: boolean): Candle {
  const close = keepLocalClose ? local.close : rest.close;
  return {
    time: rest.time,
    open: rest.open,
    high: Math.max(local.high, rest.high, close),
    low: Math.min(local.low, rest.low, close),
    close,
    volume: Math.max(local.volume, rest.volume),
  };
}

function latestCandle(local: Candle | null, rest: Candle, keepLocalClose: boolean): Candle {
  if (!local || rest.time > local.time) return { ...rest };
  if (rest.time === local.time) return mergeForming(local, rest, keepLocalClose);
  return local;
}

function candleFromTrade(day: number, trade: Trade): Candle {
  return { time: day, open: trade.price, high: trade.price, low: trade.price, close: trade.price, volume: trade.amount };
}

function withTrade(candle: Candle, trade: Trade): Candle {
  return {
    ...candle,
    close: trade.price,
    high: Math.max(candle.high, trade.price),
    low: Math.min(candle.low, trade.price),
    volume: candle.volume + trade.amount,
  };
}

export class MarketDataStore {
  private readonly listeners = new Set<() => void>();
  private snapshot: MarketSnapshot;
  private candles: Readonly<Record<Timeframe, readonly Candle[]>> = EMPTY_CANDLES;
  private running = false;
  private generation = 0;
  private startTimer: ReturnType<typeof setTimeout> | undefined;
  private emitTimer: ReturnType<typeof setTimeout> | undefined;
  private structureDirty = false;
  private tickDirty = false;
  private dataVersion = 0;
  private tickVersion = 0;

  private closed: Candle[] = [];
  private forming: Candle | null = null;
  private historyReady = false;
  private catchUpNeeded = false;
  private pendingCandle: Candle | null = null;
  private lastTradeAppliedAt = 0;
  private historyController: AbortController | null = null;
  private refetchController: AbortController | null = null;
  private readonly refetching = new Set<number>();
  private readonly localDays = new Set<number>();
  private readonly failedRefetches = new Set<number>();
  private refetchFailure: { reason: string; at: number } | null = null;
  private feed: LiveFeed | null = null;
  private cacheRead: Promise<CacheReadResult> | null = null;

  private startedAt: number | null = null;
  private history: HistoryState = {
    phase: 'idle',
    pagesLoaded: 0,
    pagesTotal: 0,
    fromCache: false,
    offline: false,
    cacheOnly: false,
    failedAt: null,
  };
  private feedState: FeedState = { stream: 'idle', downSince: null, deliveredSinceDrop: false, firstLiveAt: null };
  private price: PriceState = { value: null, updatedAt: null, dayOpen: null };
  private cache: CacheState = { present: false, writtenAt: null };
  private sources: MarketSources = { candles: { kind: 'pending' }, livePrice: { kind: 'pending' } };

  constructor() {
    this.snapshot = this.buildSnapshot();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): MarketSnapshot => this.snapshot;

  readonly retryCandles = (): void => {
    if (!this.running) return;
    if (!this.historyReady || this.catchUpNeeded) {
      this.loadHistory();
      return;
    }
    for (const time of this.failedRefetches) this.refetchClosed(time);
  };

  readonly retryLivePrice = (): void => {
    if (!this.running) return;
    this.feed?.retryNow();
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.generation += 1;
    if (!this.cacheRead && !this.historyReady && this.closed.length === 0) this.cacheRead = readCache();
    const generation = this.generation;
    this.startTimer = setTimeout(() => {
      void this.run(generation);
    }, 0);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.generation += 1;
    clearTimeout(this.startTimer);
    clearTimeout(this.emitTimer);
    this.emitTimer = undefined;
    this.feed?.stop();
    this.feed = null;
    this.historyController?.abort();
    this.historyController = null;
    this.refetchController?.abort();
    this.refetchController = null;
    this.refetching.clear();
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  private async run(generation: number): Promise<void> {
    if (generation !== this.generation) return;
    this.startedAt = Date.now();
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.feed = this.createFeed(generation);
    this.emit(true);
    if (this.historyReady && !this.catchUpNeeded) return;
    if (this.closed.length === 0 && !this.forming) await this.loadFromCache(generation);
    if (generation !== this.generation) return;
    this.loadHistory();
  }

  private readonly handleVisibility = () => {
    if (document.visibilityState === 'visible' && this.liveCandles()) this.feed?.resync();
  };

  private async loadFromCache(generation: number): Promise<void> {
    const reading = this.cacheRead ?? readCache();
    this.cacheRead = null;
    const { cached, error } = await reading;
    if (generation !== this.generation) return;
    if (error) {
      console.warn('[Candles] browser cache could not be read, loading the full history instead:', error);
      return;
    }
    if (!cached || cached.candles.length === 0) return;
    this.closed = cached.candles;
    this.cache = { present: true, writtenAt: cached.writtenAt };
    this.history = { ...this.history, fromCache: true };
    this.structureDirty = true;
    this.emit(true);
  }

  private loadHistory(): void {
    if (this.historyController || !this.running) return;
    const generation = this.generation;
    const controller = new AbortController();
    this.historyController = controller;
    const base = this.closed;
    const requestedAt = Date.now();
    const confirmed = base.findLast((candle) => !this.localDays.has(candle.time));
    const from = confirmed ? confirmed.time : FIRST_DAILY_CANDLE_TIME;
    this.history = { ...this.history, phase: 'loading', pagesLoaded: 0, fromCache: base.length > 0 || this.forming !== null };
    this.sources = { ...this.sources, candles: { kind: 'pending' } };
    this.emit(true);
    fetchDailyHistory(from, {
      signal: controller.signal,
      onProgress: (loaded, total) => {
        if (generation !== this.generation) return;
        this.history = { ...this.history, pagesLoaded: loaded, pagesTotal: total };
        this.emit(true);
      },
      onRetry: (pageStart, attempt, reason) => {
        console.warn(`[Candles] Bitstamp page from ${isoDay(pageStart)} failed (${reason}); retry ${attempt} of 3`);
      },
    })
      .then((fetched) => {
        if (generation !== this.generation) return;
        if (base.length === 0 && fetched.length === 0) throw new SourceError('no candles in response');
        this.historyController = null;
        this.applyHistory(base, fetched, requestedAt);
      })
      .catch((error: unknown) => {
        if (generation !== this.generation || isAbortError(error)) return;
        const reason = failureReason(error);
        console.error(`[Candles] Bitstamp price history could not be loaded: ${reason}`);
        const offline = this.closed.length === 0 && !this.forming;
        const cacheOnly = !this.historyReady && !offline;
        this.history = {
          ...this.history,
          phase: 'failed',
          offline: offline || this.history.offline,
          cacheOnly,
          failedAt: Date.now(),
        };
        this.sources = { ...this.sources, candles: { kind: 'failed', reason, at: Date.now() } };
        if (cacheOnly) this.formFromPending();
        this.emit(true);
      })
      .finally(() => {
        if (this.historyController === controller) this.historyController = null;
      });
  }

  private applyHistory(base: readonly Candle[], fetched: readonly Candle[], requestedAt: number): void {
    const firstFetched = fetched.length > 0 ? fetched[0].time : Number.POSITIVE_INFINITY;
    const merged = [...base.filter((candle) => candle.time < firstFetched), ...fetched];
    const newest = fetched.length > 0 ? merged[merged.length - 1] : null;
    const local = this.forming;
    let forming: Candle | null = local;
    let closed = merged;
    if (newest) {
      closed = merged.slice(0, -1);
      if (local && local.time > newest.time) {
        closed = [...merged, ...this.closed.filter((candle) => candle.time > newest.time)];
      } else if (local && local.time === newest.time) {
        forming = mergeForming(local, newest, this.lastTradeAppliedAt > requestedAt);
      } else {
        forming = { ...newest };
      }
    }
    const pending = this.pendingCandle;
    this.pendingCandle = null;
    if (pending && forming && pending.time === forming.time) {
      forming = mergeForming(pending, forming, this.lastTradeAppliedAt > requestedAt);
    }
    this.closed = closed;
    this.forming = forming;
    const endedBeforeRequest = (time: number) => time >= firstFetched && time + DAY_SECONDS <= requestedAt / 1000;
    for (const time of [...this.localDays]) if (endedBeforeRequest(time)) this.localDays.delete(time);
    for (const time of [...this.failedRefetches]) if (endedBeforeRequest(time)) this.failedRefetches.delete(time);
    const formingTime = forming ? forming.time : Number.POSITIVE_INFINITY;
    const fetchedBeforeClose = fetched.filter((candle) => !endedBeforeRequest(candle.time)).map((candle) => candle.time);
    const unconfirmed = [...new Set([...this.localDays, ...fetchedBeforeClose])].filter((time) => time < formingTime);
    for (const time of unconfirmed) this.localDays.add(time);
    const wasOffline = this.history.offline;
    this.historyReady = true;
    this.catchUpNeeded = false;
    this.history = { ...this.history, phase: 'ready', offline: false, cacheOnly: false, failedAt: null };
    this.sources = { ...this.sources, candles: this.candleSourceState() };
    if (wasOffline) {
      this.startedAt = Date.now();
      this.feedState = { ...this.feedState, firstLiveAt: null };
    }
    if (forming) this.setPrice(forming.close);
    this.structureDirty = true;
    this.emit(true);
    for (const time of unconfirmed) this.refetchClosed(time);
    if (pending && forming && pending.time > forming.time) this.startNewDay(pending);
    if (fetched.length > 0) this.persist();
  }

  private candleSourceState(): SourceState {
    if (this.failedRefetches.size > 0 && this.refetchFailure) return { kind: 'failed', ...this.refetchFailure };
    return { kind: 'ok', at: Date.now() };
  }

  private persist(): void {
    const generation = this.generation;
    const firstLocal = this.localDays.size > 0 ? Math.min(...this.localDays) : Number.POSITIVE_INFINITY;
    const confirmed = this.closed.filter((candle) => candle.time < firstLocal);
    if (confirmed.length === 0) return;
    writeCandleCache(confirmed)
      .then((writtenAt) => {
        if (generation !== this.generation) return;
        this.cache = { present: true, writtenAt };
        this.emit(true);
      })
      .catch((error: unknown) => {
        console.warn('[Candles] browser cache could not be written:', error);
      });
  }

  private setPrice(value: number): void {
    this.price = { ...this.price, value, updatedAt: Date.now() };
  }

  private createFeed(generation: number): LiveFeed {
    const active = () => generation === this.generation;
    return startLiveFeed({
      onStreamConnecting: () => {
        if (!active() || this.feedState.stream !== 'idle') return;
        this.feedState = { ...this.feedState, stream: 'connecting' };
        this.emit(true);
      },
      onStreamUp: () => {
        if (!active()) return;
        this.feedState = { ...this.feedState, stream: 'live', downSince: null, deliveredSinceDrop: false };
        this.sources = { ...this.sources, livePrice: { kind: 'ok', at: Date.now() } };
        this.emit(true);
      },
      onStreamDown: (reason, requested) => {
        if (!active()) return;
        const now = Date.now();
        const wasDown = this.feedState.stream === 'down';
        this.feedState = {
          ...this.feedState,
          stream: 'down',
          downSince: this.feedState.downSince ?? now,
          deliveredSinceDrop: wasDown ? this.feedState.deliveredSinceDrop : false,
        };
        if (requested) {
          console.info('[Live price] Bitstamp asked the trade stream to reconnect');
        } else {
          console.warn(`[Live price] Bitstamp trade stream failed: ${reason}`);
          if (!this.feedState.deliveredSinceDrop) {
            this.sources = { ...this.sources, livePrice: { kind: 'failed', reason, at: now } };
          }
        }
        this.emit(true);
      },
      onTrade: (trade) => {
        if (active()) this.applyTrade(trade);
      },
      onFormingCandle: (candle, origin, requestedAt) => {
        if (active()) this.applyFormingCandle(candle, origin, requestedAt);
      },
      onPollFailed: (reason) => {
        if (!active()) return;
        console.warn(`[Live price] Bitstamp polling failed: ${reason}`);
        this.sources = { ...this.sources, livePrice: { kind: 'failed', reason, at: Date.now() } };
        this.emit(true);
      },
      onResyncFailed: (reason) => {
        if (!active()) return;
        console.warn(`[Live price] Bitstamp forming candle could not be fetched: ${reason}`);
      },
    });
  }

  private markLivePrice(): void {
    if (this.feedState.firstLiveAt === null) {
      this.feedState = { ...this.feedState, firstLiveAt: Date.now() };
      this.emit(true);
    }
  }

  private liveCandles(): boolean {
    return this.historyReady || this.history.cacheOnly;
  }

  private bufferTrade(trade: Trade): void {
    const day = utcDayStart(trade.time);
    const pending = this.pendingCandle;
    if (!pending || day > pending.time) {
      this.pendingCandle = candleFromTrade(day, trade);
      this.lastTradeAppliedAt = Date.now();
    } else if (day === pending.time) {
      this.pendingCandle = withTrade(pending, trade);
      this.lastTradeAppliedAt = Date.now();
    }
    this.setPrice(trade.price);
    this.emit(false);
  }

  private formFromPending(): void {
    const pending = this.pendingCandle;
    this.pendingCandle = null;
    const lastClosed = this.closed[this.closed.length - 1];
    if (!pending || this.forming || (lastClosed && pending.time <= lastClosed.time)) return;
    this.startNewDay(pending);
  }

  private applyTrade(trade: Trade): void {
    this.markLivePrice();
    if (!this.liveCandles()) {
      this.bufferTrade(trade);
      return;
    }
    const day = utcDayStart(trade.time);
    const forming = this.forming;
    if (forming && day === forming.time) {
      this.forming = withTrade(forming, trade);
      this.lastTradeAppliedAt = Date.now();
      this.setPrice(trade.price);
      this.tickDirty = true;
      this.emit(false);
      return;
    }
    const lastClosed = this.closed[this.closed.length - 1];
    if ((forming && day < forming.time) || (!forming && lastClosed && day <= lastClosed.time)) return;
    this.lastTradeAppliedAt = Date.now();
    this.startNewDay(candleFromTrade(day, trade));
  }

  private applyFormingCandle(candle: Candle, origin: FormingCandleOrigin, requestedAt: number): void {
    if (origin === 'poll') {
      this.feedState = { ...this.feedState, deliveredSinceDrop: true };
      this.sources = { ...this.sources, livePrice: { kind: 'ok', at: Date.now() } };
      this.markLivePrice();
    }
    if (!this.liveCandles()) {
      this.pendingCandle = latestCandle(this.pendingCandle, candle, this.lastTradeAppliedAt > requestedAt);
      this.setPrice(this.pendingCandle.close);
      this.emit(true);
      return;
    }
    const forming = this.forming;
    const lastTime = forming ? forming.time : (this.closed[this.closed.length - 1]?.time ?? Number.NEGATIVE_INFINITY);
    if (forming && candle.time === forming.time) {
      this.forming = mergeForming(forming, candle, this.lastTradeAppliedAt > requestedAt);
      this.setPrice(this.forming.close);
      this.tickDirty = true;
      this.emit(true);
    } else if (candle.time > lastTime) {
      this.startNewDay({ ...candle });
    } else {
      this.emit(true);
    }
  }

  private startNewDay(next: Candle): void {
    const previous = this.forming;
    const previousEnd = previous ? previous.time : this.closed[this.closed.length - 1]?.time;
    const gap = previousEnd !== undefined && next.time - previousEnd > DAY_SECONDS;
    if (previous) {
      this.closed = [...this.closed, previous];
      this.localDays.add(previous.time);
    }
    this.forming = next;
    this.setPrice(next.close);
    this.structureDirty = true;
    this.emit(true);
    if (this.history.cacheOnly) return;
    if (gap) {
      this.catchUpNeeded = true;
      this.loadHistory();
    } else if (previous) {
      this.refetchClosed(previous.time);
    }
  }

  private refetchClosed(time: number): void {
    if (this.refetching.has(time) || !this.running) return;
    this.refetching.add(time);
    const generation = this.generation;
    const requestedAt = Date.now();
    this.refetchController ??= new AbortController();
    fetchDailyCandlesFrom(time, CLOSED_CANDLE_FETCH_LIMIT, this.refetchController.signal)
      .then((candles) => {
        if (generation !== this.generation) return;
        const closedCandle = candles.find((candle) => candle.time === time);
        if (!closedCandle) throw new SourceError('closed candle missing from response');
        const index = this.closed.findIndex((candle) => candle.time === time);
        if (index !== -1) this.closed = this.closed.with(index, closedCandle);
        const forming = this.forming;
        const restForming = forming ? candles.find((candle) => candle.time === forming.time) : undefined;
        if (forming && restForming) {
          this.forming = mergeForming(forming, restForming, this.lastTradeAppliedAt > requestedAt);
          this.setPrice(this.forming.close);
        }
        this.localDays.delete(time);
        this.failedRefetches.delete(time);
        if (this.failedRefetches.size === 0 && !this.catchUpNeeded) {
          this.sources = { ...this.sources, candles: { kind: 'ok', at: Date.now() } };
        }
        this.structureDirty = true;
        this.emit(true);
        this.persist();
      })
      .catch((error: unknown) => {
        if (generation !== this.generation || isAbortError(error)) return;
        const reason = failureReason(error);
        console.warn(`[Candles] Bitstamp closed candle of ${isoDay(time)} could not be fetched: ${reason}`);
        this.failedRefetches.add(time);
        this.refetchFailure = { reason, at: Date.now() };
        this.sources = { ...this.sources, candles: { kind: 'failed', ...this.refetchFailure } };
        this.emit(true);
      })
      .finally(() => {
        this.refetching.delete(time);
      });
  }

  private emit(immediate: boolean): void {
    if (immediate) {
      clearTimeout(this.emitTimer);
      this.emitTimer = undefined;
      this.flush();
      return;
    }
    if (this.emitTimer !== undefined) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = undefined;
      this.flush();
    }, TICK_EMIT_INTERVAL_MS);
  }

  private flush(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of [...this.listeners]) listener();
  }

  private buildCandles(): Readonly<Record<Timeframe, readonly Candle[]>> {
    const previous = this.candles;
    if (!this.structureDirty && !this.tickDirty) return previous;
    const daily = this.forming ? [...this.closed, this.forming] : this.closed;
    if (this.structureDirty) {
      this.dataVersion += 1;
      this.structureDirty = false;
      this.tickDirty = false;
      return { '1D': daily, '1W': aggregateCandles(daily, '1W'), '1M': aggregateCandles(daily, '1M') };
    }
    this.tickVersion += 1;
    this.tickDirty = false;
    return {
      '1D': daily,
      '1W': updateLastPeriod(previous['1W'], daily, '1W'),
      '1M': updateLastPeriod(previous['1M'], daily, '1M'),
    };
  }

  private buildSnapshot(): MarketSnapshot {
    const candles = this.buildCandles();
    this.candles = candles;
    let formingTimes = NO_FORMING;
    if (candles['1D'].length > 0) {
      const reference = this.forming ? this.forming.time : utcDayStart(Date.now() / 1000);
      const times = { ...NO_FORMING };
      for (const timeframe of TIMEFRAMES) {
        const last = candles[timeframe][candles[timeframe].length - 1];
        const isForming = timeframe === '1D' ? this.forming !== null : last.time === periodStart(reference, timeframe);
        times[timeframe] = isForming ? last.time : null;
      }
      formingTimes = times;
    }
    const dayOpen = this.forming ? this.forming.open : null;
    if (this.price.dayOpen !== dayOpen) this.price = { ...this.price, dayOpen };
    return {
      startedAt: this.startedAt,
      candles,
      formingTimes,
      dataVersion: this.dataVersion,
      tickVersion: this.tickVersion,
      history: this.history,
      feed: this.feedState,
      price: this.price,
      cache: this.cache,
      sources: this.sources,
    };
  }
}
