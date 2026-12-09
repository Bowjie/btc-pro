import type { Page, TestInfo } from '@playwright/test';
import { INDICATOR_IDS, type AppPage, type IndicatorId } from '../support/app.ts';
import { fastForward } from '../support/clock.ts';
import { goOffline } from '../support/network.ts';
import {
  focusRing,
  formatAxe,
  graphicContrast,
  installProbe,
  judgeTargets,
  legendBackdropContrast,
  legendContrastOver,
  pixelDiff,
  pointerTargets,
  runAxe,
  textContrast,
  waitForAnimations,
  type FocusRing,
} from '../support/a11y-probe.ts';
import { lastFixtureCandle } from '../support/fixture-data.ts';
import { EXPECTED_FAILURE_NOISE, expect, test } from '../support/test.ts';

const NAMES: Record<IndicatorId, string> = {
  bmsb: 'Bull Market Support Band',
  'sma-200w': '200-week SMA',
  'sma-cross': '50/200-day SMA cross',
  rsi: 'RSI',
  macd: 'MACD',
  'pi-cycle': 'Pi Cycle Top',
  'two-year-ma': '2-Year MA Multiplier',
  mayer: 'Mayer Multiple',
  'fear-greed': 'Fear & Greed Index',
  'mvrv-z': 'MVRV Z-score',
  bollinger: 'Bollinger Bands',
  volume: 'Volume',
  halving: 'Halving markers',
  atr: 'ATR',
  obv: 'OBV',
  'stoch-rsi': 'Stochastic RSI',
  'golden-ratio': 'Golden Ratio Multiplier',
  'power-law': 'Power-law trend',
};

const STATE_IDS: readonly IndicatorId[] = INDICATOR_IDS.slice(0, 10);
const STATE_WORDS = /^(bullish|neutral|bearish|unavailable)(, (overbought|oversold))?$/;
const GLYPHS = [
  '[data-component="shared/components/StateChip"] svg',
  'button[aria-label^="Data status"] svg',
  'section[aria-labelledby] li svg',
  '[data-component="features/indicators/IndicatorInfo"] svg',
].join(', ');
const BRIGHTEST_LINE = '#ebe8f3';
const LIVE_PRICE = Math.round((lastFixtureCandle().close + 123.45) * 100) / 100;

async function goLive(app: AppPage, ws: { waitForSubscription(): Promise<void>; pushTrade(price: number): Promise<unknown> }): Promise<void> {
  await app.goto();
  await ws.waitForSubscription();
  await ws.pushTrade(LIVE_PRICE);
  await app.waitForStatus('Live');
}

function snapshotKey(line: string): string {
  const body = line.trim().replace(/^- /, '');
  if (body.startsWith("'")) {
    const match = /^'((?:[^']|'')*)'/.exec(body);
    return (match?.[1] ?? body).replace(/''/g, "'");
  }
  return body.replace(/:(\s.*)?$/, '').trim();
}

async function unnamedControls(page: Page): Promise<string[]> {
  const snapshot = await page.locator('body').ariaSnapshot();
  return snapshot
    .split('\n')
    .map((line) => /^(button|link|switch|textbox|checkbox|combobox|slider|tab|menuitem)\b(.*)$/.exec(snapshotKey(line)))
    .filter((match): match is RegExpExecArray => match !== null)
    .filter((match) => {
      const rest = (match[2] ?? '').trim();
      return rest === '' || rest.startsWith('[') || rest.startsWith(':') || rest.startsWith('""');
    })
    .map((match) => match[0].trim());
}

interface Audit {
  label: string;
  violations: string;
  textFailures: string[];
  graphicFailures: string[];
  unnamed: string[];
  smallTargets: string[];
  legendFailures: string[];
  minText: number;
}

