import { computeConfluence } from '../../core/confluence/confluence';
import { emptyReadings } from '../../core/confluence/empty-readings';
import { sma200WeekStep } from '../../core/confluence/weekly-average';
import type {
  ConfluenceReadings,
  StateReading,
  IndicatorStates,
  TallyIndicatorId,
} from '../../core/models/confluence';
import type { DataStatusReading } from '../../core/models/data-status';
import type { FeedAvailability, HalvingEstimate } from '../../core/models/feed';
import type { MarketDataStore, MarketSnapshot } from '../chart';
import { deriveDataStatus } from '../data-status';
import type { IndicatorSnapshot } from '../indicators';
import type { SecondClock } from './second-clock';

const DAY_MS = 86_400_000;

export interface ConfluenceSources {
  readonly indicators: IndicatorSnapshot;
  readonly feeds: FeedAvailability;
  readonly nextHalving: HalvingEstimate | null;
}

export interface ConfluenceSnapshot {
  readonly ready: boolean;
  readonly readings: ConfluenceReadings;
  readonly status: DataStatusReading;
}

function sameJson(previous: unknown, next: unknown): boolean {
  return JSON.stringify(previous) === JSON.stringify(next);
}

function keepSame<T>(previous: T | undefined, next: T): T {
  return previous !== undefined && sameJson(previous, next) ? previous : next;
}

function keepStates(previous: IndicatorStates | undefined, next: IndicatorStates): IndicatorStates {
  if (!previous) return next;
  let changed = false;
  const merged = {} as Record<TallyIndicatorId, StateReading>;
  for (const id of Object.keys(next) as TallyIndicatorId[]) {
    const before = previous[id];
    const after = next[id];
    const same = before.state === after.state && before.flag === after.flag;
    merged[id] = same ? before : after;
    if (!same) changed = true;
  }
  return changed ? merged : previous;
}

export class ConfluenceStore {
  private readonly market: MarketDataStore;
  private readonly clock: SecondClock;
  private readonly listeners = new Set<() => void>();
  private sources: ConfluenceSources;
  private snapshot: ConfluenceSnapshot;
  private dirty = false;
  private lastMarket: MarketSnapshot | null = null;
  private lastDay = -1;
  private failure: string | null = null;
  private unsubscribeClock: (() => void) | null = null;

  constructor(market: MarketDataStore, clock: SecondClock, sources: ConfluenceSources) {
    this.market = market;
    this.clock = clock;
    this.sources = sources;
    this.snapshot = this.initialSnapshot(clock.getSnapshot());
  }

  private initialSnapshot(now: number): ConfluenceSnapshot {
    try {
      return this.build(now, undefined);
    } catch (error) {
      this.reportFailure(error);
      return {
        ready: false,
        readings: emptyReadings(this.sources.indicators.timeframe),
        status: { status: 'Connecting', label: 'Connecting', lastUpdatedAt: null },
      };
    }
  }

  private reportFailure(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    if (message === this.failure) return;
    this.failure = message;
    console.error('[Confluence] could not calculate the readings:', error);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (!this.unsubscribeClock) {
      this.dirty = true;
      this.unsubscribeClock = this.clock.subscribe(this.onTick);
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size > 0 || !this.unsubscribeClock) return;
      this.unsubscribeClock();
      this.unsubscribeClock = null;
    };
  };

  readonly getSnapshot = (): ConfluenceSnapshot => this.snapshot;

  setSources(sources: ConfluenceSources): void {
    const previous = this.sources;
    if (sources === previous) return;
    this.sources = sources;
    const immediate =
      sources.indicators.timeframe !== previous.indicators.timeframe ||
      sources.indicators.computeId !== previous.indicators.computeId ||
      sources.feeds !== previous.feeds ||
      sources.nextHalving !== previous.nextHalving;
    if (immediate) this.refresh(this.clock.getSnapshot());
    else this.dirty = true;
  }

  private readonly onTick = (): void => {
    const now = this.clock.getSnapshot();
    const day = Math.floor(now / DAY_MS);
    if (this.dirty || day !== this.lastDay || this.market.getSnapshot() !== this.lastMarket) {
      this.refresh(now);
      return;
    }
    this.refreshStatus(now);
  };

  private refresh(now: number): void {
    try {
      this.publish(this.build(now, this.snapshot));
      this.failure = null;
    } catch (error) {
      this.reportFailure(error);
    }
  }

  private refreshStatus(now: number): void {
    const status = this.status(this.market.getSnapshot(), now, this.snapshot.status);
    if (status === this.snapshot.status) return;
    this.publish({ ...this.snapshot, status });
  }

  private status(market: MarketSnapshot, now: number, previous: DataStatusReading | undefined): DataStatusReading {
    const next = deriveDataStatus(
      {
        startedAt: market.startedAt,
        history: market.history,
        feed: market.feed,
        priceUpdatedAt: market.price.updatedAt,
        cacheWrittenAt: market.cache.writtenAt,
      },
      now,
    );
    return previous && previous.status === next.status && previous.label === next.label ? previous : next;
  }

  private build(now: number, previous: ConfluenceSnapshot | undefined): ConfluenceSnapshot {
    const market = this.market.getSnapshot();
    const { indicators, feeds, nextHalving } = this.sources;
    const { result, timeframe } = indicators;
    const next = computeConfluence({
      timeframe,
      now,
      price: market.price.value ?? market.candles['1D'].at(-1)?.close ?? null,
      latest: indicators.latest,
      feeds,
      sma200Week: sma200WeekStep(market.candles['1W']),
      bollinger: result ? { times: result.times, lines: result.series.bollinger.lines } : null,
      volume: result ? { times: result.times, lines: result.series.volume.lines } : null,
      formingTime: market.formingTimes[timeframe],
      nextHalving,
    });
    this.dirty = false;
    this.lastMarket = market;
    this.lastDay = Math.floor(now / DAY_MS);
    const before = previous?.readings;
    const states = keepStates(before?.states, next.states);
    const tallies = keepSame(before?.tallies, next.tallies);
    const notes = keepSame(before?.notes, next.notes);
    const readings =
      before && before.timeframe === next.timeframe && before.states === states && before.tallies === tallies && before.notes === notes
        ? before
        : { timeframe: next.timeframe, states, tallies, notes };
    return { ready: market.candles['1D'].length > 0, readings, status: this.status(market, now, previous?.status) };
  }

  private publish(next: ConfluenceSnapshot): void {
    const current = this.snapshot;
    if (next.ready === current.ready && next.readings === current.readings && next.status === current.status) return;
    this.snapshot = next;
    for (const listener of [...this.listeners]) listener();
  }
}
