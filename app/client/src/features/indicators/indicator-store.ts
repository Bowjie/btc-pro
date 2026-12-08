import { createIndicatorEngine, latestValues, type IndicatorEngine } from '../../core/indicators/indicator-engine';
import type { Candle } from '../../core/models/candle';
import type {
  DatedValue,
  IndicatorInput,
  IndicatorLatestValues,
  IndicatorResult,
} from '../../core/models/indicator';
import type { Timeframe } from '../../core/models/timeframe';
import type { MarketDataStore, MarketSnapshot } from '../chart';

export const FORMING_UPDATE_INTERVAL_MS = 1000;

type FeedPoints = readonly DatedValue[] | null;

export interface IndicatorSnapshot {
  readonly timeframe: Timeframe;
  readonly result: IndicatorResult | null;
  readonly candles: readonly Candle[];
  readonly latest: IndicatorLatestValues | null;
  readonly latestDailyTime: number | null;
  readonly changedFrom: number;
  readonly computeId: number;
  readonly version: number;
}

interface CacheEntry {
  readonly engine: IndicatorEngine;
  result: IndicatorResult | null;
  candles: readonly Candle[];
  computeId: number;
  dataVersion: number;
  tickVersion: number;
  fearGreed: FeedPoints;
  mvrvZ: FeedPoints;
}

const NO_CANDLES: readonly Candle[] = [];

export class IndicatorStore {
  private readonly market: MarketDataStore;
  private readonly listeners = new Set<() => void>();
  private readonly entries = new Map<Timeframe, CacheEntry>();
  private snapshot: IndicatorSnapshot;
  private timeframe: Timeframe;
  private fearGreed: FeedPoints = null;
  private mvrvZ: FeedPoints = null;
  private nextComputeId = 1;
  private version = 0;
  private lastFormingAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unsubscribeMarket: (() => void) | null = null;

  constructor(market: MarketDataStore, timeframe: Timeframe) {
    this.market = market;
    this.timeframe = timeframe;
    this.snapshot = {
      timeframe,
      result: null,
      candles: NO_CANDLES,
      latest: null,
      latestDailyTime: null,
      changedFrom: 0,
      computeId: 0,
      version: 0,
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): IndicatorSnapshot => this.snapshot;

  start(): void {
    if (this.unsubscribeMarket) return;
    this.unsubscribeMarket = this.market.subscribe(this.onMarket);
    this.refresh(true);
  }

  stop(): void {
    this.unsubscribeMarket?.();
    this.unsubscribeMarket = null;
    this.clearTimer();
  }

  setTimeframe(timeframe: Timeframe): void {
    if (timeframe === this.timeframe) return;
    this.timeframe = timeframe;
    this.clearTimer();
    if (this.unsubscribeMarket) this.refresh(true);
  }

  setFeeds(fearGreed: FeedPoints, mvrvZ: FeedPoints): void {
    if (fearGreed === this.fearGreed && mvrvZ === this.mvrvZ) return;
    this.fearGreed = fearGreed;
    this.mvrvZ = mvrvZ;
    if (this.unsubscribeMarket) this.refresh(true);
  }

  private readonly onMarket = (): void => {
    this.refresh(false);
  };

  private clearTimer(): void {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private entryFor(timeframe: Timeframe): CacheEntry {
    let entry = this.entries.get(timeframe);
    if (!entry) {
      entry = {
        engine: createIndicatorEngine(),
        result: null,
        candles: NO_CANDLES,
        computeId: 0,
        dataVersion: -1,
        tickVersion: -1,
        fearGreed: null,
        mvrvZ: null,
      };
      this.entries.set(timeframe, entry);
    }
    return entry;
  }

  private input(market: MarketSnapshot): IndicatorInput {
    return {
      candles: market.candles,
      formingTimes: market.formingTimes,
      feeds: { fearGreed: this.fearGreed, mvrvZ: this.mvrvZ },
    };
  }

  private refresh(immediate: boolean): void {
    try {
      this.refreshNow(immediate);
    } catch (error) {
      console.error('[Indicators] could not calculate the indicators:', error);
    }
  }

  private refreshNow(immediate: boolean): void {
    const market = this.market.getSnapshot();
    const timeframe = this.timeframe;
    if (market.candles['1D'].length === 0) {
      if (this.snapshot.result !== null || this.snapshot.timeframe !== timeframe) this.publishEmpty(timeframe);
      return;
    }
    const entry = this.entryFor(timeframe);
    const stale =
      entry.result === null ||
      entry.dataVersion !== market.dataVersion ||
      entry.fearGreed !== this.fearGreed ||
      entry.mvrvZ !== this.mvrvZ;
    if (stale) {
      this.compute(entry, market);
      return;
    }
    if (entry.tickVersion !== market.tickVersion) {
      if (immediate) this.updateForming(entry, market);
      else this.scheduleForming();
      return;
    }
    if (immediate || this.snapshot.timeframe !== timeframe) this.publish(entry, market, entry.result?.times.length ?? 0);
  }

  private scheduleForming(): void {
    if (this.timer !== undefined) return;
    const wait = Math.max(0, this.lastFormingAt + FORMING_UPDATE_INTERVAL_MS - Date.now());
    if (wait === 0) {
      this.updateForming(this.entryFor(this.timeframe), this.market.getSnapshot());
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.refresh(false);
    }, wait);
  }

  private compute(entry: CacheEntry, market: MarketSnapshot): void {
    this.clearTimer();
    entry.result = entry.engine.compute(this.input(market), this.timeframe);
    entry.computeId = this.nextComputeId++;
    this.settle(entry, market, 0);
  }

  private updateForming(entry: CacheEntry, market: MarketSnapshot): void {
    const previous = entry.result;
    const result = entry.engine.updateForming(this.input(market), this.timeframe);
    entry.result = result;
    const full = !previous || previous.times !== result.times;
    if (full) entry.computeId = this.nextComputeId++;
    this.settle(entry, market, full ? 0 : result.changedFrom);
  }

  private settle(entry: CacheEntry, market: MarketSnapshot, changedFrom: number): void {
    entry.candles = market.candles[this.timeframe];
    entry.dataVersion = market.dataVersion;
    entry.tickVersion = market.tickVersion;
    entry.fearGreed = this.fearGreed;
    entry.mvrvZ = this.mvrvZ;
    this.lastFormingAt = Date.now();
    this.publish(entry, market, changedFrom);
  }

  private publish(entry: CacheEntry, market: MarketSnapshot, changedFrom: number): void {
    const daily = market.candles['1D'];
    this.version += 1;
    this.snapshot = {
      timeframe: this.timeframe,
      result: entry.result,
      candles: entry.candles,
      latest: entry.result ? latestValues(entry.result) : null,
      latestDailyTime: daily.length > 0 ? daily[daily.length - 1].time : null,
      changedFrom,
      computeId: entry.computeId,
      version: this.version,
    };
    this.emit();
  }

  private publishEmpty(timeframe: Timeframe): void {
    this.version += 1;
    this.snapshot = {
      timeframe,
      result: null,
      candles: NO_CANDLES,
      latest: null,
      latestDailyTime: null,
      changedFrom: 0,
      computeId: 0,
      version: this.version,
    };
    this.emit();
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
