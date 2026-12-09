import { fileURLToPath } from 'node:url';
import type { Page, TestInfo } from '@playwright/test';
import { INDICATOR_IDS, type AppPage, type IndicatorId, type Timeframe } from '../support/app.ts';
import { box, clippedText, fmtBox, inside, overlaps, waitForAnimations, type Box } from '../support/a11y-probe.ts';
import { fastForward } from '../support/clock.ts';
import { lastFixtureCandle } from '../support/fixture-data.ts';
import { EXPECTED_FAILURE_NOISE, expect, test } from '../support/test.ts';

const REGIONS = {
  header: '[data-component="features/chart/ChartHeader"]',
  chart: '[data-component="features/chart/ChartCanvas"]',
  confluence: '[data-component="features/confluence/ConfluencePanel"]',
  list: '[data-component="features/indicators/IndicatorList"]',
  footer: 'footer',
} as const;

type Region = keyof typeof REGIONS;

const MOCKUPS = fileURLToPath(new URL('../../../../docs/design-system/btc-pro/project/', import.meta.url));

async function goLive(app: AppPage, ws: { waitForSubscription(): Promise<void>; pushTrade(price: number): Promise<unknown> }): Promise<void> {
  await app.goto();
  await ws.waitForSubscription();
  await ws.pushTrade(Math.round((lastFixtureCandle().close + 123.45) * 100) / 100);
  await app.waitForStatus('Live');
}

async function regionBoxes(page: Page): Promise<Record<Region, Box | null>> {
  const entries = await Promise.all((Object.keys(REGIONS) as Region[]).map(async (key) => [key, await box(page, REGIONS[key])] as const));
  return Object.fromEntries(entries) as Record<Region, Box | null>;
}

async function childBoxes(page: Page, selector: string): Promise<{ label: string; box: Box }[]> {
  return page.evaluate((sel) => {
    const out: { label: string; box: Box }[] = [];
    for (const parent of Array.from(document.querySelectorAll(sel))) {
      for (const child of Array.from(parent.children)) {
        const rect = child.getBoundingClientRect();
        const style = getComputedStyle(child);
        if (rect.width < 1 || rect.height < 1 || style.position === 'absolute' || style.position === 'fixed' || child.hasAttribute('hidden')) continue;
        const label = `${child.tagName.toLowerCase()} "${(child.textContent ?? child.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim().slice(0, 30)}"`;
        out.push({ label: `${sel} > ${label}`, box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } });
      }
    }
    return out;
  }, selector);
}

function pairwiseOverlaps(items: { label: string; box: Box }[]): string[] {
  const out: string[] = [];
  items.forEach((a, i) => {
    items.slice(i + 1).forEach((b) => {
      if (overlaps(a.box, b.box)) out.push(`${a.label} ${fmtBox(a.box)} overlaps ${b.label} ${fmtBox(b.box)}`);
    });
  });
  return out;
}

interface LayoutReport {
  viewport: Box;
  regions: Record<Region, Box | null>;
  problems: string[];
  clipped: string[];
}