async function legendFailures(page: Page, testInfo: TestInfo, label: string): Promise<string[]> {
  const hypothetical = await legendContrastOver(page, BRIGHTEST_LINE);
  const measured = await legendBackdropContrast(page);
  await testInfo.attach(`legend-${label}.json`, { body: JSON.stringify({ hypothetical, measured }, null, 2), contentType: 'application/json' });
  const lowest = hypothetical.reduce((min, entry) => (entry.ratio < min.ratio ? entry : min), hypothetical[0] ?? { ratio: Infinity, text: '', fg: '', bg: '' });
  const worst = measured.reduce((min, entry) => (entry.worst < min.worst ? entry : min), measured[0] ?? { worst: Infinity, typical: Infinity, text: '', colour: '', brightest: '', p95: '', required: 4.5 });
  console.log(
    `[legend ${label}] ${measured.length} legend texts; a ${BRIGHTEST_LINE} line right behind the backing: lowest "${lowest.text}" ${lowest.fg} on ${lowest.bg} = ${lowest.ratio}; drawn canvas: lowest "${worst.text}" ${worst.colour} on brightest backdrop pixel ${worst.brightest} = ${worst.worst}, on 95th-percentile pixel ${worst.p95} = ${worst.typical}`,
  );
  if (measured.length < 5) return [`only ${measured.length} legend texts measured`];
  return [
    ...measured.filter((entry) => entry.worst < entry.required).map((entry) => `drawn canvas: "${entry.text}" ${entry.colour} on brightest pixel ${entry.brightest} = ${entry.worst}`),
    ...hypothetical.filter((entry) => entry.ratio < entry.required).map((entry) => `bright line behind: "${entry.text}" ${entry.fg} on ${entry.bg} = ${entry.ratio}`),
  ];
}

async function audit(page: Page, testInfo: TestInfo, label: string, options: { legend?: boolean } = {}): Promise<Audit> {
  await waitForAnimations(page);
  await installProbe(page);
  const axe = await runAxe(page, testInfo, label);
  const text = await textContrast(page);
  const textFailures = text
    .filter((entry) => !entry.disabled && entry.ratio < entry.required)
    .map((entry) => `${entry.where} "${entry.text}" ${entry.fg} on ${entry.bg} = ${entry.ratio} (needs ${entry.required})`);
  const disabled = text.filter((entry) => entry.disabled && entry.ratio < entry.required);
  for (const entry of disabled) {
    testInfo.annotations.push({ type: 'inactive-contrast', description: `${label}: ${entry.where} "${entry.text}" ${entry.ratio} (inactive control, exempt)` });
  }
  const graphics = await graphicContrast(page, GLYPHS);
  const graphicFailures = graphics.filter((entry) => entry.ratio < 3).map((entry) => `${entry.where} ${entry.colour} on ${entry.bg} = ${entry.ratio}`);
  const unnamed = await unnamedControls(page);
  const targets = judgeTargets(await pointerTargets(page));
  const smallTargets = targets.filter((target) => !target.ok).map((target) => `${target.where} "${target.name}" ${target.width.toFixed(1)} × ${target.height.toFixed(1)}`);
  for (const target of targets.filter((entry) => entry.reason === 'spacing')) {
    testInfo.annotations.push({ type: 'target-under-24', description: `${label}: ${target.where} "${target.name}" ${target.width.toFixed(1)} × ${target.height.toFixed(1)} (passes by the spacing exception)` });
  }
  const minText = Math.min(...text.filter((entry) => !entry.disabled).map((entry) => entry.ratio));
  await testInfo.attach(`contrast-${label}.json`, { body: JSON.stringify({ text, graphics, targets }, null, 2), contentType: 'application/json' });
  console.log(
    `[audit ${label}] axe violations ${axe.violations.length}, incomplete ${axe.incomplete.map((rule) => `${rule.id}×${rule.nodes.length}`).join(',') || 'none'}; text nodes ${text.length}, min ratio ${minText}; glyphs ${graphics.length}, min ${Math.min(...graphics.map((g) => g.ratio))}; targets ${targets.length}, under 24: ${targets.filter((t) => t.reason !== 'size').length}`,
  );
  const legend = options.legend ? await legendFailures(page, testInfo, label) : [];
  return { label, violations: formatAxe(axe.violations), textFailures, graphicFailures, unnamed, smallTargets, legendFailures: legend, minText };
}

function expectClean(result: Audit): void {
  expect.soft(result.violations, `axe violations in ${result.label}`).toBe('');
  expect.soft(result.textFailures, `text below AA in ${result.label}`).toEqual([]);
  expect.soft(result.graphicFailures, `state glyphs below 3:1 in ${result.label}`).toEqual([]);
  expect.soft(result.unnamed, `controls without a name in ${result.label}`).toEqual([]);
  expect.soft(result.smallTargets, `pointer targets under 24 × 24 without spacing in ${result.label}`).toEqual([]);
  expect.soft(result.legendFailures, `legend text below AA over the chart in ${result.label}`).toEqual([]);
}

