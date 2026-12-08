import type { Candle } from '../models/candle';

export const CANDLE_CACHE_DB_NAME = 'btc-pro';
export const CANDLE_CACHE_DB_VERSION = 1;
export const CANDLE_CACHE_STORE = 'candle-cache';
export const CANDLE_CACHE_KEY = 'bitstamp-btcusd-1d';
export const CANDLE_CACHE_VERSION = 1;

const OPEN_TIMEOUT_MS = 3000;
const FIELDS_PER_CANDLE = 6;

export interface CachedCandles {
  candles: Candle[];
  writtenAt: number;
}

interface CacheRecord {
  version: number;
  writtenAt: number;
  data: Float64Array;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    let settled = false;
    const settle = () => {
      settled = true;
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      settled = true;
      reject(new Error('IndexedDB did not open in time'));
    }, OPEN_TIMEOUT_MS);
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(CANDLE_CACHE_DB_NAME, CANDLE_CACHE_DB_VERSION);
    } catch (error) {
      settle();
      reject(error instanceof Error ? error : new Error('IndexedDB is unavailable'));
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(CANDLE_CACHE_STORE)) database.createObjectStore(CANDLE_CACHE_STORE);
    };
    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      settle();
      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      settle();
      reject(request.error ?? new Error('IndexedDB could not be opened'));
    };
    request.onblocked = () => {
      settle();
      reject(new Error('IndexedDB is blocked by another tab'));
    };
  });
  databasePromise = opening;
  opening.catch(() => {
    if (databasePromise === opening) databasePromise = null;
  });
  return opening;
}

function isCacheRecord(value: unknown): value is CacheRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.version === 'number' &&
    typeof record.writtenAt === 'number' &&
    record.data instanceof Float64Array &&
    record.data.length % FIELDS_PER_CANDLE === 0
  );
}

function pack(candles: readonly Candle[]): Float64Array {
  const data = new Float64Array(candles.length * FIELDS_PER_CANDLE);
  candles.forEach((candle, index) => {
    data.set([candle.time, candle.open, candle.high, candle.low, candle.close, candle.volume], index * FIELDS_PER_CANDLE);
  });
  return data;
}

function unpack(data: Float64Array): Candle[] | null {
  const candles: Candle[] = [];
  for (let offset = 0; offset < data.length; offset += FIELDS_PER_CANDLE) {
    const [time, open, high, low, close, volume] = data.subarray(offset, offset + FIELDS_PER_CANDLE);
    if (![time, open, high, low, close, volume].every(Number.isFinite)) return null;
    const previous = candles[candles.length - 1];
    if (previous && time <= previous.time) return null;
    candles.push({ time, open, high, low, close, volume });
  }
  return candles;
}

export async function readCandleCache(): Promise<CachedCandles | null> {
  const database = await openDatabase();
  const transaction = database.transaction(CANDLE_CACHE_STORE, 'readonly');
  const stored: unknown = await requestToPromise(transaction.objectStore(CANDLE_CACHE_STORE).get(CANDLE_CACHE_KEY));
  if (stored === undefined) return null;
  if (!isCacheRecord(stored) || stored.version !== CANDLE_CACHE_VERSION) {
    await clearCandleCache();
    return null;
  }
  const candles = unpack(stored.data);
  if (!candles) {
    await clearCandleCache();
    return null;
  }
  if (candles.length === 0) return null;
  return { candles, writtenAt: stored.writtenAt };
}

export async function writeCandleCache(candles: readonly Candle[]): Promise<number> {
  const database = await openDatabase();
  const writtenAt = Date.now();
  const record: CacheRecord = { version: CANDLE_CACHE_VERSION, writtenAt, data: pack(candles) };
  const transaction = database.transaction(CANDLE_CACHE_STORE, 'readwrite');
  transaction.objectStore(CANDLE_CACHE_STORE).put(record, CANDLE_CACHE_KEY);
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB write failed'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB write was aborted'));
  });
  return writtenAt;
}

export async function clearCandleCache(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(CANDLE_CACHE_STORE, 'readwrite');
  await requestToPromise(transaction.objectStore(CANDLE_CACHE_STORE).delete(CANDLE_CACHE_KEY));
}
