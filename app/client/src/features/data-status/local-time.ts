function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatLocalTime(ms: number): string {
  const date = new Date(ms);
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}:${twoDigits(date.getSeconds())}`;
}

export function toIsoString(ms: number): string {
  return new Date(ms).toISOString();
}