test.describe('§7.5 automated check per state (axe + computed contrast + names + targets)', () => {
  for (const timeframe of ['1D', '1W', '1M'] as const) {
    test(`${timeframe} default, Live`, async ({ app, ws, page, problems }, testInfo) => {
      await goLive(app, ws);
      if (timeframe !== '1D') await app.setTimeframe(timeframe);
      await app.moveMouseAway();
      expectClean(await audit(page, testInfo, `${timeframe}-live`, { legend: true }));
      problems.expectNone();
    });
  }

  test('Sources list open', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await app.openSources();
    expectClean(await audit(page, testInfo, 'sources-open'));
    problems.expectNone();
  });

  test('hint open by hover and by keyboard focus', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await app.openHint('rsi');
    expectClean(await audit(page, testInfo, 'hint-hover'));
    await app.moveMouseAway();
    await expect(app.hint).toBeHidden();
    await app.indicatorToggle('sma-cross').focus();
    await page.keyboard.press('Tab');
    await expect(app.infoButton('rsi')).toBeFocused();
    await expect(app.hint).toBeVisible();
    expectClean(await audit(page, testInfo, 'hint-focus'));
    problems.expectNone();
  });

  test('full note open', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await app.openNote('pi-cycle');
    await app.moveMouseAway();
    expectClean(await audit(page, testInfo, 'note-open'));
    problems.expectNone();
  });

  test('Offline: all sources down, no cache', async ({ app, sources, ws, page, problems }, testInfo) => {
    sources.setMode('all', 'abort');
    ws.refuseReconnects(true, 'close');
    await app.goto({ waitFor: 'none' });
    await expect(app.chartError).toBeVisible({ timeout: 60_000 });
    await app.waitForStatus('Offline', 30_000);
    expectClean(await audit(page, testInfo, 'offline'));
    await app.openSources();
    expectClean(await audit(page, testInfo, 'offline-sources'));
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('Stale with a cache', async ({ app, sources, ws, page, context, problems }, testInfo) => {
    await goLive(app, ws);
    await expect.poll(async () => (await app.cacheInfo()).count).toBeGreaterThan(5000);
    await goOffline(context, sources, ws);
    await fastForward(page, 65_000);
    await app.waitForStatus(/Stale/, 30_000);
    await expect(app.notesCard).toContainText(/Stale — last updated/);
    expectClean(await audit(page, testInfo, 'stale', { legend: true }));
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('four lower panes, other pane toggles blocked', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await app.setIndicator('stoch-rsi', true);
    for (const id of ['mayer', 'mvrv-z', 'fear-greed', 'atr', 'obv'] as const) expect(await app.isIndicatorBlocked(id)).toBe(true);
    await expect(app.indicatorList.getByText('Hide a pane first')).toHaveCount(5);
    expectClean(await audit(page, testInfo, 'four-panes', { legend: true }));
    problems.expectNone();
  });

  test('Fear & Greed unavailable', async ({ app, sources, ws, page, problems }, testInfo) => {
    sources.setMode('alternative-me', '503');
    await goLive(app, ws);
    await expect(app.stateChip('fear-greed')).toHaveAttribute('data-state', 'unavailable');
    expectClean(await audit(page, testInfo, 'fear-greed-unavailable', { legend: true }));
    await app.openSources();
    expectClean(await audit(page, testInfo, 'fear-greed-unavailable-sources'));
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });
});

interface Stop {
  label: string;
  ring: FocusRing | null;
  hint: boolean;
}

async function focusedLabel(page: Page): Promise<string> {
  const isBody = await page.evaluate(() => document.activeElement === null || document.activeElement === document.body);
  if (isBody) return 'body';
  const snapshot = await page.locator(':focus').ariaSnapshot();
  return snapshotKey(snapshot.split('\n')[0] ?? '');
}

async function walk(page: Page, key: 'Tab' | 'Shift+Tab', max: number): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let index = 0; index < max; index += 1) {
    await page.keyboard.press(key);
    const label = await focusedLabel(page);
    if (label === 'body') break;
    stops.push({ label, ring: await focusRing(page), hint: await page.getByRole('tooltip').isVisible() });
  }
  return stops;
}

