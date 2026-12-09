import { INDICATOR_IDS } from '../support/app.ts';
import { lastFixtureCandle } from '../support/fixture-data.ts';
import { expect, test } from '../support/test.ts';

const CREDITS = [
  'Price data: Bitstamp',
  'Fear & Greed Index: alternative.me',
  'MVRV Z-score: Bitview (CC BY 4.0)',
  'Block height: mempool.space',
];

const DISCLAIMER = 'For personal information only. Not financial advice. Indicators describe the past and guarantee nothing.';

test('smoke: chart, indicators, credits and a live trade from fixtures', async ({ app, ws, sources, problems, shot }) => {
  await app.goto();
  await ws.waitForSubscription();

  expect(await app.headerPriceValue()).toBeCloseTo(lastFixtureCandle().close, 2);
  const legend = await app.legend();
  expect(legend.date).toBe('8 Dec 2026');
  expect(legend.ohlc.close).toBeCloseTo(lastFixtureCandle().close, 2);

  await expect(app.indicatorRows).toHaveCount(18);
  expect(await app.indicatorIds()).toEqual([...INDICATOR_IDS]);

  await expect(app.attributionLogo).toBeVisible();
  await expect(app.credits).toHaveText(CREDITS.map((credit) => new RegExp(`^${credit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)));
  await expect(app.disclaimer).toHaveText(DISCLAIMER);

  const trade = await ws.pushTrade(48_123.45, 0.25);
  expect(trade.sockets).toBe(1);
  await app.waitForStatus('Live');
  await expect(app.headerPrice).toHaveText('48,123.45');
  await shot('smoke-live');

  expect(sources.requests({ source: 'bitstamp', kind: 'history-page' }).map((entry) => entry.start)).toEqual(
    [1313625600, 1400025600, 1486425600, 1572825600, 1659225600, 1745625600],
  );
  expect(sources.requests({ source: 'bitstamp' }).map((entry) => entry.kind)).toEqual(Array(6).fill('history-page'));
  for (const source of ['alternative-me', 'bitview', 'mempool'] as const) expect(sources.requests({ source })).toHaveLength(1);
  expect(sources.unexpectedRequests()).toEqual([]);
  for (const entry of problems.windowErrors()) test.info().annotations.push({ type: 'window-error', description: entry.text });
  problems.expectNone();
});
