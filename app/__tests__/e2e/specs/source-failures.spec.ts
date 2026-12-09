import type { Page } from '@playwright/test';
import type { AppPage, IndicatorId, Timeframe } from '../support/app.ts';
import { pageNow } from '../support/clock.ts';
import {
  FAILURE_REASON,
  ROW_NAME,
  advance,
  advanceTo,
  advanceUntil,
  countSum,
  formingWith,
  hhmmss,
  nextHalvingText,
  priceText,
  requestsSince,
  rowsText,
  setTabVisibility,
  sinceHalvingText,
  socketEventAt,
  tally,
} from '../support/failures-helpers.ts';
import { FIXTURE_BLOCK_HEIGHT, fixtureCandles, lastFixtureCandle, toUtcDay } from '../support/fixture-data.ts';
import type { BitstampSocket } from '../support/bitstamp-ws.ts';
import type { SourceMode, SourceName, Sources } from '../support/sources.ts';
import { EXPECTED_FAILURE_NOISE, expect, test } from '../support/test.ts';

type FailureMode = Exclude<SourceMode, 'fixture'>;

const REST_MODES: readonly FailureMode[] = ['abort', '503'];
const FEED_MODES: readonly FailureMode[] = ['abort', '503', 'hang'];
const CACHED_CLOSED_COUNT = fixtureCandles().length - 1;
const CYCLE = /^Cycle Valuation/;
const BITSTAMP_ATTEMPTS = 4;
const HANG_TO_FAILURE_MS = BITSTAMP_ATTEMPTS * 30_000 + 1000 + 2000 + 4000;
const TREND = /^Trend & Momentum/;

async function loadOnceWithCache(app: AppPage, ws: BitstampSocket): Promise<number> {
  await app.goto();
  await ws.waitForSubscription();
  await expect.poll(async () => (await app.cacheInfo()).count).toBe(CACHED_CLOSED_COUNT);
  const writtenAt = (await app.cacheInfo()).writtenAt;
  if (writtenAt === null) throw new Error('The cache has no write time');
  return writtenAt;
}

async function expectRow(app: AppPage, name: string, text: string | RegExp, timeout = 15_000): Promise<void> {
  await app.openSources();
  await expect.poll(async () => (await app.sourceRow(name)).text, { timeout, message: `Sources row ${name}` }).toEqual(text instanceof RegExp ? expect.stringMatching(text) : text);
}

async function failFeed(page: Page, app: AppPage, sources: Sources, source: SourceName, mode: FailureMode): Promise<void> {
  await sources.waitForRequest({ source });
  const name = ROW_NAME[source];
  if (mode === 'hang') {
    await expectRow(app, name, 'Checking');
    await advance(page, 25_000);
    expect((await app.sourceRow(name)).text, `${name} must still be pending before the 30 s feed timeout`).toBe('Checking');
    await advance(page, 6000);
  }
  await expectRow(app, name, `Failed: ${FAILURE_REASON[mode]}`);
  expect((await app.sourceRow(name)).time).toMatch(/^\d{2}:\d{2}:\d{2}$/);
}

async function goLive(app: AppPage, ws: BitstampSocket, price = 47_700): Promise<void> {
  await ws.waitForSubscription();
  await ws.pushTrade(price);
  await app.waitForStatus('Live');
}

async function latestClose(app: AppPage, timeframe: Timeframe): Promise<{ date: string; close: number }> {
  await app.setTimeframe(timeframe);
  await app.moveMouseAway();
  const legend = await app.legend();
  return { date: legend.date, close: legend.ohlc.close };
}

