import type { HalvingEstimate } from '../models/feed';
import { REQUEST_TIMEOUT_MS, SourceError, readText, requestOk } from './http';

const TIP_HEIGHT_URL = 'https://mempool.space/api/blocks/tip/height';
const HEIGHT_PATTERN = /^\d+$/;

export const NEXT_HALVING_HEIGHT = 1_050_000;
export const BLOCK_INTERVAL_SECONDS = 600;

export function parseTipHeight(text: string): number {
  const trimmed = text.trim();
  const height = HEIGHT_PATTERN.test(trimmed) ? Number(trimmed) : Number.NaN;
  if (!Number.isSafeInteger(height) || height <= 0) throw new SourceError('unreadable response');
  return height;
}

export function estimateNextHalving(height: number, requestedAt: number): HalvingEstimate | null {
  const blocksRemaining = NEXT_HALVING_HEIGHT - height;
  if (blocksRemaining <= 0) return null;
  const time = Math.floor(requestedAt / 1000) + blocksRemaining * BLOCK_INTERVAL_SECONDS;
  return { height, blocksRemaining, time, requestedAt };
}

export async function fetchTipHeight(signal?: AbortSignal): Promise<number> {
  const response = await requestOk(TIP_HEIGHT_URL, signal, REQUEST_TIMEOUT_MS);
  return parseTipHeight(await readText(response));
}