function expectedOrder(badge: RegExp, attribution: RegExp): (string | RegExp)[] {
  return [
    /^button "1D"/,
    /^button "1W"/,
    /^button "1M"/,
    /^button "Linear"/,
    /^button "Log"/,
    badge,
    /^button "Data status: Live"/,
    /^button "Reset view"/,
    attribution,
    /^button "Reset to defaults"/,
    ...INDICATOR_IDS.flatMap((id) => [`button "About ${NAMES[id]}"`, new RegExp(`^switch "Show ${NAMES[id].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}"`)]),
    /^link "Fear & Greed Index: alternative\.me \(opens in a new tab\)"/,
    /^link "MVRV Z-score: Bitview \(CC BY 4\.0\) \(opens in a new tab\)"/,
  ];
}

function matchesOrder(labels: string[], expected: (string | RegExp)[]): string[] {
  const problems: string[] = [];
  if (labels.length !== expected.length) problems.push(`expected ${expected.length} stops, got ${labels.length}`);
  expected.forEach((want, index) => {
    const got = labels[index] ?? '(none)';
    const ok = typeof want === 'string' ? got.startsWith(want) : want.test(got);
    if (!ok) problems.push(`stop ${index + 1}: expected ${String(want)}, got ${got}`);
  });
  return problems;
}

