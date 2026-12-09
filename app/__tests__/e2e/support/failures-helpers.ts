import type { Page } from '@playwright/test';
import type { AppPage, SourceRowReading, TallyReading } from './app.ts';
import type { BitstampSocket } from './bitstamp-ws.ts';
import { fastForward } from './clock.ts';
import { DAY_SECONDS, lastFixtureCandle, type Candle } from './fixture-data.ts';
import type { SourceMode, SourceName, SourceRequest, Sources } from './sources.ts';

export const FAILURE_REASON: Readonly<Record<Exclude<SourceMode, 'fixture'>, string>> = {
  abort: 'no response',
  '503': 'HTTP 503',
  hang: 'no response',
};

export const ROW_NAME: Readonly<Record<SourceName, string>> = {
  bitstamp: 'Candles',
  'alternative-me': 'Fear & Greed',
  bitview: 'MVRV Z-score',
  mempool: 'Block height',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const LAST_HALVING_MS = Date.UTC(2024, 3, 20);
export const NEXT_HALVING_HEIGHT = 1_050_000;

async function settle(page: Page): Promise<void> {
  await page.evaluate(() => Promise.resolve());
  await new Promise((resolve) => setTimeout(resolve, 120));
}

export async function advance(page: Page, totalMs: number, stepMs = 5000): Promise<void> {
  let remaining = totalMs;
  while (remaining > 0) {
    const step = Math.min(stepMs, remaining);
    await fastForward(page, step);
    remaining -= step;
    await settle(page);
  }
}

export async function advanceTo(page: Page, targetPageMs: number, stepMs = 2000): Promise<number> {
  for (;;) {
    const now = await page.evaluate(() => Date.now());
    const remaining = targetPageMs - now;
    if (remaining <= 0) return now;
    await advance(page, Math.min(stepMs, remaining), stepMs);
  }
}

export async function advanceUntil(
  page: Page,
  condition: () => boolean | Promise<boolean>,
  options: { stepMs?: number; maxMs: number; what: string },
): Promise<number> {
  const stepMs = options.stepMs ?? 2000;
  let elapsed = 0;
  while (!(await condition())) {
    if (elapsed >= options.maxMs) throw new Error(`advanceUntil: ${options.what} did not happen within ${options.maxMs} ms of page time`);
    await advance(page, stepMs, stepMs);
    elapsed += stepMs;
  }
  return elapsed;
}

export function hhmmss(ms: number): string {
  const date = new Date(ms);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`;
}

export function staleLabels(fromMs: number, toMs: number): string[] {
  const labels = new Set<string>();
  for (let at = Math.floor(fromMs / 1000) * 1000; at <= toMs; at += 1000) labels.add(`Stale — last updated ${hhmmss(at)}`);
  return [...labels];
}

export function formatDay(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function daysSinceLastHalving(nowMs: number): number {
  return Math.floor((Math.floor(nowMs / 86_400_000) * 86_400_000 - LAST_HALVING_MS) / 86_400_000);
}

export function sinceHalvingText(nowMs: number): string {
  const days = daysSinceLastHalving(nowMs);
  return `${days} ${days === 1 ? 'day' : 'days'} since the last halving.`;
}

export function nextHalvingText(requestedAtMs: number, height: number): string {
  const estimate = requestedAtMs + (NEXT_HALVING_HEIGHT - height) * 600_000;
  const days = Math.round((Math.floor(estimate / 86_400_000) - Math.floor(requestedAtMs / 86_400_000)));
  return `Next estimated ${formatDay(estimate)}, in ${days} ${days === 1 ? 'day' : 'days'}.`;
}

export function priceText(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formingWith(close: number, base: Candle = lastFixtureCandle()): Candle {
  return { ...base, close, high: Math.max(base.high, close), low: Math.min(base.low, close) };
}

export function tally(tallies: TallyReading[], title: RegExp): TallyReading {
  const found = tallies.find((candidate) => title.test(candidate.title));
  if (!found) throw new Error(`No tally matching ${title}; got ${tallies.map((candidate) => candidate.title).join(', ')}`);
  return found;
}

export function countSum(reading: TallyReading): number {
  return reading.counts.bullish + reading.counts.neutral + reading.counts.bearish;
}

export async function rowsText(app: AppPage): Promise<string> {
  const rows: SourceRowReading[] = await app.sourceRows();
  return rows.map((row) => `${row.name}: ${row.text}${row.time ? ` (${row.time})` : ''}`).join(' | ');
}

export function requestsSince(sources: Sources, since: number, match: (entry: SourceRequest) => boolean): SourceRequest[] {
  return sources.requests((entry) => entry.at >= since && match(entry));
}

export function socketEventAt(ws: BitstampSocket, event: string, socketId?: number): number | null {
  const entry = ws
    .log()
    .find((message) => message.direction === 'out' && (socketId === undefined || message.socket === socketId) && message.data.includes(`"event":"${event}"`));
  return entry ? entry.at : null;
}

export function lastSocketId(ws: BitstampSocket): number {
  return ws.connections();
}

export function utcDay(ms: number): number {
  return Math.floor(ms / 1000 / DAY_SECONDS) * DAY_SECONDS;
}

export async function setTabVisibility(page: Page, state: 'hidden' | 'visible'): Promise<void> {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => next });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next === 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}