async function layoutReport(page: Page, app: AppPage): Promise<LayoutReport> {
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  const viewport: Box = { x: 0, y: 0, width: size.width, height: size.height };
  const problems: string[] = [];
  const scroll = await page.evaluate(() => ({
    x: window.scrollX,
    y: window.scrollY,
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    clientWidth: document.documentElement.clientWidth,
    clientHeight: document.documentElement.clientHeight,
  }));
  if (scroll.y !== 0 || scroll.x !== 0) problems.push(`page is scrolled to ${scroll.x},${scroll.y}`);
  if (scroll.height > scroll.clientHeight) problems.push(`page scrolls vertically: scrollHeight ${scroll.height} > ${scroll.clientHeight}`);
  if (scroll.width > scroll.clientWidth) problems.push(`page scrolls sideways: scrollWidth ${scroll.width} > ${scroll.clientWidth}`);

  const regions = await regionBoxes(page);
  const present = (Object.keys(regions) as Region[]).flatMap((key) => {
    const b = regions[key];
    if (!b) {
      problems.push(`${key} is missing`);
      return [];
    }
    if (!inside(b, viewport)) problems.push(`${key} ${fmtBox(b)} is outside the viewport`);
    return [{ label: key, box: b }];
  });
  problems.push(...pairwiseOverlaps(present));

  problems.push(...pairwiseOverlaps(await childBoxes(page, REGIONS.header)));
  problems.push(...pairwiseOverlaps(await childBoxes(page, REGIONS.confluence)));
  problems.push(...pairwiseOverlaps(await childBoxes(page, 'footer > ul')));
  problems.push(...pairwiseOverlaps(await childBoxes(page, REGIONS.footer)));

  const list = await app.indicatorList.evaluate((el) => {
    const scroller = [el, ...Array.from(el.querySelectorAll('*'))].find((node) => node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY));
    return scroller ? { scrollHeight: scroller.scrollHeight, clientHeight: scroller.clientHeight } : null;
  });
  if (list) problems.push(`indicator list scrolls internally: ${list.scrollHeight} > ${list.clientHeight}`);
  const rows = await app.indicatorRows.evaluateAll((items) =>
    items.map((row) => {
      const rect = row.getBoundingClientRect();
      const parts = Array.from(row.children)
        .map((child) => {
          const r = child.getBoundingClientRect();
          return { label: `${row.getAttribute('data-indicator')} ${child.getAttribute('data-slot') ?? child.getAttribute('role') ?? child.className.toString().split('_')[1] ?? child.tagName}`, box: { x: r.x, y: r.y, width: r.width, height: r.height } };
        })
        .filter((part) => part.box.width >= 1 && part.box.height >= 1);
      return { id: row.getAttribute('data-indicator') ?? '', box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, parts };
    }),
  );
  if (rows.length !== 18) problems.push(`expected 18 indicator rows, found ${rows.length}`);
  const listBox = regions.list;
  for (const row of rows) {
    if (!inside(row.box, viewport)) problems.push(`row ${row.id} ${fmtBox(row.box)} is outside the viewport`);
    if (listBox && !inside(row.box, listBox)) problems.push(`row ${row.id} ${fmtBox(row.box)} is outside the list card`);
    problems.push(...pairwiseOverlaps(row.parts));
  }
  problems.push(...pairwiseOverlaps(rows.map((row) => ({ label: `row ${row.id}`, box: row.box }))));

  const legendRows = await childBoxes(page, '[data-component="features/chart/ValueLegend"]');
  const reset = await app.resetView.boundingBox();
  if (reset) for (const row of legendRows) if (overlaps(row.box, reset)) problems.push(`legend ${row.label} ${fmtBox(row.box)} overlaps Reset view ${fmtBox(reset)}`);

  const clipped = (await clippedText(page)).map((entry) => `${entry.where} "${entry.text}" scrollWidth ${entry.scrollWidth} > clientWidth ${entry.clientWidth} (${entry.overflow})`);
  return { viewport, regions, problems, clipped };
}

async function expectAttributionVisible(page: Page, app: AppPage): Promise<string[]> {
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const view: Box = { x: 0, y: 0, width: viewport.width, height: viewport.height };
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const items: { label: string; locator: ReturnType<Page['locator']> }[] = [
    { label: 'TradingView attribution', locator: app.attributionLogo },
    ...[0, 1, 2, 3].map((index) => ({ label: `credit ${index + 1}`, locator: app.credits.nth(index) })),
    { label: 'disclaimer', locator: app.disclaimer },
  ];
  const lines: string[] = [];
  for (const item of items) {
    await expect(item.locator, `${item.label} visible`).toBeVisible();
    await expect(item.locator, `${item.label} fully in the viewport without scrolling`).toBeInViewport({ ratio: 1 });
    const b = await item.locator.boundingBox();
    expect(b && inside(b, view), `${item.label} ${fmtBox(b)} inside ${viewport.width} × ${viewport.height}`).toBe(true);
    lines.push(`${item.label}: ${fmtBox(b)}`);
  }
  return lines;
}

