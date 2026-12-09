import { expect, type Locator, type Page } from '@playwright/test';
import { DAY_SECONDS, monthStart, toUtcDay, weekStart } from './fixture-data.ts';

export type Timeframe = '1D' | '1W' | '1M';
export type ScaleLabel = 'Linear' | 'Log';
export type IndicatorStateName = 'bullish' | 'neutral' | 'bearish' | 'unavailable';

export type IndicatorId =
  | 'bmsb'
  | 'sma-200w'
  | 'sma-cross'
  | 'rsi'
  | 'macd'
  | 'pi-cycle'
  | 'two-year-ma'
  | 'mayer'
  | 'fear-greed'
  | 'mvrv-z'
  | 'bollinger'
  | 'volume'
  | 'halving'
  | 'atr'
  | 'obv'
  | 'stoch-rsi'
  | 'golden-ratio'
  | 'power-law';

export const INDICATOR_IDS: readonly IndicatorId[] = [
  'bmsb',
  'sma-200w',
  'sma-cross',
  'rsi',
  'macd',
  'pi-cycle',
  'two-year-ma',
  'mayer',
  'fear-greed',
  'mvrv-z',
  'bollinger',
  'volume',
  'halving',
  'atr',
  'obv',
  'stoch-rsi',
  'golden-ratio',
  'power-law',
];

export const PREFERENCE_KEYS = {
  timeframe: 'btc-pro:timeframe',
  priceScale: (timeframe: Timeframe) => `btc-pro:price-scale:${timeframe}`,
  indicators: (timeframe: Timeframe) => `btc-pro:indicators:${timeframe}`,
} as const;

export const CACHE_DB_NAME = 'btc-pro';
export const CACHE_STORE = 'candle-cache';
export const CACHE_KEY = 'bitstamp-btcusd-1d';

export interface SourceRowReading {
  name: string;
  state: 'ok' | 'failed' | 'pending';
  text: string;
  reason: string | null;
  time: string | null;
}

export interface IndicatorStateReading {
  state: IndicatorStateName | null;
  text: string;
}

export interface TallyReading {
  title: string;
  available: string | null;
  counts: { bullish: number; neutral: number; bearish: number };
  members: Record<string, string>;
  footnote: string | null;
  text: string;
}

export interface NotesReading {
  terms: string[];
  bollinger: string;
  volume: string;
  halving: string;
  provisional: string;
  guarantee: string;
  text: string;
}

export interface LegendValue {
  label: string | null;
  text: string;
  value: number | null;
  note: string | null;
}

export interface LegendLine {
  name: string;
  values: LegendValue[];
  credit: string | null;
  text: string;
}

export interface LegendOhlc {
  open: number;
  high: number;
  low: number;
  close: number;
  changePercent: number;
  volume: number;
}

export interface LegendReading {
  date: string;
  time: number;
  ohlc: LegendOhlc;
  lines: LegendLine[];
  line(name: string | RegExp): LegendLine | undefined;
  value(name: string | RegExp, label?: string): number | null;
}

export interface CacheInfo {
  present: boolean;
  version: number | null;
  writtenAt: number | null;
  count: number;
  firstTime: number | null;
  lastTime: number | null;
}

interface RawLegendRow {
  cells: { tag: string; text: string; note: string | null }[];
}

