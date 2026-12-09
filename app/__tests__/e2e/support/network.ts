import type { BrowserContext } from '@playwright/test';
import type { BitstampSocket } from './bitstamp-ws.ts';
import type { SourceMode, Sources } from './sources.ts';

export interface OfflineOptions {
  mode?: Extract<SourceMode, 'abort' | 'hang'>;
  browserOffline?: boolean;
}

export async function goOffline(
  context: BrowserContext,
  sources: Sources,
  ws: BitstampSocket,
  options: OfflineOptions = {},
): Promise<void> {
  sources.setMode('all', options.mode ?? 'abort');
  ws.refuseReconnects(true, 'close');
  if (options.browserOffline ?? true) await context.setOffline(true);
  await ws.drop();
}

export async function goOnline(context: BrowserContext, sources: Sources, ws: BitstampSocket): Promise<void> {
  await context.setOffline(false);
  sources.setMode('all', 'fixture');
  ws.refuseReconnects(false);
  await sources.release();
}