test.describe('§6 Bitstamp REST with a cache', () => {
  for (const mode of REST_MODES) {
    test(`${mode}: the cached chart is shown and marked stale; Retry recovers`, async ({ app, ws, sources, page, problems, shot }) => {
      const writtenAt = await loadOnceWithCache(app, ws);
      sources.setMode('bitstamp', mode);
      const reloadAt = Date.now();
      await app.reload({ waitFor: 'chart' });
      await expect(app.chartError).toBeHidden();
      await expect(app.chartLoading).toBeHidden();
      await app.moveMouseAway();
      expect((await app.legend()).date, 'the cached chart ends on the last closed day').toBe('7 Dec 2026');
      await ws.waitForSubscription({ count: 2 });
      await expectRow(app, 'Candles', `Failed: ${FAILURE_REASON[mode]}`, 25_000);
      expect(requestsSince(sources, reloadAt, (entry) => entry.source === 'bitstamp' && entry.kind === 'history-page').length, 'one page plus three retries').toBe(4);
      expect(await app.statusLabel()).toBe('Connecting');
      await advance(page, 61_000);
      const stale = `Stale — last updated ${hhmmss(writtenAt)}`;
      await app.waitForStatus(stale);
      await expect.poll(async () => (await app.notes()).text).toContain(stale);
      expect((await app.notes()).text).not.toContain('Live — based on the forming candle');
      await expect(app.chart).toBeVisible();
      await shot(`rest-cache-${mode}-stale`);
      test.info().annotations.push({ type: 'observed', description: `${mode}: status "${await app.statusLabel()}"; rows ${await rowsText(app)}` });

      sources.setMode('bitstamp', 'fixture');
      const retryAt = Date.now();
      await app.retrySources();
      await expectRow(app, 'Candles', 'OK');
      const retried = requestsSince(sources, retryAt, (entry) => entry.source === 'bitstamp' && entry.kind === 'history-page');
      expect(retried.map((entry) => entry.mode)).toEqual(['fixture']);
      await app.moveMouseAway();
      await expect.poll(async () => (await app.legend()).date).toBe('8 Dec 2026');
      expect((await app.legend()).ohlc.close).toBeCloseTo(lastFixtureCandle().close, 2);
      await ws.pushTrade(48_123.45);
      await app.waitForStatus('Live');
      await expect(app.headerPrice).toHaveText('48,123.45');
      await shot(`rest-cache-${mode}-recovered`);
      problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
    });
  }
});

