import type { Locator, Page } from '@playwright/test';
import { CACHE_DB_NAME, CACHE_KEY, CACHE_STORE, type AppPage } from './app.ts';
import type { Candle } from './fixture-data.ts';

export interface CacheDigest {
  present: boolean;
  version: unknown;
  writtenAt: unknown;
  count: number;
  length: number;
  sha256: string | null;
  first: Candle | null;
  last: Candle | null;
}

export type CacheCorruption =
  | { kind: 'value'; value: unknown }
  | { kind: 'version'; version: unknown }
  | { kind: 'drop-values'; drop: number }
  | { kind: 'keep-candles'; count: number }
  | { kind: 'not-a-float-array' }
  | { kind: 'nan-at'; index: number }
  | { kind: 'swap-candles'; index: number };

export type IndexedDbBreak = 'missing' | 'open-throws' | 'open-error' | 'read-throws';

export async function cacheDigest(app: AppPage): Promise<CacheDigest> {
  await app.ensureOrigin();
  return app.page.evaluate(
    async ({ name, store, key }) => {
      const empty = { present: false, version: null, writtenAt: null, count: 0, length: 0, sha256: null, first: null, last: null };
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
        if (record === undefined) return empty;
        const { version, writtenAt, data } = (record ?? {}) as { version?: unknown; writtenAt?: unknown; data?: unknown };
        if (!(data instanceof Float64Array)) return { ...empty, present: true, version: version ?? null, writtenAt: writtenAt ?? null };
        const hash = await crypto.subtle.digest('SHA-256', data.slice().buffer);
        const sha256 = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
        const count = Math.floor(data.length / 6);
        const candleAt = (index: number) => {
          const row = Array.from(data.subarray(index * 6, index * 6 + 6));
          return { time: row[0] ?? NaN, open: row[1] ?? NaN, high: row[2] ?? NaN, low: row[3] ?? NaN, close: row[4] ?? NaN, volume: row[5] ?? NaN };
        };
        return {
          present: true,
          version: version ?? null,
          writtenAt: writtenAt ?? null,
          count,
          length: data.length,
          sha256,
          first: count > 0 ? candleAt(0) : null,
          last: count > 0 ? candleAt(count - 1) : null,
        };
      } finally {
        database.close();
      }
    },
    { name: CACHE_DB_NAME, store: CACHE_STORE, key: CACHE_KEY },
  );
}

export async function corruptCache(app: AppPage, corruption: CacheCorruption): Promise<void> {
  await app.ensureOrigin();
  await app.page.evaluate(
    async ({ name, store, key, corruption }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('open failed'));
      });
      try {
        const current = await new Promise<unknown>((resolve, reject) => {
          const request = database.transaction(store, 'readonly').objectStore(store).get(key);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error ?? new Error('get failed'));
        });
        const base = current as { version: number; writtenAt: number; data: Float64Array } | undefined;
        if (!base || !(base.data instanceof Float64Array)) throw new Error('corruptCache needs a valid cache record to start from');
        let next: unknown;
        if (corruption.kind === 'value') next = corruption.value;
        else if (corruption.kind === 'version') next = { ...base, version: corruption.version };
        else if (corruption.kind === 'drop-values') next = { ...base, data: base.data.slice(0, base.data.length - corruption.drop) };
        else if (corruption.kind === 'keep-candles') next = { ...base, data: base.data.slice(0, corruption.count * 6) };
        else if (corruption.kind === 'not-a-float-array') next = { ...base, data: Array.from(base.data) };
        else if (corruption.kind === 'nan-at') {
          const data = base.data.slice();
          data[corruption.index * 6 + 4] = Number.NaN;
          next = { ...base, data };
        } else {
          const data = base.data.slice();
          const a = data.slice(corruption.index * 6, corruption.index * 6 + 6);
          const b = data.slice((corruption.index + 1) * 6, (corruption.index + 2) * 6);
          data.set(b, corruption.index * 6);
          data.set(a, (corruption.index + 1) * 6);
          next = { ...base, data };
        }
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(store, 'readwrite');
          transaction.objectStore(store).put(next, key);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error('put failed'));
        });
      } finally {
        database.close();
      }
    },
    { name: CACHE_DB_NAME, store: CACHE_STORE, key: CACHE_KEY, corruption },
  );
}

