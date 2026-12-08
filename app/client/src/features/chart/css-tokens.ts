import type { ColorToken } from './chart-api';

const tokenCache = new Map<string, string>();

export function readToken(name: string): string {
  const cached = tokenCache.get(name);
  if (cached !== undefined) return cached;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (value) tokenCache.set(name, value);
  return value;
}

export function readTokenNumber(name: string): number {
  const value = Number.parseFloat(readToken(name));
  return Number.isFinite(value) ? value : 0;
}

function parseHex(color: string): [number, number, number] | null {
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((digit) => digit + digit).join('') : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [0, 2, 4].map((offset) => Number.parseInt(full.slice(offset, offset + 2), 16)) as [number, number, number];
}

export function withOpacity(color: string, opacity: number): string {
  if (opacity >= 1) return color;
  const rgb = parseHex(color);
  if (!rgb) return color;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${opacity})`;
}

export function resolveColor(token: ColorToken, opacity = 1): string {
  return withOpacity(readToken(token), opacity);
}
