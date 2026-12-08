import type { BollingerNote, HalvingNote, VolumeNote } from '../../core/models/confluence';
import type { Timeframe } from '../../core/models/timeframe';
import { formatDay } from '../chart';

const NOT_ENOUGH_DATA = 'not enough data';

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

export function bollingerText(note: BollingerNote): string {
  if (note.kind === 'not-enough-data') return NOT_ENOUGH_DATA;
  return note.squeeze ? `${note.position}, squeeze` : note.position;
}

export function volumeText(note: VolumeNote): string {
  if (note.kind === 'not-enough-data') return NOT_ENOUGH_DATA;
  if (note.comparison === 'level') return 'last closed candle level with its 20-bar average';
  return `last closed candle ${note.comparison} its 20-bar average`;
}

export function halvingText(note: HalvingNote | null): string {
  if (!note) return NOT_ENOUGH_DATA;
  const since = `${days(note.daysSince)} since the last halving.`;
  if (!note.next) return since;
  return `${since} Next estimated ${formatDay(note.next.time)}, in ${days(note.next.daysUntil)}.`;
}

export function formatCountdown(remainingMs: number, timeframe: Timeframe): string {
  const total = Math.max(0, Math.floor(remainingMs / 1000));
  const dayCount = timeframe === '1D' ? 0 : Math.floor(total / 86_400);
  const hours = Math.floor((total - dayCount * 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = `${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
  return dayCount > 0 ? `${dayCount}d ${clock}` : clock;
}
