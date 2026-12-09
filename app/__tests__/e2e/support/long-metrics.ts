import type { CDPSession, Page } from '@playwright/test';
import type { BitstampSocket } from './bitstamp-ws.ts';

export type LongSource = 'live' | 'fixture';

export interface LongConfig {
  minutes: number;
  source: LongSource;
  exerciseEvery: number;
  trendFrom: number;
}

export function longConfig(env: NodeJS.ProcessEnv = process.env): LongConfig {
  const minutes = Number(env.E2E_LONG_MINUTES ?? '30');
  if (!Number.isFinite(minutes) || minutes < 1) throw new Error(`E2E_LONG_MINUTES must be a number >= 1, got "${env.E2E_LONG_MINUTES}"`);
  const source = (env.E2E_LONG_SOURCE ?? 'live').toLowerCase();
  if (source !== 'live' && source !== 'fixture') throw new Error(`E2E_LONG_SOURCE must be live or fixture, got "${env.E2E_LONG_SOURCE}"`);
  const whole = Math.floor(minutes);
  const exerciseEvery = Math.max(1, Math.floor(Number(env.E2E_LONG_EXERCISE_EVERY ?? '5')) || 5);
  return { minutes: whole, source, exerciseEvery, trendFrom: whole >= 10 ? 5 : 0 };
}

export interface MemorySample {
  minute: number;
  at: string;
  heapUsedMB: number;
  heapTotalMB: number;
  nodes: number;
  listeners: number;
  layoutObjects: number;
  documents: number;
  status: string;
  price: string;
  priceChanges: number;
  distinctPrices: number;
  tradesPushed: number | null;
  perfEntries: number;
}

export interface MemoryReading {
  heapUsed: number;
  heapTotal: number;
  nodes: number;
  listeners: number;
  layoutObjects: number;
  documents: number;
}

export class MemoryProbe {
  private constructor(private readonly session: CDPSession) {}

  static async open(page: Page): Promise<MemoryProbe> {
    const session = await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    await session.send('HeapProfiler.enable');
    return new MemoryProbe(session);
  }

  async read(): Promise<MemoryReading> {
    await this.session.send('HeapProfiler.collectGarbage');
    await this.session.send('HeapProfiler.collectGarbage');
    const { metrics } = await this.session.send('Performance.getMetrics');
    const value = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? Number.NaN;
    return {
      heapUsed: value('JSHeapUsedSize'),
      heapTotal: value('JSHeapTotalSize'),
      nodes: value('Nodes'),
      listeners: value('JSEventListeners'),
      layoutObjects: value('LayoutObjects'),
      documents: value('Documents'),
    };
  }

  async close(): Promise<void> {
    await this.session.detach().catch(() => undefined);
  }
}

export interface PriceWindow {
  price: string;
  changes: number;
  distinct: number;
}

interface PriceWatchState {
  last: string;
  changes: number;
  distinct: Set<string>;
}

export async function installPriceWatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const header = document.querySelector('[data-component="features/chart/ChartHeader"]');
    if (!header) throw new Error('No chart header to watch');
    const read = () => (header.querySelector('h1 + span')?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const state: PriceWatchState = { last: read(), changes: 0, distinct: new Set<string>() };
    (window as unknown as { __qa6PriceWatch?: PriceWatchState }).__qa6PriceWatch = state;
    new MutationObserver(() => {
      const text = read();
      if (text === state.last) return;
      state.last = text;
      state.changes += 1;
      state.distinct.add(text);
    }).observe(header, { subtree: true, childList: true, characterData: true });
  });
}

export async function takePriceWindow(page: Page): Promise<PriceWindow> {
  return page.evaluate(() => {
    const state = (window as unknown as { __qa6PriceWatch?: PriceWatchState }).__qa6PriceWatch;
    if (!state) return { price: '', changes: 0, distinct: 0 };
    const result = { price: state.last, changes: state.changes, distinct: state.distinct.size };
    state.changes = 0;
    state.distinct = new Set<string>();
    return result;
  });
}

export interface StatusChange {
  at: number;
  elapsedS: number;
  status: string;
}