interface PlotGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  axis: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseDisplayNumber(text: string): number | null {
  const cleaned = text.replace(/−/g, '-').replace(/[,%\s]|BTC/g, '');
  if (cleaned === '' || cleaned === '—' || cleaned === '-') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function parseLegendDate(text: string): number {
  const trimmed = text.replace(/^Week of\s+/, '').trim();
  const day = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(trimmed);
  if (day) return Date.UTC(Number(day[3]), MONTHS.indexOf(day[2] ?? ''), Number(day[1])) / 1000;
  const month = /^([A-Z][a-z]{2}) (\d{4})$/.exec(trimmed);
  if (month) return Date.UTC(Number(month[2]), MONTHS.indexOf(month[1] ?? ''), 1) / 1000;
  throw new Error(`Unreadable legend date: "${text}"`);
}

export function periodStart(timeSeconds: number, timeframe: Timeframe): number {
  if (timeframe === '1W') return weekStart(timeSeconds);
  if (timeframe === '1M') return monthStart(timeSeconds);
  return Math.floor(timeSeconds / DAY_SECONDS) * DAY_SECONDS;
}

function periodsBetween(from: number, to: number, timeframe: Timeframe): number {
  if (timeframe === '1D') return (to - from) / DAY_SECONDS;
  if (timeframe === '1W') return (to - from) / (7 * DAY_SECONDS);
  const a = new Date(from * 1000);
  const b = new Date(to * 1000);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
}

function normalise(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function toLegendValue(cell: { text: string; note: string | null }): LegendValue {
  const main = normalise(cell.note ? cell.text.slice(0, cell.text.length - cell.note.length) : cell.text);
  const cut = main.lastIndexOf(' ');
  const label = cut === -1 ? null : main.slice(0, cut);
  const valueText = cut === -1 ? main : main.slice(cut + 1);
  return { label, text: valueText, value: parseDisplayNumber(valueText), note: cell.note ? normalise(cell.note) : null };
}

function buildReading(rows: RawLegendRow[]): LegendReading {
  const [ohlcRow, ...rest] = rows;
  if (!ohlcRow) throw new Error('The value legend is not on the page');
  const [dateCell, ...ohlcCells] = ohlcRow.cells;
  const date = normalise(dateCell?.text);
  const byKey = new Map<string, number>();
  let changePercent = Number.NaN;
  for (const cell of ohlcCells) {
    const text = normalise(cell.text);
    const keyed = /^(O|H|L|C|Vol) (.+)$/.exec(text);
    if (keyed) byKey.set(keyed[1] ?? '', parseDisplayNumber(keyed[2] ?? '') ?? Number.NaN);
    else if (text.endsWith('%')) changePercent = parseDisplayNumber(text) ?? Number.NaN;
  }
  const lines: LegendLine[] = rest.map((row) => {
    const [nameCell, ...cells] = row.cells;
    const credit = cells.find((cell) => cell.tag === 'A');
    const values = cells.filter((cell) => cell.tag !== 'A').map(toLegendValue);
    return {
      name: normalise(nameCell?.text),
      values,
      credit: credit ? normalise(credit.text) : null,
      text: normalise(row.cells.map((cell) => cell.text).join(' ')),
    };
  });
  const line = (name: string | RegExp) =>
    lines.find((candidate) => (typeof name === 'string' ? candidate.name === name : name.test(candidate.name)));
  return {
    date,
    time: parseLegendDate(date),
    ohlc: {
      open: byKey.get('O') ?? Number.NaN,
      high: byKey.get('H') ?? Number.NaN,
      low: byKey.get('L') ?? Number.NaN,
      close: byKey.get('C') ?? Number.NaN,
      changePercent,
      volume: byKey.get('Vol') ?? Number.NaN,
    },
    lines,
    line,
    value(name, label) {
      const found = line(name);
      if (!found) return null;
      const item = label === undefined ? found.values[0] : found.values.find((candidate) => candidate.label === label);
      return item?.value ?? null;
    },
  };
}

export class AppPage {
  readonly header: Locator;
  readonly headerPrice: Locator;
  readonly headerChange: Locator;
  readonly timeframeGroup: Locator;
  readonly scaleGroup: Locator;
  readonly statusPill: Locator;
  readonly sourcesPanel: Locator;
  readonly sourcesRetry: Locator;
  readonly chart: Locator;
  readonly pricePane: Locator;
  readonly legends: Locator;
  readonly resetView: Locator;
  readonly attributionLogo: Locator;
  readonly tradingViewLinks: Locator;
  readonly chartLoading: Locator;
  readonly chartError: Locator;
  readonly chartRetry: Locator;
  readonly indicatorList: Locator;
  readonly indicatorRows: Locator;
  readonly resetIndicators: Locator;
  readonly hint: Locator;
  readonly note: Locator;
  readonly fearGreedBadge: Locator;
  readonly confluencePanel: Locator;
  readonly tallyCards: Locator;
  readonly notesCard: Locator;
  readonly footer: Locator;
  readonly credits: Locator;
  readonly disclaimer: Locator;

  constructor(
    readonly page: Page,
    readonly baseURL = 'http://localhost:5173',
  ) {
    this.header = page.locator('[data-component="features/chart/ChartHeader"]');
    this.headerPrice = this.header.locator('h1 + span');
    this.headerChange = this.header.locator('h1 + span + span');
    this.timeframeGroup = page.getByRole('group', { name: 'Timeframe' });
    this.scaleGroup = page.getByRole('group', { name: 'Price scale' });
    this.statusPill = page.getByRole('button', { name: /^Data status:/ });
    this.sourcesPanel = page.locator('section').filter({ has: page.locator('h2', { hasText: /^Sources$/ }) });
    this.sourcesRetry = this.sourcesPanel.getByRole('button', { name: 'Retry', exact: true });
    this.chart = page.locator('[data-component="features/chart/ChartCanvas"]');
    this.pricePane = page.locator('[data-component="features/chart/PricePane"]');
    this.legends = page.locator('[data-component="features/chart/ValueLegend"]');
    this.resetView = page.getByRole('button', { name: 'Reset view' });
    this.attributionLogo = page.locator('a#tv-attr-logo');
    this.tradingViewLinks = page.locator('a[href*="tradingview.com"]');
    this.chartLoading = page.getByRole('status').filter({ hasText: 'Loading price history' });
    this.chartError = page.getByRole('alert').filter({ hasText: 'Could not load price history' });
    this.chartRetry = page.locator('main').getByRole('button', { name: /^Retry(ing)?$/ });
    this.indicatorList = page.locator('[data-component="features/indicators/IndicatorList"]');
    this.indicatorRows = page.locator('li[data-indicator]');
    this.resetIndicators = this.indicatorList.getByRole('button', { name: 'Reset to defaults' });
    this.hint = page.getByRole('tooltip');
    this.note = page.getByRole('dialog');
    this.fearGreedBadge = page.locator('[data-component="features/indicators/FearGreedBadge"]');
    this.confluencePanel = page.locator('[data-component="features/confluence/ConfluencePanel"]');
    this.tallyCards = page.locator('[data-component="features/confluence/Tally"]');
    this.notesCard = page.locator('[data-component="features/confluence/ContextNotes"]');
    this.footer = page.locator('footer');
    this.credits = this.footer.locator('li');
    this.disclaimer = this.footer.locator('p');
  }

  async goto(options: { waitFor?: 'chart' | 'ready' | 'none'; timeout?: number } = {}): Promise<void> {
    await this.page.goto('/');
    const waitFor = options.waitFor ?? 'ready';
    if (waitFor === 'chart') await this.waitForChart(options.timeout);
    if (waitFor === 'ready') await this.waitForReady(options.timeout);
  }

  async reload(options: { waitFor?: 'chart' | 'ready' | 'none'; timeout?: number } = {}): Promise<void> {
    await this.page.reload();
    const waitFor = options.waitFor ?? 'ready';
    if (waitFor === 'chart') await this.waitForChart(options.timeout);
    if (waitFor === 'ready') await this.waitForReady(options.timeout);
  }

  async waitForChart(timeout = 30_000): Promise<void> {
    await expect(this.chart).toBeVisible({ timeout });
    await expect(this.legends.first()).toBeVisible({ timeout });
    await expect(this.pricePane.locator('canvas').first()).toBeAttached({ timeout });
  }

  async waitForReady(timeout = 30_000): Promise<void> {
    await this.waitForChart(timeout);
    await expect(this.confluencePanel).toBeVisible({ timeout });
  }

  async statusLabel(): Promise<string> {
    const label = await this.statusPill.getAttribute('aria-label');
    return (label ?? '').replace(/^Data status: /, '');
  }

  async waitForStatus(expected: string | RegExp, timeout = 15_000): Promise<void> {
    const pattern = typeof expected === 'string' ? `Data status: ${expected}` : new RegExp(`^Data status: (?:${expected.source})`, expected.flags);
    await expect(this.statusPill).toHaveAttribute('aria-label', pattern, { timeout });
  }

  async headerPriceText(): Promise<string> {
    return normalise(await this.headerPrice.textContent());
  }

  async headerPriceValue(): Promise<number | null> {
    return parseDisplayNumber(await this.headerPriceText());
  }

  timeframeButton(timeframe: Timeframe): Locator {
    return this.timeframeGroup.getByRole('button', { name: timeframe, exact: true });
  }

  async setTimeframe(timeframe: Timeframe): Promise<void> {
    await this.timeframeButton(timeframe).click();
    await expect(this.timeframeButton(timeframe)).toHaveAttribute('aria-pressed', 'true');
  }

  async timeframe(): Promise<Timeframe> {
    const text = normalise(await this.timeframeGroup.locator('button[aria-pressed="true"]').textContent());
    if (text !== '1D' && text !== '1W' && text !== '1M') throw new Error(`Unknown timeframe "${text}"`);
    return text;
  }

  scaleButton(scale: ScaleLabel): Locator {
    return this.scaleGroup.getByRole('button', { name: scale, exact: true });
  }

  async setScale(scale: ScaleLabel): Promise<void> {
    await this.scaleButton(scale).click();
    await expect(this.scaleButton(scale)).toHaveAttribute('aria-pressed', 'true');
  }

  async scale(): Promise<ScaleLabel> {
    const text = normalise(await this.scaleGroup.locator('button[aria-pressed="true"]').textContent());
    if (text !== 'Linear' && text !== 'Log') throw new Error(`Unknown scale "${text}"`);
    return text;
  }

  async sourcesOpen(): Promise<boolean> {
    return (await this.statusPill.getAttribute('aria-expanded')) === 'true';
  }

  async openSources(): Promise<void> {
    if (!(await this.sourcesOpen())) await this.statusPill.click();
    await expect(this.sourcesPanel).toBeVisible();
  }

  async closeSources(): Promise<void> {
    if (await this.sourcesOpen()) await this.statusPill.click();
    await expect(this.sourcesPanel).toBeHidden();
  }

  async sourceRows(): Promise<SourceRowReading[]> {
    const rows = await this.sourcesPanel.locator('li').evaluateAll((items) =>
      items.map((item) => {
        const spans = Array.from(item.children).filter((child) => child.tagName === 'SPAN');
        const name = spans[0]?.textContent ?? '';
        const status = spans[1]?.textContent ?? '';
        const time = item.querySelector('time');
        const timeText = time ? Array.from(time.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent ?? '').join('') : null;
        return { name, status, time: timeText };
      }),
    );
    return rows.map((row) => {
      const text = normalise(row.status);
      const failed = /^Failed: (.*)$/.exec(text);
      return {
        name: normalise(row.name),
        state: text === 'OK' ? 'ok' : failed ? 'failed' : 'pending',
        text,
        reason: failed ? (failed[1] ?? null) : null,
        time: row.time === null ? null : normalise(row.time),
      };
    });
  }

  async sourceRow(name: string): Promise<SourceRowReading> {
    const row = (await this.sourceRows()).find((candidate) => candidate.name === name);
    if (!row) throw new Error(`No source row "${name}"`);
    return row;
  }

  async sourcesRetryEnabled(): Promise<boolean> {
    return (await this.sourcesRetry.getAttribute('aria-disabled')) !== 'true';
  }

  async retrySources(): Promise<void> {
    await this.openSources();
    await this.sourcesRetry.click();
  }

  indicatorRow(id: IndicatorId): Locator {
    return this.page.locator(`li[data-indicator="${id}"]`);
  }

  async indicatorIds(): Promise<string[]> {
    return this.indicatorRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-indicator') ?? ''));
  }

  indicatorToggle(id: IndicatorId): Locator {
    return this.indicatorRow(id).getByRole('switch');
  }

  stateChip(id: IndicatorId): Locator {
    return this.indicatorRow(id).locator('[data-state]');
  }

  async indicatorState(id: IndicatorId): Promise<IndicatorStateReading> {
    const chip = this.stateChip(id);
    if ((await chip.count()) === 0) return { state: null, text: '' };
    const state = (await chip.getAttribute('data-state')) as IndicatorStateName | null;
    return { state, text: normalise(await chip.textContent()) };
  }

  async isIndicatorOn(id: IndicatorId): Promise<boolean> {
    return (await this.indicatorToggle(id).getAttribute('aria-checked')) === 'true';
  }

  async isIndicatorBlocked(id: IndicatorId): Promise<boolean> {
    return (await this.indicatorToggle(id).getAttribute('aria-disabled')) === 'true';
  }

  async setIndicator(id: IndicatorId, on: boolean): Promise<void> {
    if ((await this.isIndicatorOn(id)) !== on) await this.indicatorToggle(id).click();
    await expect(this.indicatorToggle(id)).toHaveAttribute('aria-checked', String(on));
  }

  infoButton(id: IndicatorId): Locator {
    return this.indicatorRow(id).locator('[data-component="features/indicators/IndicatorInfo"]');
  }

  async openHint(id: IndicatorId): Promise<Locator> {
    await this.infoButton(id).hover();
    await expect(this.hint).toBeVisible();
    return this.hint;
  }

  async openNote(id: IndicatorId): Promise<Locator> {
    await this.infoButton(id).click();
    await expect(this.note).toBeVisible();
    return this.note;
  }

  async closeNote(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.note).toBeHidden();
  }

  async tallies(): Promise<TallyReading[]> {
    const raw = await this.tallyCards.evaluateAll((cards) =>
      cards.map((card) => {
        const header = card.firstElementChild;
        const title = header?.querySelector('h2')?.textContent ?? '';
        const available = header?.querySelector('span')?.textContent ?? null;
        const counts = Array.from(card.querySelectorAll(':scope > ul > li')).map((item) => ({
          number: item.children[0]?.textContent ?? '',
          label: item.children[1]?.textContent ?? '',
        }));
        const members = Array.from(card.querySelectorAll(':scope > dl > div')).map((row) => ({
          term: row.querySelector('dt')?.textContent ?? '',
          names: row.querySelector('dd')?.textContent ?? '',
        }));
        const footnote = card.querySelector(':scope > p')?.textContent ?? null;
        return { title, available, counts, members, footnote, text: card.textContent ?? '' };
      }),
    );
    return raw.map((card) => {
      const counts = { bullish: Number.NaN, neutral: Number.NaN, bearish: Number.NaN };
      for (const count of card.counts) {
        const key = normalise(count.label).toLowerCase();
        if (key === 'bullish' || key === 'neutral' || key === 'bearish') counts[key] = Number(normalise(count.number));
      }
      const members: Record<string, string> = {};
      for (const member of card.members) members[normalise(member.term)] = normalise(member.names);
      return {
        title: normalise(card.title),
        available: card.available === null ? null : normalise(card.available),
        counts,
        members,
        footnote: card.footnote === null ? null : normalise(card.footnote),
        text: normalise(card.text),
      };
    });
  }

  async notes(): Promise<NotesReading> {
    const raw = await this.notesCard.evaluate((card) => {
      const pairs = Array.from(card.querySelectorAll('dl > div')).map((row) => ({
        term: row.querySelector('dt')?.textContent ?? '',
        value: row.querySelector('dd')?.textContent ?? '',
      }));
      const lines = Array.from(card.querySelectorAll(':scope > div > p')).map((line) => line.textContent ?? '');
      return { pairs, lines, text: card.textContent ?? '' };
    });
    const value = (prefix: string) => normalise(raw.pairs.find((pair) => normalise(pair.term).startsWith(prefix))?.value);
    return {
      terms: raw.pairs.map((pair) => normalise(pair.term)),
      bollinger: value('Bollinger Bands'),
      volume: value('Volume'),
      halving: value('Halving'),
      provisional: normalise(raw.lines[0]),
      guarantee: normalise(raw.lines[raw.lines.length - 1]),
      text: normalise(raw.text),
    };
  }

  async legend(): Promise<LegendReading> {
    const rows = await this.legends.evaluateAll((legends) =>
      legends.flatMap((legend) =>
        Array.from(legend.children).map((row) => ({
          cells: Array.from(row.children).map((cell) => {
            const noteElement = cell.tagName === 'A' ? null : Array.from(cell.children).find((child) => child.tagName === 'SPAN' && child.textContent?.startsWith(' '));
            return { tag: cell.tagName, text: cell.textContent ?? '', note: noteElement ? (noteElement.textContent ?? '') : null };
          }),
        })),
      ),
    );
    return buildReading(rows);
  }

  async legendAt(target: string | number | Date, options: { maxRounds?: number } = {}): Promise<LegendReading> {
    const timeframe = await this.timeframe();
    const want = periodStart(toUtcDay(target), timeframe);
    const wantDay = new Date(want * 1000).toISOString().slice(0, 10);
    const maxRounds = options.maxRounds ?? 40;
    const geometry = await this.plotGeometry();
    const y = geometry.top + geometry.height * 0.35;
    const xEdge = geometry.left + 0.5;
    const xMin = geometry.left + 3;
    const xMax = geometry.left + geometry.width - geometry.axis - 3;
    const width = xMax - xMin;
    const centre = xMin + width / 2;
    const trace: string[] = [];
    const day = (time: number) => new Date(time * 1000).toISOString().slice(0, 10);
    const readAt = async (x: number) => {
      await this.page.mouse.move(x, y);
      const text = await this.page.evaluate(
        () =>
          new Promise<string>((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                resolve(document.querySelector('[data-component="features/chart/ValueLegend"] > div > span')?.textContent ?? ''),
              ),
            ),
          ),
      );
      return parseLegendDate(text);
    };
    const drag = async (total: number) => {
      let remaining = total;
      while (Math.abs(remaining) >= 1) {
        const step = Math.max(-width * 0.8, Math.min(width * 0.8, remaining));
        await this.page.mouse.move(centre - step / 2, y);
        await this.page.mouse.down();
        await this.page.mouse.move(centre + step / 2, y, { steps: 4 });
        await this.page.mouse.up();
        remaining -= step;
      }
    };
    let previous = '';
    let stuck = 0;
    for (let round = 0; round < maxRounds; round += 1) {
      const xa = xMin + width * 0.1;
      const ta = await readAt(xa);
      const tb = await readAt(centre);
      const span = periodsBetween(ta, tb, timeframe);
      const spacing = span > 0 ? (centre - xa) / span : centre - xa;
      const predicted = centre + periodsBetween(tb, want, timeframe) * spacing;
      trace.push(`round ${round}: ${day(ta)}@${xa.toFixed(1)} ${day(tb)}@${centre.toFixed(1)} spacing ${spacing.toFixed(3)} predicted ${predicted.toFixed(1)}`);
      const key = `${ta}:${tb}`;
      stuck = key === previous ? stuck + 1 : 0;
      previous = key;
      const outside = predicted < xMin + 2 || predicted > xMax - 2;
      if (outside && stuck < 1) {
        await drag(centre - predicted);
        continue;
      }
      let x = Math.max(xEdge, Math.min(xMax, predicted));
      for (let step = 0; step < 12; step += 1) {
        const time = await readAt(x);
        if (time === want) return this.legend();
        const delta = periodsBetween(time, want, timeframe) * spacing;
        const move = Math.abs(delta) < 0.5 ? Math.sign(delta) * 0.5 : delta;
        x = Math.max(xEdge, Math.min(xMax, x + move));
      }
      if (outside) throw new Error(`legendAt: ${wantDay} cannot be brought into view on ${timeframe} (outside the data?)\n${trace.join('\n')}`);
      trace.push(`round ${round}: no exact position near ${x.toFixed(1)}, zooming in`);
      await this.page.mouse.move(x, y);
      await this.page.mouse.wheel(0, -120);
    }
    throw new Error(`legendAt: could not place the crosshair on ${wantDay} on ${timeframe}\n${trace.join('\n')}`);
  }