test.describe('§6 Bitstamp REST without a cache (CHART-8)', () => {
  for (const mode of REST_MODES) {
    for (const button of ['chart card Retry', 'Sources Retry'] as const) {
      test(`${mode}: error with Retry and Offline; ${button} brings the chart`, async ({ app, ws, sources, problems, shot }) => {
        await app.clearSiteData();
        sources.setMode('bitstamp', mode);
        await app.goto({ waitFor: 'none' });
        await expect(app.chartError).toBeVisible({ timeout: 25_000 });
        await expect(app.chartError).toContainText('Could not load price history from Bitstamp');
        await expect(app.chartRetry).toBeVisible();
        await app.waitForStatus('Offline');
        await expectRow(app, 'Candles', `Failed: ${FAILURE_REASON[mode]}`);
        await expect(app.headerPrice).toHaveText('—');
        await shot(`rest-nocache-${mode}-offline`);

        sources.setMode('bitstamp', 'fixture');
        const retryAt = Date.now();
        if (button === 'chart card Retry') {
          await app.closeSources();
          await app.chartRetry.click();
        } else {
          await app.retrySources();
        }
        await app.waitForReady();
        await expect(app.chartError).toBeHidden();
        expect(requestsSince(sources, retryAt, (entry) => entry.source === 'bitstamp' && entry.kind === 'history-page').length).toBe(6);
        await app.waitForStatus('Connecting');
        await expectRow(app, 'Candles', 'OK');
        await goLive(app, ws, 48_000);
        await expect(app.headerPrice).toHaveText('48,000.00');
        await app.moveMouseAway();
        expect((await app.legend()).date).toBe('8 Dec 2026');
        problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
      });
    }
  }

  test('Retry pressed repeatedly starts one attempt at a time', async ({ app, sources, problems }) => {
    sources.setMode('bitstamp', 'abort');
    await app.goto({ waitFor: 'none' });
    await expect(app.chartError).toBeVisible({ timeout: 25_000 });
    sources.setMode('bitstamp', 'hang');
    const retryAt = Date.now();
    await app.chartRetry.click();
    await expect.poll(() => sources.hanging('bitstamp')).toBe(6);
    await expect(app.chartRetry).toHaveText('Retrying');
    await app.chartRetry.click({ force: true });
    await app.chartRetry.click({ force: true });
    await app.openSources();
    expect(await app.sourcesRetryEnabled(), 'Sources Retry is disabled while the attempt runs').toBe(false);
    await app.sourcesRetry.click({ force: true });
    await app.closeSources();
    expect(requestsSince(sources, retryAt, (entry) => entry.source === 'bitstamp').length, 'no second attempt while one runs').toBe(6);
    sources.setMode('bitstamp', 'fixture');
    await sources.release('bitstamp');
    await app.waitForReady();
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('D3 hang without a cache: after the 30 s timeouts and retries, Offline with the error and Retry', async ({ app, ws, sources, page, problems, shot }) => {
    sources.setMode('bitstamp', 'hang');
    await app.goto({ waitFor: 'none' });
    await expect.poll(() => sources.hanging('bitstamp')).toBe(6);
    await advance(page, 25_000);
    await expect(app.chartLoading).toBeVisible();
    await expect(app.chartError).toBeHidden();
    const waited = 25_000 + (await advanceUntil(page, () => app.chartError.isVisible(), { stepMs: 5000, maxMs: HANG_TO_FAILURE_MS, what: 'the CHART-8 error after the hang' }));
    expect(waited, 'four 30 s attempts with 1, 2 and 4 s pauses').toBeGreaterThanOrEqual(HANG_TO_FAILURE_MS - 10_000);
    expect(waited).toBeLessThanOrEqual(HANG_TO_FAILURE_MS + 15_000);
    await expect(app.chartError).toContainText('Could not load price history from Bitstamp');
    await expect(app.chartRetry).toBeVisible();
    await app.waitForStatus('Offline');
    await expectRow(app, 'Candles', 'Failed: no response');
    const perPage = new Map<number, number>();
    for (const entry of sources.requests({ source: 'bitstamp', kind: 'history-page' })) perPage.set(entry.start ?? 0, (perPage.get(entry.start ?? 0) ?? 0) + 1);
    expect(Math.max(...perPage.values()), 'one request and three retries per page').toBe(4);
    await shot('rest-nocache-hang-offline');
    test.info().annotations.push({ type: 'observed', description: `error after ${waited} ms of page time; requests per page ${JSON.stringify([...perPage.values()])}` });

    sources.setMode('bitstamp', 'fixture');
    await sources.release('bitstamp');
    await app.closeSources();
    await app.chartRetry.click();
    await app.waitForReady();
    await app.waitForStatus('Connecting');
    await goLive(app, ws, 48_000);
    await expectRow(app, 'Candles', 'OK');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('D3 hang with a cache: the cached chart stays, Stale with the cache time, then Retry', async ({ app, ws, sources, page, problems, shot }) => {
    const writtenAt = await loadOnceWithCache(app, ws);
    const stale = `Stale — last updated ${hhmmss(writtenAt)}`;
    sources.setMode('bitstamp', 'hang');
    await app.reload({ waitFor: 'chart' });
    await ws.waitForSubscription({ count: 2 });
    await expect.poll(() => sources.hanging('bitstamp')).toBe(1);
    await app.openSources();
    const waited = await advanceUntil(page, async () => (await app.sourceRow('Candles')).text !== 'Loading', { stepMs: 5000, maxMs: HANG_TO_FAILURE_MS + 20_000, what: 'the Candles failure after the hang' });
    expect(waited).toBeGreaterThanOrEqual(HANG_TO_FAILURE_MS - 10_000);
    expect(waited).toBeLessThanOrEqual(HANG_TO_FAILURE_MS + 15_000);
    await expectRow(app, 'Candles', 'Failed: no response');
    await expect(app.chartError).toBeHidden();
    await app.closeSources();
    await app.moveMouseAway();
    expect((await app.legend()).date).toBe('7 Dec 2026');
    await app.waitForStatus(stale);
    await ws.pushTrade(47_800);
    await expect(app.headerPrice).toHaveText('47,800.00');
    await expect.poll(async () => latestClose(app, '1D')).toEqual({ date: '8 Dec 2026', close: 47_800 });
    await app.waitForStatus(stale);
    await shot('rest-cache-hang-stale');

    sources.setMode('bitstamp', 'fixture');
    await sources.release('bitstamp');
    await app.retrySources();
    await expectRow(app, 'Candles', 'OK');
    await ws.pushTrade(48_100);
    await app.waitForStatus('Live');
    await expect.poll(async () => latestClose(app, '1D')).toEqual({ date: '8 Dec 2026', close: 48_100 });
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });
});

test.describe('§6 Bitstamp WebSocket', () => {
  test('close: Reconnecting, polling within 10 s, reconnect with backoff, re-sync', async ({ app, ws, sources, page, problems, shot }) => {
    await app.goto();
    await goLive(app, ws);
    sources.overrideCandle(formingWith(47_555.55));
    ws.refuseReconnects(true, 'close');
    const dropAt = Date.now();
    const dropPageAt = await pageNow(page);
    expect(await ws.drop()).toBe(1);
    await app.waitForStatus('Reconnecting');
    await expectRow(app, 'Live price', /^Failed: (connection closed|no response)$/);
    expect(requestsSince(sources, dropAt, (entry) => entry.kind === 'forming'), 'no poll before 10 s').toEqual([]);
    await advanceTo(page, dropPageAt + 7000, 2500);
    const checkedAt = await pageNow(page);
    expect(requestsSince(sources, dropAt, (entry) => entry.kind === 'forming'), `no poll before 10 s (checked ${checkedAt - dropPageAt} ms after the drop)`).toEqual([]);
    expect(checkedAt - dropPageAt, 'the negative check ran inside the 10 s window').toBeLessThan(10_000);
    expect(await app.statusLabel()).toBe('Reconnecting');
    await advance(page, 3000, 1000);
    await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since: dropAt });
    await app.waitForStatus('Polling');
    await expect(app.headerPrice).toHaveText('47,555.55');
    await expectRow(app, 'Live price', 'OK');
    await shot('ws-close-polling');

    sources.overrideCandle(formingWith(47_566.66));
    await advance(page, 10_000, 2500);
    const connectionsAt20s = ws.connections();
    expect(connectionsAt20s - 1, 'reconnect attempts in about 20 s with 1, 2, 5, 10 s delays').toBeGreaterThanOrEqual(3);
    expect(connectionsAt20s - 1, 'reconnect attempts in about 20 s with 1, 2, 5, 10 s delays').toBeLessThanOrEqual(5);
    await advance(page, 7500, 2500);
    await expect.poll(() => requestsSince(sources, dropAt, (entry) => entry.kind === 'forming').length).toBeGreaterThanOrEqual(2);
    await expect(app.headerPrice).toHaveText('47,566.66');
    expect(await app.statusLabel()).toBe('Polling');
    await expectRow(app, 'Live price', 'OK');

    sources.overrideCandle(formingWith(47_577.77));
    ws.refuseReconnects(false);
    await advanceUntil(page, () => ws.subscriptions() >= 2, { maxMs: 40_000, what: 'a resubscription' });
    const subscribedAt = socketEventAt(ws, 'bts:subscription_succeeded', ws.connections());
    expect(subscribedAt).not.toBeNull();
    const resync = await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since: subscribedAt ?? 0 });
    expect(resync.mode).toBe('fixture');
    await expect(app.headerPrice).toHaveText('47,577.77');
    await ws.pushTrade(47_800);
    await app.waitForStatus('Live');
    await expect(app.headerPrice).toHaveText('47,800.00');
    await expectRow(app, 'Live price', 'OK');
    test.info().annotations.push({ type: 'observed', description: `connections ${ws.connections()}, forming requests ${JSON.stringify(requestsSince(sources, dropAt, (entry) => entry.kind === 'forming').map((entry) => entry.at - dropAt))}` });
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('ignore: the 10 s subscribe timeout gives up on a silent socket, then polling', async ({ app, ws, sources, page, problems }) => {
    await app.goto();
    await goLive(app, ws);
    sources.overrideCandle(formingWith(47_444.44));
    ws.refuseReconnects(true, 'ignore');
    const dropAt = Date.now();
    await ws.drop();
    await app.waitForStatus('Reconnecting');
    await advanceUntil(page, () => ws.openConnections() === 1, { stepMs: 500, maxMs: 3000, what: 'a reconnect to the silent socket' });
    const silent = ws.connections();
    const silentPageAt = await pageNow(page);
    await expect.poll(() => ws.log().some((message) => message.socket === silent && message.direction === 'in' && message.data.includes('bts:subscribe'))).toBe(true);
    await advanceTo(page, silentPageAt + 6000, 2000);
    expect(ws.connections(), 'no new attempt while the silent socket is within its 10 s').toBe(silent);
    expect((await pageNow(page)) - silentPageAt, 'the negative check ran inside the 10 s window').toBeLessThan(9000);
    expect(ws.openConnections()).toBe(1);
    await advance(page, 3000, 1000);
    await advanceUntil(page, () => ws.connections() > silent, { stepMs: 1000, maxMs: 6000, what: 'a new attempt after the subscribe timeout' });
    await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since: dropAt });
    await app.waitForStatus('Polling');
    await expect(app.headerPrice).toHaveText('47,444.44');
    await expectRow(app, 'Live price', 'OK');

    ws.refuseReconnects(false);
    await advanceUntil(page, () => ws.subscriptions() >= 2, { maxMs: 60_000, what: 'a resubscription' });
    await ws.pushTrade(47_900);
    await app.waitForStatus('Live');
    await expect(app.headerPrice).toHaveText('47,900.00');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });
});

