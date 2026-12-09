import { writeFile } from 'node:fs/promises';
import { lastFixtureCandle } from '../support/fixture-data.ts';
import {
  MemoryProbe,
  StatusTrail,
  TradePump,
  formatTable,
  formatTrend,
  installPriceWatch,
  longConfig,
  takePriceWindow,
  trend,
  type MemorySample,
} from '../support/long-metrics.ts';
import { EXPECTED_FAILURE_NOISE, expect, test, type PageProblem } from '../support/test.ts';

const config = longConfig();
const live = config.source === 'live';
const todayUtc = new Date().toISOString().slice(0, 10);
const MB = 1024 * 1024;
const MAX_NON_LIVE_MS = live ? 180_000 : 0;

interface HttpEntry {
  at: number;
  url: string;
  status: number | null;
  failure: string | null;
}

interface ExerciseEntry {
  minute: number;
  ms: number;
  hint: string;
}

test.use({ clockTime: null, liveNetwork: live, asOf: live ? null : todayUtc, trace: 'off' });

test(
  `long session: ${config.minutes} min on ${config.source} data, no errors and no steady memory growth`,
  { tag: live ? ['@long', '@live'] : ['@long'] },
  async ({ app, ws, page, problems, shot }, testInfo) => {
    test.setTimeout((config.minutes + 10) * 60_000);
    const log = (text: string) => console.log(`[long ${new Date().toISOString()}] ${text}`);
    const bitstampHttp: HttpEntry[] = [];
    const otherHttp: HttpEntry[] = [];
    let liveTradeFrames = 0;
    let liveTradeWindow = 0;
    let socketsOpened = 0;
    let socketsClosed = 0;

    page.on('response', (response) => {
      const url = response.url();
      const host = new URL(url).hostname;
      if (host === 'localhost') return;
      const entry = { at: Date.now(), url, status: response.status(), failure: null };
      (host === 'www.bitstamp.net' ? bitstampHttp : otherHttp).push(entry);
    });
    page.on('requestfailed', (request) => {
      const url = request.url();
      const host = new URL(url).hostname;
      if (host === 'localhost') return;
      const entry = { at: Date.now(), url, status: null, failure: request.failure()?.errorText ?? 'failed' };
      (host === 'www.bitstamp.net' ? bitstampHttp : otherHttp).push(entry);
    });
    page.on('websocket', (socket) => {
      if (!socket.url().includes('ws.bitstamp.net')) return;
      socketsOpened += 1;
      socket.on('framereceived', (frame) => {
        const payload = typeof frame.payload === 'string' ? frame.payload : frame.payload.toString('utf8');
        if (!payload.includes('"event":"trade"')) return;
        liveTradeFrames += 1;
        liveTradeWindow += 1;
      });
      socket.on('close', () => {
        socketsClosed += 1;
      });
    });

    const blocked = () => bitstampHttp.filter((entry) => entry.status !== null && entry.status >= 400);
    const abortLive = async (reason: string): Promise<never> => {
      await shot('long-aborted');
      throw new Error(`LIVE RUN ABORTED, do not retry live: ${reason}\nBitstamp HTTP: ${JSON.stringify(bitstampHttp)}`);
    };

    const openedAt = Date.now();
    await app.goto({ waitFor: 'none' });
    const outcome = await Promise.race([
      app.waitForReady(90_000).then(
        () => 'ready' as const,
        () => 'timeout' as const,
      ),
      app.chartError.waitFor({ state: 'visible', timeout: 90_000 }).then(
        () => 'error' as const,
        () => 'timeout' as const,
      ),
    ]);
    log(`history outcome ${outcome} after ${Date.now() - openedAt} ms; Bitstamp REST ${bitstampHttp.length} responses, statuses ${bitstampHttp.map((entry) => entry.status ?? entry.failure).join(',')}`);
    if (outcome !== 'ready' || blocked().length > 0) {
      if (live) await abortLive(`history ${outcome}, blocked responses ${JSON.stringify(blocked())}`);
      throw new Error(`The chart did not load: ${outcome}`);
    }

    let pump: TradePump | null = null;
    if (!live) {
      await ws.waitForSubscription();
      pump = new TradePump(ws, lastFixtureCandle().close);
      pump.start();
    }
    await app.waitForStatus('Live', live ? 60_000 : 15_000).catch(async () => {
      const status = await app.statusLabel();
      if (live) await abortLive(`status never reached Live (it reads "${status}")`);
      throw new Error(`Status never reached Live: "${status}"`);
    });
    log(`Live after ${Date.now() - openedAt} ms`);
    await app.moveMouseAway();
    await installPriceWatch(page);
    await shot('long-start');

    const probe = await MemoryProbe.open(page);
    const startedAt = Date.now();
    const trail = new StatusTrail(page, openedAt);
    trail.record('Live');
    trail.start();
    const samples: MemorySample[] = [];
    const exercises: ExerciseEntry[] = [];
    let abortReason: string | null = null;

    const sample = async (minute: number) => {
      const reading = await probe.read();
      const prices = await takePriceWindow(page);
      const status = await trail.tick();
      const perfEntries = await page.evaluate(() => performance.getEntries().length);
      const trades = live ? liveTradeWindow : (pump?.takeWindow() ?? 0);
      liveTradeWindow = 0;
      const entry: MemorySample = {
        minute,
        at: new Date().toISOString(),
        heapUsedMB: reading.heapUsed / MB,
        heapTotalMB: reading.heapTotal / MB,
        nodes: reading.nodes,
        listeners: reading.listeners,
        layoutObjects: reading.layoutObjects,
        documents: reading.documents,
        status,
        price: prices.price,
        priceChanges: prices.changes,
        distinctPrices: prices.distinct,
        tradesPushed: trades,
        perfEntries,
      };
      samples.push(entry);
      log(`sample ${JSON.stringify(entry)}`);
    };

    const exercise = async (minute: number) => {
      const started = Date.now();
      await app.setTimeframe('1W');
      await app.setTimeframe('1M');
      await app.setTimeframe('1D');
      const hint = await app.openHint('rsi');
      const hintText = ((await hint.textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
      await app.moveMouseAway();
      await expect(app.hint).toBeHidden();
      exercises.push({ minute, ms: Date.now() - started, hint: hintText });
      log(`exercise at minute ${minute}: 1D -> 1W -> 1M -> 1D and the RSI hint, ${Date.now() - started} ms`);
    };

    await exercise(0);
    await sample(0);
    for (let minute = 1; minute <= config.minutes; minute += 1) {
      const wait = startedAt + minute * 60_000 - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
      await sample(minute);
      if (live && blocked().length > 0) {
        abortReason = `Bitstamp answered ${JSON.stringify(blocked())} at minute ${minute}`;
        break;
      }
      if (live && trail.current() !== 'Live' && trail.longestNonLiveMs() > MAX_NON_LIVE_MS) {
        abortReason = `status "${trail.current()}" for more than ${MAX_NON_LIVE_MS / 1000} s at minute ${minute}`;
        break;
      }
      if (minute % config.exerciseEvery === 0 && minute < config.minutes) await exercise(minute);
      if (minute === Math.floor(config.minutes / 2)) await shot('long-midway');
    }

    trail.stop();
    pump?.stop();
    const finalStatus = await trail.tick();
    const perfBreakdown = await page.evaluate(() => {
      const counts: Record<string, number> = {};
      for (const entry of performance.getEntries()) {
        const key = `${entry.entryType}: ${entry.name.slice(0, 80)}`;
        counts[key] = (counts[key] ?? 0) + 1;
      }
      return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 15);
    });
    await shot('long-end');
    await probe.close();

    const trendFrom = config.trendFrom;
    const trends = {
      heap: trend(samples, 'heapUsedMB', trendFrom),
      nodes: trend(samples, 'nodes', trendFrom),
      listeners: trend(samples, 'listeners', trendFrom),
      layoutObjects: trend(samples, 'layoutObjects', trendFrom),
    };
    const isNoise = (entry: PageProblem) => EXPECTED_FAILURE_NOISE.some((pattern) => pattern.test(entry.text));
    const appErrors = problems.errors().filter((entry) => !live || !isNoise(entry));
    const sourceFailureLogs = live ? problems.errors().filter(isNoise) : [];
    const windowErrors = problems.windowErrors();
    const warnings = problems.warnings();
    const statusTrail = trail.trail();
    const afterLive = statusTrail.slice(1);
    const badStatuses = statusTrail.filter((change) => /^(Stale|Offline|Connecting)/.test(change.status));
    const longestNonLive = trail.longestNonLiveMs();
    const silentMinutes = samples.filter((entry) => entry.minute > 0 && entry.priceChanges === 0).map((entry) => entry.minute);
    const consecutiveSilent = silentMinutes.some((minute) => silentMinutes.includes(minute + 1));
    const elapsed = (at: number) => `+${((at - openedAt) / 1000).toFixed(1)} s`;

    const summary = {
      config,
      openedAt: new Date(openedAt).toISOString(),
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date().toISOString(),
      abortReason,
      finalStatus,
      statusTrail,
      longestNonLiveMs: longestNonLive,
      silentMinutes,
      trends,
      exercises,
      trades: live ? { liveTradeFrames, socketsOpened, socketsClosed } : pump?.totals(),
      bitstampHttp,
      otherHttp,
      problems: problems.all().map((entry) => ({ ...entry, elapsed: elapsed(entry.at) })),
      perfBreakdown,
      samples,
    };
    const file = testInfo.outputPath('long-session.json');
    await testInfo.attach('long-session.json', { body: JSON.stringify(summary, null, 2), contentType: 'application/json' });
    await writeFile(file, JSON.stringify(summary, null, 2));

    console.log(`\n${formatTable(samples)}\n`);
    for (const entry of Object.values(trends)) console.log(formatTrend(entry));
    console.log(`status trail: ${statusTrail.map((change) => `${change.elapsedS}s ${change.status}`).join(' | ')}`);
    console.log(`longest non-Live stretch ${longestNonLive} ms; silent minutes [${silentMinutes.join(', ')}]`);
    console.log(`trades: ${JSON.stringify(summary.trades)}`);
    console.log(`Bitstamp REST: ${bitstampHttp.map((entry) => `${elapsed(entry.at)} ${entry.status ?? entry.failure} ${entry.url}`).join('\n  ')}`);
    console.log(`other HTTP: ${otherHttp.map((entry) => `${elapsed(entry.at)} ${entry.status ?? entry.failure} ${entry.url}`).join('\n  ')}`);
    console.log(`problems (${problems.all().length}):\n  ${problems.all().map((entry) => `${elapsed(entry.at)} ${entry.kind}: ${entry.text}`).join('\n  ')}`);
    console.log(`performance entries by type and name (top 15): ${JSON.stringify(perfBreakdown)}`);
    console.log(`samples written to ${file}`);
    for (const entry of windowErrors) testInfo.annotations.push({ type: 'window-error', description: `${elapsed(entry.at)} ${entry.text}` });
    for (const entry of sourceFailureLogs) testInfo.annotations.push({ type: 'source-failure-log', description: `${elapsed(entry.at)} ${entry.text}` });
    for (const entry of warnings) testInfo.annotations.push({ type: 'console-warning', description: `${elapsed(entry.at)} ${entry.text}` });

    expect(abortReason, 'the live run was stopped early').toBeNull();
    expect(appErrors.map((entry) => `${elapsed(entry.at)} ${entry.kind}: ${entry.text}`), 'console and page errors from the app').toEqual([]);
    expect(badStatuses.map((change) => `${change.elapsedS}s ${change.status}`), 'Stale, Offline or Connecting after the first Live').toEqual([]);
    expect(finalStatus, 'status at the end').toBe('Live');
    if (live) expect(longestNonLive, 'longest stretch away from Live (ms)').toBeLessThanOrEqual(MAX_NON_LIVE_MS);
    else expect(afterLive.map((change) => `${change.elapsedS}s ${change.status}`), 'status left Live on fixtures').toEqual([]);
    if (live) expect(consecutiveSilent, `two minutes in a row without a price change: [${silentMinutes.join(', ')}]`).toBe(false);
    else expect(silentMinutes, 'minutes without a price change').toEqual([]);
    if (pump) expect(pump.totals().failed, `trades that could not be pushed: ${pump.totals().lastError}`).toBe(0);
    expect(samples.length, 'samples taken').toBe(config.minutes + 1);
    if (config.minutes >= 10) {
      for (const entry of Object.values(trends)) expect(entry.steady, formatTrend(entry)).toBe(false);
    } else {
      for (const entry of Object.values(trends)) testInfo.annotations.push({ type: 'trend-not-judged', description: `${config.minutes} min is too short for a trend from minute 5: ${formatTrend(entry)}` });
    }
  },
);
