import type { Browser, BrowserContext, Page, TestInfo } from '@playwright/test';
import { BitstampSocket } from './bitstamp-ws.ts';
import { pinClock, toEpochMs, type ClockTime } from './clock.ts';
import { DAY_SECONDS, monthStart, weekStart } from './fixture-data.ts';
import { Sources } from './sources.ts';
import { EXPECTED_FAILURE_NOISE, PageProblems, type PageProblem } from './test.ts';

export const DEFAULT_1D_LEGEND_LINES: readonly string[] = [
  '200-week SMA',
  '50/200-day SMA cross',
  'Bollinger Bands',
  'Volume (Bitstamp, BTC)',
  'RSI 14',
  'MACD 12 26 9',
];

export const DEFAULT_1D_TOGGLES: readonly string[] = ['sma-200w', 'sma-cross', 'rsi', 'macd', 'bollinger', 'volume', 'halving'];

export const MIN_COLOURED_PIXELS = 400;

export type TimeframeLabel = '1D' | '1W' | '1M';

export interface PerfConfig {
  legendLines: readonly string[];
  minColouredPixels: number;
}

export interface ShownResult {
  at: number;
  expectedDate: string;
  coloured: number;
  marks: Record<string, number>;
  resources: { name: string; type: string; start: number; end: number }[];
  longTasks: { start: number; duration: number }[];
  skews: number[];
}

export interface SwitchResult {
  clickAt: number;
  legendAt: number;
  canvasAt: number;
  timedOut: boolean;
}

export interface TradeResult {
  headerAt: number | null;
  legendAt: number | null;
  timedOut: boolean;
}

export interface RecalcEvent {
  at: number;
  clock: number;
  stream: 'indicator-legend' | 'confluence' | 'header' | 'ohlc';
  parts: string[];
}

interface PerfState {
  now(): number;
  shown: ShownResult | null;
  armSwitch(expectedDate: string): void;
  switchResult: Promise<SwitchResult> | null;
  armTrade(priceText: string): void;
  tradeResult: Promise<TradeResult> | null;
  startRecalc(): void;
  stopRecalc(): RecalcEvent[];
}

declare global {
  interface Window {
    __e2ePerf?: PerfState;
  }
}

