import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FearGreedRow {
  value: string;
  value_classification: string;
  timestamp: string;
  time_until_update?: string;
}

export interface FearGreedBody {
  name: string;
  data: FearGreedRow[];
  metadata: { error: string | null };
}

export interface MvrvBody {
  version: number;
  index: string;
  type: string;
  start: number;
  end: number;
  data: (number | null)[];
}

export interface FixtureMeta {
  capturedAt: string;
  blockHeight: number;
  candles: { count: number; first: string; last: string; lastIsPartial: boolean };
}

export const DAY_SECONDS = 86_400;
export const MVRV_EPOCH_SECONDS = 1_230_768_000;

function fixturePath(name: string): string {
  return fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
}

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(fixturePath(name), 'utf8')) as T;
}

let candleCache: readonly Candle[] | null = null;
let fearGreedCache: FearGreedBody | null = null;
let mvrvCache: MvrvBody | null = null;

export const FIXTURE_META: FixtureMeta = readJson<FixtureMeta>('meta.json');
export const FIXTURE_CAPTURED_AT: string = FIXTURE_META.capturedAt;
export const FIXTURE_CAPTURED_AT_MS: number = Date.parse(FIXTURE_META.capturedAt);
export const FIXTURE_BLOCK_HEIGHT: number = FIXTURE_META.blockHeight;

export function fixtureCandles(): readonly Candle[] {
  candleCache ??= Object.freeze(readJson<Candle[]>('daily-candles.json').map((candle) => Object.freeze(candle)));
  return candleCache;
}

export function fixtureFearGreed(): FearGreedBody {
  fearGreedCache ??= readJson<FearGreedBody>('alternative-me-fng.json');
  return fearGreedCache;
}

export function fixtureMvrv(): MvrvBody {
  mvrvCache ??= readJson<MvrvBody>('bitview-mvrv_z-day1.json');
  return mvrvCache;
}

export function lastFixtureCandle(): Candle {
  const candles = fixtureCandles();
  const last = candles[candles.length - 1];
  if (!last) throw new Error('daily-candles.json is empty');
  return last;
}

export function utcDayStart(timeSeconds: number): number {
  return Math.floor(timeSeconds / DAY_SECONDS) * DAY_SECONDS;
}

export function toUtcSeconds(day: string | number | Date): number {
  if (typeof day === 'number') return day > 1e11 ? Math.floor(day / 1000) : day;
  if (day instanceof Date) return Math.floor(day.getTime() / 1000);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T00:00:00Z` : day;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`Not a date: ${day}`);
  return Math.floor(ms / 1000);
}

export function toUtcDay(day: string | number | Date): number {
  return utcDayStart(toUtcSeconds(day));
}

export function isoDay(timeSeconds: number): string {
  return new Date(timeSeconds * 1000).toISOString().slice(0, 10);
}

export function weekStart(timeSeconds: number): number {
  const day = utcDayStart(timeSeconds);
  const weekday = (new Date(day * 1000).getUTCDay() + 6) % 7;
  return day - weekday * DAY_SECONDS;
}

export function monthStart(timeSeconds: number): number {
  const date = new Date(timeSeconds * 1000);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000;
}

export const FIXTURE_CLOSED_COUNT: number = fixtureCandles().filter((candle) => candle.time < lastFixtureCandle().time).length;
