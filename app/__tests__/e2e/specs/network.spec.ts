import type { AppPage } from '../support/app.ts';
import type { BitstampSocket } from '../support/bitstamp-ws.ts';
import { pageNow } from '../support/clock.ts';
import {
  advance,
  advanceUntil,
  formingWith,
  priceText,
  requestsSince,
  rowsText,
  setTabVisibility,
  socketEventAt,
  staleLabels,
} from '../support/failures-helpers.ts';
import { goOffline, goOnline } from '../support/network.ts';
import type { Sources } from '../support/sources.ts';
import { EXPECTED_FAILURE_NOISE, expect, test } from '../support/test.ts';

const SOURCE_ROWS = ['Candles', 'Live price', 'Fear & Greed', 'MVRV Z-score', 'Block height'];

async function goLive(app: AppPage, ws: BitstampSocket, price: number): Promise<{ from: number; to: number }> {
  await ws.waitForSubscription();
  const from = await pageNow(app.page);
  await ws.pushTrade(price);
  await expect(app.headerPrice).toHaveText(priceText(price));
  const to = await pageNow(app.page);
  await app.waitForStatus('Live');
  return { from, to };
}

async function expectAllRowsOk(app: AppPage): Promise<void> {
  await app.openSources();
  await expect.poll(async () => (await app.sourceRows()).map((row) => `${row.name}: ${row.text}`)).toEqual(SOURCE_ROWS.map((name) => `${name}: OK`));
}

function formingRequests(sources: Sources, since: number) {
  return requestsSince(sources, since, (entry) => entry.source === 'bitstamp' && entry.kind === 'forming');
}

test('DATA-8 / CONF-5: offline for more than 60 s reads Stale; back online the forming candle is re-synced and the status is Live', async ({
  app,
  ws,
  sources,
  context,
  page,
  problems,
  shot,
}) => {
  await app.goto();
  const trade = await goLive(app, ws, 47_700);

  await goOffline(context, sources, ws);
  await app.waitForStatus('Reconnecting');
  await advance(page, 12_000, 2000);
  expect(await app.statusLabel(), 'failed polls do not make it Polling').toBe('Reconnecting');
  await app.openSources();
  await expect.poll(async () => (await app.sourceRow('Live price')).text).toBe('Failed: no response');
  await app.closeSources();
  await advance(page, 50_000, 5000);
  await app.waitForStatus(/Stale/);
  const stale = await app.statusLabel();
  expect(staleLabels(trade.from, trade.to), 'Stale carries the time of the last trade').toContain(stale);
  await expect.poll(async () => (await app.notes()).text).toContain(stale);
  expect((await app.notes()).text).not.toContain('Live — based on the forming candle');
  await expect(app.chart).toBeVisible();
  await expect(app.headerPrice).toHaveText('47,700.00');
  await shot('offline-stale');

  const resynced = formingWith(48_321.09);
  sources.overrideCandle(resynced);
  const onlineAt = Date.now();
  await goOnline(context, sources, ws);
  const waited = await advanceUntil(page, () => ws.subscriptions() >= 2, { maxMs: 60_000, what: 'a resubscription after coming back online' });
  const subscribedAt = socketEventAt(ws, 'bts:subscription_succeeded', ws.connections());
  expect(subscribedAt).not.toBeNull();
  const resync = await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since: subscribedAt ?? 0 });
  expect(resync.mode).toBe('fixture');
  await expect(app.headerPrice).toHaveText('48,321.09');
  await app.moveMouseAway();
  await expect.poll(async () => (await app.legend()).ohlc.close).toBeCloseTo(48_321.09, 2);
  expect((await app.legend()).date).toBe('8 Dec 2026');
  await app.waitForStatus('Live');
  await expectAllRowsOk(app);
  await app.closeSources();
  await ws.pushTrade(48_400);
  await expect(app.headerPrice).toHaveText('48,400.00');
  await app.waitForStatus('Live');
  await expect.poll(async () => (await app.notes()).text).toContain('Live — based on the forming candle');
  await shot('back-online-live');
  test.info().annotations.push({
    type: 'observed',
    description: `stale label "${stale}"; resubscribed after ${waited} ms of page time; forming requests after online ${JSON.stringify(formingRequests(sources, onlineAt).map((entry) => `${entry.at - onlineAt} ms ${entry.mode}`))}`,
  });
  problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
});

test('short loss under 60 s: Reconnecting, never Stale, then Live again', async ({ app, ws, sources, context, page, problems }) => {
  await app.goto();
  await goLive(app, ws, 47_700);
  await goOffline(context, sources, ws);
  await app.waitForStatus('Reconnecting');
  const seen: string[] = [];
  for (let step = 0; step < 8; step += 1) {
    await advance(page, 5000, 2500);
    seen.push(await app.statusLabel());
  }
  expect(seen.filter((label) => !/^(Reconnecting|Polling)$/.test(label)), `labels over 40 s: ${seen.join(', ')}`).toEqual([]);
  sources.overrideCandle(formingWith(47_811.11));
  await goOnline(context, sources, ws);
  await advanceUntil(page, () => ws.subscriptions() >= 2, { maxMs: 40_000, what: 'a resubscription' });
  await expect(app.headerPrice).toHaveText('47,811.11');
  await app.waitForStatus('Live');
  await ws.pushTrade(47_900);
  await expect(app.headerPrice).toHaveText('47,900.00');
  await expectAllRowsOk(app);
  problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
});

