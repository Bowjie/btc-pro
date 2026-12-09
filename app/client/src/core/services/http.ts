export class SourceError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = 'SourceError';
    this.reason = reason;
  }
}

export const REQUEST_TIMEOUT_MS = 30_000;

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'TimeoutError';
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number | undefined): AbortSignal | undefined {
  if (timeoutMs === undefined) return signal;
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export function failureReason(error: unknown): string {
  if (error instanceof SourceError) return error.reason;
  return 'no response';
}

export function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return Number.NaN;
}

export async function requestOk(
  url: string | URL,
  signal?: AbortSignal,
  timeoutMs?: number,
  cache: 'default' | 'no-store' = 'no-store',
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { signal: withTimeout(signal, timeoutMs), cache });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new SourceError('no response');
  }
  if (!response.ok) throw new SourceError(`HTTP ${response.status}`);
  return response;
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (isTimeoutError(error)) throw new SourceError('no response');
    throw new SourceError('unreadable response');
  }
}

export async function readText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (isTimeoutError(error)) throw new SourceError('no response');
    throw new SourceError('unreadable response');
  }
}