test.describe('§7.5 keyboard', () => {
  test('Tab and Shift+Tab reach every control in a sensible order, each with a visible focus ring, and leave the page', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await page.locator('body').focus();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const forward = await walk(page, 'Tab', 80);
    const labels = forward.map((stop) => stop.label);
    console.log(`[tab order] ${labels.length} stops:\n${forward.map((stop, i) => `${i + 1}. ${stop.label} | ring ${stop.ring?.style} ${stop.ring?.width}px ${stop.ring?.colour} on ${stop.ring?.bg} = ${stop.ring?.ratio}${stop.hint ? ' | hint shown' : ''}`).join('\n')}`);
    await testInfo.attach('tab-order.json', { body: JSON.stringify(forward, null, 2), contentType: 'application/json' });
    expect(matchesOrder(labels, expectedOrder(/^link ".*alternative\.me/, /^link ".*TradingView/i))).toEqual([]);
    const weak = forward.filter((stop) => !stop.ring || stop.ring.style === 'none' || stop.ring.width < 2 || stop.ring.ratio < 3);
    expect(weak.map((stop) => `${stop.label}: ${JSON.stringify(stop.ring)}`)).toEqual([]);
    const hints = forward.filter((stop) => stop.hint).map((stop) => stop.label);
    expect(hints).toEqual(INDICATOR_IDS.map((id) => `button "About ${NAMES[id]}"`));

    const backward = await walk(page, 'Shift+Tab', labels.length);
    console.log(`[shift+tab] ${backward.length} stops, first ${backward[0]?.label}, last ${backward.at(-1)?.label}`);
    expect(backward.map((stop) => stop.label)).toEqual([...labels].reverse());
    problems.expectNone();
  });

  test('timeframe and scale work with Enter and Space', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await app.timeframeButton('1W').focus();
    await page.keyboard.press('Enter');
    await expect(app.timeframeButton('1W')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.scaleButton('Log')).toHaveAttribute('aria-pressed', 'true');
    await app.timeframeButton('1M').focus();
    await page.keyboard.press('Space');
    await expect(app.timeframeButton('1M')).toHaveAttribute('aria-pressed', 'true');
    await app.timeframeButton('1D').focus();
    await page.keyboard.press('Enter');
    await expect(app.timeframeButton('1D')).toHaveAttribute('aria-pressed', 'true');
    await app.scaleButton('Log').focus();
    await page.keyboard.press('Space');
    await expect(app.scaleButton('Log')).toHaveAttribute('aria-pressed', 'true');
    await app.scaleButton('Linear').focus();
    await page.keyboard.press('Enter');
    await expect(app.scaleButton('Linear')).toHaveAttribute('aria-pressed', 'true');
    problems.expectNone();
  });

  test('Reset view works with Enter; the chart canvas is no keyboard trap', async ({ app, ws, page, problems }, testInfo) => {
    await goLive(app, ws);
    await app.moveMouseAway();
    const settle = () => page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(app.headerPrice).toHaveText(LIVE_PRICE.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    let previous: Buffer = Buffer.alloc(0);
    await expect
      .poll(async () => {
        await settle();
        const current = await app.pricePane.screenshot();
        const stable = current.equals(previous);
        previous = current;
        return stable;
      })
      .toBe(true);
    const before = previous;
    const paneBox = await app.pricePane.boundingBox();
    if (!paneBox) throw new Error('no price pane');
    const y = paneBox.y + paneBox.height * 0.5;
    await page.mouse.move(paneBox.x + paneBox.width * 0.6, y);
    await page.mouse.down();
    await page.mouse.move(paneBox.x + paneBox.width * 0.2, y, { steps: 6 });
    await page.mouse.up();
    await page.mouse.wheel(0, 240);
    await app.moveMouseAway();
    await settle();
    const moved = await app.pricePane.screenshot();
    const movedDiff = await pixelDiff(page, before, moved);
    expect(movedDiff, 'dragging and zooming changes the view').toBeGreaterThan(0.05);
    await app.resetView.focus();
    await page.keyboard.press('Enter');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await app.moveMouseAway();
    await settle();
    const after = await app.pricePane.screenshot();
    for (const [name, body] of [['pane-before', before], ['pane-moved', moved], ['pane-after-reset', after]] as const) await testInfo.attach(name, { body, contentType: 'image/png' });
    const resetDiff = await pixelDiff(page, before, after);
    console.log(`[reset view] pixels changed: after drag and zoom ${(movedDiff * 100).toFixed(2)} %, after Reset view ${(resetDiff * 100).toFixed(3)} %`);
    expect(resetDiff, 'Reset view restores the first-render view of the price pane').toBeLessThan(0.005);

    await app.chart.click({ position: { x: 300, y: 200 } });
    const inChart = () => page.evaluate(() => document.activeElement?.closest('[data-component="features/chart/ChartCanvas"]') !== null);
    let left = false;
    for (let presses = 0; presses < 4 && !left; presses += 1) {
      await page.keyboard.press('Tab');
      left = !(await inChart());
    }
    expect(left, 'Tab leaves the chart canvas').toBe(true);
    await app.chart.click({ position: { x: 300, y: 200 } });
    await page.keyboard.press('Shift+Tab');
    expect(await inChart()).toBe(false);
    await expect(app.statusPill).toBeFocused();
    problems.expectNone();
  });

  test('status pill opens the Sources list with Enter and Space; Escape and Tab close it', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await app.statusPill.focus();
    await page.keyboard.press('Enter');
    await expect(app.sourcesPanel).toBeVisible();
    await expect(app.statusPill).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(app.sourcesPanel).toBeHidden();
    await expect(app.statusPill).toBeFocused();
    await page.keyboard.press('Space');
    await expect(app.sourcesPanel).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(app.sourcesRetry).toBeFocused();
    expect((await focusRing(page))?.ratio ?? 0).toBeGreaterThanOrEqual(3);
    await page.keyboard.press('Tab');
    await expect(app.sourcesPanel).toBeHidden();
    expect(await focusedLabel(page)).toMatch(/^button "Reset view"/);
    problems.expectNone();
  });

  test('Sources Retry works with Enter', async ({ app, sources, ws, page, problems }) => {
    sources.setMode('alternative-me', '503');
    await goLive(app, ws);
    await app.statusPill.focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await app.sourceRow('Fear & Greed')).reason).toBe('HTTP 503');
    await page.keyboard.press('Tab');
    await expect(app.sourcesRetry).toBeFocused();
    await expect(app.sourcesRetry).not.toHaveAttribute('aria-disabled', 'true');
    sources.setMode('alternative-me', 'fixture');
    const since = Date.now();
    await page.keyboard.press('Enter');
    await sources.waitForRequest({ source: 'alternative-me', mode: 'fixture' }, { since });
    await expect.poll(async () => (await app.sourceRow('Fear & Greed')).text).toBe('OK');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('chart Retry in the error state is reachable by Tab and works with Space', async ({ app, sources, ws, page, problems }) => {
    sources.setMode('bitstamp', 'abort');
    ws.refuseReconnects(true, 'close');
    await app.goto({ waitFor: 'none' });
    await expect(app.chartError).toBeVisible({ timeout: 60_000 });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    let reached = false;
    for (let presses = 0; presses < 30 && !reached; presses += 1) {
      await page.keyboard.press('Tab');
      reached = await app.chartRetry.evaluate((el) => el === document.activeElement);
    }
    expect(reached, 'Tab reaches the chart Retry').toBe(true);
    expect((await focusRing(page))?.ratio ?? 0).toBeGreaterThanOrEqual(3);
    sources.setMode('bitstamp', 'fixture');
    ws.refuseReconnects(false);
    await page.keyboard.press('Space');
    await app.waitForChart(60_000);
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('every toggle works with Space and Enter; a blocked toggle stays focusable and explains why', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    for (const id of INDICATOR_IDS) {
      const toggle = app.indicatorToggle(id);
      const was = await app.isIndicatorOn(id);
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(toggle, `${id} after Space`).toHaveAttribute('aria-checked', String(!was));
      await page.keyboard.press('Enter');
      await expect(toggle, `${id} after Enter`).toHaveAttribute('aria-checked', String(was));
    }
    await app.setIndicator('stoch-rsi', true);
    const blocked = app.indicatorToggle('mayer');
    await expect(blocked).toHaveAttribute('aria-disabled', 'true');
    await blocked.focus();
    await expect(blocked).toBeFocused();
    await page.keyboard.press('Space');
    await expect(blocked).toHaveAttribute('aria-checked', 'false');
    await expect(blocked).toHaveAccessibleDescription('Hide a pane first');
    problems.expectNone();
  });

  test('Reset to defaults works with Enter', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await app.setIndicator('bmsb', true);
    await app.setIndicator('volume', false);
    await app.resetIndicators.focus();
    await page.keyboard.press('Enter');
    await expect(app.indicatorToggle('bmsb')).toHaveAttribute('aria-checked', 'false');
    await expect(app.indicatorToggle('volume')).toHaveAttribute('aria-checked', 'true');
    problems.expectNone();
  });

  test('every info control: hint on focus, Escape closes it, note on Enter and Space, Close and Tab leave the note, focus returns', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await app.moveMouseAway();
    for (const [index, id] of INDICATOR_IDS.entries()) {
      const info = app.infoButton(id);
      const name = NAMES[id];
      const previous = index === 0 ? app.resetIndicators : app.indicatorToggle(INDICATOR_IDS[index - 1] as IndicatorId);
      await previous.focus();
      await page.keyboard.press('Tab');
      await expect(info, `${id} focused by Tab`).toBeFocused();
      await expect(app.hint, `${id} hint on focus`).toBeVisible();
      await expect(app.hint).toContainText('What it does');
      await expect(app.hint).toContainText('Purpose');
      await expect(app.hint).toContainText('Click for details');
      await page.keyboard.press('Escape');
      await expect(app.hint, `${id} hint closed by Escape`).toBeHidden();
      await expect(info).toBeFocused();

      await page.keyboard.press(index % 2 === 0 ? 'Enter' : 'Space');
      const note = page.getByRole('dialog', { name });
      await expect(note, `${id} note opens from the keyboard`).toBeVisible();
      expect(await note.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(note, `${id} note closed by Escape`).toBeHidden();
      await expect(info, `${id} focus returns after Escape`).toBeFocused();

      await page.keyboard.press('Enter');
      await expect(note).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(note.getByRole('button', { name: 'Close' })).toBeFocused();
      expect((await focusRing(page))?.ratio ?? 0).toBeGreaterThanOrEqual(3);
      await page.keyboard.press('Tab');
      await expect(note.getByRole('link')).toBeFocused();
      expect((await focusRing(page))?.ratio ?? 0).toBeGreaterThanOrEqual(3);
      await page.keyboard.press('Tab');
      await expect(note, `${id} note closes when focus leaves it`).toBeHidden();
      await expect(app.indicatorToggle(id), `${id} Tab leaves the note`).toBeFocused();
    }
    problems.expectNone();
  });

  test('note Close works with Enter and Space, and the source link opens with Enter', async ({ app, ws, page, context, problems }) => {
    await goLive(app, ws);
    await app.indicatorToggle('macd').focus();
    await page.keyboard.press('Tab');
    await expect(app.infoButton('pi-cycle')).toBeFocused();
    await page.keyboard.press('Enter');
    const note = page.getByRole('dialog', { name: 'Pi Cycle Top' });
    await expect(note).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(note).toBeHidden();
    await expect(app.infoButton('pi-cycle')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(note).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(note).toBeHidden();
    await expect(app.infoButton('pi-cycle')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(note).toBeVisible();
    const link = note.getByRole('link');
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^https:\/\//);
    expect(await link.getAttribute('target')).toBe('_blank');
    await context.route(href ?? '', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    const popup = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    const opened = await popup;
    await opened.waitForLoadState();
    expect(opened.url()).toBe(href);
    await opened.close();
    problems.expectNone();
  });

  test('Escape closes the hint (hover), the note (pointer) and the Sources list, with focus returned', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await app.openHint('volume');
    await page.keyboard.press('Escape');
    await expect(app.hint).toBeHidden();
    await app.openNote('volume');
    await page.keyboard.press('Escape');
    await expect(app.note).toBeHidden();
    await expect(app.infoButton('volume')).toBeFocused();
    await app.openSources();
    await page.keyboard.press('Escape');
    await expect(app.sourcesPanel).toBeHidden();
    await expect(app.statusPill).toBeFocused();
    problems.expectNone();
  });
});