export async function breakIndexedDb(page: Page, mode: IndexedDbBreak): Promise<void> {
  await page.addInitScript((how: IndexedDbBreak) => {
    if (how === 'missing') {
      Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => undefined });
      return;
    }
    if (how === 'open-throws') {
      IDBFactory.prototype.open = function open(): IDBOpenDBRequest {
        throw new DOMException('The user denied permission to access the database.', 'SecurityError');
      };
      return;
    }
    if (how === 'open-error') {
      IDBFactory.prototype.open = function open(): IDBOpenDBRequest {
        const request = { error: new DOMException('Internal error opening backing store', 'UnknownError') } as unknown as IDBOpenDBRequest & {
          onerror: ((event: Event) => void) | null;
        };
        request.onerror = null;
        setTimeout(() => request.onerror?.(new Event('error')), 0);
        return request;
      };
      return;
    }
    IDBObjectStore.prototype.get = function get(): IDBRequest {
      throw new DOMException('The read failed for an unknown reason.', 'UnknownError');
    };
  }, mode);
}

export async function priceAxisStart(page: Page): Promise<number> {
  return page.evaluate(() => {
    const pane = document.querySelector('[data-component="features/chart/PricePane"]');
    const card = pane?.closest('[data-component="features/chart/ChartCanvas"]') as HTMLElement | null | undefined;
    if (!pane || !card) throw new Error('priceAxisStart: the chart is not on the page');
    const axis = Number.parseFloat(card.style.getPropertyValue('--chart-price-axis-width'));
    if (!Number.isFinite(axis)) throw new Error('priceAxisStart: --chart-price-axis-width is not set');
    return Math.floor(pane.getBoundingClientRect().right - axis - card.getBoundingClientRect().left);
  });
}

export async function stableShot(locator: Locator, attempts = 20): Promise<Buffer> {
  let previous = await locator.screenshot({ animations: 'disabled', caret: 'hide' });
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const next = await locator.screenshot({ animations: 'disabled', caret: 'hide' });
    if (next.equals(previous)) return next;
    previous = next;
  }
  throw new Error(`stableShot: the screenshot kept changing over ${attempts} attempts`);
}

export interface PixelDiff {
  width: number;
  height: number;
  sameSize: boolean;
  differing: number;
  box: { left: number; top: number; right: number; bottom: number } | null;
}

export async function pixelDiff(page: Page, a: Buffer, b: Buffer, options: { fromX?: number; toX?: number } = {}): Promise<PixelDiff> {
  return page.evaluate(
    async ({ first, second, fromX, toX }) => {
      const load = async (base64: string) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no 2d context');
        context.drawImage(bitmap, 0, 0);
        return { width: bitmap.width, height: bitmap.height, pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data };
      };
      const x = await load(first);
      const y = await load(second);
      if (x.width !== y.width || x.height !== y.height) {
        return { width: x.width, height: x.height, sameSize: false, differing: -1, box: null };
      }
      let differing = 0;
      let box: { left: number; top: number; right: number; bottom: number } | null = null;
      for (let index = 0; index < x.pixels.length; index += 4) {
        const column = (index / 4) % x.width;
        if (column < fromX || column >= toX) continue;
        if (
          x.pixels[index] !== y.pixels[index] ||
          x.pixels[index + 1] !== y.pixels[index + 1] ||
          x.pixels[index + 2] !== y.pixels[index + 2] ||
          x.pixels[index + 3] !== y.pixels[index + 3]
        ) {
          differing += 1;
          const px = (index / 4) % x.width;
          const py = Math.floor(index / 4 / x.width);
          box = box
            ? { left: Math.min(box.left, px), top: Math.min(box.top, py), right: Math.max(box.right, px), bottom: Math.max(box.bottom, py) }
            : { left: px, top: py, right: px, bottom: py };
        }
      }
      return { width: x.width, height: x.height, sameSize: true, differing, box };
    },
    { first: a.toString('base64'), second: b.toString('base64'), fromX: options.fromX ?? 0, toX: options.toX ?? Number.MAX_SAFE_INTEGER },
  );
}
