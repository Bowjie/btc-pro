import type { Page } from '@playwright/test';
import { FIXTURE_CAPTURED_AT_MS, toUtcDay } from './fixture-data.ts';

export type ClockTime = string | number | Date;

const installedPages = new WeakSet<Page>();

export function toEpochMs(time: ClockTime): number {
  if (time instanceof Date) return time.getTime();
  if (typeof time === 'number') return time < 1e11 ? time * 1000 : time;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(time) ? `${time}T00:00:00Z` : time;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`Not a time: ${time}`);
  return ms;
}

export function secondsBeforeMidnight(midnightDay: string | number | Date, seconds: number): number {
  return toUtcDay(midnightDay) * 1000 - seconds * 1000;
}

export function isClockInstalled(page: Page): boolean {
  return installedPages.has(page);
}

export async function pinClock(page: Page, time: ClockTime): Promise<void> {
  const ms = toEpochMs(time);
  if (installedPages.has(page)) {
    await page.clock.setSystemTime(ms);
    return;
  }
  await page.clock.install({ time: ms });
  installedPages.add(page);
}

export async function pinToFixture(page: Page): Promise<void> {
  await pinClock(page, FIXTURE_CAPTURED_AT_MS);
}

export async function setClockBeforeMidnight(page: Page, midnightDay: string | number | Date, seconds: number): Promise<number> {
  const ms = secondsBeforeMidnight(midnightDay, seconds);
  await pinClock(page, ms);
  return ms;
}

export async function fastForward(page: Page, by: number | string): Promise<void> {
  await page.clock.fastForward(by);
}

export async function runFor(page: Page, by: number | string): Promise<void> {
  await page.clock.runFor(by);
}

export async function pageNow(page: Page): Promise<number> {
  return page.evaluate(() => Date.now());
}