test('DATA-4: stream down for 90 s with REST reachable stays Polling, never Stale, price updates every 15 s', async ({ app, ws, sources, page, problems }) => {
  await app.goto();
  await goLive(app, ws, 47_700);
  ws.refuseReconnects(true, 'close');
  const dropAt = Date.now();
  await ws.drop();
  const seen: string[] = [];
  const prices: string[] = [];
  for (let step = 0; step < 18; step += 1) {
    sources.overrideCandle(formingWith(47_000 + step * 10));
    await advance(page, 5000, 2500);
    seen.push(await app.statusLabel());
    prices.push(await app.headerPriceText());
  }
  test.info().annotations.push({ type: 'observed', description: `labels ${seen.join(', ')}; prices ${prices.join(', ')}` });
  expect(seen.filter((label) => label.startsWith('Stale')), 'never Stale while polling delivers').toEqual([]);
  expect(seen.at(-1)).toBe('Polling');
  const polls = formingRequests(sources, dropAt);
  expect(polls.length, 'polls at about 10, 25, 40, 55, 70 and 85 s').toBeGreaterThanOrEqual(5);
  expect(polls.length).toBeLessThanOrEqual(7);
  expect(new Set(prices.slice(2)).size, 'the price changes with the polls').toBeGreaterThanOrEqual(5);
  ws.refuseReconnects(false);
  await advanceUntil(page, () => ws.subscriptions() >= 2, { maxMs: 40_000, what: 'a resubscription' });
  await app.waitForStatus('Live');
  problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
});

test('DATA-4: the forming candle is re-synced when the tab becomes visible again', async ({ app, ws, sources, page, problems }) => {
  await app.goto();
  await goLive(app, ws, 47_700);
  sources.overrideCandle(formingWith(48_111.11));
  const hiddenAt = Date.now();
  await setTabVisibility(page, 'hidden');
  await advance(page, 1000, 500);
  expect(formingRequests(sources, hiddenAt), 'no request while hidden').toEqual([]);
  await setTabVisibility(page, 'visible');
  const request = await sources.waitForRequest({ source: 'bitstamp', kind: 'forming' }, { since: hiddenAt });
  expect(request.mode).toBe('fixture');
  await expect(app.headerPrice).toHaveText('48,111.11');
  await app.moveMouseAway();
  await expect.poll(async () => (await app.legend()).ohlc.close).toBeCloseTo(48_111.11, 2);
  await app.waitForStatus('Live');
  expect(formingRequests(sources, hiddenAt)).toHaveLength(1);
  problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
});

for (const refuse of ['close', 'ignore'] as const) {
  test(`DATA-4: a socket that never ${refuse === 'close' ? 'opens' : 'subscribes'} polls REST and shows Polling, not Connecting for ever`, async ({
    app,
    ws,
    sources,
    page,
    problems,
    shot,
  }) => {
    ws.refuseReconnects(true, refuse);
    await page.addInitScript(() => {
      const Native = window.WebSocket;
      const record = window as unknown as { __e2eFirstSocketAt?: number; __e2eFirstPollAt?: number };
      window.WebSocket = class extends Native {
        constructor(url: string | URL, protocols?: string | string[]) {
          if (String(url).startsWith('wss://ws.bitstamp.net')) record.__e2eFirstSocketAt ??= Date.now();
          super(url, protocols);
        }
      };
      const nativeFetch = window.fetch.bind(window);
      window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.hostname === 'www.bitstamp.net' && url.searchParams.get('limit') === '1' && !url.searchParams.has('start')) record.__e2eFirstPollAt ??= Date.now();
        return nativeFetch(input, init);
      };
    });
    const startAt = Date.now();
    await app.goto();
    expect(ws.subscriptions()).toBe(0);
    await app.waitForStatus('Connecting');
    await expect(app.headerPrice).toHaveText(priceText(sources.formingCandle().close));
    sources.overrideCandle(formingWith(47_333.33));
    const firstSocketAt = await page.evaluate(() => (window as unknown as { __e2eFirstSocketAt?: number }).__e2eFirstSocketAt ?? null);
    expect(firstSocketAt).not.toBeNull();
    const loadedAt = await pageNow(page);
    expect(formingRequests(sources, startAt), `no poll ${loadedAt - (firstSocketAt ?? 0)} ms after the first attempt`).toEqual([]);
    await advanceUntil(page, () => formingRequests(sources, startAt).length > 0, { stepMs: 500, maxMs: 15_000, what: 'a first poll' });
    const firstPollAt = await page.evaluate(() => (window as unknown as { __e2eFirstPollAt?: number }).__e2eFirstPollAt ?? null);
    expect(firstPollAt).not.toBeNull();
    const waited = (firstPollAt ?? 0) - (firstSocketAt ?? 0);
    test.info().annotations.push({ type: 'observed', description: `first Bitstamp socket at page time ${firstSocketAt}, first poll ${waited} ms later` });
    expect(waited, 'polling starts 10 s after the first attempt (page clock)').toBeGreaterThanOrEqual(10_000);
    expect(waited).toBeLessThanOrEqual(11_500);
    await app.waitForStatus('Polling');
    await expect(app.headerPrice).toHaveText('47,333.33');
    await app.openSources();
    await expect.poll(async () => (await app.sourceRow('Live price')).text).toBe('OK');
    await shot(`socket-never-${refuse}-polling`);
    test.info().annotations.push({ type: 'observed', description: `first poll after ${waited} ms of page time; connections ${ws.connections()}; rows ${await rowsText(app)}` });

    ws.refuseReconnects(false);
    await advanceUntil(page, () => ws.subscriptions() >= 1, { maxMs: 60_000, what: 'a first subscription' });
    await app.waitForStatus('Live');
    await ws.pushTrade(47_950);
    await expect(app.headerPrice).toHaveText('47,950.00');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });
}