const FEEDS: readonly { source: SourceName; indicator: IndicatorId; unavailableName: string; member: string }[] = [
  { source: 'alternative-me', indicator: 'fear-greed', unavailableName: 'Fear & Greed unavailable', member: 'Fear & Greed Index' },
  { source: 'bitview', indicator: 'mvrv-z', unavailableName: 'MVRV Z-score unavailable', member: 'MVRV Z-score' },
];

for (const feed of FEEDS) {
  test.describe(`§6 ${feed.source}`, () => {
    for (const mode of FEED_MODES) {
      test(`${mode}: ${feed.member} unavailable, everything else works; Retry recovers`, async ({ app, ws, sources, page, problems, shot }) => {
        sources.setMode(feed.source, mode);
        await app.goto();
        await goLive(app, ws);
        await failFeed(page, app, sources, feed.source, mode);
        await app.waitForStatus('Live');
        for (const other of ['Candles', 'Live price', 'Fear & Greed', 'MVRV Z-score', 'Block height'].filter((name) => name !== ROW_NAME[feed.source])) {
          expect((await app.sourceRow(other)).text, other).toBe('OK');
        }
        await app.closeSources();

        await expect.poll(async () => (await app.indicatorState(feed.indicator)).state).toBe('unavailable');
        expect((await app.indicatorState(feed.indicator)).text).toBe('unavailable');
        await app.setIndicator(feed.indicator, true);
        await app.moveMouseAway();
        const legend = await app.legend();
        expect(legend.line(feed.unavailableName), `legend lines: ${legend.lines.map((line) => line.name).join(', ')}`).toBeDefined();
        expect(legend.line(feed.unavailableName)?.values.filter((value) => value.value !== null)).toEqual([]);
        if (feed.source === 'alternative-me') {
          await expect(app.fearGreedBadge).toContainText('Fear & Greed unavailable');
          await expect(app.fearGreedBadge.getByRole('link', { name: 'alternative.me' })).toBeVisible();
          expect(legend.line(feed.unavailableName)?.credit).toBe('alternative.me');
        }
        const tallies = await app.tallies();
        const cycle = tally(tallies, CYCLE);
        expect(cycle.available).toBe('4 of 5 available');
        expect(countSum(cycle)).toBe(4);
        expect(cycle.members.Unavailable).toBe(feed.member);
        const trend = tally(tallies, TREND);
        expect(trend.available).toBeNull();
        expect(countSum(trend)).toBe(5);
        for (const id of ['bmsb', 'rsi', 'macd', 'mayer', 'pi-cycle'] as const) {
          expect((await app.indicatorState(id)).state, id).toMatch(/^(bullish|neutral|bearish)$/);
        }
        expect(legend.date).toBe('8 Dec 2026');
        expect(legend.ohlc.close).toBeCloseTo(47_700, 2);
        await shot(`${feed.source}-${mode}-unavailable`);

        sources.setMode(feed.source, 'fixture');
        await sources.release(feed.source);
        const retryAt = Date.now();
        await app.retrySources();
        await expectRow(app, ROW_NAME[feed.source], 'OK');
        const retried = requestsSince(sources, retryAt, () => true);
        expect(retried.map((entry) => `${entry.source}:${entry.mode}`), 'Retry requests only the failed source').toEqual([`${feed.source}:fixture`]);
        await expect.poll(async () => (await app.indicatorState(feed.indicator)).state).toMatch(/^(bullish|neutral|bearish)$/);
        await expect.poll(async () => tally(await app.tallies(), CYCLE).available).toBeNull();
        expect(countSum(tally(await app.tallies(), CYCLE))).toBe(5);
        await app.moveMouseAway();
        expect((await app.legend()).line(feed.unavailableName)).toBeUndefined();
        if (feed.source === 'alternative-me') await expect(app.fearGreedBadge).toContainText(/\d+ · [A-Z]/);
        await app.waitForStatus('Live');
        problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
      });
    }
  });
}