  async moveMouseAway(): Promise<void> {
    await this.page.mouse.move(1, 1);
  }

  async ensureOrigin(): Promise<void> {
    const origin = new URL(this.baseURL).origin;
    let current: string | null = null;
    try {
      current = new URL(this.page.url()).origin;
    } catch {
      current = null;
    }
    if (current !== origin) await this.page.goto(new URL('/favicon.svg', this.baseURL).toString());
  }

  async clearSiteData(): Promise<void> {
    await this.ensureOrigin();
    await this.page.evaluate(async (name) => {
      localStorage.clear();
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('IndexedDB delete timed out (blocked)')), 10_000);
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => {
          clearTimeout(timer);
          resolve();
        };
        request.onerror = () => {
          clearTimeout(timer);
          reject(request.error ?? new Error('IndexedDB delete failed'));
        };
      });
    }, CACHE_DB_NAME);
  }

  async setPreferencesRaw(values: Record<string, string | null>): Promise<void> {
    await this.ensureOrigin();
    await this.page.evaluate((entries) => {
      for (const [key, value] of entries) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
    }, Object.entries(values));
  }

  async setPreferenceRaw(key: string, value: string | null): Promise<void> {
    await this.setPreferencesRaw({ [key]: value });
  }

  async preferencesRaw(): Promise<Record<string, string>> {
    await this.ensureOrigin();
    return this.page.evaluate(() => {
      const result: Record<string, string> = {};
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key !== null && key.startsWith('btc-pro:')) result[key] = localStorage.getItem(key) ?? '';
      }
      return result;
    });
  }

  async preferenceRaw(key: string): Promise<string | null> {
    return (await this.preferencesRaw())[key] ?? null;
  }

  async cacheInfo(): Promise<CacheInfo> {
    await this.ensureOrigin();
    return this.page.evaluate(
      async ({ name, store, key }) => {
        const empty = { present: false, version: null, writtenAt: null, count: 0, firstTime: null, lastTime: null };
        const databases = await indexedDB.databases();
        if (!databases.some((database) => database.name === name)) return empty;
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(name);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error ?? new Error('open failed'));
        });
        try {
          if (!database.objectStoreNames.contains(store)) return empty;
          const record = await new Promise<unknown>((resolve, reject) => {
            const request = database.transaction(store, 'readonly').objectStore(store).get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error ?? new Error('get failed'));
          });
          if (typeof record !== 'object' || record === null) return empty;
          const { version, writtenAt, data } = record as { version?: number; writtenAt?: number; data?: Float64Array };
          const count = data instanceof Float64Array ? Math.floor(data.length / 6) : 0;
          return {
            present: true,
            version: typeof version === 'number' ? version : null,
            writtenAt: typeof writtenAt === 'number' ? writtenAt : null,
            count,
            firstTime: count > 0 && data ? (data[0] ?? null) : null,
            lastTime: count > 0 && data ? (data[(count - 1) * 6] ?? null) : null,
          };
        } finally {
          database.close();
        }
      },
      { name: CACHE_DB_NAME, store: CACHE_STORE, key: CACHE_KEY },
    );
  }

  private async plotGeometry(): Promise<PlotGeometry> {
    const geometry = await this.pricePane.evaluate((pane) => {
      const rect = pane.getBoundingClientRect();
      const card = pane.closest('[data-component="features/chart/ChartCanvas"]') as HTMLElement | null;
      const axis = Number.parseFloat(card?.style.getPropertyValue('--chart-price-axis-width') ?? '');
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, axis: Number.isFinite(axis) ? axis : 72 };
    });
    if (geometry.width <= 0 || geometry.height <= 0) throw new Error('The chart has no size');
    return geometry;
  }
}
