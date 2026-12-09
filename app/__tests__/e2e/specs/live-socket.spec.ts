import type { Request } from '@playwright/test';
import { formatUsd } from '../support/perf-probe.ts';
import { expect, test } from '../support/test.ts';

const START_URL = process.env.E2E_LIVE_SOCKET_BASE_URL ?? 'http://localhost:4173';
const BITSTAMP_WS = /^wss:\/\/ws\.bitstamp\.net(?::443)?\/?$/;
const CHANNEL = 'live_trades_btcusd';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

interface SocketTrace {
  url: string;
  openedAt: number;
  sent: string[];
  received: string[];
  closed: boolean;
  errors: string[];
}

interface Message {
  event?: unknown;
  channel?: unknown;
  data?: { channel?: unknown; price?: unknown };
}

function parse(text: string): Message | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Message) : null;
  } catch {
    return null;
  }
}

const isSubscribe = (text: string) => {
  const message = parse(text);
  return message?.event === 'bts:subscribe' && message.data?.channel === CHANNEL;
};
const isSubscribed = (text: string) => {
  const message = parse(text);
  return message?.event === 'bts:subscription_succeeded' && message.channel === CHANNEL;
};
const isTrade = (text: string) => {
  const message = parse(text);
  return message?.event === 'trade' && message.channel === CHANNEL && typeof message.data?.price === 'number';
};

test.use({ baseURL: START_URL, clockTime: null, liveSocket: true });

test('npm start: one live Bitstamp WebSocket, subscribed, a real trade sets Live, every REST source on the fixtures @live', async ({ app, page, sources, problems }, testInfo) => {
  test.setTimeout(150_000);
  const sockets: SocketTrace[] = [];
  page.on('websocket', (socket) => {
    const trace: SocketTrace = { url: socket.url(), openedAt: Date.now(), sent: [], received: [], closed: false, errors: [] };
    sockets.push(trace);
    socket.on('framesent', (frame) => trace.sent.push(String(frame.payload)));
    socket.on('framereceived', (frame) => trace.received.push(String(frame.payload)));
    socket.on('socketerror', (error) => trace.errors.push(error));
    socket.on('close', () => {
      trace.closed = true;
    });
  });
  const external: Request[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !LOCAL_HOSTS.has(url.hostname)) external.push(request);
  });

  try {
    await app.goto();
    expect(new URL(page.url()).origin).toBe(new URL(START_URL).origin);
    await expect.poll(() => sockets.filter((trace) => BITSTAMP_WS.test(trace.url)).length, { timeout: 15_000 }).toBe(1);
    const socket = sockets.find((trace) => BITSTAMP_WS.test(trace.url)) as SocketTrace;
    await expect.poll(() => socket.sent.some(isSubscribe), { timeout: 15_000, message: 'the app subscribes to live_trades_btcusd' }).toBe(true);
    await expect.poll(() => socket.received.some(isSubscribed), { timeout: 15_000, message: 'Bitstamp acknowledges the subscription' }).toBe(true);
    await expect.poll(() => socket.received.some(isTrade), { timeout: 90_000, intervals: [500], message: 'a real trade arrives' }).toBe(true);
    await app.waitForStatus('Live', 15_000);
    await expect
      .poll(async () => {
        const trades = socket.received.filter(isTrade);
        const last = parse(trades[trades.length - 1] ?? '');
        return (await app.headerPriceText()) === formatUsd(Number(last?.data?.price));
      }, { timeout: 10_000, message: 'the header shows the latest real trade price' })
      .toBe(true);
    await page.waitForTimeout(3_000);

    const trades = socket.received.filter(isTrade).map((text) => parse(text)?.data?.price);
    console.log(
      `[live socket] origin ${new URL(page.url()).origin}; sockets ${JSON.stringify(sockets.map((trace) => ({ url: trace.url, closed: trace.closed, errors: trace.errors, sent: trace.sent.length, received: trace.received.length })))}; first frames sent ${JSON.stringify(socket.sent.slice(0, 2))}; first frames received ${JSON.stringify(socket.received.slice(0, 2))}; trades ${trades.length} ${JSON.stringify(trades.slice(0, 5))}; header ${await app.headerPriceText()}; status ${await app.statusLabel()}`,
    );
    expect(sockets.map((trace) => trace.url), 'exactly one WebSocket, to Bitstamp').toEqual([socket.url]);
    expect(socket.closed).toBe(false);
    expect(socket.errors).toEqual([]);

    const rest = await Promise.all(
      external.map(async (request) => {
        const response = await request.response();
        return { url: request.url(), server: response ? await response.serverAddr() : null, failure: request.failure()?.errorText ?? null };
      }),
    );
    console.log(`[live socket] REST: ${rest.length} requests, ${sources.requests().length} routed to fixtures (${[...new Set(sources.requests().map((entry) => entry.source))].join(', ')}), ${rest.filter((entry) => entry.server !== null).length} reached a server`);
    expect(rest.filter((entry) => entry.server !== null), 'no REST request reached a real server').toEqual([]);
    expect(rest.filter((entry) => entry.failure !== null)).toEqual([]);
    expect(sources.requests().length).toBe(rest.length);
    expect(sources.requests().filter((entry) => entry.mode !== 'fixture')).toEqual([]);
    expect([...new Set(sources.requests().map((entry) => entry.source))].sort()).toEqual(['alternative-me', 'bitstamp', 'bitview', 'mempool']);
    expect(sources.unexpectedRequests()).toEqual([]);
    problems.expectNone();
  } finally {
    await testInfo.attach('live-socket.json', { body: JSON.stringify(sockets, null, 2), contentType: 'application/json' });
  }
});