test('§6 / CONF-3: both feeds down reads "3 of 5 available"; Retry recovers', async ({ app, ws, sources, page, problems, shot }) => {
  sources.setMode('alternative-me', 'abort');
  sources.setMode('bitview', '503');
  await app.goto();
  await goLive(app, ws);
  await failFeed(page, app, sources, 'alternative-me', 'abort');
  await failFeed(page, app, sources, 'bitview', '503');
  await app.waitForStatus('Live');
  await app.closeSources();
  await expect.poll(async () => tally(await app.tallies(), CYCLE).available).toBe('3 of 5 available');
  const cycle = tally(await app.tallies(), CYCLE);
  expect(countSum(cycle)).toBe(3);
  expect(cycle.members.Unavailable).toMatch(/Fear & Greed Index.*MVRV Z-score|MVRV Z-score.*Fear & Greed Index/);
  await shot('both-feeds-down');
  sources.setMode('all', 'fixture');
  await app.retrySources();
  await expectRow(app, 'Fear & Greed', 'OK');
  await expectRow(app, 'MVRV Z-score', 'OK');
  await expect.poll(async () => tally(await app.tallies(), CYCLE).available).toBeNull();
  expect(countSum(tally(await app.tallies(), CYCLE))).toBe(5);
  problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
});