function perfInit(config: PerfConfig): void {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const perf = window.performance;
  const nativeNow = perf.now.bind(perf);
  const now = () => nativeNow();
  const marks: Record<string, number> = {};
  const resources: { name: string; type: string; start: number; end: number }[] = [];
  const skews: number[] = [];
  const longTasks: { start: number; duration: number }[] = [];
  const mark = (name: string, at?: number) => {
    if (marks[name] === undefined) marks[name] = at ?? now();
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const type = (entry as PerformanceResourceTiming).initiatorType ?? '';
        resources.push({ name: entry.name, type, start: entry.startTime, end: entry.startTime + entry.duration });
      }
    }).observe({ type: 'resource', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) longTasks.push({ start: entry.startTime, duration: entry.duration });
    }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((list) => {
      const at = now();
      for (const entry of list.getEntries()) {
        mark(entry.name, entry.startTime);
        skews.push(at - entry.startTime);
      }
    }).observe({ type: 'paint', buffered: true });
  } catch {
    mark('performance-observer-unavailable');
  }
  mark('probeStart');
  document.addEventListener('DOMContentLoaded', () => mark('domContentLoaded'));
  window.addEventListener('load', () => mark('load'));

  const dayLabel = (ms: number) => {
    const date = new Date(ms);
    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  };

  const legendInfo = () => {
    const legends = Array.from(document.querySelectorAll('[data-component="features/chart/ValueLegend"]'));
    const first = legends[0];
    if (!first) return null;
    const date = first.querySelector(':scope > div > span')?.textContent ?? '';
    const lines = new Map<string, string[]>();
    legends.forEach((legend, legendIndex) => {
      Array.from(legend.children).forEach((row, rowIndex) => {
        if (legendIndex === 0 && rowIndex === 0) return;
        const cells = Array.from(row.children);
        const name = cells[0]?.textContent ?? '';
        const values = cells.slice(1).filter((cell) => cell.tagName !== 'A').map((cell) => cell.textContent ?? '');
        lines.set(name, values);
      });
    });
    return { date, lines };
  };

  const hasNumber = (values: string[] | undefined) =>
    (values ?? []).some((value) => {
      const last = value.trim().split(/\s+/).pop() ?? '';
      return /\d/.test(last) && !last.includes('—');
    });

  const priceCanvas = () => document.querySelector('[data-component="features/chart/PricePane"] canvas') as HTMLCanvasElement | null;

  const canvasSignature = () => {
    const canvas = priceCanvas();
    if (!canvas || canvas.width === 0 || canvas.height === 0) return { hash: 0, coloured: 0 };
    const context = canvas.getContext('2d');
    if (!context) return { hash: 0, coloured: 0 };
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    let coloured = 0;
    for (let index = 0; index < data.length; index += 4) {
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      const a = data[index + 3] ?? 0;
      hash = Math.imul(hash ^ ((r << 24) | (g << 16) | (b << 8) | a), 16777619) >>> 0;
      if (a > 0 && Math.max(r, g, b) - Math.min(r, g, b) > 60) coloured += 1;
    }
    return { hash, coloured };
  };

  let expectedDate: string | null = null;
  const state: PerfState = {
    now,
    shown: null,
    switchResult: null,
    tradeResult: null,
    armSwitch(expected) {
      const started = now();
      const baseline = canvasSignature();
      let clickAt: number | null = null;
      let legendAt: number | null = null;
      let canvasAt: number | null = null;
      document.addEventListener(
        'click',
        () => {
          clickAt = now();
        },
        { capture: true, once: true },
      );
      const check = () => {
        if (clickAt !== null && legendAt === null && legendInfo()?.date === expected) legendAt = now();
      };
      const observer = new MutationObserver(check);
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
      state.switchResult = new Promise((resolve) => {
        const frame = () => {
          check();
          if (clickAt !== null && canvasAt === null) {
            const signature = canvasSignature();
            if (signature.hash !== baseline.hash && signature.coloured >= config.minColouredPixels) canvasAt = now();
          }
          const timedOut = now() - started > 10_000;
          if ((clickAt !== null && legendAt !== null && canvasAt !== null) || timedOut) {
            observer.disconnect();
            resolve({ clickAt: clickAt ?? Number.NaN, legendAt: legendAt ?? Number.NaN, canvasAt: canvasAt ?? Number.NaN, timedOut });
            return;
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    },
    armTrade(priceText) {
      const started = now();
      let headerAt: number | null = null;
      let legendAt: number | null = null;
      const header = () => document.querySelector('[data-component="features/chart/ChartHeader"] h1 + span')?.textContent?.trim() ?? '';
      const legendClose = () => {
        const row = document.querySelector('[data-component="features/chart/ValueLegend"] > div');
        const cell = Array.from(row?.children ?? []).find((child) => /^C\s/.test(child.textContent ?? ''));
        return (cell?.textContent ?? '').replace(/^C\s+/, '').trim();
      };
      if (header() === priceText || legendClose() === priceText) throw new Error(`armTrade: ${priceText} is already on screen`);
      state.tradeResult = new Promise((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const check = () => {
          const at = now();
          if (headerAt === null && header() === priceText) headerAt = at;
          if (legendAt === null && legendClose() === priceText) legendAt = at;
          if (headerAt !== null && legendAt !== null) finish(false);
        };
        const observer = new MutationObserver(check);
        const finish = (timedOut: boolean) => {
          observer.disconnect();
          clearTimeout(timer);
          resolve({ headerAt, legendAt, timedOut });
        };
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        timer = setTimeout(() => finish(true), Math.max(0, 10_000 - (now() - started)));
      });
    },
    startRecalc() {
      const events: RecalcEvent[] = [];
      const signatures = () => {
        const legends = Array.from(document.querySelectorAll('[data-component="features/chart/ValueLegend"]'));
        const indicatorRows: string[] = [];
        let ohlc = '';
        legends.forEach((legend, legendIndex) => {
          Array.from(legend.children).forEach((row, rowIndex) => {
            if (legendIndex === 0 && rowIndex === 0) ohlc = row.textContent ?? '';
            else indicatorRows.push(row.textContent ?? '');
          });
        });
        const confluence: string[] = [];
        for (const chip of Array.from(document.querySelectorAll('li[data-indicator] [data-state]'))) {
          const row = chip.closest('li[data-indicator]');
          confluence.push(`chip ${row?.getAttribute('data-indicator') ?? '?'}=${chip.getAttribute('data-state') ?? ''}:${chip.textContent ?? ''}`);
        }
        for (const card of Array.from(document.querySelectorAll('[data-component="features/confluence/Tally"]'))) confluence.push(`tally ${card.textContent ?? ''}`);
        const notes = document.querySelector('[data-component="features/confluence/ContextNotes"] dl');
        confluence.push(`notes ${notes?.textContent ?? ''}`);
        const header = document.querySelector('[data-component="features/chart/ChartHeader"] h1 + span')?.textContent ?? '';
        return { indicatorRows, confluence, ohlc, header };
      };
      let previous = signatures();
      const diff = (before: string[], after: string[]) => {
        const changed: string[] = [];
        const length = Math.max(before.length, after.length);
        for (let index = 0; index < length; index += 1) {
          if (before[index] !== after[index]) changed.push((after[index] ?? before[index] ?? '').slice(0, 40));
        }
        return changed;
      };
      const observer = new MutationObserver(() => {
        const at = now();
        const clock = Date.now();
        const next = signatures();
        const legendChanges = diff(previous.indicatorRows, next.indicatorRows);
        if (legendChanges.length > 0) events.push({ at, clock, stream: 'indicator-legend', parts: legendChanges });
        const confluenceChanges = diff(previous.confluence, next.confluence);
        if (confluenceChanges.length > 0) events.push({ at, clock, stream: 'confluence', parts: confluenceChanges });
        if (previous.header !== next.header) events.push({ at, clock, stream: 'header', parts: [next.header] });
        if (previous.ohlc !== next.ohlc) events.push({ at, clock, stream: 'ohlc', parts: [] });
        previous = next;
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      state.stopRecalc = () => {
        observer.disconnect();
        return events;
      };
    },
    stopRecalc() {
      return [];
    },
  };
  window.__e2ePerf = state;

  const frame = () => {
    if (state.shown) return;
    const at = now();
    if (Array.from(document.querySelectorAll('[role="status"]')).some((node) => node.textContent?.includes('Loading price history'))) mark('loadingShown', at);
    expectedDate ??= dayLabel(Date.now());
    const info = legendInfo();
    if (info) {
      mark('legendShown', at);
      const linesReady = config.legendLines.every((name) => hasNumber(info.lines.get(name)));
      if (linesReady) mark('legendLines', at);
      const signature = canvasSignature();
      const drawn = signature.coloured >= config.minColouredPixels;
      if (drawn) mark('canvasDrawn', at);
      if (linesReady && drawn) mark('chartDrawn', at);
      if (info.date === expectedDate) {
        mark('legendDate', at);
        if (linesReady && drawn) {
          state.shown = { at, expectedDate, coloured: signature.coloured, marks: { ...marks }, resources: [...resources], longTasks: [...longTasks], skews: [...skews] };
          return;
        }
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const DEFAULT_CONFIG: PerfConfig = { legendLines: DEFAULT_1D_LEGEND_LINES, minColouredPixels: MIN_COLOURED_PIXELS };

export async function installPerfProbe(target: Page | BrowserContext, config: PerfConfig = DEFAULT_CONFIG): Promise<void> {
  await target.addInitScript(perfInit, config);
}

export interface RequestEntry {
  at: number;
  url: string;
  type: string;
}

export interface PerfSession {
  context: BrowserContext;
  page: Page;
  sources: Sources | null;
  ws: BitstampSocket | null;
  problems: PageProblems;
  requests: RequestEntry[];
  close(): Promise<void>;
}

export interface PerfSessionOptions {
  baseURL: string;
  clockTime: ClockTime | null;
  liveNetwork: boolean;
}

export async function openPerfSession(browser: Browser, testInfo: TestInfo, options: PerfSessionOptions): Promise<PerfSession> {
  const viewport = testInfo.project.use.viewport ?? { width: 1280, height: 800 };
  const context = await browser.newContext({ baseURL: options.baseURL, viewport, locale: 'en-US', timezoneId: 'UTC' });
  await installPerfProbe(context);
  let sources: Sources | null = null;
  let ws: BitstampSocket | null = null;
  if (!options.liveNetwork) {
    const asOf = new Date(options.clockTime === null ? Date.now() : toEpochMs(options.clockTime)).toISOString().slice(0, 10);
    sources = await new Sources(context, { asOf }).install();
    ws = await new BitstampSocket(context).install();
  }
  const page = await context.newPage();
  ws?.bindPage(page);
  if (options.clockTime !== null) await pinClock(page, options.clockTime);
  const problems = new PageProblems();
  await problems.attach(page);
  const requests: RequestEntry[] = [];
  page.on('request', (request) => requests.push({ at: Date.now(), url: request.url(), type: request.resourceType() }));
  return {
    context,
    page,
    sources,
    ws,
    problems,
    requests,
    close: async () => {
      await context.close();
    },
  };
}

export interface VisitSample {
  inPageMs: number;
  wallMs: number;
  expectedDate: string;
  coloured: number;
  marks: Record<string, number>;
  lastBitstampResponseMs: number | null;
  bitstampRequests: string[];
  longTaskMs: number;
  longTaskCount: number;
  resourceCount: number;
  lastScriptMs: number | null;
  paintSkewMs: number[];
}

export async function measureVisit(session: PerfSession, kind: 'goto' | 'reload', timeout = 30_000): Promise<VisitSample> {
  const { page } = session;
  const firstRequest = session.requests.length;
  const started = Date.now();
  if (kind === 'goto') await page.goto('/', { waitUntil: 'commit' });
  else await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => window.__e2ePerf?.shown != null, null, { polling: 16, timeout });
  const wallMs = Date.now() - started;
  const shown = await page.evaluate(() => window.__e2ePerf?.shown ?? null);
  if (!shown) throw new Error('measureVisit: the probe reported nothing');
  const bitstamp = shown.resources.filter((entry) => entry.name.includes('bitstamp.net/api/v2/ohlc'));
  const scripts = shown.resources.filter((entry) => entry.type === 'script' || /\.(m?[jt]sx?)(\?|$)/.test(new URL(entry.name).pathname));
  const paintSkewMs = shown.skews.map(round);
  if (paintSkewMs.length === 0 || paintSkewMs.some((skew) => skew < -1 || skew > 2_000)) {
    throw new Error(`measureVisit: the probe clock does not match the native paint timing (skews ${JSON.stringify(paintSkewMs)})`);
  }
  return {
    inPageMs: round(shown.at),
    wallMs,
    expectedDate: shown.expectedDate,
    coloured: shown.coloured,
    marks: Object.fromEntries(Object.entries(shown.marks).map(([name, at]) => [name, round(at)])),
    lastBitstampResponseMs: bitstamp.length > 0 ? round(Math.max(...bitstamp.map((entry) => entry.end))) : null,
    bitstampRequests: session.requests.slice(firstRequest).filter((entry) => entry.url.includes('bitstamp.net')).map((entry) => entry.url),
    longTaskMs: round(shown.longTasks.reduce((sum, entry) => sum + entry.duration, 0)),
    longTaskCount: shown.longTasks.length,
    resourceCount: shown.resources.length,
    lastScriptMs: scripts.length > 0 ? round(Math.max(...scripts.map((entry) => entry.end))) : null,
    paintSkewMs,
  };
}

export async function waitForShownSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__e2ePerf?.shown != null && document.querySelector('[data-component="features/confluence/ConfluencePanel"]') !== null, null, {
    polling: 50,
    timeout: 30_000,
  });
}

export function sessionErrors(session: PerfSession): PageProblem[] {
  return session.problems.errors({ ignore: EXPECTED_FAILURE_NOISE });
}

export interface Stats {
  n: number;
  median: number;
  max: number;
  min: number;
  values: number[];
}

export function stats(values: number[]): Stats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const middle = Math.floor(n / 2);
  const median = n === 0 ? Number.NaN : n % 2 === 1 ? (sorted[middle] ?? Number.NaN) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  return { n, median: round(median), max: round(sorted[n - 1] ?? Number.NaN), min: round(sorted[0] ?? Number.NaN), values: values.map(round) };
}

export function round(value: number): number {
  return Math.round(value * 10) / 10;
}

export async function reportPerf(testInfo: TestInfo, name: string, data: unknown, lines: string[]): Promise<void> {
  for (const line of lines) console.log(`[perf] ${line}`);
  await testInfo.attach(`perf-${name}.json`, { body: JSON.stringify(data, null, 2), contentType: 'application/json' });
}

export async function pageClockOffset(page: Page): Promise<{ offset: number; rtt: number }> {
  let best: { offset: number; rtt: number } | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const before = Date.now();
    const stamp = await page.evaluate(() => window.__e2ePerf?.now() ?? Number.NaN);
    const after = Date.now();
    const rtt = after - before;
    if (best === null || rtt < best.rtt) best = { offset: (before + after) / 2 - stamp, rtt };
  }
  if (best === null) throw new Error('pageClockOffset: no sample');
  return best;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function legendDateFor(nowMs: number, timeframe: TimeframeLabel): string {
  const seconds = Math.floor(nowMs / 1000);
  const day = (time: number) => {
    const date = new Date(time * 1000);
    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  };
  if (timeframe === '1W') return `Week of ${day(weekStart(seconds))}`;
  if (timeframe === '1M') {
    const date = new Date(monthStart(seconds) * 1000);
    return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
  return day(Math.floor(seconds / DAY_SECONDS) * DAY_SECONDS);
}

export function formatUsd(price: number): string {
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
