export type PriceScale = 'linear' | 'log';

export const PRICE_SCALES: readonly PriceScale[] = ['linear', 'log'];

export function isPriceScale(value: unknown): value is PriceScale {
  return value === 'linear' || value === 'log';
}
