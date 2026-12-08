import type { Timeframe } from '../../core/models/timeframe';

const MINUS = '−';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatters = new Map<number, Intl.NumberFormat>();

function formatter(decimals: number): Intl.NumberFormat {
  let existing = formatters.get(decimals);
  if (!existing) {
    existing = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    formatters.set(decimals, existing);
  }
  return existing;
}

export function formatNumber(value: number, decimals = 2): string {
  const text = formatter(decimals).format(Math.abs(value));
  return value < 0 && text !== formatter(decimals).format(0) ? `${MINUS}${text}` : text;
}

export function formatPrice(value: number): string {
  return formatNumber(value, 2);
}

export function formatSigned(value: number, decimals = 2): string {
  const text = formatter(decimals).format(Math.abs(value));
  return `${value < 0 && text !== formatter(decimals).format(0) ? MINUS : '+'}${text}`;
}

export function formatDay(timeSeconds: number): string {
  const date = new Date(timeSeconds * 1000);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatCandleDate(timeSeconds: number, timeframe: Timeframe): string {
  if (timeframe === '1W') return `Week of ${formatDay(timeSeconds)}`;
  if (timeframe === '1M') {
    const date = new Date(timeSeconds * 1000);
    return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
  return formatDay(timeSeconds);
}
