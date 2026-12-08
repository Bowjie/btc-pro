import type { IndicatorId } from '../models/indicator';
import { defaultIndicatorVisibility, INDICATOR_IDS } from '../models/indicator-definitions';
import { DEFAULT_PRICE_SCALE, DEFAULT_TIMEFRAME, type Preference } from '../models/preference';
import { isPriceScale, type PriceScale } from '../models/price-scale';
import { isTimeframe, TIMEFRAMES, type Timeframe } from '../models/timeframe';

export const PREFERENCE_KEY_PREFIX = 'btc-pro:';

export interface PreferenceItem<T> {
  readonly key: string;
  read(): T;
  write(value: T): void;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function definePreference<T>(
  name: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): PreferenceItem<T> {
  const key = `${PREFERENCE_KEY_PREFIX}${name}`;
  return {
    key,
    read() {
      try {
        const raw = storage()?.getItem(key);
        if (raw === null || raw === undefined) return fallback;
        const parsed: unknown = JSON.parse(raw);
        return isValid(parsed) ? parsed : fallback;
      } catch {
        return fallback;
      }
    },
    write(value) {
      try {
        storage()?.setItem(key, JSON.stringify(value));
      } catch (error) {
        console.warn(`[Preferences] could not save ${key}:`, error);
      }
    },
  };
}

export const timeframePreference = definePreference<Timeframe>('timeframe', DEFAULT_TIMEFRAME, isTimeframe);

export const priceScalePreference: Readonly<Record<Timeframe, PreferenceItem<PriceScale>>> = {
  '1D': definePreference<PriceScale>('price-scale:1D', DEFAULT_PRICE_SCALE['1D'], isPriceScale),
  '1W': definePreference<PriceScale>('price-scale:1W', DEFAULT_PRICE_SCALE['1W'], isPriceScale),
  '1M': definePreference<PriceScale>('price-scale:1M', DEFAULT_PRICE_SCALE['1M'], isPriceScale),
};

export function readPreference(): Preference {
  const priceScale = {} as Record<Timeframe, PriceScale>;
  for (const timeframe of TIMEFRAMES) priceScale[timeframe] = priceScalePreference[timeframe].read();
  return { timeframe: timeframePreference.read(), priceScale };
}

export type IndicatorVisibility = Readonly<Record<IndicatorId, boolean>>;

type StoredIndicatorVisibility = Readonly<Record<string, unknown>>;

function isStoredIndicatorVisibility(value: unknown): value is StoredIndicatorVisibility {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function indicatorPreference(timeframe: Timeframe): PreferenceItem<StoredIndicatorVisibility> {
  return definePreference<StoredIndicatorVisibility>(
    `indicators:${timeframe}`,
    defaultIndicatorVisibility(timeframe),
    isStoredIndicatorVisibility,
  );
}

export const indicatorVisibilityPreference: Readonly<Record<Timeframe, PreferenceItem<StoredIndicatorVisibility>>> = {
  '1D': indicatorPreference('1D'),
  '1W': indicatorPreference('1W'),
  '1M': indicatorPreference('1M'),
};

export function readIndicatorVisibility(timeframe: Timeframe): IndicatorVisibility {
  const defaults = defaultIndicatorVisibility(timeframe);
  const stored = indicatorVisibilityPreference[timeframe].read();
  const visibility = {} as Record<IndicatorId, boolean>;
  for (const id of INDICATOR_IDS) {
    const item = Object.hasOwn(stored, id) ? stored[id] : undefined;
    visibility[id] = typeof item === 'boolean' ? item : defaults[id];
  }
  return visibility;
}

export function writeIndicatorVisibility(timeframe: Timeframe, visibility: IndicatorVisibility): void {
  indicatorVisibilityPreference[timeframe].write(visibility);
}
