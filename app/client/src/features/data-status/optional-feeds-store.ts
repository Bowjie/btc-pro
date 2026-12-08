import type {
  BlockHeightFeed,
  DatedPoint,
  FearGreedPoint,
  FeedAvailability,
  FeedId,
  HalvingEstimate,
  SeriesFeed,
} from '../../core/models/feed';
import type { SourceState } from '../../core/models/source-state';
import { fetchFearGreed } from '../../core/services/alternative-me';
import { fetchMvrvZ } from '../../core/services/bitview';
import { failureReason, isAbortError } from '../../core/services/http';
import { estimateNextHalving, fetchTipHeight } from '../../core/services/mempool-space';

const REFRESH_INTERVAL_MS = 3_600_000;
const PENDING: SourceState = { kind: 'pending' };

export interface OptionalFeedsSnapshot {
  fearGreed: SeriesFeed<FearGreedPoint>;
  mvrvZ: SeriesFeed<DatedPoint>;
  blockHeight: BlockHeightFeed;
  availability: FeedAvailability;
}

const FAILURE_LOG: Readonly<Record<FeedId, string>> = {
  'fear-greed': '[Fear & Greed] alternative.me index could not be loaded',
  'mvrv-z': '[MVRV Z-score] Bitview series could not be loaded',
  'block-height': '[Block height] mempool.space block height could not be loaded',
};

function emptySeries<P extends DatedPoint>(): SeriesFeed<P> {
  return { source: PENDING, points: [], latest: null, available: false, lastSuccessAt: null };
}

function sameFearGreedPoint(a: FearGreedPoint, b: FearGreedPoint): boolean {
  return a.time === b.time && a.value === b.value && a.classification === b.classification;
}

function sameDatedPoint(a: DatedPoint, b: DatedPoint): boolean {
  return a.time === b.time && a.value === b.value;
}

function succeeded<P extends DatedPoint>(
  previous: SeriesFeed<P>,
  fetched: readonly P[],
  at: number,
  same: (a: P, b: P) => boolean,
): SeriesFeed<P> {
  const unchanged = previous.points.length === fetched.length && previous.points.every((p, i) => same(p, fetched[i]));
  const points = unchanged ? previous.points : fetched;
  const newest = points.length > 0 ? points[points.length - 1] : null;
  const keepLatest = previous.latest !== null && newest !== null && same(previous.latest, newest);
  const latest = keepLatest ? previous.latest : newest;
  return { source: { kind: 'ok', at }, points, latest, available: points.length > 0, lastSuccessAt: at };
}

function withSource<F extends { source: SourceState }>(feed: F, source: SourceState): F {
  return feed.source === source ? feed : { ...feed, source };
}

export class OptionalFeedsStore {
  private readonly listeners = new Set<() => void>();
  private readonly controllers = new Map<FeedId, AbortController>();
  private running = false;
  private startTimer: ReturnType<typeof setTimeout> | undefined;
  private refreshTimer: ReturnType<typeof setInterval> | undefined;

  private fearGreed: SeriesFeed<FearGreedPoint> = emptySeries();
  private mvrvZ: SeriesFeed<DatedPoint> = emptySeries();
  private blockHeight: BlockHeightFeed = { source: PENDING, height: null, nextHalving: null, lastSuccessAt: null };
  private snapshot: OptionalFeedsSnapshot = {
    fearGreed: this.fearGreed,
    mvrvZ: this.mvrvZ,
    blockHeight: this.blockHeight,
    availability: { fearGreed: false, mvrvZ: false },
  };

  readonly retry: Readonly<Record<FeedId, () => void>> = {
    'fear-greed': () => this.request('fear-greed', true),
    'mvrv-z': () => this.request('mvrv-z', true),
    'block-height': () => this.request('block-height', true),
  };

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): OptionalFeedsSnapshot => this.snapshot;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.startTimer = setTimeout(() => {
      this.startTimer = undefined;
      this.request('fear-greed', false);
      this.request('mvrv-z', false);
      if (this.blockHeight.lastSuccessAt === null) this.request('block-height', false);
      this.refreshTimer = setInterval(() => {
        this.request('fear-greed', false);
        this.request('mvrv-z', false);
      }, REFRESH_INTERVAL_MS);
    }, 0);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    clearTimeout(this.startTimer);
    clearInterval(this.refreshTimer);
    this.startTimer = undefined;
    this.refreshTimer = undefined;
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
  }

  private request(id: FeedId, showPending: boolean): void {
    if (!this.running) return;
    if (this.controllers.has(id)) {
      if (showPending) {
        this.setSource(id, PENDING);
        this.emit();
      }
      return;
    }
    const controller = new AbortController();
    this.controllers.set(id, controller);
    if (showPending) {
      this.setSource(id, PENDING);
      this.emit();
    }
    this.load(id, controller.signal)
      .then((apply) => {
        if (this.controllers.get(id) !== controller) return;
        apply(Date.now());
        this.emit();
      })
      .catch((error: unknown) => {
        if (this.controllers.get(id) !== controller || isAbortError(error)) return;
        const reason = failureReason(error);
        const kept = id !== 'block-height' && this.hasPoints(id) ? '; the previous values are kept' : '';
        console.error(`${FAILURE_LOG[id]}: ${reason}${kept}`);
        this.setSource(id, { kind: 'failed', reason, at: Date.now() });
        if (id === 'block-height') this.blockHeight = { ...this.blockHeight, height: null, nextHalving: null };
        this.emit();
      })
      .finally(() => {
        if (this.controllers.get(id) === controller) this.controllers.delete(id);
      });
  }

  private load(id: FeedId, signal: AbortSignal): Promise<(at: number) => void> {
    switch (id) {
      case 'fear-greed':
        return fetchFearGreed(signal).then((points) => (at: number) => {
          this.fearGreed = succeeded(this.fearGreed, points, at, sameFearGreedPoint);
        });
      case 'mvrv-z':
        return fetchMvrvZ(signal).then((points) => (at: number) => {
          this.mvrvZ = succeeded(this.mvrvZ, points, at, sameDatedPoint);
        });
      case 'block-height': {
        const requestedAt = Date.now();
        return fetchTipHeight(signal).then((height) => (at: number) => {
          const nextHalving: HalvingEstimate | null = estimateNextHalving(height, requestedAt);
          this.blockHeight = { source: { kind: 'ok', at }, height, nextHalving, lastSuccessAt: at };
        });
      }
    }
  }

  private hasPoints(id: FeedId): boolean {
    if (id === 'fear-greed') return this.fearGreed.available;
    if (id === 'mvrv-z') return this.mvrvZ.available;
    return false;
  }

  private setSource(id: FeedId, source: SourceState): void {
    if (id === 'fear-greed') this.fearGreed = withSource(this.fearGreed, source);
    else if (id === 'mvrv-z') this.mvrvZ = withSource(this.mvrvZ, source);
    else this.blockHeight = withSource(this.blockHeight, source);
  }

  private emit(): void {
    const previous = this.snapshot;
    const { fearGreed, mvrvZ, blockHeight } = this;
    if (previous.fearGreed === fearGreed && previous.mvrvZ === mvrvZ && previous.blockHeight === blockHeight) return;
    const sameAvailability =
      previous.availability.fearGreed === fearGreed.available && previous.availability.mvrvZ === mvrvZ.available;
    const availability = sameAvailability
      ? previous.availability
      : { fearGreed: fearGreed.available, mvrvZ: mvrvZ.available };
    this.snapshot = { fearGreed, mvrvZ, blockHeight, availability };
    for (const listener of [...this.listeners]) listener();
  }
}