test.describe('§6 mempool.space', () => {
  for (const mode of FEED_MODES) {
    test(`${mode}: the next-halving estimate is omitted, past halvings still show; Retry recovers`, async ({ app, ws, sources, page, problems, shot }) => {
      sources.setMode('mempool', mode);
      await app.goto();
      await goLive(app, ws);
      await failFeed(page, app, sources, 'mempool', mode);
      await app.waitForStatus('Live');
      await app.closeSources();
      const now = await pageNow(page);
      await expect.poll(async () => (await app.notes()).halving).toBe(sinceHalvingText(now));
      expect(await app.isIndicatorOn('halving'), 'halving markers stay on').toBe(true);
      expect(await app.isIndicatorBlocked('halving')).toBe(false);
      await shot(`mempool-${mode}-no-estimate`);
      await app.setTimeframe('1M');
      await app.moveMouseAway();
      await shot(`mempool-${mode}-1M-halving-markers`);
      await app.setTimeframe('1D');

      sources.setMode('mempool', 'fixture');
      await sources.release('mempool');
      const retryAt = Date.now();
      await app.retrySources();
      await expectRow(app, 'Block height', 'OK');
      const retried = requestsSince(sources, retryAt, () => true);
      expect(retried.map((entry) => `${entry.source}:${entry.mode}`)).toEqual(['mempool:fixture']);
      const requestedAt = await pageNow(page);
      await expect.poll(async () => (await app.notes()).halving).toBe(`${sinceHalvingText(requestedAt)} ${nextHalvingText(requestedAt, FIXTURE_BLOCK_HEIGHT)}`);
      problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
    });
  }
});

