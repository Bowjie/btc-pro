import { test as base, expect, type ConsoleMessage, type Page } from '@playwright/test';
import { AppPage } from './app.ts';
import { BitstampSocket } from './bitstamp-ws.ts';
import { pinClock, toEpochMs, type ClockTime } from './clock.ts';
import { FIXTURE_CAPTURED_AT } from './fixture-data.ts';
import { Sources } from './sources.ts';

export interface PageProblem {
  at: number;
  kind: 'console-error' | 'console-warning' | 'page-error' | 'window-error';
  text: string;
  url: string | null;
}

const STUBBED_HTTPS = String.raw`https:\/\/(?:www\.bitstamp\.net|api\.alternative\.me|bitview\.space|mempool\.space)(?::443)?\/`;

export const NETWORK_FAILURE_NOISE: readonly RegExp[] = [
  new RegExp(String.raw`^Failed to load resource: .* @ ${STUBBED_HTTPS}`),
  new RegExp(String.raw`net::ERR_\S*.*${STUBBED_HTTPS}|${STUBBED_HTTPS}\S*.*net::ERR_`),
  /^WebSocket connection to 'wss:\/\/ws\.bitstamp\.net(?::443)?\/?'/,
  new RegExp(String.raw`^Access to (?:fetch|XMLHttpRequest) at '${STUBBED_HTTPS}[^']*' from origin '[^']*' has been blocked by CORS policy`),
];

export const SOURCE_FAILURE_LOGS: readonly RegExp[] = [
  /^\[Candles\] Bitstamp price history could not be loaded/,
  /^\[Fear & Greed\] alternative\.me index could not be loaded/,
  /^\[MVRV Z-score\] Bitview series could not be loaded/,
  /^\[Block height\] mempool\.space block height could not be loaded/,
];

export const EXPECTED_FAILURE_NOISE: readonly RegExp[] = [...NETWORK_FAILURE_NOISE, ...SOURCE_FAILURE_LOGS];

function consoleText(text: string, url: string | null): string {
  return url !== null && text.startsWith('Failed to load resource') ? `${text} @ ${url}` : text;
}

export class PageProblems {
  private readonly entries: PageProblem[] = [];

  async attach(page: Page): Promise<void> {
    await page.exposeBinding('__e2eWindowError', (_source, text: unknown) => {
      this.entries.push({ at: Date.now(), kind: 'window-error', text: String(text), url: null });
    });
    await page.addInitScript(() => {
      window.addEventListener('error', (event) => {
        if (event.error) return;
        const report = (window as unknown as { __e2eWindowError?: (text: string) => void }).__e2eWindowError;
        report?.(String(event.message));
      });
    });
    page.on('console', (message: ConsoleMessage) => {
      const type = message.type();
      if (type !== 'error' && type !== 'warning') return;
      const url = message.location().url || null;
      this.entries.push({
        at: Date.now(),
        kind: type === 'error' ? 'console-error' : 'console-warning',
        text: consoleText(message.text(), url),
        url,
      });
    });
    page.on('pageerror', (error) => {
      this.entries.push({ at: Date.now(), kind: 'page-error', text: `${error.name}: ${error.message}`, url: null });
    });
  }

  all(): PageProblem[] {
    return [...this.entries];
  }

  errors(options: { ignore?: readonly RegExp[] } = {}): PageProblem[] {
    const ignore = options.ignore ?? [];
    return this.entries.filter(
      (entry) =>
        (entry.kind === 'console-error' || entry.kind === 'page-error') && !ignore.some((pattern) => pattern.test(entry.text)),
    );
  }

  windowErrors(): PageProblem[] {
    return this.entries.filter((entry) => entry.kind === 'window-error');
  }

  warnings(): PageProblem[] {
    return this.entries.filter((entry) => entry.kind === 'console-warning');
  }

  clear(): void {
    this.entries.length = 0;
  }

  expectNone(options: { ignore?: readonly RegExp[] } = {}): void {
    const ignore = options.ignore ?? [];
    const errors = [...this.errors(options), ...this.windowErrors().filter((entry) => !ignore.some((pattern) => pattern.test(entry.text)))];
    expect(errors, `console errors, page errors and window errors:\n${errors.map((entry) => `${entry.kind}: ${entry.text}`).join('\n')}`).toEqual([]);
  }
}

export interface E2EOptions {
  clockTime: ClockTime | null;
  asOf: string | null;
  liveNetwork: boolean;
  liveSocket: boolean;
}

export interface E2EFixtures {
  sources: Sources;
  ws: BitstampSocket;
  app: AppPage;
  problems: PageProblems;
  shot: (name: string) => Promise<string>;
}

function utcDayOf(time: ClockTime | null): string | null {
  if (time === null) return null;
  return new Date(toEpochMs(time)).toISOString().slice(0, 10);
}

export const test = base.extend<E2EFixtures & E2EOptions>({
  clockTime: [FIXTURE_CAPTURED_AT, { option: true }],
  asOf: [null, { option: true }],
  liveNetwork: [false, { option: true }],
  liveSocket: [false, { option: true }],

  sources: [
    async ({ context, clockTime, asOf, liveNetwork, liveSocket }, use, testInfo) => {
      if (liveNetwork && !testInfo.tags.includes('@live')) throw new Error('liveNetwork: true is only allowed in tests tagged @live');
      if (liveSocket && !testInfo.tags.includes('@live')) throw new Error('liveSocket: true is only allowed in tests tagged @live');
      const sources = new Sources(context, { asOf: asOf ?? utcDayOf(clockTime ?? Date.now()) });
      if (!liveNetwork) await sources.install();
      await use(sources);
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('source-requests.json', { body: JSON.stringify(sources.requests(), null, 2), contentType: 'application/json' });
      }
      const unexpected = sources.unexpectedRequests();
      if (unexpected.length > 0) {
        throw new Error(`Requests to hosts outside localhost and the stubbed sources were blocked:\n${unexpected.map((entry) => `${entry.kind} ${entry.url}`).join('\n')}`);
      }
    },
    { auto: true },
  ],

  ws: [
    async ({ context, page, liveNetwork, liveSocket }, use, testInfo) => {
      const socket = new BitstampSocket(context);
      if (!liveNetwork && !liveSocket) await socket.install();
      socket.bindPage(page);
      await use(socket);
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('bitstamp-socket.json', { body: JSON.stringify(socket.log(), null, 2), contentType: 'application/json' });
      }
    },
    { auto: true },
  ],

  problems: [
    async ({ page }, use, testInfo) => {
      const problems = new PageProblems();
      await problems.attach(page);
      await use(problems);
      if (problems.all().length > 0) {
        await testInfo.attach('page-problems.json', { body: JSON.stringify(problems.all(), null, 2), contentType: 'application/json' });
      }
    },
    { auto: true },
  ],

  page: async ({ page, clockTime }, use) => {
    if (clockTime !== null) await pinClock(page, clockTime);
    await use(page);
  },

  app: async ({ page, baseURL }, use) => {
    await use(new AppPage(page, baseURL ?? 'http://localhost:5173'));
  },

  shot: async ({ page }, use, testInfo) => {
    await use(async (name: string) => {
      const file = testInfo.outputPath(`${name}.png`);
      await page.screenshot({ path: file });
      await testInfo.attach(name, { path: file, contentType: 'image/png' });
      return file;
    });
  },
});

export { expect };