function viewportLabel(testInfo: TestInfo): string {
  const v = testInfo.project.use.viewport;
  return v ? `${v.width}x${v.height}` : 'default';
}

test.describe('§7.7 and CHART-9: layout at the project viewport', () => {
  for (const timeframe of ['1D', '1W', '1M'] as const satisfies readonly Timeframe[]) {
    test(`${timeframe}: regions do not overlap or clip; list, attribution, credits and disclaimer fully visible without scrolling`, async ({ app, ws, page, shot, problems }, testInfo) => {
      await goLive(app, ws);
      if (timeframe !== '1D') await app.setTimeframe(timeframe);
      await app.moveMouseAway();
      const report = await layoutReport(page, app);
      const attribution = await expectAttributionVisible(page, app);
      console.log(
        `[layout ${viewportLabel(testInfo)} ${timeframe}] ${(Object.keys(report.regions) as Region[]).map((key) => `${key} ${fmtBox(report.regions[key])}`).join('; ')}\n  ${attribution.join('; ')}\n  clipped: ${report.clipped.length === 0 ? 'none' : report.clipped.join(' | ')}`,
      );
      await shot(`layout-${viewportLabel(testInfo)}-${timeframe}`);
      expect.soft(report.problems).toEqual([]);
      expect.soft(report.clipped).toEqual([]);
      problems.expectNone();
    });
  }

  test('every hint and the note of a top and a bottom row stay on screen and cover no state label, toggle or icon', async ({ app, ws, page, shot, problems }, testInfo) => {
    await goLive(app, ws);
    const viewport = page.viewportSize() ?? { width: 0, height: 0 };
    const view: Box = { x: 0, y: 0, width: viewport.width, height: viewport.height };
    const listControls = await page.evaluate(() =>
      Array.from(document.querySelectorAll('li[data-indicator] [data-slot="state"], li[data-indicator] [role="switch"], li[data-indicator] [data-component="features/indicators/IndicatorInfo"], li[data-indicator] [data-component="shared/components/StateChip"]')).map((el) => {
        const r = el.getBoundingClientRect();
        return { label: `${el.closest('li')?.getAttribute('data-indicator')} ${el.getAttribute('data-slot') ?? el.getAttribute('role') ?? el.getAttribute('data-component')}`, box: { x: r.x, y: r.y, width: r.width, height: r.height } };
      }),
    );
    const findings: string[] = [];
    const spans: string[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const id of INDICATOR_IDS) {
      await app.openHint(id);
      const hint = await app.hint.boundingBox();
      if (!hint) {
        findings.push(`${id}: no hint box`);
        continue;
      }
      minX = Math.min(minX, hint.x);
      maxX = Math.max(maxX, hint.x + hint.width);
      minY = Math.min(minY, hint.y);
      maxY = Math.max(maxY, hint.y + hint.height);
      spans.push(`${id} ${fmtBox(hint)}`);
      if (!inside(hint, view)) findings.push(`${id}: hint ${fmtBox(hint)} leaves the screen`);
      for (const control of listControls) if (overlaps(hint, control.box)) findings.push(`${id}: hint ${fmtBox(hint)} covers ${control.label} ${fmtBox(control.box)}`);
      if (id === 'rsi' || id === 'power-law') {
        await waitForAnimations(page);
        await shot(`hint-${viewportLabel(testInfo)}-${id}`);
      }
      await app.moveMouseAway();
      await expect(app.hint).toBeHidden();
    }
    console.log(`[hints ${viewportLabel(testInfo)}] x ${minX.toFixed(0)}–${maxX.toFixed(0)}, y ${minY.toFixed(0)}–${maxY.toFixed(0)}\n  ${spans.join('\n  ')}`);

    for (const id of ['bmsb', 'power-law'] as const satisfies readonly IndicatorId[]) {
      const note = await app.openNote(id);
      await app.moveMouseAway();
      const b = await note.boundingBox();
      console.log(`[note ${viewportLabel(testInfo)}] ${id} ${fmtBox(b)}`);
      if (!b || !inside(b, view)) findings.push(`${id}: note ${fmtBox(b)} leaves the screen`);
      const own = listControls.filter((control) => control.label.startsWith(`${id} `));
      for (const control of own) if (b && overlaps(b, control.box)) findings.push(`${id}: note covers ${control.label}`);
      await waitForAnimations(page);
      await shot(`note-${viewportLabel(testInfo)}-${id}`);
      await app.closeNote();
    }
    expect(findings).toEqual([]);
    problems.expectNone();
  });
});