test.describe('O1 / D1, D2: live prices while running on the cached chart', () => {
  const FIRST = 1_000;
  const SECOND = 900_000;
  const FORMING: readonly (readonly [Timeframe, string])[] = [
    ['1D', '8 Dec 2026'],
    ['1W', 'Week of 7 Dec 2026'],
    ['1M', 'Dec 2026'],
  ];

  async function runOnCache(app: AppPage, ws: BitstampSocket, sources: Sources, mode: FailureMode): Promise<string> {
    const writtenAt = await loadOnceWithCache(app, ws);
    sources.setMode('bitstamp', mode);
    await app.reload({ waitFor: 'chart' });
    await ws.waitForSubscription({ count: 2 });
    await expectRow(app, 'Candles', `Failed: ${FAILURE_REASON[mode]}`, 25_000);
    await app.closeSources();
    return `Stale — last updated ${hhmmss(writtenAt)}`;
  }

  async function stateMismatches(app: AppPage, price: number): Promise<string[]> {
    await app.setTimeframe('1D');
    await app.moveMouseAway();
    const legend = await app.legend();
    const problems: string[] = [];
    if (Math.abs(legend.ohlc.close - price) > 0.005) problems.push(`1D legend close ${legend.ohlc.close}`);
    const rsi = legend.value('RSI 14');
    const rsiState = (await app.indicatorState('rsi')).state;
    const rsiWant = rsi === null ? null : rsi > 50 ? 'bullish' : rsi < 50 ? 'bearish' : 'neutral';
    if (rsiState !== rsiWant) problems.push(`RSI state ${rsiState} vs legend ${rsi}`);
    const macd = legend.value(/^MACD/);
    const signal = legend.value(/^MACD/, 'signal');
    const macdState = (await app.indicatorState('macd')).state;
    const macdWant = macd === null || signal === null ? null : macd > signal ? 'bullish' : macd < signal ? 'bearish' : 'neutral';
    if (macdState !== macdWant) problems.push(`MACD state ${macdState} vs legend ${macd} / signal ${signal}`);
    const fast = legend.value('50/200-day SMA cross', '50d');
    const slow = legend.value('50/200-day SMA cross', '200d');
    const crossState = (await app.indicatorState('sma-cross')).state;
    const crossWant = fast === null || slow === null ? null : fast > slow && price > slow ? 'bullish' : fast < slow && price < slow ? 'bearish' : 'neutral';
    if (crossState !== crossWant) problems.push(`SMA cross state ${crossState} vs legend 50d ${fast} / 200d ${slow} and price ${price}`);
    const upper = legend.value('Bollinger Bands', 'upper');
    const lower = legend.value('Bollinger Bands', 'lower');
    const note = (await app.notes()).bollinger;
    const noteWant = upper === null || lower === null ? null : price > upper ? 'stretched up' : price < lower ? 'stretched down' : 'inside the bands';
    if (noteWant === null || !note.startsWith(noteWant)) problems.push(`Bollinger note "${note}" vs price ${price}, bands ${lower} to ${upper}`);
    return problems;
  }

  async function expectAgreement(app: AppPage, price: number, label: string): Promise<void> {
    await expect(app.headerPrice, `header after ${label}`).toHaveText(priceText(price));
    for (const [timeframe, date] of FORMING) {
      await expect.poll(async () => latestClose(app, timeframe), { message: `${timeframe} forming candle and legend after ${label}` }).toEqual({ date, close: price });
    }
    await expect.poll(async () => stateMismatches(app, price), { message: `states and notes against the legend after ${label}` }).toEqual([]);
  }

  test('D1: header, every indicator state, the Bollinger note and the 1D, 1W and 1M forming candles agree; Retry hands over to REST', async ({
    app,
    ws,
    sources,
    page,
    problems,
    shot,
  }) => {
    const stale = await runOnCache(app, ws, sources, 'abort');
    const cached = fixtureCandles().find((candle) => candle.time === toUtcDay('2026-12-07'));
    if (!cached) throw new Error('No fixture candle for 2026-12-07');
    const cases = [
      [
        FIRST,
        { bmsb: 'bearish', 'sma-200w': 'bearish', 'sma-cross': 'bearish', rsi: 'bearish', macd: 'bearish', 'pi-cycle': 'neutral', 'two-year-ma': 'bullish', mayer: 'bullish', 'fear-greed': 'bullish', 'mvrv-z': 'bullish' },
      ],
      [
        SECOND,
        { bmsb: 'bullish', 'sma-200w': 'bullish', 'sma-cross': 'bullish', rsi: 'bullish', macd: 'bullish', 'pi-cycle': 'neutral', 'two-year-ma': 'bearish', mayer: 'bearish', 'fear-greed': 'bullish', 'mvrv-z': 'bullish' },
      ],
    ] as const;
    for (const [price, expected] of cases) {
      await app.setTimeframe('1D');
      await ws.pushTrade(price);
      await expectAgreement(app, price, `trade ${price}`);
      for (const [id, state] of Object.entries(expected)) {
        await expect.poll(async () => (await app.indicatorState(id as IndicatorId)).state, { message: `${id} state after trade ${price}` }).toBe(state);
      }
      const daily = await latestClose(app, '1D');
      expect(daily.close).toBeCloseTo(price, 2);
      await app.setTimeframe('1D');
      await app.moveMouseAway();
      expect((await app.legend()).ohlc.open, 'the forming day opens at the first price seen that day').toBeCloseTo(FIRST, 2);
      const closedDay = await app.legendAt('2026-12-07');
      expect(closedDay.date).toBe('7 Dec 2026');
      expect(closedDay.ohlc.close, 'the cached closed 7 Dec candle is untouched').toBeCloseTo(cached.close, 2);
      expect(closedDay.ohlc.high).toBeCloseTo(cached.high, 2);
      expect(closedDay.ohlc.low).toBeCloseTo(cached.low, 2);
      expect(await app.statusLabel()).toBe(stale);
      await advance(page, 20_000);
      await expectAgreement(app, price, `trade ${price} plus 20 s`);
      await shot(`d1-after-${price}`);
    }
    await expect(app.headerChange).toContainText('+899,000.00');

    sources.setMode('bitstamp', 'fixture');
    await app.retrySources();
    await expectRow(app, 'Candles', 'OK');
    await app.closeSources();
    const rest = lastFixtureCandle();
    await expectAgreement(app, rest.close, 'Retry (REST takes over)');
    await app.setTimeframe('1D');
    await app.moveMouseAway();
    const handedOver = await app.legend();
    expect(handedOver.ohlc.open).toBeCloseTo(rest.open, 2);
    expect(handedOver.ohlc.high, 'the merge keeps the highest high').toBeCloseTo(SECOND, 2);
    await ws.pushTrade(48_500);
    await expectAgreement(app, 48_500, 'trade 48500 after Retry');
    await app.waitForStatus('Live');
    await shot('d1-after-retry');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('D2: with a cache and REST down the status reads Stale with the cache time after trades; Live after Retry and a trade', async ({
    app,
    ws,
    sources,
    page,
    problems,
  }) => {
    const stale = await runOnCache(app, ws, sources, '503');
    expect(await app.statusLabel(), 'no live price yet').toBe('Connecting');
    await ws.pushTrade(47_800);
    await expect(app.headerPrice).toHaveText('47,800.00');
    await app.waitForStatus(stale);
    for (let sample = 0; sample < 3; sample += 1) {
      await advance(page, 1000, 1000);
      expect(await app.statusLabel(), `status sample ${sample + 1}, one status tick apart`).toBe(stale);
    }
    await expect.poll(async () => (await app.notes()).text).toContain(stale);
    expect((await app.notes()).text).not.toContain('Live — based on the forming candle');
    await app.openSources();
    expect((await app.sourceRow('Live price')).text).toBe('OK');
    expect((await app.sourceRow('Candles')).text).toBe('Failed: HTTP 503');
    await app.closeSources();
    await advance(page, 30_000);
    await ws.pushTrade(47_900);
    await expect(app.headerPrice).toHaveText('47,900.00');
    await app.waitForStatus(stale);
    for (let sample = 0; sample < 3; sample += 1) {
      await advance(page, 1000, 1000);
      expect(await app.statusLabel(), `status sample ${sample + 1} after the second trade`).toBe(stale);
    }
    await advance(page, 70_000);
    await app.waitForStatus(stale);

    sources.setMode('bitstamp', 'fixture');
    await app.retrySources();
    await expectRow(app, 'Candles', 'OK');
    await app.closeSources();
    await ws.pushTrade(48_000);
    await app.waitForStatus('Live');
    await expect.poll(async () => (await app.notes()).text).toContain('Live — based on the forming candle');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('cache-only: the tab-visible re-sync builds the forming candle from REST', async ({ app, ws, sources, page, problems }) => {
    const writtenAt = await loadOnceWithCache(app, ws);
    let blocked = 0;
    await page.route(
      (url) => url.hostname === 'www.bitstamp.net' && url.searchParams.has('start'),
      async (route) => {
        blocked += 1;
        await route.abort('failed');
      },
    );
    await app.reload({ waitFor: 'chart' });
    await ws.waitForSubscription({ count: 2 });
    await expectRow(app, 'Candles', 'Failed: no response', 25_000);
    await app.closeSources();
    expect(blocked, 'history page and three retries blocked').toBe(4);
    const resynced = formingWith(48_222.22);
    sources.overrideCandle(resynced);
    const since = Date.now();
    await setTabVisibility(page, 'hidden');
    await setTabVisibility(page, 'visible');
    const request = await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since });
    expect(request.mode).toBe('fixture');
    await expectAgreement(app, 48_222.22, 're-sync');
    await ws.pushTrade(48_300);
    await expectAgreement(app, 48_300, 'trade after the re-sync');
    await app.waitForStatus(`Stale — last updated ${hhmmss(writtenAt)}`);
    await page.unroute((url) => url.hostname === 'www.bitstamp.net' && url.searchParams.has('start'));
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });
});