export class StatusTrail {
  private readonly changes: StatusChange[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  constructor(
    private readonly page: Page,
    private readonly startedAt: number,
  ) {}

  start(intervalMs = 1000): void {
    this.timer = setInterval(() => void this.tick(), intervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<string> {
    if (this.busy || this.page.isClosed()) return this.current();
    this.busy = true;
    try {
      const label = await this.page
        .evaluate(() => document.querySelector('[aria-label^="Data status:"]')?.getAttribute('aria-label') ?? null)
        .catch(() => null);
      const status = (label ?? '?').replace(/^Data status: /, '');
      this.record(status);
      return status;
    } finally {
      this.busy = false;
    }
  }

  record(status: string): void {
    if (this.current() === status) return;
    const at = Date.now();
    this.changes.push({ at, elapsedS: Math.round((at - this.startedAt) / 100) / 10, status });
  }

  current(): string {
    return this.changes[this.changes.length - 1]?.status ?? '';
  }

  trail(): StatusChange[] {
    return [...this.changes];
  }

  longestNonLiveMs(until = Date.now()): number {
    let longest = 0;
    for (let index = 0; index < this.changes.length; index += 1) {
      const change = this.changes[index];
      if (!change || change.status === 'Live') continue;
      const end = this.changes[index + 1]?.at ?? until;
      longest = Math.max(longest, end - change.at);
    }
    return longest;
  }
}

export class TradePump {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pushed = 0;
  private pushedInWindow = 0;
  private failed = 0;
  private lastError = '';
  private price: number;
  private seed: number;

  constructor(
    private readonly ws: BitstampSocket,
    startPrice: number,
    seed = 20_261_208,
  ) {
    this.price = startPrice;
    this.seed = seed;
  }

  start(): void {
    const loop = () => {
      const count = 1 + Math.floor(this.random() * 3);
      for (let index = 0; index < count; index += 1) this.pushOne();
      this.timer = setTimeout(loop, 1000);
    };
    this.timer = setTimeout(loop, 250);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  takeWindow(): number {
    const count = this.pushedInWindow;
    this.pushedInWindow = 0;
    return count;
  }

  totals(): { pushed: number; failed: number; lastError: string; price: number } {
    return { pushed: this.pushed, failed: this.failed, lastError: this.lastError, price: this.price };
  }

  private pushOne(): void {
    const step = (this.random() - 0.5) * 30;
    this.price = Math.max(1000, Math.round((this.price + step) * 100) / 100);
    const amount = Math.round((0.0005 + this.random() * 0.25) * 1e8) / 1e8;
    try {
      this.ws.pushTradeAt(this.price, Math.floor(Date.now() / 1000), amount);
      this.pushed += 1;
      this.pushedInWindow += 1;
    } catch (error) {
      this.failed += 1;
      this.lastError = error instanceof Error ? error.message : String(error);
    }
  }

  private random(): number {
    this.seed = (this.seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return this.seed / 2_147_483_648;
  }
}

export interface TrendRule {
  percent: number;
  r2: number;
  slopeLimit: number | null;
}

export const HEAP_RULE: TrendRule = { percent: 3, r2: 0.7, slopeLimit: 0.05 };
export const COUNT_RULE: TrendRule = { percent: 0, r2: 0.7, slopeLimit: null };

export interface Trend {
  field: string;
  from: number;
  to: number;
  points: number;
  first: number;
  last: number;
  change: number;
  changePercent: number;
  fittedPercent: number;
  slopePerMinute: number;
  robustSlopePerMinute: number;
  r2: number;
  rule: TrendRule;
  reasons: string[];
  steady: boolean;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return Number.NaN;
  return sorted.length % 2 === 1 ? (sorted[middle] ?? Number.NaN) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function theilSen(xs: number[], ys: number[]): number {
  const slopes: number[] = [];
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = i + 1; j < xs.length; j += 1) {
      const dx = (xs[j] ?? 0) - (xs[i] ?? 0);
      if (dx !== 0) slopes.push(((ys[j] ?? 0) - (ys[i] ?? 0)) / dx);
    }
  }
  return median(slopes);
}

export function trend(samples: MemorySample[], field: 'heapUsedMB' | 'nodes' | 'listeners' | 'layoutObjects', from: number, rule: TrendRule = field === 'heapUsedMB' ? HEAP_RULE : COUNT_RULE): Trend {
  const points = samples.filter((sample) => sample.minute >= from);
  const xs = points.map((sample) => sample.minute);
  const ys = points.map((sample) => sample[field]);
  const n = xs.length;
  const first = ys[0] ?? Number.NaN;
  const last = ys[n - 1] ?? Number.NaN;
  const changePercent = first === 0 ? 0 : ((last - first) / first) * 100;
  const base = { field, from, to: xs[n - 1] ?? from, points: n, first, last, change: last - first, changePercent, rule };
  if (n < 3) return { ...base, fittedPercent: Number.NaN, slopePerMinute: Number.NaN, robustSlopePerMinute: Number.NaN, r2: Number.NaN, reasons: [], steady: false };
  const meanX = xs.reduce((sum, x) => sum + x, 0) / n;
  const meanY = ys.reduce((sum, y) => sum + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let index = 0; index < n; index += 1) {
    const dx = (xs[index] ?? 0) - meanX;
    const dy = (ys[index] ?? 0) - meanY;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  const slope = sxx === 0 ? 0 : sxy / sxx;
  const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
  const span = (xs[n - 1] ?? 0) - (xs[0] ?? 0);
  const start = meanY - slope * (meanX - (xs[0] ?? 0));
  const fittedPercent = start === 0 ? 0 : ((slope * span) / start) * 100;
  const robust = theilSen(xs, ys);
  const reasons: string[] = [];
  if (slope > 0 && r2 > rule.r2 && fittedPercent > rule.percent && last > first) {
    reasons.push(`fitted rise ${fittedPercent.toFixed(2)} % > ${rule.percent} % with R2 ${r2.toFixed(3)} > ${rule.r2}`);
  }
  if (rule.slopeLimit !== null && robust > rule.slopeLimit) {
    reasons.push(`Theil-Sen slope ${robust.toFixed(4)}/min > ${rule.slopeLimit}/min`);
  }
  return { ...base, fittedPercent, slopePerMinute: slope, robustSlopePerMinute: robust, r2, reasons, steady: reasons.length > 0 };
}

export function formatTable(samples: MemorySample[]): string {
  const head = ['min', 'heapMB', 'totalMB', 'nodes', 'listeners', 'layout', 'docs', 'status', 'price', 'changes', 'distinct', 'pushed'];
  const rows = samples.map((sample) => [
    String(sample.minute),
    sample.heapUsedMB.toFixed(2),
    sample.heapTotalMB.toFixed(2),
    String(sample.nodes),
    String(sample.listeners),
    String(sample.layoutObjects),
    String(sample.documents),
    sample.status,
    sample.price,
    String(sample.priceChanges),
    String(sample.distinctPrices),
    sample.tradesPushed === null ? '-' : String(sample.tradesPushed),
  ]);
  const widths = head.map((title, column) => Math.max(title.length, ...rows.map((row) => (row[column] ?? '').length)));
  const line = (cells: string[]) => `| ${cells.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join(' | ')} |`;
  return [line(head), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)].join('\n');
}

export function formatTrend(entry: Trend): string {
  const verdict = entry.steady ? `STEADY GROWTH (${entry.reasons.join('; ')})` : 'flat';
  return `${entry.field}: minutes ${entry.from}-${entry.to} (${entry.points} points) ${entry.first.toFixed(2)} -> ${entry.last.toFixed(2)}, change ${entry.change.toFixed(2)} (${entry.changePercent.toFixed(2)} %), fitted rise ${entry.fittedPercent.toFixed(2)} %, least-squares slope ${entry.slopePerMinute.toFixed(4)}/min, Theil-Sen slope ${entry.robustSlopePerMinute.toFixed(4)}/min, R2 ${entry.r2.toFixed(3)}, ${verdict}`;
}