test.describe('§7.5 names, text and colour', () => {
  test('every interactive element has an accessible name in every overlay state', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    const missing: string[] = [];
    missing.push(...(await unnamedControls(page)));
    await app.openSources();
    missing.push(...(await unnamedControls(page)));
    await app.closeSources();
    await app.openNote('mvrv-z');
    missing.push(...(await unnamedControls(page)));
    await app.closeNote();
    const elements = await page.locator('button, a, [role="switch"], input, select, textarea').evaluateAll((items) =>
      items.map((el) => ({ tag: el.tagName, label: el.getAttribute('aria-label'), text: (el.textContent ?? '').trim(), title: el.getAttribute('title'), labelledby: el.getAttribute('aria-labelledby') })),
    );
    const bare = elements.filter((el) => !el.label && !el.text && !el.title && !el.labelledby);
    console.log(`[names] ${elements.length} interactive elements in the DOM; without label, text, title or labelledby: ${JSON.stringify(bare)}`);
    expect(missing).toEqual([]);
    problems.expectNone();
  });

  test('status, states, tallies, notes and source rows are text, not colour alone', async ({ app, ws, page, sources, problems }) => {
    sources.setMode('alternative-me', '503');
    await goLive(app, ws);
    await expect(app.statusPill).toContainText('Live');
    await expect(page.getByRole('status').filter({ hasText: 'Data status: Live' })).toBeAttached();
    const header = (await app.headerChange.textContent()) ?? '';
    expect(header, 'header change carries a sign').toMatch(/^[+−-]/);

    for (const id of STATE_IDS) {
      const chip = app.stateChip(id);
      await expect(chip).toBeVisible();
      const word = (await chip.innerText()).replace(/\s+/g, ' ').trim();
      const state = await chip.getAttribute('data-state');
      expect(word.split(/[\s,]/)[0], `${id} chip shows its state as a visible word`).toBe(state);
      expect((await chip.textContent())?.replace(/\s+/g, ' ').trim(), `${id} chip text`).toMatch(STATE_WORDS);
    }
    const shapes = await page.locator('[data-component="shared/components/StateChip"]').evaluateAll((chips) =>
      Object.fromEntries(chips.map((chip) => [chip.getAttribute('data-state'), chip.querySelector('svg > *')?.tagName ?? 'none'])),
    );
    console.log(`[chips] glyph per state: ${JSON.stringify(shapes)}`);

    const tallies = await app.tallies();
    expect(tallies).toHaveLength(2);
    for (const tally of tallies) {
      expect(Number.isFinite(tally.counts.bullish) && Number.isFinite(tally.counts.neutral) && Number.isFinite(tally.counts.bearish), `${tally.title} counts each have a text label`).toBe(true);
    }
    const momentum = tallies.find((tally) => tally.available !== null);
    expect(momentum?.available, 'a tally with Fear & Greed down says how many are available').toMatch(/\d of 5 available/);
    expect(momentum?.members.Unavailable ?? momentum?.text, 'the left-out indicator is named').toContain('Fear & Greed');

    const notes = await app.notes();
    expect(notes.text).toContain('No indicator set guarantees results.');
    expect(notes.provisional.length).toBeGreaterThan(0);

    await app.openSources();
    const rows = await app.sourceRows();
    expect(rows.map((row) => row.name)).toEqual(['Candles', 'Live price', 'Fear & Greed', 'MVRV Z-score', 'Block height']);
    for (const row of rows) expect(row.text, `${row.name} row has text`).toMatch(/^(OK|Failed: .+|Loading|Connecting|Checking)$/);
    expect((await app.sourceRow('Fear & Greed')).text).toBe('Failed: HTTP 503');
    problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
  });

  test('selected segments and switched-on toggles differ by more than hue', async ({ app, ws, page, problems }) => {
    await goLive(app, ws);
    await installProbe(page);
    const segments = await app.timeframeGroup.evaluate((group) => {
      const probe = window.__qa2;
      if (!probe) return null;
      const [on, off] = [group.querySelector('[aria-pressed="true"]'), group.querySelector('[aria-pressed="false"]')];
      if (!on || !off) return null;
      const a = probe.resolve(on, null).bg;
      const b = probe.resolve(off, null).bg;
      return { on: probe.hex(a), off: probe.hex(b), ratio: probe.ratio(a, b) };
    });
    console.log(`[segments] selected ${segments?.on} vs unselected ${segments?.off}: ${segments?.ratio.toFixed(2)}`);
    expect(segments?.ratio ?? 0).toBeGreaterThanOrEqual(3);
    const knobs = await app.indicatorList.locator('[role="switch"]').evaluateAll((switches) => {
      const probe = window.__qa2;
      return switches.map((sw) => {
        const track = sw.firstElementChild as HTMLElement;
        const knob = track.firstElementChild as HTMLElement;
        const style = getComputedStyle(track);
        const parent = probe ? probe.resolve(sw, null).bg : [0, 0, 0, 1];
        const border = probe ? probe.resolve(sw, style.borderTopColor).fg : [0, 0, 0, 1];
        return {
          on: sw.getAttribute('aria-checked') === 'true',
          blocked: sw.getAttribute('aria-disabled') === 'true',
          knobLeft: knob.offsetLeft,
          border: probe ? probe.ratio(border, parent) : 0,
        };
      });
    });
    const onLeft = new Set(knobs.filter((k) => k.on).map((k) => k.knobLeft));
    const offLeft = new Set(knobs.filter((k) => !k.on).map((k) => k.knobLeft));
    console.log(`[toggles] knob x on ${[...onLeft]} off ${[...offLeft]}; track border ratios ${[...new Set(knobs.filter((k) => !k.blocked).map((k) => k.border.toFixed(2)))]}`);
    expect([...onLeft].some((x) => offLeft.has(x))).toBe(false);
    expect(knobs.filter((k) => !k.blocked && k.border < 3)).toEqual([]);
    problems.expectNone();
  });
});

test.describe('§7.5 RSI flag as text', () => {
  test.use({ clockTime: '2024-03-04T12:00:00Z' });

  test('the RSI chip reads "overbought" as text on an overbought day', async ({ app, ws, page, problems }, testInfo) => {
    await app.goto();
    await ws.waitForSubscription();
    const chip = app.stateChip('rsi');
    await expect(chip).toContainText(/overbought|oversold/);
    const text = ((await chip.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    console.log(`[rsi flag] chip text "${text}", visible "${(await chip.innerText()).replace(/\s+/g, ' ')}"`);
    expect(text).toMatch(STATE_WORDS);
    const flag = (await textContrast(page, `li[data-indicator="rsi"]`)).find((entry) => /overbought|oversold/.test(entry.text));
    expect(flag, 'flag text measured').toBeDefined();
    console.log(`[rsi flag] ${flag?.fg} on ${flag?.bg} = ${flag?.ratio}`);
    expect(flag?.ratio ?? 0).toBeGreaterThanOrEqual(4.5);
    expectClean(await audit(page, testInfo, 'rsi-flag', { legend: true }));
    problems.expectNone();
  });
});