test.describe('§7.7: below 1280 px the page scrolls sideways and is not adapted', () => {
  test('1279 × 800 and 1024 × 768', async ({ app, ws, page, shot, problems }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goLive(app, ws);
    const reference = await regionBoxes(page);
    for (const size of [
      { width: 1279, height: 800 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(size);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
        .toBeGreaterThan(0);
      const scroll = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      const boxes = await regionBoxes(page);
      const widths = (Object.keys(REGIONS) as Region[]).map((key) => ({ key, at1280: reference[key]?.width, now: boxes[key]?.width }));
      console.log(`[narrow ${size.width}x${size.height}] scrollWidth ${scroll.width} clientWidth ${scroll.client}; widths ${widths.map((w) => `${w.key} ${w.at1280?.toFixed(0)}→${w.now?.toFixed(0)}`).join(', ')}`);
      expect(scroll.width).toBe(1280);
      for (const w of widths) expect(w.now, `${w.key} keeps its 1280 px width at ${size.width}`).toBeCloseTo(w.at1280 ?? -1, 0);
      await page.mouse.move(200, 30);
      await page.mouse.wheel(300, 0);
      await expect.poll(() => page.evaluate(() => window.scrollX)).toBe(1280 - size.width);
      await shot(`narrow-${size.width}x${size.height}-scrolled`);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    problems.expectNone();
  });
});

test.describe('1440 × 900 against the mockup frames', () => {
  test('screenshots of 1W and 1D next to Main.dc.html and Daily.dc.html', async ({ app, ws, browser, shot, problems }, testInfo) => {
    test.skip(testInfo.project.use.viewport?.width !== 1440, 'only on the 1440 × 900 project');
    await goLive(app, ws);
    await app.setTimeframe('1W');
    await app.moveMouseAway();
    const weekly = await shot('app-1440-1W');
    await app.setTimeframe('1D');
    await app.moveMouseAway();
    const daily = await shot('app-1440-1D');
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route((url) => url.protocol !== 'file:', (route) => route.abort('blockedbyclient'));
    const mock = await context.newPage();
    const frames: string[] = [];
    for (const name of ['Main', 'Daily']) {
      await mock.goto(`file:///${MOCKUPS.replace(/\\/g, '/')}${name}.dc.html`);
      const file = testInfo.outputPath(`mockup-${name}.png`);
      await mock.screenshot({ path: file });
      await testInfo.attach(`mockup-${name}`, { path: file, contentType: 'image/png' });
      frames.push(file);
    }
    await context.close();
    console.log(`[mockup] app ${weekly} | ${daily}\n  frames ${frames.join(' | ')}`);
    testInfo.annotations.push({ type: 'mockup-evidence', description: `compare by eye: app ${weekly} with ${frames[0]}; app ${daily} with ${frames[1]}` });
    problems.expectNone();
  });
});

const EXTREME_PRICE = 900_000;
const EXTREME_OPEN = 1_000;

interface HeaderPart {
  box: Box;
  scrollWidth: number;
  clientWidth: number;
  text: string;
}

interface HeaderMeasure {
  viewport: { width: number; height: number };
  document: { scrollWidth: number; clientWidth: number };
  header: HeaderPart;
  price: HeaderPart;
  change: HeaderPart;
  label: HeaderPart;
  value: HeaderPart;
  link: HeaderPart;
  pill: HeaderPart;
  controls: { label: string; box: Box }[];
}

async function measureHeader(page: Page): Promise<HeaderMeasure> {
  return page.evaluate(() => {
    const part = (el: Element | null | undefined, name: string) => {
      if (!(el instanceof HTMLElement)) throw new Error(`measureHeader: ${name} is not on the page`);
      const r = el.getBoundingClientRect();
      return { box: { x: r.x, y: r.y, width: r.width, height: r.height }, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, text: (el.textContent ?? '').trim() };
    };
    const header = document.querySelector('[data-component="features/chart/ChartHeader"]');
    const badge = document.querySelector('[data-component="features/indicators/FearGreedBadge"]');
    const pill = badge?.firstElementChild;
    const parts = pill ? Array.from(pill.children) : [];
    const controls = Array.from(header?.querySelectorAll('button') ?? []).map((button) => {
      const r = button.getBoundingClientRect();
      return { label: `button "${button.getAttribute('aria-label') ?? (button.textContent ?? '').trim()}"`, box: { x: r.x, y: r.y, width: r.width, height: r.height } };
    });
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      document: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
      header: part(header, 'header'),
      price: part(header?.querySelector('h1 + span'), 'price'),
      change: part(header?.querySelector('h1 + span + span'), 'change'),
      label: part(parts[0], 'Fear & Greed label'),
      value: part(parts[1], 'Fear & Greed value'),
      link: part(badge?.querySelector('a'), 'alternative.me link'),
      pill: part(document.querySelector('[aria-label^="Data status:"]'), 'status pill'),
      controls,
    };
  });
}

function describeHeader(m: HeaderMeasure): string {
  const line = (name: string, p: HeaderPart) => `${name} "${p.text}" ${fmtBox(p.box)} scroll ${p.scrollWidth}/${p.clientWidth}`;
  return [
    `document scrollWidth ${m.document.scrollWidth} clientWidth ${m.document.clientWidth}`,
    line('header', m.header),
    line('price', m.price),
    line('change', m.change),
    line('label', m.label),
    line('value', m.value),
    line('link', m.link),
    line('status pill', m.pill),
  ].join('\n  ');
}

function headerFindings(m: HeaderMeasure): string[] {
  const out: string[] = [];
  const view: Box = { x: 0, y: 0, width: m.viewport.width, height: m.viewport.height };
  if (m.document.scrollWidth > m.document.clientWidth) out.push(`the document scrolls sideways: scrollWidth ${m.document.scrollWidth} > clientWidth ${m.document.clientWidth}`);
  if (m.header.box.width > m.document.clientWidth + 0.5) out.push(`header width ${m.header.box.width} > page width ${m.document.clientWidth}`);
  if (m.header.scrollWidth > m.header.clientWidth) out.push(`header content overflows: scrollWidth ${m.header.scrollWidth} > clientWidth ${m.header.clientWidth}`);
  if (!inside(m.pill.box, view)) out.push(`status pill ${fmtBox(m.pill.box)} is not fully inside the ${view.width} × ${view.height} viewport`);
  const named = [
    { label: 'label', box: m.label.box },
    { label: 'value', box: m.value.box },
    { label: 'link', box: m.link.box },
    { label: 'status pill', box: m.pill.box },
  ];
  out.push(...pairwiseOverlaps(named));
  for (const [name, p] of [['value', m.value], ['link', m.link], ['price', m.price], ['change', m.change], ['status pill', m.pill]] as const) {
    if (p.scrollWidth > p.clientWidth) out.push(`${name} "${p.text}" is cut: scrollWidth ${p.scrollWidth} > clientWidth ${p.clientWidth}`);
    if (!inside(p.box, m.header.box)) out.push(`${name} ${fmtBox(p.box)} is outside the header ${fmtBox(m.header.box)}`);
  }
  if (!(m.label.box.width > 0)) out.push(`label width ${m.label.box.width} is not > 0`);
  for (const control of m.controls) {
    for (const [name, p] of [['label', m.label], ['value', m.value], ['link', m.link]] as const) {
      if (overlaps(control.box, p.box)) out.push(`${control.label} ${fmtBox(control.box)} overlaps the ${name} ${fmtBox(p.box)}`);
    }
  }
  return out;
}

test.describe('CHART-9 and §7.7: the header at 1280 × 800 with an extreme price and the Stale label', () => {
  for (const fearGreed of ['extreme-greed', 'unavailable'] as const) {
    test(`900,000.00 at +89,900.00 %, Stale, Fear & Greed ${fearGreed === 'extreme-greed' ? '88 · Extreme Greed' : 'unavailable'}`, async ({ app, ws, sources, page, shot, problems }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      if (fearGreed === 'extreme-greed') sources.setFearGreedLatest({ value: 88, classification: 'Extreme Greed' });
      else sources.setMode('alternative-me', 'abort');
      await goLive(app, ws);
      const badgeText = fearGreed === 'extreme-greed' ? /^Fear & Greed88 · Extreme Greed/ : /^Fear & Greed unavailable/;
      await expect(app.fearGreedBadge).toHaveText(badgeText);
      await app.moveMouseAway();

      const realistic = await measureHeader(page);
      console.log(`[A2 ${fearGreed} realistic]\n  ${describeHeader(realistic)}`);
      await shot(`a2-${fearGreed}-realistic`);
      expect(realistic.label.text).toBe('Fear & Greed');
      expect(realistic.label.scrollWidth, `the label is not truncated at a realistic price (${realistic.label.scrollWidth} > ${realistic.label.clientWidth})`).toBeLessThanOrEqual(realistic.label.clientWidth);
      expect(headerFindings(realistic)).toEqual([]);

      const forming = sources.formingCandle();
      sources.overrideCandle({ ...forming, open: EXTREME_OPEN, high: EXTREME_PRICE, low: EXTREME_OPEN, close: EXTREME_PRICE });
      await app.reload();
      await ws.waitForSubscription({ count: 2 });
      await expect(app.headerPrice).toHaveText('900,000.00');
      await expect(app.headerChange).toHaveText('+899,000.00 (+89,900.00%)');
      await fastForward(page, 61_000);
      await app.waitForStatus(/Stale — last updated \S/);
      await expect(app.fearGreedBadge).toHaveText(badgeText);
      await app.moveMouseAway();

      const extreme = await measureHeader(page);
      console.log(`[A2 ${fearGreed} extreme] status "${await app.statusLabel()}"\n  ${describeHeader(extreme)}`);
      await shot(`a2-${fearGreed}-extreme`);
      expect(extreme.price.text).toBe('900,000.00');
      expect(headerFindings(extreme)).toEqual([]);
      problems.expectNone({ ignore: fearGreed === 'unavailable' ? EXPECTED_FAILURE_NOISE : [] });
    });
  }
});

test.describe('No "ResizeObserver loop" window error', () => {
  test('on load on 1D, 1W and 1M, and on a resize from 1440 to 1280 wide', async ({ app, ws, page, problems }) => {
    const settle = () => page.waitForTimeout(1_500);
    const seen: string[] = [];
    const take = (where: string) => {
      seen.push(...problems.windowErrors().map((entry) => `${where}: ${entry.text}`));
      problems.clear();
    };
    await page.setViewportSize({ width: 1440, height: 900 });
    await goLive(app, ws);
    await settle();
    take('load 1D');
    for (const timeframe of ['1W', '1M'] as const) {
      await app.setTimeframe(timeframe);
      await app.reload();
      await expect(app.timeframeButton(timeframe)).toHaveAttribute('aria-pressed', 'true');
      await settle();
      take(`load ${timeframe}`);
    }
    await app.setTimeframe('1D');
    await app.reload();
    await settle();
    take('load 1D at 1440 wide');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(1280);
    await settle();
    take('resize 1440 → 1280');
    console.log(`[ResizeObserver] window errors: ${seen.length === 0 ? 'none' : seen.join(' | ')}`);
    expect(seen).toEqual([]);

    await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'e2e listener probe' })));
    await expect.poll(() => problems.windowErrors().map((entry) => entry.text)).toEqual(['e2e listener probe']);
    problems.clear();
    problems.expectNone();
  });
});
