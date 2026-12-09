import { readToken, readTokenNumber } from './css-tokens';

const GENERIC_FALLBACK = 'sans-serif';

export interface AxisFont {
  family: string;
  initialFamily: string;
  fonts: readonly string[];
  loaded: boolean;
}

function fallbackFamilyOf(family: string): string {
  const comma = family.indexOf(',');
  const rest = comma === -1 ? '' : family.slice(comma + 1).trim();
  return rest === '' ? GENERIC_FALLBACK : rest;
}

function fontsLoaded(fonts: readonly string[]): boolean {
  try {
    return fonts.every((font) => document.fonts.check(font));
  } catch {
    return true;
  }
}

export function resolveAxisFont(): AxisFont {
  const family = readToken('--font-sans');
  const size = readTokenNumber('--font-size-2xs');
  if (!family || size <= 0 || !('fonts' in document)) return { family, initialFamily: family, fonts: [], loaded: true };
  const regular = `${size}px ${family}`;
  const fonts = [regular, `bold ${regular}`];
  const fallback = fallbackFamilyOf(family);
  const loaded = fallback === family || fontsLoaded(fonts);
  return { family, initialFamily: loaded ? family : fallback, fonts, loaded };
}

export async function loadAxisFont(axisFont: AxisFont): Promise<void> {
  await Promise.allSettled(axisFont.fonts.map((font) => Promise.resolve().then(() => document.fonts.load(font))));
}
